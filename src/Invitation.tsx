import { useRef, useState } from "react";
import { invitationText } from "./onlineHelp";
import s from "./Game.module.scss";
export function Invitation({ id }: { id: string }) {
  const [message, setMessage] = useState(() =>
    invitationText(id, location.href),
  );
  const [feedback, setFeedback] = useState("");
  const code = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  async function copy(full: boolean) {
    try {
      await navigator.clipboard.writeText(full ? message : id);
      setFeedback(full ? "Invitación copiada ✓" : "Código copiado ✓");
    } catch {
      if (full) text.current?.closest("details")?.setAttribute("open", "");
      const field = full ? text.current : code.current;
      field?.focus();
      field?.select();
      setFeedback("Copiá el texto seleccionado.");
    }
  }
  return (
    <div className={s.panel}>
      <h2>Esperando rival…</h2>
      <p>Vos sos X. Compartí el código en privado.</p>
      <input
        ref={code}
        aria-label="Código"
        readOnly
        value={id}
        onFocus={(e) => e.target.select()}
      />
      <button onClick={() => copy(false)}>Copiar código</button>
      <details className={s.invitation}>
        <summary>Personalizar invitación</summary>
        <textarea
          aria-label="Mensaje de invitación"
          ref={text}
          rows={7}
          maxLength={600}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setFeedback("");
          }}
        />
        {!message.includes(id) && <p>Incluí el código para poder copiar.</p>}
      </details>
      <button
        className={s.primary}
        disabled={!message.includes(id)}
        onClick={() => copy(true)}
      >
        Copiar invitación
      </button>
      <div role="status">{feedback}</div>
    </div>
  );
}
