import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast, Toaster } from "sonner";
import { authMessage } from "@/lib/errors";

// La dirección con la que se abrió la página, capturada al cargar el módulo:
// Supabase la limpia en cuanto procesa el enlace del correo.
const OPENED_FROM_RECOVERY_LINK =
  typeof window !== "undefined" &&
  /type=recovery|[?&]code=/.test(window.location.hash + window.location.search);

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Nueva contraseña · SBT Maspalomas" }] }),
  component: ResetPage,
});

/**
 * Página a la que lleva el enlace de «He olvidado mi contraseña». Solo deja
 * cambiar la contraseña si se llega desde ese enlace (evento PASSWORD_RECOVERY
 * de Supabase); si alguien entra escribiendo la dirección, se le explica cómo
 * pedir el enlace. Así nadie con una sesión abierta ajena puede cambiar la
 * contraseña desde aquí sin pasar por el correo.
 */
function ResetPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<"checking" | "ok" | "invalid">("checking");

  useEffect(() => {
    let settled = false;
    const settle = (s: "ok" | "invalid") => {
      if (!settled) {
        settled = true;
        setState(s);
      }
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") settle("ok");
    });
    if (!OPENED_FROM_RECOVERY_LINK) {
      settle("invalid");
    } else {
      // Si Supabase ya procesó el enlace antes de montar la página, la sesión
      // de recuperación ya existe.
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) settle("ok");
      });
    }
    const timer = window.setTimeout(() => settle("invalid"), 6000);
    return () => {
      sub.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return toast.error("Las contraseñas no coinciden");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return toast.error(authMessage(error, "No se pudo guardar la contraseña"));
    toast.success("Contraseña actualizada");
    navigate({ to: "/" });
  };

  if (state !== "ok") {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 text-center">
          {state === "checking" ? (
            <p className="text-sm text-muted-foreground">Comprobando el enlace…</p>
          ) : (
            <>
              <h1 className="text-xl font-black">Enlace no válido</h1>
              <p className="text-sm text-muted-foreground">
                Para cambiar la contraseña abre el enlace que te hemos enviado por correo. Si ha
                caducado, pide otro desde «¿Olvidaste tu contraseña?».
              </p>
              <Button className="w-full" onClick={() => navigate({ to: "/auth" })}>
                Ir a iniciar sesión
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <Toaster theme="dark" position="top-center" />
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5"
      >
        <h1 className="text-xl font-black">Nueva contraseña</h1>
        <div className="space-y-2">
          <Label htmlFor="np">Contraseña</Label>
          <Input
            id="np"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="np2">Repite la contraseña</Label>
          <Input
            id="np2"
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          Guardar
        </Button>
      </form>
    </div>
  );
}
