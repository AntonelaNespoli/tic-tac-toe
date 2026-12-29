import { createRoot } from "react-dom/client";
import { useState } from "react";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import { Local } from "./Match";
import s from "./Game.module.scss";
function App() {
  const [mode, setMode] = useState(0);
  return (
    <main className={s.game}>
      <h1>
        <b>×</b> Tic Tac Toe <i>○</i>
      </h1>
      <nav aria-label="Modo de juego">
        {["Computadora", "Local"].map((name, i) => (
          <button
            key={name}
            aria-pressed={mode === i}
            disabled={mode === i}
            className={mode === i ? s.active : ""}
            onClick={() => setMode(i)}
          >
            {name}
          </button>
        ))}
      </nav>
      <Local key={mode} computer={!mode} />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
