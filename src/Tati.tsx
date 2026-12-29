import { useLayoutEffect, useEffect, useState, useRef } from "react";
import fallback from "./guide.json";
import s from "./Tati.module.scss";
type Topic = keyof typeof fallback;
const sections = [
  ["🎮", "Cómo jugar", ["play", "share", "again"]],
  ["🧠", "Cómo funciona Minimax", ["levels", "minimax", "cache"]],
  ["💻", "Tecnologías del juego", ["stack", "sync", "tests", "about"]],
  ["🛡️", "Seguridad en línea", ["security", "limits", "outage"]],
] as const;
const questions: Record<Topic, string> = {
  play: "¿Cómo gano?",
  share: "¿Cómo invito a alguien?",
  again: "¿Cómo pido revancha?",
  levels: "¿Qué cambia con la dificultad?",
  minimax: "¿Qué anticipa Minimax?",
  cache: "¿Cómo calcula la mejor jugada?",
  stack: "¿Con qué está hecho?",
  sync: "¿Cómo llegan las jugadas?",
  tests: "¿Cómo se prueba y publica?",
  security: "¿Quién puede jugar?",
  limits: "¿Qué límites hay?",
  outage: "¿Y si falla el servicio?",
  about: "¿Quién sos, Tati?",
};
type Guide = typeof fallback;
function valid(data: unknown): data is Guide {
  return (
    !!data &&
    typeof data === "object" &&
    Object.keys(fallback).every((k) => {
      const v = (data as Record<string, unknown>)[k];
      return typeof v === "string" && v.trim().length > 0 && v.length <= 800;
    })
  );
}
async function loadGuide() {
  const key = `tt:tati:v1:${import.meta.env.DEV ? import.meta.env.VITE_EMULATORS : "prod"}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved?.until > Date.now() && valid(saved.data)) return saved.data;
  } catch {}
  try {
    const data = await (await import("./room")).readGuide();
    if (valid(data)) {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ data, until: Date.now() + 86400000 }),
        );
      } catch {}
      return data;
    }
  } catch {}
  return fallback;
}
export function Tati() {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<number>();
  const [asked, setAsked] = useState<Topic[]>([]);
  const [selection, setSelection] = useState<Topic>();
  const [guide, setGuide] = useState<Guide>(fallback);
  const [typing, setTyping] = useState(false);
  const [modal, setModal] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const loaded = useRef(false);
  function close() {
    setOpen(false);
    requestAnimationFrame(() =>
      launcher.current?.focus({ preventScroll: true }),
    );
  }
  useLayoutEffect(() => {
    if (!open) return;
    const viewport = window.matchMedia("(max-width: 779px)");
    const game = document.querySelector("main")!;
    const sync = () => {
      game.inert = viewport.matches;
      setModal(viewport.matches);
      if (viewport.matches) panel.current?.focus({ preventScroll: true });
    };
    sync();
    viewport.addEventListener("change", sync);
    return () => {
      viewport.removeEventListener("change", sync);
      game.inert = false;
      setModal(false);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    if (!loaded.current) {
      loaded.current = true;
      void loadGuide().then(setGuide);
    }
    panel.current?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        close();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setTyping(false), 380);
    return () => clearTimeout(timer);
  }, [typing]);
  function menu() {
    setSection(undefined);
    setSelection(undefined);
    setTyping(false);
  }
  return (
    <aside className={s.widget} aria-label="Guía de juego">
      {open && (
        <section
          ref={panel}
          tabIndex={-1}
          aria-label="Tati"
          role={modal ? "dialog" : undefined}
          aria-modal={modal || undefined}
          id="guide"
          className={s.panel}
        >
          <img src="./tati.svg" alt="" />
          <div className={s.head}>
            <strong>Tati</strong>
            <button onClick={close} aria-label="Minimizar">
              −
            </button>
          </div>
          <div className={s.content}>
            {section === undefined ? (
              <>
                <p>
                  ¡Hola! Soy Tati 👋
                  <br />
                  ¿Qué querés descubrir?
                </p>
                {sections.map(([icon, title, topics], i) => (
                  <button key={title} onClick={() => setSection(i)}>
                    <span className={s.icon} aria-hidden>
                      {icon}
                    </span>
                    {title}
                    <span>
                      {topics.every((t) => asked.includes(t)) ? "✓" : "›"}
                    </span>
                  </button>
                ))}
              </>
            ) : (
              <>
                <button onClick={menu}>‹　Volver a temas</button>
                {selection ? (
                  <>
                    <div className={s.question}>{questions[selection]}</div>
                    <p aria-live="polite">
                      {typing ? "Escribiendo…" : guide[selection]}
                    </p>
                    {selection === "about" && (
                      <a
                        href="https://github.com/AntonelaNespoli/tic-tac-toe"
                        rel="noreferrer"
                        target="_blank"
                      >
                        Ver repositorio ↗
                      </a>
                    )}
                    <button
                      onClick={() => {
                        setSelection(undefined);
                        setTyping(false);
                      }}
                    >
                      Más preguntas
                    </button>
                  </>
                ) : (
                  <>
                    {sections[section][2].map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          setSelection(t);
                          setTyping(true);
                          if (!asked.includes(t)) setAsked([...asked, t]);
                        }}
                      >
                        {questions[t]}
                        <span>{asked.includes(t) ? "✓" : "›"}</span>
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
            {asked.length > 0 && (
              <button
                className={s.restart}
                onClick={() => {
                  menu();
                  setAsked([]);
                }}
              >
                Reiniciar guía
              </button>
            )}
          </div>
        </section>
      )}
      <button
        className={s.launch}
        aria-label={open ? "Cerrar guía" : "Abrir Tati"}
        tabIndex={modal ? -1 : 0}
        aria-expanded={open}
        ref={launcher}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? (
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M5 5L19 19M19 5L5 19"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <>
            <span>¿Te ayudo?</span>
            <img src="./tati.svg" alt="" />
          </>
        )}
      </button>
    </aside>
  );
}
