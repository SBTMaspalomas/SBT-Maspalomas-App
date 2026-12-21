import { useEffect, useState } from "react";
import type { JornadaPosterStyle } from "@/lib/jornada";
import { renderJornadaPoster, type PosterData } from "@/lib/jornadaPoster";

/**
 * Vista previa del cartel «Partidos de la semana». Redibuja la imagen cada vez
 * que cambian los datos, el estilo o el logo (los objetos deben ir memoizados).
 */
export function JornadaPosterPreview({
  data,
  style,
  logoUrl,
}: {
  data: PosterData;
  style: JornadaPosterStyle;
  logoUrl: string | null;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    renderJornadaPoster(data, style, logoUrl)
      .then((canvas) => {
        if (!active) return;
        setSrc(canvas.toDataURL("image/png"));
        setFailed(false);
      })
      .catch((err) => {
        console.error("JornadaPosterPreview", err);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [data, style, logoUrl]);

  if (failed) {
    return <p className="text-sm text-destructive">No se pudo generar la vista previa.</p>;
  }
  if (!src) return <p className="text-sm text-muted-foreground">Generando vista previa…</p>;
  return (
    <img
      src={src}
      alt="Vista previa del cartel de la próxima jornada"
      className="w-full rounded-lg border border-border"
    />
  );
}
