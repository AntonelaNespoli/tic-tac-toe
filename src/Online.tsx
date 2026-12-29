import { useEffect, useState, useRef } from "react";
import { connect, configured, invitation, type Room, type Game } from "./room";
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
          setError(reason);
        }}
      />
    );
  return (
    <div className={s.panel}>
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
  const [now, setNow] = useState(Date.now);
  const code = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let scored = 0;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const stop = room.watch(
      (g) => {
        setOffline(false);
        setError("");
        setGame(g);
        if (inspect(g.board).finished && g.round > scored) {
          scored = g.round;
          setScores((old) => tally(old, g.board));
        }
      },
      () => setOffline(true),
      () => close("La partida terminó o ya no está disponible."),
    );
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [room]);
  const left = game
    ? Math.ceil(
        (game.createdAt.toMillis() + (game.oUid ? 60 : 10) * 60000 - now) /
          1000,
      )
    : Infinity;
  useEffect(() => {
    if (left <= 0) {
      void room.leave().catch(() => {});
      close("Se venció el tiempo de la partida.");
    }
  }, [left]);
  async function act(i?: number) {
    if (!game) return;
    setBusy(true);
    try {
      const secondVote = await room.act(game, i);
      if (secondVote) await room.act(game);
    } catch {
      setError("La partida cambió. Revisá la conexión y volvé a intentar.");
    } finally {
      setBusy(false);
    }
  }
  const player = game?.xUid === room.uid ? 1 : 2;
  const finished = game && inspect(game.board).finished;
  const voted = player === 1 ? game?.replayX : game?.replayO;
  const both = game?.replayX && game.replayO;
  function exit() {
    void room.leave().catch(() => {});
    close("");
  }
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
          blocked={busy || offline}
          onPlay={act}
          action={
            finished ? (
              <button
                disabled={busy || offline || (!!voted && !both)}
                onClick={() => act()}
              >
                {both ? "Empezar ronda" : voted ? "Esperando…" : "Revancha"}
              </button>
            ) : (
              <button onClick={() => dialog.current?.showModal()}>Salir</button>
            )
          }
        />
      )}
      {game && (!game.oUid || left <= 120) && (
        <p>
          Tiempo restante · {Math.max(0, Math.floor(left / 60))}:
          {String(Math.max(0, left % 60)).padStart(2, "0")}
        </p>
      )}
      {(!game?.oUid || finished) && (
        <p>
          <button onClick={() => dialog.current?.showModal()}>
            {game?.oUid ? "Salir" : "Cancelar invitación"}
          </button>
        </p>
      )}
      <div className={s.error} role="status">
        {offline ? "Reconectando…" : error}
      </div>
      <dialog ref={dialog} aria-label="Salir">
        <h2>¿Salir de la partida?</h2>
        <p>Se cerrará la partida para ambos jugadores.</p>
        <button onClick={() => dialog.current?.close()}>Seguir</button>{" "}
        <button className={s.primary} onClick={exit}>
          Salir
        </button>
      </dialog>
    </>
  );
}
