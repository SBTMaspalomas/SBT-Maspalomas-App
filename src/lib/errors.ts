// Mensajes de error para el usuario.
//
// Los detalles técnicos (códigos, nombres de tablas, mensajes en inglés de la
// base de datos) se escriben en la consola del navegador y NO se muestran en
// pantalla. Solo se muestran tal cual los mensajes que la propia base de datos
// lanza a propósito para el usuario (RAISE EXCEPTION en nuestras funciones),
// que están redactados en español.

interface MaybePgError {
  code?: string;
  message?: string;
}

/** Códigos de PostgreSQL que corresponden a mensajes escritos para el usuario. */
const USER_FACING_CODES = new Set([
  "P0001", // RAISE EXCEPTION sin código explícito
  "42501", // RAISE EXCEPTION ... USING ERRCODE = '42501' (permiso denegado con mensaje propio)
]);

/** Devuelve un texto apto para mostrar y registra el detalle en consola. */
export function userMessage(err: unknown, fallback = "No se pudo completar la operación"): string {
  console.error(err);
  const e = (err ?? {}) as MaybePgError;
  if (
    e.code &&
    USER_FACING_CODES.has(e.code) &&
    e.message &&
    // Los mensajes automáticos de RLS empiezan por "new row violates..." / "permission denied".
    !/^(new row|permission denied|row-level security)/i.test(e.message)
  ) {
    return e.message;
  }
  return fallback;
}
