import { it, expect } from "vitest";
import { move, inspect, empty, lines, computerMove, type Board } from "./game";
it("locks all eight winning lines", () => {
  for (const line of lines) {
    const board = empty().map((_, i) =>
      line.includes(i) ? (1 as const) : (0 as const),
    );
    expect(inspect(board).winner).toBe(1);
    expect(move(board, board.indexOf(0))).toBe(board);
  }
});
it("rejects occupied cells and recognizes a draw", () => {
  const b = move(empty(), 0);
  expect(move(b, 0)).toBe(b);
  expect(inspect([1, 2, 1, 1, 2, 2, 2, 1, 1])).toMatchObject({
    finished: true,
    winner: 0,
  });
});
it("takes the win before blocking X", () => {
  expect(computerMove([1, 1, 0, 2, 2, 0, 1, 0, 0])).toBe(5);
});
it("never loses against any sequence of X moves", () => {
  function visit(b: Board) {
    if (inspect(b).winner === 1) throw Error("X wins " + b);
    if (inspect(b).finished) return;
    if (inspect(b).turn === 2) return visit(move(b, computerMove(b)));
    b.forEach((v, i) => {
      if (!v) visit(move(b, i));
    });
  }
  visit(empty());
});
