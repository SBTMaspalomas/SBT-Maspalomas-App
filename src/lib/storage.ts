import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// -----------------------------------------------------------------------------
// Acceso a ficheros del bucket privado `player-docs`.
//
// El bucket dejó de ser público (guarda documentación sensible: ficha
// federativa, DNI/NIE/pasaporte, foto de carnet, comprobantes de pago…). Ya no
// se puede acceder por URL pública permanente: cada lectura genera una URL
// firmada de corta duración, y el firmante debe pasar las políticas SELECT de
// Storage (carpeta propia, jugador de su familia, recibo propio, o admin).
//
// Las columnas de la BD siguen guardando el valor histórico (una URL pública
// completa) o, en registros nuevos, una ruta; `playerDocPath` normaliza ambos
// casos extrayendo la ruta del objeto dentro del bucket.
// -----------------------------------------------------------------------------

const BUCKET = "player-docs";
const SIGNED_TTL_SECONDS = 60 * 60; // 1 hora

/** Extrae la ruta del objeto dentro de `player-docs` a partir de un valor
 * guardado, que puede ser una URL pública/firmada completa (heredada) o ya una
 * ruta desnuda. */
export function playerDocPath(stored: string): string {
  for (const marker of [`/object/public/${BUCKET}/`, `/object/sign/${BUCKET}/`, `/${BUCKET}/`]) {
    const i = stored.indexOf(marker);
    if (i >= 0) {
      return decodeURIComponent(stored.slice(i + marker.length).split("?")[0]);
    }
  }
  return stored.replace(/^\/+/, "");
}

/** Genera una URL firmada de corta duración para un valor guardado. Devuelve
 * `null` si no hay valor o si el usuario no tiene permiso de lectura. */
export async function signPlayerDoc(stored: string | null | undefined): Promise<string | null> {
  if (!stored) return null;
  // Firmas antiguas guardadas como imagen incrustada (data URL): se muestran tal cual.
  if (stored.startsWith("data:")) return stored;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(playerDocPath(stored), SIGNED_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** Tamaño máximo por fichero (coincide con el límite del bucket, ver M4). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Tipos admitidos en `player-docs` (coincide con el límite del bucket, ver M4). */
export const ALLOWED_DOC_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
];

/** Comprueba tamaño y tipo antes de subir. Devuelve un mensaje de error o null. */
export function checkUploadFile(file: Blob, allowed: string[] = ALLOWED_DOC_TYPES): string | null {
  if (file.size > MAX_UPLOAD_BYTES) return "El archivo supera el tamaño máximo de 10 MB";
  if (file.type && !allowed.includes(file.type)) return "Formato de archivo no admitido";
  return null;
}

/** Nombre de fichero seguro (sin espacios, acentos ni símbolos). */
export function safeFileName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .slice(-80);
}

/**
 * Sube un fichero a la carpeta propia del usuario en `player-docs`
 * (`<uid>/<carpeta>/<marca de tiempo>_<nombre>`) y devuelve la RUTA, que es lo
 * que se guarda en la base de datos. Las políticas de Storage solo permiten
 * escribir en la carpeta propia.
 */
export async function uploadOwnDoc(
  userId: string,
  folder: string,
  file: Blob,
  fileName: string,
): Promise<string> {
  const problem = checkUploadFile(file);
  if (problem) throw new Error(problem);
  const path = `${userId}/${folder}/${Date.now()}_${safeFileName(fileName)}`;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) throw error;
  return data.path;
}

/** Convierte una imagen en data URL (p. ej. la firma dibujada) en un fichero PNG. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/** Hook que resuelve un único valor guardado a una URL firmada. */
export function useSignedPlayerDoc(stored: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (stored) {
      signPlayerDoc(stored).then((u) => {
        if (active) setUrl(u);
      });
    }
    return () => {
      active = false;
    };
  }, [stored]);
  return url;
}

/** Hook que resuelve una lista de valores guardados a un `Map<valor, urlFirmada>`.
 * Útil para listas: solo firma los valores presentes y sin duplicados. */
export function useSignedPlayerDocs(values: (string | null | undefined)[]): Map<string, string> {
  const [map, setMap] = useState<Map<string, string>>(new Map());
  const key = values.filter(Boolean).join("|");
  useEffect(() => {
    let active = true;
    const uniq = Array.from(new Set(values.filter((v): v is string => !!v)));
    if (uniq.length === 0) {
      setMap(new Map());
      return;
    }
    Promise.all(uniq.map(async (v) => [v, await signPlayerDoc(v)] as const)).then((pairs) => {
      if (!active) return;
      const next = new Map<string, string>();
      for (const [k, u] of pairs) if (u) next.set(k, u);
      setMap(next);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}
