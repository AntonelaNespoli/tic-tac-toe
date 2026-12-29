import { useEffect, useState, useReducer } from "react";
import { levels, inspect, empty, move, computerMove, type Level } from "./game";
import { Match, tally, type MatchState } from "./Match";
import { Dialog } from "./Dialog";
import s from "./Game.module.scss";
type State = MatchState & { round: number };
function restore(key: string): State {
  const saved = sessionStorage.getItem(key);
  return saved
    ? JSON.parse(saved)
    : { board: empty(), scores: [0, 0], round: 1 };
}
function reduce(state: State, action: number | "restart" | "clear"): State {
  if (action === "clear") return { ...state, scores: [0, 0] };
  if (action === "restart")
    return {
      ...state,
      board: empty(),
      round: state.round + Number(inspect(state.board).finished),
    };
  const board = move(state.board, action, state.round);
  if (board === state.board) return state;
  return { ...state, board, scores: tally(state.scores, board) };
}
export function Local({ computer }: { computer: boolean }) {
  const [level, setLevel] = useState<Level>(
    () =>
      levels.find((l) => l === sessionStorage.getItem("tt:level")) ?? "Normal",
  );
  return (
    <Round
      key={level}
      level={computer ? level : undefined}
      change={(l) => {
        sessionStorage.setItem("tt:level", l);
        setLevel(l);
      }}
    />
  );
}
function Round({
  level,
  change,
}: {
  level?: Level;
  change: (level: Level) => void;
}) {
  const key = "tt:game:" + (level ?? "local");
  const [state, dispatch] = useReducer(reduce, key, restore);
  const [dialog, setDialog] = useState<Level | "clear">();
  const { board, round } = state;
  const { finished, turn } = inspect(board, round);
  useEffect(
    () => sessionStorage.setItem(key, JSON.stringify(state)),
    [key, state],
  );
  useEffect(() => {
    if (level && !dialog && !finished && turn === 2) {
      const timer = setTimeout(
        () => dispatch(computerMove(board, level, round)),
        380,
      );
      return () => clearTimeout(timer);
    }
  }, [level, dialog, finished, turn, board, round]);
  return (
    <>
      {level && (
        <div className={s.levels} role="group" aria-label="Dificultad">
          {levels.map((l) => (
            <button
              key={l}
              aria-pressed={l === level}
              disabled={l === level}
              className={l === level ? s.active : ""}
              onClick={() =>
                !finished && board.some(Boolean) ? setDialog(l) : change(l)
              }
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <Match
        {...state}
        player={level ? 1 : 0}
        computer={!!level}
        onPlay={dispatch}
        action={
          <button onClick={() => dispatch("restart")}>
            {finished ? "Otra ronda" : "↻ Reiniciar"}
          </button>
        }
        tools={
          <button onClick={() => setDialog("clear")}>Borrar marcador</button>
        }
      />
      {dialog === "clear" ? (
        <Dialog
          title="¿Borrar los puntos?"
          confirm="Borrar"
          cancel="Cancelar"
          onCancel={() => setDialog(undefined)}
          onConfirm={() => {
            dispatch("clear");
            setDialog(undefined);
          }}
        >
          Se reinicia solo este marcador. El tablero se conserva.
        </Dialog>
      ) : (
        dialog && (
          <Dialog
            title="¿Cambiar dificultad?"
            confirm="Cambiar"
            cancel="Seguir"
            onCancel={() => setDialog(undefined)}
            onConfirm={() => change(dialog)}
          >
            Tu partida queda guardada. Podés retomarla al volver a este nivel.
          </Dialog>
        )
      )}
    </>
  );
}
