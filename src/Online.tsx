import { useEffect, useState, useRef } from "react";
import { connect, configured, invitation, type Room, type Game } from "./room";
import { Dialog } from "./Dialog";
import { Match, tally } from "./Match";
import { inspect } from "./game";
import s from "./Game.module.scss";
const storageKey = "tic-tac-toe:room";
export const resumeId = () => sessionStorage.getItem(storageKey);
const unavailable = "La invitación no está disponible.";
type Props = {
  onBusy: (value: boolean) => void;
  onRoom: (room?: Room) => void;
  room?: Room;
};

export default function Online({ onBusy, onRoom, room }: Props) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function enter(id: string, action: Parameters<typeof connect>[1]) {
    if (!navigator.onLine) return setError("Revisá tu conexión.");
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      const result = await connect(id, action);
      sessionStorage.setItem(storageKey, id);
      onRoom(result);
    } catch {
      sessionStorage.removeItem(storageKey);
      setError(
        action === "create"
          ? "No se pudo crear la partida. Revisá la conexión y la configuración."
          : unavailable,
      );
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  useEffect(() => {
    const id = resumeId();
    if (id && configured) void enter(id, "resume");
  }, []);
  if (!configured)
    return (
      <div className={s.panel}>
        <h2>Partida privada</h2>
        <p>
          Para jugar en línea, configurá Firebase según el README. Los otros
          modos siguen disponibles.
        </p>
      </div>
    );
  if (room)
    return (
      <Connected
        room={room}
        close={(reason) => {
          sessionStorage.removeItem(storageKey);
          onRoom();
          setNotice(reason);
        }}
      />
    );
  return (
    <div className={s.panel}>
      {notice && (
        <Dialog
          title={notice}
          confirm="Entendido"
          onConfirm={() => setNotice("")}
        >
          Podés crear una nueva partida o unirte a otra.
        </Dialog>
      )}
      <div className={s.logo} aria-hidden>
        <b>✖</b> <i>◯</i>
      </div>
      <h2>Partida privada</h2>
      <p>Creá una partida e invitá a otra persona a jugar con vos.</p>
      <button
        className={s.primary}
        disabled={busy}
        onClick={() => enter(invitation(), "create")}
      >
        Crear partida
      </button>
      <hr />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enter(
            String(new FormData(e.currentTarget).get("code")).trim(),
            "join",
          );
        }}
      >
        <label htmlFor="code">¿Tenés una invitación?</label>
        <input
          id="code"
          name="code"
          required
          autoComplete="off"
          placeholder="Código de partida"
        />
        <button disabled={busy}>Unirme a la partida</button>
      </form>
      <div role="status" className={s.error}>
        {busy ? "Conectando…" : error}
      </div>
    </div>
  );
}
function Connected({
  room,
  close,
}: {
  room: Room;
  close: (reason: string) => void;
}) {
  const [game, setGame] = useState<Game>();
  const [scores, setScores] = useState([0, 0]);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<number>();
  const [exiting, setExiting] = useState(false);
  const code = useRef<HTMLInputElement>(null);
  const failed = "No pudimos recuperar la partida.";
  useEffect(() => {
    let scored = 0;
    let last: Game | undefined;
    const disconnected = () => setOffline(true);
    window.addEventListener("offline", disconnected);
    const stop = room.watch(
      (g) => {
        if (g.closedBy) {
          stop();
          if (g.closedBy !== room.uid) void room.cleanup().catch(() => {});
          close(g.closedBy === room.uid ? "" : "Tu rival abandonó la partida");
          return;
        }
        setOffline(false);
        if (
          !last ||
          last.round !== g.round ||
          last.board.some((v, i) => g.board[i] !== v)
        ) {
          setPending(undefined);
          setError("");
        }
        last = g;
        setGame(g);
        if (inspect(g.board).finished && g.round > scored) {
          scored = g.round;
          setScores((old) => tally(old, g.board));
        }
      },
      disconnected,
      () => close(last && Date.now() >= deadline(last) ? expiry(last) : failed),
    );
    return () => {
      stop();
      window.removeEventListener("offline", disconnected);
    };
  }, [room]);
  const player = game?.xUid === room.uid ? 1 : 2;
  const finished = game && inspect(game.board).finished;
  const sent = game?.invitedBy === room.uid;
  const invited = !!game?.invitedBy && !sent;
  const disabled = busy || offline || pending !== undefined;
  async function act(action: Parameters<Room["act"]>[1]) {
    if (!game || disabled) return;
    setError("");
    setBusy(true);
    if (typeof action === "number") setPending(action);
    try {
      await room.act(game, action);
    } catch {
      setPending(undefined);
      setError("No se pudo confirmar la acción. Volvé a intentar.");
    } finally {
      setBusy(false);
    }
  }
  async function exit() {
    setBusy(true);
    try {
      await room.leave();
      close("");
    } catch {
      setExiting(false);
      setError("No se pudo confirmar la salida. Volvé a intentar.");
    } finally {
      setBusy(false);
    }
  }
  const exitButton = (
    <button disabled={busy} onClick={() => setExiting(true)}>
      Salir
    </button>
  );
  return (
    <>
      {!game ? (
        <p>Conectando…</p>
      ) : !game.oUid ? (
        <div className={s.panel}>
          <h2>Esperando rival…</h2>
          <p>Compartí este código con una persona. Vos sos X.</p>
          <input
            ref={code}
            aria-label="Código"
            readOnly
            value={room.id}
            onFocus={(e) => e.target.select()}
          />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(room.id);
                setCopied(true);
              } catch {
                code.current?.focus();
                setError("Copiá el código seleccionado.");
              }
            }}
          >
            {copied ? "Copiado ✓" : "Copiar código"}
          </button>
        </div>
      ) : (
        <Match
          board={game.board}
          scores={scores}
          player={player}

          round={game.round}
          blocked={disabled}
          pending={pending}
          offline={offline}
          invited={invited}
          onPlay={act}
          tools={<span>Jugás con {player === 1 ? "X" : "O"}</span>}
          action={
            <>
              {finished && (
                <button
                  className={s.primary}
                  disabled={disabled || sent}
                  onClick={() => act(invited ? "accept" : "invite")}
                >
                  {sent ? "Esperando…" : invited ? "Aceptar" : "¿Jugamos otra?"}
                </button>
              )}
              {exitButton}
            </>
          }
        />
      )}
      {game && (
        <Countdown
          game={game}
          expire={() => {
            void room.cleanup().catch(() => {});
            close(expiry(game));
          }}
        />
      )}
      {!game?.oUid && (
        <p>
          <button disabled={busy} onClick={() => setExiting(true)}>
            Cancelar invitación
          </button>
        </p>
      )}
      {game?.declinedBy && game.declinedBy !== room.uid && (
        <p role="status">Tu rival rechazó la revancha.</p>
      )}
      <div role="status" className={s.error}>
        {offline ? "Conexión perdida. Reconectando…" : error}
      </div>
      {exiting ? (
        <Dialog
          title="¿Salir de la partida?"
          confirm="Salir"
          cancel="Seguir"
          disabled={busy}
          onConfirm={exit}
          onCancel={() => setExiting(false)}
        >
          Se cerrará la partida para ambos jugadores.
        </Dialog>
      ) : (
        invited &&
        !offline &&
        game && (
          <Dialog
            title="¿Jugamos otra?"
            cancel="Ahora no"
            confirm="¡Dale!"
            disabled={busy}
            onCancel={() => act("decline")}
            onConfirm={() => act("accept")}
          >
            {error ||
              `Tu rival quiere jugar otra ronda. Empieza ${game.round % 2 ? "O" : "X"}.`}
          </Dialog>
        )
      )}
    </>
  );
}
function deadline(game: Game) {
  return Math.min(
    game.createdAt.toMillis() + (game.oUid ? 120 : 10) * 60000,
    game.updatedAt.toMillis() + 1800000,
  );
}
function expiry(game: Game) {
  return game.oUid
    ? "Se terminó el tiempo de la partida"
    : "El código de invitación venció";
}
function Countdown({ game, expire }: { game: Game; expire: () => void }) {
  const [now, setNow] = useState(Date.now);
  const left = Math.ceil((deadline(game) - now) / 1000);
  useEffect(() => {
    if (left <= 0) {
      expire();
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [now, left]);
  if (game.oUid && left > 120) return null;
  return (
    <p>
      Tiempo restante · {Math.floor(left / 60)}:
      {String(Math.max(0, left % 60)).padStart(2, "0")}
    </p>
  );
}
