import { useEffect, useRef } from "react";

interface Props {
  title: string;
  onDelete: () => void;
  onCancel: () => void;
}

/** Asks before a task is deleted. The keyboard starts on Cancel and stays in the question. */
export function DeleteDialog({ title, onDelete, onCancel }: Props) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);

  useEffect(() => cancelButton.current!.focus(), []);

  // The question can open under the finger, and a phone may count the second tap of a double tap
  // as a single one. So a press this soon can't be an answer to the question.
  const canAnswer = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => (canAnswer.current = true), 500);
    return () => clearTimeout(timer);
  }, []);

  // Escape cancels, and Tab goes between the two buttons, wherever on the page the keyboard is.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
      if (event.key === "Tab") {
        event.preventDefault();
        const other = document.activeElement === cancelButton.current ? deleteButton : cancelButton;
        other.current!.focus();
      }
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [onCancel]);

  return (
    <div className="veil">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <h2 id="ask-title">Delete this task?</h2>
        <p>
          <strong>{title}</strong>
          <br />
          A deleted task can't be brought back.
        </p>
        <div className="row">
          <button type="button" ref={cancelButton} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="danger"
            ref={deleteButton}
            // A slow double click can take longer than the wait, but the browser still counts it as 2.
            onClick={(event) => canAnswer.current && event.detail < 2 && onDelete()}
          >
            Delete task
          </button>
        </div>
      </div>
    </div>
  );
}
