import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_JORNADA_STYLE,
  JORNADA_STYLE_KEY,
  parseJornadaStyle,
  type JornadaPosterStyle,
} from "@/lib/jornada";

// Estilo del cartel «Partidos de la semana». Se guarda como JSON en
// `app_settings` (clave `jornada_poster_style`): lo lee cualquier autenticado
// (admin y entrenador lo usan al exportar) y solo el admin lo escribe (RLS
// `app_settings_admin_write`).

const STYLE_UPDATED_EVENT = "jornada-style-updated";

export function useJornadaStyle() {
  const [style, setStyle] = useState<JornadaPosterStyle>(DEFAULT_JORNADA_STYLE);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", JORNADA_STYLE_KEY)
      .maybeSingle();
    if (error) console.error("useJornadaStyle", error);
    setStyle(parseJornadaStyle(data?.value));
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Refresco en vivo cuando el admin guarda el estilo desde «Configuración».
  useEffect(() => {
    const onUpdate = (e: Event) => {
      const next = (e as CustomEvent<JornadaPosterStyle>).detail;
      if (next) setStyle(next);
    };
    window.addEventListener(STYLE_UPDATED_EVENT, onUpdate as EventListener);
    return () => window.removeEventListener(STYLE_UPDATED_EVENT, onUpdate as EventListener);
  }, []);

  return { style, loading, reload };
}

/** Guarda el estilo (solo administrador; lo impone la RLS) y avisa a la app. */
export async function saveJornadaStyle(style: JornadaPosterStyle) {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key: JORNADA_STYLE_KEY, value: JSON.stringify(style) }, { onConflict: "key" });
  if (error) throw error;
  window.dispatchEvent(new CustomEvent(STYLE_UPDATED_EVENT, { detail: style }));
}
