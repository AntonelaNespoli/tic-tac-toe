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
export function inspect(board: Board) {
  const line = lines.find(
    ([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c],
  );
  const filled = board.filter(Boolean).length;
  return {
    line,
    winner: line ? board[line[0]] : (0 as Cell),
    finished: !!line || filled === 9,
    turn: filled % 2 ? (2 as const) : (1 as const),
  };
}
export function move(board: Board, index: number): Board {
  const { turn, finished } = inspect(board);
  if (finished || board[index] !== 0) return board;
  return board.map((cell, i) => (i === index ? turn : cell));
}

// Negamax scores a win from the current player's perspective.
// More empty squares mean a faster victory.
function search(board: Board): [number, number] {
  const { winner, finished } = inspect(board);
  if (finished) return [winner ? -1 - board.filter((c) => !c).length : 0, -1];
  let best = -Infinity,
    choice = -1;
  for (const i of [4, 0, 2, 6, 8, 1, 3, 5, 7]) {
    if (board[i]) continue;
    const score = -search(move(board, i))[0];
    if (score > best) {
      best = score;
      choice = i;
    }
  }
  return [best, choice];
}
export const computerMove = (board: Board) => search(board)[1];
