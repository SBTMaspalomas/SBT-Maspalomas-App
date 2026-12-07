import { useState } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { PinPad } from "./PinPad";

/** Tarjeta para que los adultos responsables cambien su PIN (pide el actual). */
export function ChangePinCard() {
  const auth = useAuth();
  const [step, setStep] = useState<"idle" | "current" | "new" | "repeat">("idle");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStep("idle");
    setCurrent("");
    setNext("");
    setResetKey((k) => k + 1);
  };

  const onComplete = async (pin: string) => {
    if (step === "current") {
      setCurrent(pin);
      setStep("new");
      setResetKey((k) => k + 1);
      return;
    }
    if (step === "new") {
      setNext(pin);
      setStep("repeat");
      setResetKey((k) => k + 1);
      return;
    }
    if (pin !== next) {
      toast.error("Los dos PIN nuevos no coinciden.");
      setStep("new");
      setResetKey((k) => k + 1);
      return;
    }
    setBusy(true);
    try {
      await auth.setAdultPin(next, current);
      toast.success("PIN cambiado.");
      reset();
    } catch (err) {
      console.error(err);
      toast.error("No se pudo cambiar el PIN. Comprueba que el PIN actual es correcto.");
      reset();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-primary" />
        <div className="font-semibold">PIN de adultos</div>
        {step === "idle" ? (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => setStep("current")}
          >
            Cambiar PIN
          </Button>
        ) : (
          <Button size="sm" variant="ghost" className="ml-auto" onClick={reset} disabled={busy}>
            Cancelar
          </Button>
        )}
      </div>
      {step !== "idle" && (
        <div className="mt-4 space-y-3 text-center">
          <p className="text-sm text-muted-foreground">
            {step === "current" && "Introduce tu PIN actual."}
            {step === "new" && "Elige el nuevo PIN de 4 dígitos."}
            {step === "repeat" && "Repite el nuevo PIN."}
          </p>
          <PinPad
            resetKey={resetKey}
            disabled={busy}
            onComplete={onComplete}
            label={step === "current" ? "PIN actual" : "Nuevo PIN"}
          />
        </div>
      )}
    </div>
  );
}
