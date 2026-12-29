export type Cell = 0 | 1 | 2;
export type Board = readonly Cell[];
export const empty = (): Board => Array(9).fill(0);
export const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
export function inspect(board: Board, round = 1) {
  const line = lines.find(
    ([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c],
  );
  const filled = board.filter(Boolean).length;
  return {
    line,
    winner: line ? board[line[0]] : (0 as Cell),
    finished: !!line || filled === 9,
    turn: (filled + round - 1) % 2 ? (2 as const) : (1 as const),
  };
}
export function move(board: Board, index: number, round = 1): Board {
  const { turn, finished } = inspect(board, round);
  if (finished || board[index] !== 0) return board;
  return board.map((cell, i) => (i === index ? turn : cell));
}

export const levels = ["Fácil", "Normal", "Difícil"] as const;
export type Level = (typeof levels)[number];
const pick = (moves: number[]) =>
  moves[Math.floor(Math.random() * moves.length)];

// Cache only scores. Each root can still choose among equally good moves.
function optimal(board: Board, round: number) {
  const cache = new Map<string, number>();
  function score(b: Board): number {
    const key = b.join("");
    const saved = cache.get(key);
    if (saved !== undefined) return saved;
    const { winner, finished } = inspect(b, round);
    if (finished) return winner ? -1 - b.filter((c) => !c).length : 0;
    let best = -Infinity;
    b.forEach((c, i) => {
      if (!c) best = Math.max(best, -score(move(b, i, round)));
    });
    cache.set(key, best);
    return best;
  }
  const scores = board.map((cell, i) =>
    cell ? -Infinity : -score(move(board, i, round)),
  );
  const best = Math.max(...scores);
  return pick(scores.flatMap((s, i) => (s === best ? [i] : [])));
}
export function computerMove(
  board: Board,
  level: Level = "Difícil",
  round = 1,
) {
  const { turn, finished } = inspect(board, round);
  if (finished || turn !== 2) return -1;
  const free = board.flatMap((cell, i) => (cell ? [] : [i]));
  const wins = (mark: Cell) =>
    free.filter(
      (i) => inspect(board.map((c, j) => (i === j ? mark : c))).winner === mark,
    );
  const immediate = wins(2);
  if (immediate.length) return pick(immediate);
  if (level === "Difícil") return optimal(board, round);
  const blocks = level === "Normal" ? wins(1) : [];
  return pick(blocks.length ? blocks : free);
}
