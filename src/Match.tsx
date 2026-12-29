import { useEffect } from "react";
import { type ReactNode } from "react";
import { empty, move, inspect, computerMove, type Board } from "./game";
import s from "./Game.module.scss";
export type MatchState = { board: Board; scores: number[] };
export function tally(scores: number[], board: Board) {
  const { winner } = inspect(board);
  return scores.map((score, i) => score + Number(i + 1 === winner));
}
const symbols = ["", "X", "O"];
type Props = MatchState & {
  player: number;
  round?: number;
  tools?: ReactNode;
  computer?: boolean;
  blocked?: boolean;
  offline?: boolean;
  pending?: number;
  invited?: boolean;
  action: ReactNode;
  onPlay: (i: number) => void;
};
export function Match({
  board,
  scores,
  round = 1,
  tools,
  player,
  computer,
  blocked,
  offline,
  pending,
  invited,
  onPlay,
  action,
}: Props) {
  const { winner, turn, line, finished } = inspect(board, round);
  const waiting = !!player && player !== turn;
  const loss = !!winner && !!player && player !== winner;
  const sending = pending !== undefined;
  const online = !!player && !computer;
  const status = offline
    ? "Reconectando…"
    : sending
      ? "Enviando…"
      : winner
        ? !player
          ? "Ganó " + symbols[winner]
          : loss
            ? "¡Perdiste!"
            : "¡Ganaste!"
        : finished
          ? "¡Empate!"
          : !player
            ? "Turno de " + symbols[turn]
            : waiting
              ? computer
                ? "Pensando…"
                : "Turno rival · " + symbols[turn]
              : "Tu turno · " + symbols[player];
  const theme =
    offline || sending
      ? "wait"
      : finished
        ? winner
          ? loss
            ? "lost"
            : "won"
          : "tie"
        : !player
          ? "local" + symbols[turn]
          : waiting
            ? "wait"
            : "ready";
  useEffect(() => {
    if (!online) return;
    document.title = (invited ? "¿Jugamos otra?" : status) + " · Tic Tac Toe";
    return () => {
      document.title = "Tic Tac Toe";
    };
  }, [online, invited, status]);
  return (
    <>
      <header className={s[theme]}>
        <div role="status">
          {theme === "ready" ? (
            <span className={s.dot} />
          ) : theme === "wait" ? (
            <span className={s.dots} />
          ) : theme === "won" ? (
            "🏆 "
          ) : null}
          {status}
        </div>
        <div className={s.controlsBar}>{action}</div>
      </header>
      <section
        aria-label="Tablero"
        className={
          finished ? (loss ? s.loss : winner ? s.victory : s.draw) : undefined
        }
      >
        {board.map((value, i) => {
          const cell = pending === i ? player : value;
          return (
            <button
              key={i}
              aria-label={`Casilla ${i + 1} ${symbols[cell] || "vacía"}`}
              disabled={blocked || finished || waiting || !!cell}
              className={[
                s.cell,
                pending === i && s.pending,
                s[symbols[cell]],
                line?.includes(i) && s.win,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onPlay(i)}
            >
              {!!cell && <span />}
            </button>
          );
        })}
        {line && <Result line={line} celebrate={!loss} />}
      </section>
      <footer>
        {[1, 2].map((p) => (
          <div key={p}>
            {symbols[p]}
            {!player
              ? ""
              : player === p
                ? " · Vos"
                : computer
                  ? " · CPU"
                  : " · Rival"}
            <strong>{scores[p - 1]}</strong>
          </div>
        ))}
      </footer>
      <div className={s.tools}>
        <span>
          Ronda {round} · Empieza {round % 2 ? "X" : "O"}
        </span>
        {tools}
      </div>
    </>
  );
}
function Result({ line, celebrate }: { line: number[]; celebrate: boolean }) {
  const x = (i: number) => (((i % 3) + 0.5) * 100) / 3;
  const y = (i: number) => ((Math.floor(i / 3) + 0.5) * 100) / 3;
  return (
    <svg aria-hidden className={s.strike} viewBox="0 0 100 100">
      <line x1={x(line[0])} y1={y(line[0])} x2={x(line[2])} y2={y(line[2])} />
      {celebrate &&
        Array.from({ length: 36 }, (_, i) => {
          const angle = i * 2.4,
            r = 24 + (i % 7) * 4;
          return (
            <g
              key={i}
              transform={`translate(50 50) rotate(${(angle * 180) / Math.PI})`}
            >
              <rect
                x={r}
                width="1.6"
                height="3"
                rx=".5"
                fill={["#ffa321", "#94aaff", "#60f7d7", "#fff"][i % 4]}
              />
            </g>
          );
        })}
    </svg>
  );
}
