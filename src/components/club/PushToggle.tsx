import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, BellOff, Smartphone } from "lucide-react";
import { disablePush, enablePush, getPushStatus, type PushStatus } from "@/lib/push";
import { Button } from "@/components/ui/button";

/**
 * Tarjeta «Avisos en este móvil» (familias, jugadores senior y entrenadores):
 * activa o desactiva las notificaciones push de cambios de horario en este
 * dispositivo. No se muestra si el club aún no ha configurado las claves.
 */
export function PushToggle() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getPushStatus()
      .then((s) => {
        if (active) setStatus(s);
      })
      .catch((e) => {
        console.error("PushToggle", e);
        if (active) setStatus("unsupported");
      });
    return () => {
      active = false;
    };
  }, []);

  if (status === null || status === "unconfigured") return null;

  const toggle = async () => {
    setBusy(true);
    try {
      if (status === "on") {
        await disablePush();
        setStatus("off");
        toast.success("Avisos desactivados en este móvil");
      } else {
        await enablePush();
        setStatus("on");
        toast.success("Avisos activados: te avisaremos si cambia un horario");
      }
    } catch (e) {
      console.error("PushToggle", e);
      toast.error(e instanceof Error ? e.message : "No se pudieron cambiar los avisos");
      setStatus(await getPushStatus().catch(() => "unsupported" as const));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-start gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
        {status === "on" ? <Bell className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Avisos en este móvil</div>
        <p className="text-xs text-muted-foreground">
          {status === "on" &&
            "Activados. Recibirás una notificación cuando cambie el día, la hora o el pabellón de un partido."}
          {status === "off" &&
            "Recibe una notificación cuando cambie el día, la hora o el pabellón de un partido."}
          {status === "denied" &&
            "Has bloqueado las notificaciones de esta web. Permítelas en los ajustes del navegador para activarlas."}
          {status === "needs-install" &&
            "En iPhone: pulsa Compartir → «Añadir a pantalla de inicio», abre la app desde ese icono y vuelve aquí para activar los avisos."}
          {status === "unsupported" &&
            "Este navegador no permite notificaciones. Prueba con Chrome, Edge, Firefox o Safari actualizados."}
        </p>
      </div>
      {(status === "on" || status === "off") && (
        <Button
          variant={status === "on" ? "outline" : "default"}
          size="sm"
          onClick={toggle}
          disabled={busy}
        >
          {status === "on" ? (
            <>
              <BellOff className="mr-1 h-4 w-4" /> Desactivar
            </>
          ) : (
            <>
              <Bell className="mr-1 h-4 w-4" /> Activar avisos
            </>
          )}
        </Button>
      )}
    </div>
  );
}
