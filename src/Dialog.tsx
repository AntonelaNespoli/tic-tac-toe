import { useEffect, useRef } from "react";
import s from "./Game.module.scss";
type Props = {
  title: string;
  children: string;
  confirm: string;
  onConfirm: () => void;
  cancel?: string;
  onCancel?: () => void;
  disabled?: boolean;
};
export function Dialog({
  title,
  children,
  confirm,
  onConfirm,
  cancel,
  onCancel,
  disabled,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!disabled) (onCancel ?? onConfirm)();
      }}
    >
      <div className={s.logo} aria-hidden>
        <b>×</b> <i>○</i>
      </div>
      <h2>{title}</h2>
      <p>{children}</p>
      <div className={s.actions}>
        {cancel && (
          <button disabled={disabled} onClick={onCancel}>
            {cancel}
          </button>
        )}
        <button className={s.primary} disabled={disabled} onClick={onConfirm}>
          {confirm}
        </button>
      </div>
    </dialog>
  );
}
