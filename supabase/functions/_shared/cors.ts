// Cabeceras CORS comunes de las Edge Functions.
//
// Si la variable ALLOWED_ORIGIN está definida (una o varias URLs separadas por
// comas, p. ej. "https://app.sbtmaspalomas.es"), solo esas webs pueden llamar a
// las funciones desde el navegador. Si no está definida se acepta cualquier
// origen (cada función sigue exigiendo un usuario autenticado y autorizado).

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allow =
    ALLOWED_ORIGINS.length === 0 ? "*" : ALLOWED_ORIGINS.includes(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}
