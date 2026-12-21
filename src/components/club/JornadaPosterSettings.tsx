import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImageDown, RotateCcw, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { JornadaPosterPreview } from "@/components/club/JornadaPosterPreview";
import { useJornadaStyle, saveJornadaStyle } from "@/hooks/use-jornada-style";
import { useLogoUrl } from "@/hooks/use-branding";
import { todayLocalISO } from "@/lib/dates";
import { userMessage } from "@/lib/errors";
import {
  DEFAULT_JORNADA_STYLE,
  POSTER_FONTS,
  STYLE_COLOR_KEYS,
  addDaysISO,
  jornadaWindow,
  posterRange,
  shortCategory,
  type JornadaEntry,
  type JornadaPosterStyle,
  type PosterFont,
  type TeamLabelMode,
} from "@/lib/jornada";
import type { PosterData } from "@/lib/jornadaPoster";

const COLOR_LABELS: Record<(typeof STYLE_COLOR_KEYS)[number], string> = {
  accentColor: "Color principal (líneas y nombre del club)",
  headerBg: "Fondo de la cabecera",
  headerText: "Texto de la cabecera",
  dayBg: "Fondo de la fila del día",
  dayText: "Texto de la fila del día",
  rowBg: "Fondo de los partidos",
  rowText: "Texto de los partidos",
  homeRowBg: "Fondo de los partidos en casa",
  homeRowText: "Texto de los partidos en casa",
  borderColor: "Líneas de separación",
};

/** Partidos de ejemplo para la vista previa (no dependen del calendario real). */
function sampleData(style: JornadaPosterStyle): PosterData {
  const { start, end } = jornadaWindow(todayLocalISO());
  const label = (name: string, category: string) =>
    style.teamLabel === "name" ? name : shortCategory(category);
  const entry = (
    id: string,
    day: number,
    time: string,
    team: [string, string],
    rival: string,
    isHome: boolean,
    venue: string,
  ): JornadaEntry => ({
    id,
    teamId: id,
    date: addDaysISO(start, day),
    time,
    teamLabel: label(...team),
    local: isHome ? style.clubName : rival,
    visitante: isHome ? rival : style.clubName,
    isHome,
    venue,
    venueAddress: "",
    cancelled: false,
    scheduleChanged: id === "2",
  });
  const e = [
    entry("1", 2, "20:30", ["Mini A", "MiniBasket"], "Gran Canaria", false, "Pab. Vega San José"),
    entry("2", 5, "12:30", ["Mini B", "MiniBasket"], "Suresanta", false, "Pepe Armas 1"),
    entry("3", 5, "18:00", ["Infantil A", "Infantil"], "Fénix", true, "Pab. El Tablero"),
    entry("4", 5, "20:00", ["Senior", "Senior"], "Valsequillo", true, "Pab. El Tablero"),
  ];
  return {
    days: [
      { date: e[0].date, entries: [e[0]] },
      { date: e[1].date, entries: [e[1], e[2], e[3]] },
    ],
    rangeLabel: posterRange(start, end),
  };
}

/**
 * Editor del estilo del cartel «Partidos de la semana» (solo admin, en
 * «Configuración»). Se guarda en `app_settings.jornada_poster_style` y lo usan
 * admin y entrenador al exportar la próxima jornada.
 */
export function JornadaPosterSettings() {
  const { style, loading } = useJornadaStyle();
  const { logoUrl } = useLogoUrl();
  const [form, setForm] = useState<JornadaPosterStyle>(style);
  const [saving, setSaving] = useState(false);

  useEffect(() => setForm(style), [style]);

  const set = <K extends keyof JornadaPosterStyle>(k: K, v: JornadaPosterStyle[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const preview = useMemo(() => sampleData(form), [form]);

  const save = async () => {
    if (!form.title.trim() || !form.clubName.trim()) {
      toast.error("El título y el nombre del club no pueden quedar vacíos");
      return;
    }
    setSaving(true);
    try {
      await saveJornadaStyle({
        ...form,
        title: form.title.trim(),
        clubName: form.clubName.trim(),
        footerText: form.footerText.trim(),
      });
      toast.success("Estilo del cartel guardado");
    } catch (err) {
      toast.error(userMessage(err, "No se pudo guardar el estilo del cartel"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <ImageDown className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-black uppercase tracking-wider">
          Cartel de la próxima jornada
        </h3>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Estilo de la imagen que el administrador y los entrenadores exportan desde «Próxima
            jornada». La vista previa usa partidos de ejemplo.
          </p>
          <div>
            <Label htmlFor="jp-title">Título</Label>
            <Input
              id="jp-title"
              value={form.title}
              maxLength={80}
              disabled={loading}
              onChange={(e) => set("title", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="jp-club">Nombre del club en los partidos</Label>
            <Input
              id="jp-club"
              value={form.clubName}
              maxLength={80}
              disabled={loading}
              onChange={(e) => set("clubName", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="jp-footer">Pie de imagen (opcional)</Label>
            <Input
              id="jp-footer"
              value={form.footerText}
              maxLength={80}
              disabled={loading}
              placeholder="Ej: ¡Vamos SBT! · @sbtmaspalomas"
              onChange={(e) => set("footerText", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="jp-font">Tipografía</Label>
              <select
                id="jp-font"
                value={form.fontFamily}
                disabled={loading}
                onChange={(e) => set("fontFamily", e.target.value as PosterFont)}
                className="w-full rounded border border-border bg-background p-2 text-sm"
              >
                {POSTER_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="jp-label">Columna de equipo</Label>
              <select
                id="jp-label"
                value={form.teamLabel}
                disabled={loading}
                onChange={(e) => set("teamLabel", e.target.value as TeamLabelMode)}
                className="w-full rounded border border-border bg-background p-2 text-sm"
              >
                <option value="category">Categoría (p. ej. INFANTIL)</option>
                <option value="name">Nombre del equipo (p. ej. INFANTIL A)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {STYLE_COLOR_KEYS.map((k) => (
              <label key={k} className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  value={form[k]}
                  disabled={loading}
                  onChange={(e) => set(k, e.target.value.toUpperCase())}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded border border-border bg-background"
                  aria-label={COLOR_LABELS[k]}
                />
                {COLOR_LABELS[k]}
              </label>
            ))}
          </div>

          <div className="space-y-2">
            {(
              [
                ["showLogo", "Mostrar el logo del club"],
                ["highlightHome", "Resaltar los partidos en casa"],
                ["showVenue", "Mostrar el pabellón"],
                ["markChanges", "Marcar los cambios de horario recientes"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-center justify-between gap-2 text-sm">
                {label}
                <Switch checked={form[k]} disabled={loading} onCheckedChange={(v) => set(k, v)} />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={saving || loading}>
              <Save className="mr-1 h-4 w-4" />
              {saving ? "Guardando…" : "Guardar estilo"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setForm(DEFAULT_JORNADA_STYLE)}
              disabled={saving || loading}
            >
              <RotateCcw className="mr-1 h-4 w-4" />
              Valores por defecto
            </Button>
          </div>
        </div>
        <div>
          <JornadaPosterPreview data={preview} style={form} logoUrl={logoUrl} />
        </div>
      </div>
    </Card>
  );
}
