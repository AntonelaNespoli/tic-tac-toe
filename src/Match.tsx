import { useEffect, useReducer, type ReactNode } from "react";
import { empty, move, inspect, computerMove, type Board } from "./game";
import s from "./Game.module.scss";
export type MatchState = { board: Board; scores: number[] };
export const initial = { board: empty(), scores: [0, 0] };
export function tally(scores: number[], board: Board) {
  const { winner } = inspect(board);
  return scores.map((score, i) => score + Number(i + 1 === winner));
}
const symbols = ["", "X", "O"];
type Props = MatchState & {
  player: number;
  computer?: boolean;
  blocked?: boolean;
  action: ReactNode;
  onPlay: (i: number) => void;
};
export function Match({
  board,
  scores,
  player,
  computer,
  blocked,
  onPlay,
  action,
}: Props) {
  const { winner, turn, line, finished } = inspect(board);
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
    </>
  );
}
function reduce(state: MatchState, index: number) {
  if (index === -1) return { ...state, board: empty() };
  const board = move(state.board, index);
  if (board === state.board) return state;
  return { board, scores: tally(state.scores, board) };
}
export function Local({ computer }: { computer: boolean }) {
  const [state, play] = useReducer(reduce, initial);
  const { finished, turn } = inspect(state.board);
  useEffect(() => {
    if (computer && !finished && turn === 2) {
      const timer = setTimeout(() => play(computerMove(state.board)), 400);
      return () => clearTimeout(timer);
    }
  }, [computer, state, turn, finished]);
  return (
    <>
      <Match
        {...state}
        player={computer ? 1 : 0}
        computer={computer}
        onPlay={play}
        action={
          <button onClick={() => play(-1)}>
            {finished ? "Otra ronda" : "↻ Reiniciar"}
          </button>
        }
      />
      <small>
        {computer
          ? "Jugás con X · La computadora usa Minimax"
          : "Dos personas en el mismo dispositivo"}
      </small>
    </>
  );
}
