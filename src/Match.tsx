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
  onPlay,
  action,
}: Props) {
  const { winner, turn, line, finished } = inspect(board, round);
  const waiting = !!player && player !== turn;
  const status = winner
    ? "Ganó " + symbols[winner] + " 🏆"
    : finished
      ? "Empate"
      : !player
        ? "Turno de " + symbols[turn]
        : waiting
          ? computer
            ? "Pensando…"
            : "Turno rival"
          : "Tu turno · " + symbols[player];
  return (
    <>
      <header>
        <div role="status">{status}</div>
        {action}
      </header>
      <section aria-label="Tablero">
        {board.map((cell, i) => (
          <button
            key={i}
            aria-label={`Casilla ${i + 1} ${symbols[cell] || "vacía"}`}
            disabled={blocked || finished || waiting || !!cell}
            className={[s.cell, s[symbols[cell]], line?.includes(i) && s.win]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onPlay(i)}
          >
            {!!cell && <span />}
          </button>
        ))}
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
