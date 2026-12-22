// =============================================================================
// admin-create-user (Edge Function, service_role)
//
// Crea UNA cuenta de cualquier rol desde el panel de administración, sin enviar
// ningún correo. El acceso puede ser un correo real o un usuario del club (si
// no se indica nada, se genera «Nombre.A»). La contraseña la escribe el admin o
// se genera; en ambos casos es temporal: must_change_password obliga a
// cambiarla en el primer acceso.
//
// Para cuentas de tutores de jugadores ya dados de alta existe
// admin-provision-parents, que además vincula la familia.
//
// Seguridad: solo administradores. Si algo falla tras crear el usuario, se borra.
// =============================================================================

import { corsFor } from "../_shared/cors.ts";
import {
  HttpError,
  isSyntheticEmail,
  randomPassword,
  requireAdmin,
  syntheticEmail,
  uniqueUsername,
  usernameRoot,
  usernameTaken,
} from "../_shared/accounts.ts";

const ROLES = ["family", "senior", "coach", "staff", "admin"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Letras y cifras, con puntos o guiones sueltos en medio (válido como email).
const USERNAME_RE = /^[A-Za-z0-9]+([.-][A-Za-z0-9]+)*$/;

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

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
    const { admin, callerId } = await requireAdmin(req);

    // 1. Entrada.
    const body = await req.json().catch(() => ({}));
    const firstName = text(body?.firstName);
    const lastName = text(body?.lastName);
    const role = text(body?.role);
    const login = text(body?.login);
    // La contraseña no se recorta: los espacios cuentan.
    const chosenPassword = typeof body?.password === "string" ? body.password : "";

    if (!firstName || !lastName) throw new HttpError(400, "Indica el nombre y los apellidos");
    if (!ROLES.includes(role)) throw new HttpError(400, "Elige un rol válido");
    if (chosenPassword && (chosenPassword.length < 8 || chosenPassword.length > 72))
      throw new HttpError(400, "La contraseña debe tener entre 8 y 72 caracteres");

    // 2. Acceso: correo real, usuario indicado o usuario automático.
    let username: string | null = null;
    let email: string;
    if (login.includes("@")) {
      if (!EMAIL_RE.test(login) || isSyntheticEmail(login))
        throw new HttpError(400, "El correo no es válido");
      email = login.toLowerCase();
    } else {
      if (login) {
        if (!USERNAME_RE.test(login) || login.length < 3 || login.length > 30)
          throw new HttpError(
            400,
            "El usuario debe tener de 3 a 30 letras o cifras, sin espacios ni acentos (admite puntos y guiones en medio)",
          );
        if (await usernameTaken(admin, login)) throw new HttpError(409, "Ese usuario ya existe");
        username = login;
      } else {
        username = await uniqueUsername(admin, usernameRoot(firstName, lastName));
      }
      email = syntheticEmail(username);
    }

    // 3. Usuario de Auth (confirmado, sin envío de correo). El trigger
    //    handle_new_user crea el perfil y le da el rol «family».
    const fullName = `${firstName} ${lastName}`;
    const tempPassword = chosenPassword || randomPassword(12);
    const { data: createdUser, error: cErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        ...(username ? { username } : {}),
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        must_change_password: true,
      },
    });
    if (cErr || !createdUser?.user) {
      if (cErr?.code === "email_exists")
        throw new HttpError(409, `Ya existe una cuenta con ese ${username ? "usuario" : "correo"}`);
      if (cErr?.code === "weak_password")
        throw new HttpError(400, "La contraseña es demasiado débil. Elige otra");
      throw cErr ?? new Error("createUser no devolvió el usuario");
    }
    const userId = createdUser.user.id;

    try {
      // 4. Rol elegido. «family» se retira salvo que el alta haya vinculado a la
      //    persona a una familia existente (handle_new_user, por su correo).
      if (role !== "family") {
        const { error: rErr } = await admin.from("user_roles").insert({ user_id: userId, role });
        if (rErr) throw rErr;
        const { data: fams, error: fErr } = await admin
          .from("families_meta")
          .select("id")
          .eq("head_profile_id", userId)
          .limit(1);
        if (fErr) throw fErr;
        if ((fams ?? []).length === 0) {
          const { error: dErr } = await admin
            .from("user_roles")
            .delete()
            .eq("user_id", userId)
            .eq("role", "family");
          if (dErr) throw dErr;
        }
      }

      // 5. Credenciales para que el admin las entregue (caducan a los 14 días).
      const { error: credErr } = await admin.from("provisioned_credentials").insert({
        user_id: userId,
        username: username ?? email,
        temp_password: tempPassword,
        child_name: fullName,
        created_by: callerId,
      });
      if (credErr) throw credErr;
    } catch (e) {
      // Deshacer: no dejar una cuenta a medias.
      await admin
        .from("families_meta")
        .update({ head_profile_id: null })
        .eq("head_profile_id", userId);
      await admin.auth.admin.deleteUser(userId);
      throw e;
    }

    return json({ fullName, username: username ?? email, tempPassword });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "No se pudo crear el usuario" }, 500);
  }
});
