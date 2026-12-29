import { Tati } from "./Tati";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState, useEffect } from "react";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import { Local } from "./Local";
import s from "./Game.module.scss";
import type { Room } from "./room";
const Online = lazy(() => import("./Online"));
function App() {
  const [mode, setMode] = useState(
    sessionStorage.getItem("tic-tac-toe:room")
      ? 2
      : Number(sessionStorage.getItem("tt:mode") ?? 0),
  );
  useEffect(() => sessionStorage.setItem("tt:mode", String(mode)), [mode]);
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState<Room>();
  return (
    <>
      {" "}
      <main className={s.game}>
        <h1>
          <b>×</b> Tic Tac Toe <i>○</i>
        </h1>
        <nav aria-label="Modo de juego">
          {["Computadora", "Local", "En línea"].map((name, i) => (
            <button
              key={name}
              aria-pressed={mode === i}
              disabled={mode === i || busy || !!room}
              className={mode === i ? s.active : ""}
              onClick={() => setMode(i)}
            >
              {name}
            </button>
          ))}
        </nav>
        {mode === 2 ? (
          <Suspense fallback={<p>Cargando…</p>}>
            <Online onBusy={setBusy} onRoom={setRoom} room={room} />
          </Suspense>
        ) : (
          <Local key={mode} computer={!mode} />
        )}
      </main>
      <Tati />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
