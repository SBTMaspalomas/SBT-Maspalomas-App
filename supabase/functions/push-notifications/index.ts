// =============================================================================
// push-notifications (Edge Function)
//
// Notificaciones push al móvil (Web Push) cuando cambia el horario de un partido.
//
// Acciones (POST, usuario autenticado):
// · { action: "config" } → { publicKey }  Clave pública VAPID para que el
//   navegador se suscriba (null si las notificaciones no están configuradas).
// · { action: "notify", matchIds: [...] } (admin, o coach de esos equipos) →
//   avisa de los cambios de horario aún no avisados de esos partidos
//   (`match_schedule_changes.notified_at IS NULL`). Los reclama primero con un
//   UPDATE atómico, así dos llamadas simultáneas nunca avisan dos veces. Destino:
//   `match_notification_recipients(team)` (responsables y jugadores del equipo y
//   sus entrenadores), sin incluir a quien hizo el cambio. Las suscripciones
//   caducadas (404/410) se borran.
//
// Secretos (supabase secrets set …):
// · VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  (npx web-push generate-vapid-keys)
// · VAPID_SUBJECT  opcional, «mailto:correo@club» o URL https del club
//   (por defecto, la URL del proyecto de Supabase)
// · ALLOWED_ORIGIN opcional (ver ../_shared/cors.ts)
// =============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { corsFor } from "../_shared/cors.ts";
import { buildMessage, type ChangeInfo, type MatchInfo } from "./message.ts";

const MAX_MATCHES = 500;
const SEND_BATCH = 50;

interface Subscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (body: unknown, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
    const privateKey = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
    const subject = Deno.env.get("VAPID_SUBJECT") || url;

    // 1. Llamante autenticado.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "No autenticado" }, 401);
    const caller = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userErr } = await caller.auth.getUser();
    if (userErr || !userData.user) return json({ error: "No autenticado" }, 401);
    const callerId = userData.user.id;

    const body = await req.json().catch(() => ({}));

    if (body?.action === "config") return json({ publicKey: publicKey || null });
    if (body?.action !== "notify") return json({ error: "Acción no válida" }, 400);
    if (!publicKey || !privateKey) {
      return json({ error: "Notificaciones no configuradas", sent: 0 }, 503);
    }

    const matchIds: string[] = Array.isArray(body.matchIds)
      ? body.matchIds.filter((x: unknown): x is string => typeof x === "string")
      : [];
    if (matchIds.length === 0) return json({ sent: 0, matches: 0 });
    if (matchIds.length > MAX_MATCHES)
      return json({ error: `Como máximo ${MAX_MATCHES} partidos por llamada` }, 400);

    // 2. Autorización: admin (cualquier partido) o coach (sus equipos).
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const [{ data: roleRows, error: roleErr }, { data: coachRows, error: coachErr }] =
      await Promise.all([
        admin.from("user_roles").select("role").eq("user_id", callerId),
        admin.from("coach_teams").select("team_id").eq("user_id", callerId),
      ]);
    if (roleErr || coachErr) return json({ error: "Error comprobando permisos" }, 500);
    const roles = new Set((roleRows ?? []).map((r) => r.role as string));
    const coachTeams = new Set((coachRows ?? []).map((r) => r.team_id as string));
    if (!roles.has("admin") && !roles.has("coach")) return json({ error: "No autorizado" }, 403);

    const { data: matchRows, error: matchErr } = await admin
      .from("matches")
      .select("id, team_id, opponent, is_home, match_date, match_time, venue, status")
      .in("id", matchIds);
    if (matchErr) return json({ error: "Error leyendo partidos" }, 500);
    const allowed = (matchRows ?? []).filter(
      (m) => roles.has("admin") || coachTeams.has(m.team_id),
    );
    if (allowed.length === 0) return json({ sent: 0, matches: 0 });

    // 3. Reclamar los cambios pendientes (atómico: nadie más los avisará).
    const { data: claimed, error: claimErr } = await admin
      .from("match_schedule_changes")
      .update({ notified_at: new Date().toISOString() })
      .in(
        "match_id",
        allowed.map((m) => m.id),
      )
      .is("notified_at", null)
      .select("match_id, old_date, old_time, old_venue, changed_at");
    if (claimErr) return json({ error: "Error leyendo cambios" }, 500);
    if (!claimed || claimed.length === 0) return json({ sent: 0, matches: 0 });

    // Primer cambio pendiente de cada partido (lo último que sabían las familias).
    const firstByMatch = new Map<string, ChangeInfo & { changed_at: string }>();
    for (const c of claimed) {
      const prev = firstByMatch.get(c.match_id);
      if (!prev || c.changed_at < prev.changed_at) firstByMatch.set(c.match_id, c);
    }

    const changedMatches = allowed.filter((m) => firstByMatch.has(m.id));
    const teamIds = [...new Set(changedMatches.map((m) => m.team_id as string))];
    const [{ data: teams }, { data: logo }] = await Promise.all([
      admin.from("teams").select("id, name").in("id", teamIds),
      admin.from("app_settings").select("value").eq("key", "logo_url").maybeSingle(),
    ]);
    const teamName = new Map((teams ?? []).map((t) => [t.id as string, t.name as string]));

    // 4. Destinatarios por equipo y sus suscripciones.
    const recipientsByTeam = new Map<string, Set<string>>();
    for (const teamId of teamIds) {
      const { data, error } = await admin.rpc("match_notification_recipients", {
        _team_id: teamId,
      });
      if (error) return json({ error: "Error calculando destinatarios" }, 500);
      const ids = new Set<string>((data ?? []).map((r: { user_id: string }) => r.user_id));
      ids.delete(callerId);
      recipientsByTeam.set(teamId, ids);
    }
    const allUsers = [...new Set([...recipientsByTeam.values()].flatMap((s) => [...s]))];
    const { data: subs, error: subsErr } = allUsers.length
      ? await admin
          .from("push_subscriptions")
          .select("id, user_id, endpoint, p256dh, auth")
          .in("user_id", allUsers)
      : { data: [] as Subscription[], error: null };
    if (subsErr) return json({ error: "Error leyendo suscripciones" }, 500);
    const subsByUser = new Map<string, Subscription[]>();
    for (const s of (subs ?? []) as Subscription[]) {
      subsByUser.set(s.user_id, [...(subsByUser.get(s.user_id) ?? []), s]);
    }

    // 5. Envío.
    webpush.setVapidDetails(subject, publicKey, privateKey);
    const jobs: { sub: Subscription; payload: string }[] = [];
    for (const m of changedMatches) {
      const msg = buildMessage(
        m as MatchInfo,
        teamName.get(m.team_id as string) ?? "SBT Maspalomas",
        firstByMatch.get(m.id)!,
      );
      const payload = JSON.stringify({ ...msg, icon: (logo?.value as string) || undefined });
      for (const userId of recipientsByTeam.get(m.team_id as string) ?? []) {
        for (const sub of subsByUser.get(userId) ?? []) jobs.push({ sub, payload });
      }
    }

    let sent = 0;
    const expired: string[] = [];
    for (let i = 0; i < jobs.length; i += SEND_BATCH) {
      const results = await Promise.allSettled(
        jobs.slice(i, i + SEND_BATCH).map(({ sub, payload }) =>
          webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 60 * 60 * 24, urgency: "high" },
          ),
        ),
      );
      results.forEach((r, j) => {
        if (r.status === "fulfilled") sent++;
        else {
          const code = (r.reason as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) expired.push(jobs[i + j].sub.id);
          else console.error("push-notifications: envío fallido", code, r.reason);
        }
      });
    }
    if (expired.length > 0) {
      await admin.from("push_subscriptions").delete().in("id", [...new Set(expired)]);
    }

    return json({ sent, failed: jobs.length - sent, matches: changedMatches.length });
  } catch (err) {
    console.error("push-notifications", err);
    return json({ error: "Error inesperado" }, 500);
  }
});
