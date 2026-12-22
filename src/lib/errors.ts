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

/**
 * Errores de inicio de sesión / cuentas (Supabase Auth) en español. No se
 * muestra el texto original (en inglés y a veces demasiado revelador).
 */
const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: "Usuario o contraseña incorrectos",
  email_not_confirmed: "Tienes que confirmar tu correo antes de entrar",
  user_already_exists: "Ya existe una cuenta con ese correo. Prueba a iniciar sesión",
  email_exists: "Ya existe una cuenta con ese correo. Prueba a iniciar sesión",
  weak_password: "La contraseña es demasiado débil: usa al menos 8 caracteres",
  same_password: "La nueva contraseña debe ser distinta de la anterior",
  // Límite de correos de TODO el proyecto (no de este usuario): esperar unos
  // minutos no suele bastar y el club puede tener que revisar el servidor SMTP.
  over_email_send_rate_limit:
    "Ahora mismo no podemos enviar el correo. Prueba dentro de una hora o avisa al club",
  // Sin SMTP propio, Supabase solo envía a los miembros del equipo del proyecto.
  email_address_not_authorized: "No podemos enviar correos a esa dirección. Avisa al club",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos y vuelve a probar",
  session_not_found: "La sesión ha caducado. Vuelve a abrir el enlace o inicia sesión",
  validation_failed: "Revisa los datos introducidos",
};

export function authMessage(err: unknown, fallback = "No se pudo completar la operación"): string {
  console.error(err);
  const code = (err as { code?: string } | null)?.code;
  return (code && AUTH_MESSAGES[code]) || fallback;
}
