// =============================================================================
// admin-provision-parents (Edge Function, service_role)
//
// Crea cuentas de padre/tutor (rol `family`) a partir de una lista de jugadores.
// Genera para cada uno un nombre de usuario único y una contraseña temporal, y
// guarda las credenciales en `provisioned_credentials` (tabla admin-only) para
// que el admin las distribuya. Sirve tanto para alta individual como masiva.
//
// El email de Supabase Auth es SINTÉTICO: `<username>@sbtmaspalomas.local`. El
// padre nunca lo ve; entra con su nombre de usuario. El flag
// user_metadata.must_change_password fuerza el cambio de contraseña al entrar.
//
// Seguridad: solo administradores. La autorización se resuelve consultando
// `user_roles` con el cliente service_role (no depende de grants sobre has_role).
//
// Hermanos: cada elemento de `parents` puede traer varios jugadores
// (`playerIds`), que quedan en la MISMA familia con una sola cuenta de tutor.
// Se mantiene `playerId` (uno solo) por compatibilidad.
//
// Atomicidad: si algo falla después de crear el usuario, se deshace lo hecho
// (se borra el usuario y la familia recién creada) para no dejar cuentas
// huérfanas sin familia.
//
// CORS: ver ../_shared/cors.ts (variable opcional ALLOWED_ORIGIN).
// =============================================================================

import { corsFor } from "../_shared/cors.ts";
import {
  HttpError,
  randomPassword,
  requireAdmin,
  syntheticEmail,
  uniqueUsername,
  usernameRoot,
} from "../_shared/accounts.ts";

// Límite por llamada, para no agotar el tiempo máximo de la función.
const MAX_PER_CALL = 200;

interface ParentInput {
  /** Un jugador (forma antigua). */
  playerId?: string;
  /** Varios jugadores hermanos: una sola cuenta y una sola familia. */
  playerIds?: string[];
  childName?: string;
  fullName?: string;
  familyId?: string;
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
    // 1-2. Solo administradores; cliente service_role (bypass RLS).
    const { admin, callerId } = await requireAdmin(req);

    // 3. Entrada.
    const body = await req.json().catch(() => ({}));
    const parents: ParentInput[] = Array.isArray(body?.parents) ? body.parents : [];
    if (parents.length === 0) return json({ error: "No se indicaron jugadores/tutores" }, 400);

    if (parents.length > MAX_PER_CALL)
      return json({ error: `Como máximo ${MAX_PER_CALL} cuentas por envío` }, 400);

    const created: {
      playerId?: string;
      playerIds: string[];
      childName?: string;
      username: string;
      tempPassword: string;
    }[] = [];
    const failed: { playerId?: string; childName?: string; error: string }[] = [];

    // 4. Crear una cuenta por tutor (con uno o varios jugadores a su cargo).
    for (const p of parents) {
      const playerIds = Array.from(
        new Set([...(p.playerIds ?? []), ...(p.playerId ? [p.playerId] : [])]),
      );
      let newUserId: string | null = null;
      let createdFamilyId: string | null = null;
      try {
        const childName = (p.childName ?? "").trim();
        const guardianName =
          (p.fullName ?? "").trim() || (childName ? `Tutor/a de ${childName}` : "Tutor/a");
        // Usuario a partir del hijo/a mayor con fecha de nacimiento; si no hay
        // jugadores, del nombre indicado (del menor o, en su defecto, del tutor).
        const nameWords = (childName || (p.fullName ?? "")).trim().split(/\s+/);
        let root = usernameRoot(nameWords[0] ?? "", nameWords[1] ?? "");

        // 4.0 Comprobaciones previas: la familia (indicada o la de los jugadores)
        //     no puede tener ya un adulto responsable, y todos los hermanos deben
        //     estar en la misma familia o en ninguna.
        let familyId = p.familyId ?? null;
        if (playerIds.length > 0) {
          const { data: rows, error: pErr } = await admin
            .from("players")
            .select("id, family_id, first_name, last_name, full_name, birth_date")
            .in("id", playerIds);
          if (pErr) throw pErr;
          if ((rows ?? []).length !== playerIds.length) throw new Error("Algún jugador no existe");
          const fams = new Set(
            (rows ?? []).map((r: { family_id: string | null }) => r.family_id).filter(Boolean),
          );
          if (fams.size > 1)
            throw new Error("Los jugadores pertenecen a familias distintas; no se pueden agrupar");
          const playersFamily = fams.size === 1 ? (Array.from(fams)[0] as string) : null;
          if (familyId && playersFamily && familyId !== playersFamily)
            throw new Error("La familia indicada no coincide con la de los jugadores");
          familyId = familyId ?? playersFamily;

          type Row = {
            first_name: string | null;
            last_name: string | null;
            full_name: string | null;
            birth_date: string | null;
          };
          const eldest = ((rows ?? []) as Row[])
            .filter((r) => r.birth_date)
            .sort((a, b) => (a.birth_date! < b.birth_date! ? -1 : 1))[0];
          if (eldest) {
            const words = (eldest.full_name ?? "").trim().split(/\s+/);
            root = usernameRoot(
              eldest.first_name || words[0] || "",
              eldest.last_name || words[1] || "",
              eldest.birth_date,
            );
          }
        }
        if (familyId) {
          const { data: fam, error: fErr } = await admin
            .from("families_meta")
            .select("id, head_profile_id")
            .eq("id", familyId)
            .maybeSingle();
          if (fErr) throw fErr;
          if (!fam) throw new Error("La familia indicada no existe");
          if (fam.head_profile_id)
            throw new Error("Esta familia ya tiene un adulto responsable con cuenta");
        }

        const username = await uniqueUsername(admin, root);
        const tempPassword = randomPassword(12);
        const email = syntheticEmail(username);

        // 4a. Crear el usuario de Auth (auto-confirmado, sin envío de correo).
        const { data: createdUser, error: cErr } = await admin.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            username,
            full_name: guardianName,
            must_change_password: true,
            assigned_role: "family",
          },
        });
        if (cErr || !createdUser?.user)
          throw new Error(cErr?.message ?? "No se pudo crear el usuario");
        newUserId = createdUser.user.id;

        // 4b. Asegurar username en el perfil (handle_new_user ya lo intenta desde
        //     la metadata; este update es idempotente y a prueba de fallos).
        const { error: uErr } = await admin
          .from("profiles")
          .update({ username })
          .eq("id", newUserId);
        if (uErr) throw uErr;

        // 4c. Vincular / crear la familia y enganchar a los jugadores.
        if (familyId) {
          const { data: linked, error: hErr } = await admin
            .from("families_meta")
            .update({ head_profile_id: newUserId })
            .eq("id", familyId)
            .is("head_profile_id", null) // evita pisar a otro tutor (carrera)
            .select("id");
          if (hErr) throw hErr;
          if (!linked || linked.length === 0)
            throw new Error("Esta familia ya tiene un adulto responsable con cuenta");
        } else {
          const { data: fam, error: famErr } = await admin
            .from("families_meta")
            .insert({ head_profile_id: newUserId, head_email: email })
            .select("id")
            .single();
          if (famErr || !fam) throw new Error(famErr?.message ?? "No se pudo crear la familia");
          familyId = fam.id;
          createdFamilyId = fam.id;
        }
        if (playerIds.length > 0) {
          const { error: lErr } = await admin
            .from("players")
            .update({ family_id: familyId })
            .in("id", playerIds);
          if (lErr) throw lErr;
        }

        // 4d. Guardar las credenciales para que el admin las reparta.
        const { error: credErr } = await admin.from("provisioned_credentials").insert({
          user_id: newUserId,
          player_id: playerIds[0] ?? null,
          family_id: familyId,
          username,
          temp_password: tempPassword,
          child_name: childName || null,
          created_by: callerId,
        });
        if (credErr) throw credErr;

        created.push({
          playerId: playerIds[0],
          playerIds,
          childName: childName || undefined,
          username,
          tempPassword,
        });
      } catch (e) {
        // Deshacer: primero desvincular la familia creada, luego borrar el usuario.
        if (createdFamilyId) {
          await admin.from("players").update({ family_id: null }).eq("family_id", createdFamilyId);
          await admin.from("families_meta").delete().eq("id", createdFamilyId);
        }
        if (newUserId) {
          await admin
            .from("families_meta")
            .update({ head_profile_id: null })
            .eq("head_profile_id", newUserId);
          await admin.auth.admin.deleteUser(newUserId);
        }
        failed.push({
          playerId: playerIds[0],
          childName: p.childName,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return json({ created, failed }, 200);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
