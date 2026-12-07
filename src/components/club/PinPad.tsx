import { useEffect, useRef, useState } from "react";

/** Cuatro casillas para introducir un PIN numérico. Llama a `onComplete`
 * cuando están todas rellenas y se vacía sola si cambia `resetKey`. */
export function PinPad({
  onComplete,
  resetKey,
  autoFocus = true,
  disabled = false,
  label = "PIN",
}: {
  onComplete: (pin: string) => void;
  resetKey?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  useEffect(() => {
    setDigits(["", "", "", ""]);
    if (autoFocus) refs[0].current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const change = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < 3) refs[index + 1].current?.focus();
    if (next.every((d) => d !== "")) onComplete(next.join(""));
  };

  const keyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) refs[index - 1].current?.focus();
  };

  return (
    <div className="flex justify-center gap-3" role="group" aria-label={label}>
      {[0, 1, 2, 3].map((i) => (
        <input
          key={i}
          ref={refs[i]}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={1}
          disabled={disabled}
          aria-label={`${label}: dígito ${i + 1} de 4`}
          value={digits[i]}
          onChange={(e) => change(i, e.target.value)}
          onKeyDown={(e) => keyDown(i, e)}
          className="h-14 w-14 rounded-lg border border-input bg-background text-center text-xl focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        />
      ))}
    </div>
  );
}
