import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { knownRoles, primaryRole, type Role } from "@/lib/roles";
import { releasePushOnSignOut } from "@/lib/push";

export interface FamilyChild {
  id: string;
  full_name: string;
  birth_date: string | null;
  team_id: string | null;
}

export interface FamilyInfo {
  id: string;
  reference_code: string | null;
  children: FamilyChild[];
}

export type ActiveProfile = { kind: "adult" } | { kind: "child"; childId: string };

/** Resultado de comprobar el PIN de adultos (función `verify_adult_pin` de la BD). */
export type PinCheck = "ok" | "not_set" | "invalid" | "locked";

interface AuthCtx {
  session: Session | null;
  user: User | null;
  role: Role | null;
  roles: Role[];
  fullName: string | null;
  loading: boolean;
  family: FamilyInfo | null;
  activeProfile: ActiveProfile | null;
  selfPlayerId: string | null;
  /** Equipos que entrena el usuario (vacío si no es entrenador). */
  coachTeamIds: string[];
  // true para cuentas provisionadas por el club que aún no han cambiado su
  // contraseña temporal (flag en user_metadata.must_change_password).
  mustChangePassword: boolean;
  /** Comprueba el PIN en el servidor y, si es correcto, abre el perfil adulto. */
  selectAdult: (pin: string) => Promise<PinCheck>;
  /** Crea o cambia el PIN de adultos de la familia. Lanza un Error si falla. */
  setAdultPin: (newPin: string, currentPin?: string) => Promise<void>;
  selectChild: (childId: string) => void;
  clearProfile: () => void;
  signOut: () => Promise<void>;
  reloadFamily: () => Promise<void>;
  /** Vuelve a cargar roles, familia y ficha propia (p. ej. tras el registro). */
  reloadAll: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  session: null,
  user: null,
  role: null,
  roles: [],
  fullName: null,
  loading: true,
  family: null,
  activeProfile: null,
  selfPlayerId: null,
  coachTeamIds: [],
  mustChangePassword: false,
  selectAdult: async () => "invalid",
  setAdultPin: async () => {},
  selectChild: () => {},
  clearProfile: () => {},
  signOut: async () => {},
  reloadFamily: async () => {},
  reloadAll: async () => {},
});

async function loadFamily(userId: string): Promise<FamilyInfo | null> {
  const { data: fam, error: famErr } = await supabase
    .from("families_meta")
    .select("id, reference_code")
    .eq("head_profile_id", userId)
    .maybeSingle();
  if (famErr) console.error("loadFamily: error cargando familia", famErr);
  if (!fam) return null;
  const { data: kids, error: kidsErr } = await supabase
    .from("players")
    .select("id, full_name, birth_date, team_id")
    .eq("family_id", fam.id)
    .order("birth_date", { ascending: true });
  if (kidsErr) console.error("loadFamily: error cargando hijos", kidsErr);
  return {
    id: fam.id,
    reference_code: fam.reference_code,
    children: (kids ?? []) as FamilyChild[],
  };
}

interface LoadedUser {
  role: Role;
  roles: Role[];
  fullName: string | null;
  coachTeamIds: string[];
  family: FamilyInfo | null;
  selfPlayerId: string | null;
}

/** Carga todo lo que la app necesita saber del usuario al iniciar sesión. */
async function loadUser(userId: string): Promise<LoadedUser> {
  const [
    { data: roleRows, error: rolesErr },
    { data: profile, error: profileErr },
    { data: teamRows, error: teamsErr },
  ] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    supabase.from("coach_teams").select("team_id").eq("user_id", userId),
  ]);
  if (rolesErr) console.error("loadUser: error cargando roles", rolesErr);
  if (profileErr) console.error("loadUser: error cargando perfil", profileErr);
  if (teamsErr) console.error("loadUser: error cargando equipos de entrenador", teamsErr);

  const roles = knownRoles((roleRows ?? []).map((r) => r.role));
  const role = primaryRole(roles);

  const family = role === "family" ? await loadFamily(userId) : null;

  // Ficha de jugador propia (caso SENIOR: adulto que además es jugador).
  let selfPlayerId: string | null = null;
  if (roles.includes("senior")) {
    const { data: selfPlayer } = await supabase
      .from("players")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    selfPlayerId = selfPlayer?.id ?? null;
  }

  return {
    role,
    roles,
    fullName: profile?.full_name ?? null,
    coachTeamIds: (teamRows ?? []).map((r) => r.team_id),
    family,
    selfPlayerId,
  };
}

/** Los adultos responsables con hijos eligen perfil (selector tipo Netflix);
 * sin hijos no hay nada que proteger con PIN y se entra directamente. */
function initialProfile(u: LoadedUser): ActiveProfile | null {
  if (u.role === "family" && (u.family?.children.length ?? 0) > 0) return null;
  return { kind: "adult" };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [fullName, setFullName] = useState<string | null>(null);
  const [family, setFamily] = useState<FamilyInfo | null>(null);
  const [activeProfile, setActiveProfile] = useState<ActiveProfile | null>(null);
  const [selfPlayerId, setSelfPlayerId] = useState<string | null>(null);
  const [coachTeamIds, setCoachTeamIds] = useState<string[]>([]);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [loading, setLoading] = useState(true);

  const applyLoaded = useCallback((u: LoadedUser, email: string | null) => {
    setRole(u.role);
    setRoles(u.roles);
    setFullName(u.fullName ?? email);
    setFamily(u.family);
    setSelfPlayerId(u.selfPlayerId);
    setCoachTeamIds(u.coachTeamIds);
  }, []);

  useEffect(() => {
    let active = true;
    // Id del usuario cuya sesión ya procesamos por completo. Sirve para (a) deduplicar
    // la carrera entre getSession() y onAuthStateChange, y (b) NO recargar rol/familia ni
    // resetear activeProfile en eventos como TOKEN_REFRESHED (que ocurren ~cada hora).
    let loadedUserId: string | null = null;

    const apply = async (s: Session | null) => {
      setSession(s);
      // Se recalcula SIEMPRE (antes del dedup por loadedUserId) porque tras el
      // cambio de contraseña llega un USER_UPDATED con el mismo usuario y hay que
      // reflejar que el flag ya está limpio.
      setMustChangePassword(s?.user?.user_metadata?.must_change_password === true);
      if (!s?.user) {
        loadedUserId = null;
        setRole(null);
        setRoles([]);
        setFullName(null);
        setFamily(null);
        setActiveProfile(null);
        setSelfPlayerId(null);
        setCoachTeamIds([]);
        setLoading(false);
        return;
      }

      // Si ya procesamos este usuario, no repetir la carga (evita perder el perfil activo
      // de las familias en cada refresh de token / re-emisión de INITIAL_SESSION|SIGNED_IN).
      if (loadedUserId === s.user.id) {
        setLoading(false);
        return;
      }
      // Marca optimista para deduplicar llamadas concurrentes antes del await.
      loadedUserId = s.user.id;

      const u = await loadUser(s.user.id);
      if (!active) return;
      applyLoaded(u, s.user.email ?? null);
      setActiveProfile(initialProfile(u));
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setTimeout(() => apply(s), 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [applyLoaded]);

  const selectAdult = useCallback(async (pin: string): Promise<PinCheck> => {
    const { data, error } = await supabase.rpc("verify_adult_pin", { _pin: pin });
    if (error) {
      console.error("verify_adult_pin", error);
      return "invalid";
    }
    const result = (data ?? "invalid") as PinCheck;
    if (result === "ok") setActiveProfile({ kind: "adult" });
    return result;
  }, []);

  const setAdultPin = useCallback(async (newPin: string, currentPin?: string) => {
    const { error } = await supabase.rpc("set_adult_pin", {
      _new_pin: newPin,
      _current_pin: currentPin ?? null,
    });
    if (error) throw new Error(error.message);
  }, []);

  const selectChild = useCallback((childId: string) => {
    setActiveProfile({ kind: "child", childId });
  }, []);
  const clearProfile = useCallback(() => setActiveProfile(null), []);

  const signOut = async () => {
    setActiveProfile(null);
    // Este dispositivo deja de recibir los avisos de esta cuenta (máx. 3 s).
    await releasePushOnSignOut();
    await supabase.auth.signOut();
  };

  const userId = session?.user?.id ?? null;
  const reloadFamily = useCallback(async () => {
    if (!userId) return;
    const f = await loadFamily(userId);
    setFamily(f);
  }, [userId]);

  const reloadAll = useCallback(async () => {
    if (!session?.user) return;
    const u = await loadUser(session.user.id);
    applyLoaded(u, session.user.email ?? null);
    setActiveProfile(initialProfile(u));
  }, [session, applyLoaded]);

  return (
    <Ctx.Provider
      value={{
        session,
        user: session?.user ?? null,
        role,
        roles,
        fullName,
        loading,
        family,
        activeProfile,
        selfPlayerId,
        coachTeamIds,
        mustChangePassword,
        selectAdult,
        setAdultPin,
        selectChild,
        clearProfile,
        signOut,
        reloadFamily,
        reloadAll,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
