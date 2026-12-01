"use client";
import { useEffect, useRef } from "react";

type Props = {
  length: number;
  value: string[];
  onChange: (digits: string[]) => void;
  invalid?: boolean;
  disabled?: boolean;
  shake?: number; // bump to replay the shake
  describedBy?: string;
};

/**
 * One box per digit. Typing auto-advances, Backspace on an empty box steps back,
 * and a pasted or autofilled code (iOS/Android put the whole code in one box) is spread across all boxes.
 */
export function CodeInput({ length, value, onChange, invalid, disabled, shake = 0, describedBy }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const group = useRef<HTMLDivElement>(null);

  // Replay the shake without remounting the boxes (remounting would drop focus).
  useEffect(() => {
    const el = group.current;
    if (!shake || !el) return;
    el.classList.remove("code-shake");
    void el.offsetWidth;
    el.classList.add("code-shake");
  }, [shake]);

  // After a check finishes (boxes re-enabled), put focus back on the last box so Backspace edits the code.
  useEffect(() => {
    if (!disabled && shake) refs.current[length - 1]?.focus();
  }, [disabled, shake, length]);
  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(length - 1, i))];
    el?.focus();
    el?.select();
  };

  /** Writes digits starting at `start` (or at 0 when a full code arrives) and moves focus after the last one. */
  const fill = (start: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return;
    const from = digits.length >= length ? 0 : start;
    const next = [...value];
    for (let k = 0; k < digits.length && from + k < length; k++) next[from + k] = digits[k];
    onChange(next);
    focus(Math.min(from + digits.length, length - 1));
  };

  const onInput = (i: number, raw: string) => {
    if (raw === "") {
      const next = [...value];
      next[i] = "";
      onChange(next);
      return;
    }
    // A single box may receive "47" when the user types over a filled box: keep the newest digit.
    const digits = raw.replace(/\D/g, "");
    if (value[i] && digits.length === 2) fill(i, digits.slice(-1));
    else fill(i, digits);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !value[i] && i > 0) {
      e.preventDefault();
      const next = [...value];
      next[i - 1] = "";
      onChange(next);
      focus(i - 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    }
  };

  return (
    <div
      ref={group}
      role="group"
      aria-label={`${length}-digit sign-in code`}
      className="flex gap-2 sm:gap-3"
      onAnimationEnd={(e) => e.target === e.currentTarget && e.currentTarget.classList.remove("code-shake")}
    >
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          enterKeyHint={i === length - 1 ? "done" : "next"}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoFocus={i === 0}
          disabled={disabled}
          value={value[i] ?? ""}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          onPaste={(e) => {
            e.preventDefault();
            fill(i, e.clipboardData.getData("text"));
          }}
          className="field code-box"
        />
      ))}
    </div>
  );
}
