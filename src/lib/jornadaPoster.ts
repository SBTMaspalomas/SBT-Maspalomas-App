// Dibujo del cartel «Partidos de la semana» (imagen PNG) con Canvas 2D.
// Solo navegador. Los datos y el estilo vienen de `src/lib/jornada.ts`.

import {
  longDate,
  weekdayName,
  type JornadaDay,
  type JornadaEntry,
  type JornadaPosterStyle,
} from "./jornada";

const W = 1080;
const PAD = 28;
const HEADER_H = 230;
const ACCENT_LINE = 8;
const DAY_H = 66;
const ROW_H = 62;
const FOOTER_H = 56;
const EMPTY_H = 120;

// Columnas de las filas de partido (anchos en px; el enfrentamiento ocupa el resto).
const COL_TIME = 120;
const COL_TEAM = 200;
const COL_VENUE = 270;

export interface PosterData {
  days: JornadaDay[];
  /** Subtítulo con el rango de fechas, p. ej. «21 – 27 / DIC / 2026». */
  rangeLabel: string;
}

function font(style: JornadaPosterStyle, size: number, bold: boolean): string {
  return `${bold ? "bold " : ""}${size}px "${style.fontFamily}", Arial, sans-serif`;
}

/**
 * Ajusta `text` al ancho `maxW`: reduce el tamaño de letra hasta `minSize` y, si
 * aún no cabe, recorta con «…». Deja `ctx.font` aplicado y devuelve el texto final.
 */
function fitText(
  ctx: CanvasRenderingContext2D,
  style: JornadaPosterStyle,
  text: string,
  maxW: number,
  size: number,
  bold: boolean,
  minSize = Math.round(size * 0.7),
): string {
  let s = size;
  ctx.font = font(style, s, bold);
  while (s > minSize && ctx.measureText(text).width > maxW) {
    s -= 1;
    ctx.font = font(style, s, bold);
  }
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Carga una imagen con CORS; si falla (o tarda más de 5 s) devuelve null. */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function hLine(ctx: CanvasRenderingContext2D, y: number, color: string, width = 2) {
  ctx.fillStyle = color;
  ctx.fillRect(0, y - width / 2, W, width);
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  style: JornadaPosterStyle,
  rangeLabel: string,
  logo: HTMLImageElement | null,
) {
  ctx.fillStyle = style.headerBg;
  ctx.fillRect(0, 0, W, HEADER_H);

  let textLeft = PAD;
  if (logo) {
    const box = HEADER_H - 2 * PAD;
    const ratio = Math.min(box / logo.naturalWidth, box / logo.naturalHeight);
    const lw = logo.naturalWidth * ratio;
    const lh = logo.naturalHeight * ratio;
    ctx.drawImage(logo, PAD + (box - lw) / 2, PAD + (box - lh) / 2, lw, lh);
    textLeft = PAD + box + PAD;
  }

  const centerX = (textLeft + W - PAD) / 2;
  const maxW = W - PAD - textLeft;
  ctx.fillStyle = style.headerText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fitText(ctx, style, style.title, maxW, 72, true, 36), centerX, HEADER_H * 0.38);
  ctx.fillText(fitText(ctx, style, rangeLabel, maxW, 50, true, 28), centerX, HEADER_H * 0.74);

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(0, HEADER_H, W, ACCENT_LINE);
}

function drawDayRow(
  ctx: CanvasRenderingContext2D,
  style: JornadaPosterStyle,
  y: number,
  date: string,
) {
  ctx.fillStyle = style.dayBg;
  ctx.fillRect(0, y, W, DAY_H);
  ctx.fillStyle = style.dayText;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(fitText(ctx, style, weekdayName(date), 300, 40, true), PAD, y + DAY_H / 2);
  ctx.textAlign = "center";
  ctx.fillText(fitText(ctx, style, longDate(date), 560, 36, true), W / 2 + 60, y + DAY_H / 2);
  hLine(ctx, y + DAY_H, style.borderColor);
}

/** Enfrentamiento «Local - Visitante» centrado, con el nombre del club resaltado. */
function drawVersus(
  ctx: CanvasRenderingContext2D,
  style: JornadaPosterStyle,
  e: JornadaEntry,
  centerX: number,
  maxW: number,
  y: number,
  textColor: string,
  clubColor: string,
) {
  const sep = " - ";
  const full = `${e.local}${sep}${e.visitante}`;
  // Se calcula el tamaño que cabe para la línea completa y se pinta por partes.
  const fitted = fitText(ctx, style, full, maxW, 30, true, 20);
  const xStart = centerX - ctx.measureText(fitted).width / 2;
  ctx.textAlign = "left";
  if (fitted !== full) {
    // No cabe ni reducido: se pinta recortado en un solo color.
    ctx.fillStyle = textColor;
    ctx.fillText(fitted, xStart, y);
    return;
  }
  const segments: [string, string][] = [
    [e.local, e.isHome ? clubColor : textColor],
    [sep, textColor],
    [e.visitante, e.isHome ? textColor : clubColor],
  ];
  let x = xStart;
  for (const [text, color] of segments) {
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    x += ctx.measureText(text).width;
  }
}

function drawMatchRow(
  ctx: CanvasRenderingContext2D,
  style: JornadaPosterStyle,
  y: number,
  e: JornadaEntry,
) {
  const highlighted = style.highlightHome && e.isHome;
  const bg = highlighted ? style.homeRowBg : style.rowBg;
  const text = highlighted ? style.homeRowText : style.rowText;
  const club = highlighted ? style.homeRowText : style.accentColor;
  const mid = y + ROW_H / 2;

  ctx.fillStyle = bg;
  ctx.fillRect(0, y, W, ROW_H);
  ctx.textBaseline = "middle";

  // Hora (con «CAMBIO HORARIO» debajo si cambió hace poco)
  ctx.fillStyle = text;
  ctx.textAlign = "left";
  const marked = style.markChanges && e.scheduleChanged && !e.cancelled;
  ctx.fillText(
    fitText(ctx, style, e.time || "--:--", COL_TIME - 16, 30, true),
    PAD,
    marked ? mid - 9 : mid,
  );
  if (marked) {
    ctx.fillStyle = club;
    ctx.fillText(fitText(ctx, style, "CAMBIO HORARIO", COL_TIME - 16, 13, true, 9), PAD, mid + 17);
    ctx.fillStyle = text;
  }

  // Equipo del club (categoría o nombre)
  let x = PAD + COL_TIME;
  ctx.fillText(fitText(ctx, style, e.teamLabel.toUpperCase(), COL_TEAM - 16, 26, true), x, mid);
  x += COL_TEAM;

  // Enfrentamiento
  const venueW = style.showVenue ? COL_VENUE : 0;
  const versusW = W - PAD - x - venueW;
  drawVersus(ctx, style, e, x + versusW / 2, versusW - 16, mid, text, club);

  // Pabellón
  if (style.showVenue) {
    ctx.fillStyle = text;
    ctx.textAlign = "left";
    const venue = e.cancelled ? "SUSPENDIDO" : e.venue ? `- ${e.venue}` : "";
    ctx.fillText(
      fitText(ctx, style, venue, COL_VENUE - 8, 24, !!e.cancelled),
      W - PAD - COL_VENUE,
      mid,
    );
  }

  hLine(ctx, y + ROW_H, style.borderColor, 1);
}

/** Alto total del cartel para unos datos y un estilo dados. */
function posterHeight(style: JornadaPosterStyle, days: JornadaDay[]): number {
  const rows = days.reduce((n, d) => n + d.entries.length, 0);
  const body = days.length === 0 ? EMPTY_H : days.length * DAY_H + rows * ROW_H;
  return HEADER_H + ACCENT_LINE + body + ACCENT_LINE + (style.footerText ? FOOTER_H : 0);
}

/**
 * Genera el cartel en un `<canvas>` de 1080 px de ancho (formato redes sociales).
 * Si el logo no se puede cargar con CORS se dibuja sin él.
 */
export async function renderJornadaPoster(
  data: PosterData,
  style: JornadaPosterStyle,
  logoUrl: string | null,
): Promise<HTMLCanvasElement> {
  const logo = style.showLogo && logoUrl ? await loadImage(logoUrl) : null;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = posterHeight(style, data.days);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  ctx.fillStyle = style.rowBg;
  ctx.fillRect(0, 0, W, canvas.height);
  drawHeader(ctx, style, data.rangeLabel, logo);

  let y = HEADER_H + ACCENT_LINE;
  if (data.days.length === 0) {
    ctx.fillStyle = style.rowText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      fitText(ctx, style, "Sin partidos programados", W - 2 * PAD, 36, true),
      W / 2,
      y + EMPTY_H / 2,
    );
    y += EMPTY_H;
  }
  for (const day of data.days) {
    drawDayRow(ctx, style, y, day.date);
    y += DAY_H;
    for (const e of day.entries) {
      drawMatchRow(ctx, style, y, e);
      y += ROW_H;
    }
  }

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(0, y, W, ACCENT_LINE);
  y += ACCENT_LINE;

  if (style.footerText) {
    ctx.fillStyle = style.headerBg;
    ctx.fillRect(0, y, W, FOOTER_H);
    ctx.fillStyle = style.headerText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      fitText(ctx, style, style.footerText, W - 2 * PAD, 26, true),
      W / 2,
      y + FOOTER_H / 2,
    );
  }
  return canvas;
}

/** Convierte el lienzo en PNG. */
export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("No se pudo generar la imagen"))),
      "image/png",
    );
  });
}
