// Notificaciones push al móvil (Web Push) de los cambios de horario.
//
// · El navegador se suscribe con la clave pública VAPID que devuelve la Edge
//   Function `push-notifications` (acción "config"), y la suscripción se guarda
//   con la RPC `register_push_subscription` (tabla `push_subscriptions`).
// · Tras cambiar un horario (editar o reimportar), la app pide a la función que
//   avise (acción "notify"); la función decide a quién y nunca avisa dos veces.
// · En iPhone/iPad solo funciona con la app añadida a la pantalla de inicio
//   (iOS 16.4 o posterior).
// · `public/sw.js` es el service worker: solo muestra las notificaciones.

import { supabase } from "@/integrations/supabase/client";

const SW_URL = "/sw.js";
const FUNCTION = "push-notifications";

export type PushStatus =
  /** Navegador sin Web Push. */
  | "unsupported"
  /** iPhone/iPad sin la app instalada en la pantalla de inicio. */
  | "needs-install"
  /** El club aún no ha configurado las claves de notificación. */
  | "unconfigured"
  /** El usuario bloqueó las notificaciones para esta web. */
  | "denied"
  | "off"
  | "on";

function isIos(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

let publicKeyPromise: Promise<string | null> | null = null;

/** Clave pública VAPID (null si las notificaciones no están configuradas). */
function getPublicKey(): Promise<string | null> {
  if (!publicKeyPromise) {
    publicKeyPromise = supabase.functions
      .invoke<{ publicKey: string | null }>(FUNCTION, { body: { action: "config" } })
      .then(({ data, error }) => {
        if (error) {
          console.error("push: config", error);
          publicKeyPromise = null; // reintentar la próxima vez
          return null;
        }
        return data?.publicKey ?? null;
      });
  }
  return publicKeyPromise;
}

/** Clave VAPID en base64url → bytes, como la pide `pushManager.subscribe`. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const b64 = (value + "=".repeat((4 - (value.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function saveSubscription(sub: PushSubscription): Promise<void> {
  const json = sub.toJSON();
  const { error } = await supabase.rpc("register_push_subscription", {
    _endpoint: json.endpoint ?? sub.endpoint,
    _p256dh: json.keys?.p256dh ?? "",
    _auth: json.keys?.auth ?? "",
    _user_agent: navigator.userAgent,
  });
  if (error) throw error;
}

/**
 * Estado de los avisos en este dispositivo. Si ya hay suscripción, la vuelve a
 * asignar al usuario actual (por si el móvil se usó antes con otra cuenta).
 */
export async function getPushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return isIos() && !isStandalone() ? "needs-install" : "unsupported";
  if (!(await getPublicKey())) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  const sub = await currentSubscription();
  if (!sub || Notification.permission !== "granted") return "off";
  await saveSubscription(sub).catch((e) => console.error("push: re-registro", e));
  return "on";
}

/** Pide permiso, suscribe este dispositivo y lo guarda. Lanza un Error si no se puede. */
export async function enablePush(): Promise<void> {
  const key = await getPublicKey();
  if (!key) throw new Error("Las notificaciones aún no están configuradas en el club.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("No has dado permiso para mostrar notificaciones.");
  const reg = await navigator.serviceWorker.register(SW_URL);
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(key),
    }));
  await saveSubscription(sub);
}

/** Desactiva los avisos en este dispositivo. */
export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  const { error } = await supabase.rpc("unregister_push_subscription", {
    _endpoint: sub.endpoint,
  });
  if (error) console.error("push: baja", error);
  await sub.unsubscribe();
}

/**
 * Al cerrar sesión: este dispositivo deja de recibir los avisos de esa cuenta.
 * Nunca bloquea el cierre de sesión más de 3 segundos ni lanza errores.
 */
export async function releasePushOnSignOut(): Promise<void> {
  if (!pushSupported()) return;
  const work = disablePush().catch((e) => console.error("push: baja al salir", e));
  await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]);
}

/**
 * Pide a la Edge Function que avise de los cambios de horario aún no avisados
 * de estos partidos. Devuelve cuántas notificaciones se enviaron (0 si no hay
 * nada que avisar o las notificaciones no están configuradas). No lanza.
 */
export async function notifyScheduleChanges(matchIds: string[]): Promise<number> {
  if (matchIds.length === 0) return 0;
  const { data, error } = await supabase.functions.invoke<{ sent?: number }>(FUNCTION, {
    body: { action: "notify", matchIds },
  });
  if (error) {
    console.error("push: notify", error);
    return 0;
  }
  return data?.sent ?? 0;
}
