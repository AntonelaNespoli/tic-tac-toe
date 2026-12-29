import { Invitation } from "./Invitation";
import {
  bounded,
  listenerMessage,
  rematchDelay,
  serviceMessage,
} from "./onlineHelp";
import { useEffect, useState } from "react";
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
  const [outage, setOutage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function enter(id: string, action: Parameters<typeof connect>[1]) {
    if (!navigator.onLine) return setOutage(serviceMessage(null, false));
    const controller = new AbortController();
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      const result = await bounded(connect(id, action, controller.signal));
      sessionStorage.setItem(storageKey, result.id);
      onRoom(result);
    } catch (e) {
      const reason = serviceMessage(e, navigator.onLine);
      if (reason || action === "create")
        return setOutage(
          reason ||
            "No pudimos habilitar la partida. Revisá el acceso al servicio.",
        );
      sessionStorage.removeItem(storageKey);
      setError(unavailable);
    } finally {
      controller.abort();
      setBusy(false);
      onBusy(false);
    }
  }
  useEffect(() => {
    const id = resumeId();
    if (id && configured) void enter(id, "resume");
  }, []);
  if (!configured || outage)
    return (
      <section className={s.panel} role="alert">
        <div className={s.logo} aria-hidden>
          ⚙
        </div>
        <h2>Modo en línea no disponible</h2>
        <p>{outage || "Falta configurar el servicio de partidas."}</p>
        <p>Podés seguir jugando en Local o contra la computadora.</p>
        {configured && (
          <button
            className={s.primary}
            onClick={() => {
              if (!navigator.onLine)
                return setOutage(serviceMessage(null, false));
              setOutage("");
              const id = resumeId();
              if (id) void enter(id, "resume");
            }}
          >
            Reintentar
          </button>
        )}
      </section>
    );
  if (room)
    return (
      <Connected
        room={room}
        interrupt={(reason) => {
          onRoom();
          setOutage(reason);
        }}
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
  interrupt,
}: {
  room: Room;
  interrupt: (reason: string) => void;
  close: (reason: string) => void;
}) {
  const [game, setGame] = useState<Game>();
  const [scores, setScores] = useState([0, 0]);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [pending, setPending] = useState<number>();
  const [exiting, setExiting] = useState(false);

  const failed = "No pudimos recuperar la partida.";
  useEffect(() => {
    let scored = 0;
    let last: Game | undefined;
    const disconnected = () => setOffline(true);
    window.addEventListener("offline", disconnected);
    let stopped = false;
    const pause = room.maintenance(() => {
      stopped = true;
      interrupt(serviceMessage(Error("maintenance"), true));
    });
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
      async (e) => {
        const reason = await listenerMessage(e, navigator.onLine, () =>
          bounded(room.isPaused()),
        );
        if (stopped) return;
        if (reason) return interrupt(reason);
        close(last && Date.now() >= deadline(last) ? expiry(last) : failed);
      },
    );
    return () => {
      stopped = true;
      stop();
      pause();
      window.removeEventListener("offline", disconnected);
    };
  }, [room]);
  const player = game?.xUid === room.uid ? 1 : 2;
  useEffect(() => {
    if (game && !offline) return;
    const timer = setTimeout(
      () =>
        interrupt(serviceMessage(Error("deadline-exceeded"), navigator.onLine)),
      15000,
    );
    return () => clearTimeout(timer);
  }, [offline, !!game]);
  const finished = game && inspect(game.board).finished;
  const inviteAt = game?.inviteAt?.toMillis();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (inviteAt === undefined) return;
    const current = Date.now();
    setNow(current);
    const delay = rematchDelay(inviteAt, current);
    if (!delay) return;
    const timer = window.setTimeout(() => setNow(inviteAt + 3000), delay);
    return () => window.clearTimeout(timer);
  }, [inviteAt]);
  const cooling = rematchDelay(inviteAt, now) > 0;
  const sent = game?.invitedBy === room.uid;
  const invited = !!game?.invitedBy && !sent;
  const disabled = busy || offline || pending !== undefined;
  async function act(action: Parameters<Room["act"]>[1]) {
    if (!game || disabled) return;
    setError("");
    setBusy(true);
    if (typeof action === "number") setPending(action);
    try {
      await bounded(room.act(game, action));
    } catch (e) {
      const reason = serviceMessage(e, navigator.onLine);
      if (reason) return interrupt(reason);
      setPending(undefined);
      setError("No se pudo confirmar la acción. Volvé a intentar.");
    } finally {
      setBusy(false);
    }
  }
  async function exit() {
    setBusy(true);
    try {
      await bounded(room.leave());
      close("");
    } catch (e) {
      const reason = serviceMessage(e, navigator.onLine);
      if (reason) return interrupt(reason);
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
        <Invitation id={room.id} />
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
                  disabled={disabled || sent || (!invited && cooling)}
                  onClick={() => act(invited ? "accept" : "invite")}
                >
                  {sent
                    ? "Esperando…"
                    : invited
                      ? "Aceptar"
                      : cooling
                        ? "Esperá…"
                        : "¿Jugamos otra?"}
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
