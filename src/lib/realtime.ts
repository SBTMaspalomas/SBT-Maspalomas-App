// Utilidades para las suscripciones en tiempo real de Supabase.

/**
 * Nombre único para un canal de tiempo real.
 *
 * `supabase.channel(nombre)` devuelve el canal EXISTENTE si ya hay uno con ese
 * nombre, y `supabase.removeChannel` es asíncrono. Si un efecto de React se
 * desmonta y se vuelve a montar con el mismo nombre (cambio de canal, recarga de
 * datos, StrictMode…), se reutilizaría el canal viejo, que aún se está uniendo o
 * ya se está cerrando: o bien `.on()` lanza «cannot add postgres_changes callbacks
 * after subscribe()», o bien el cierre pendiente elimina la suscripción nueva y
 * dejan de llegar eventos. Con un sufijo único cada suscripción es independiente.
 */
export function uniqueChannelName(base: string): string {
  return `${base}-${Math.random().toString(36).slice(2, 10)}`;
}
