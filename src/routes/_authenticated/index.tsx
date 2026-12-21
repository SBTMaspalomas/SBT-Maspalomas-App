import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { ROLE_LABELS, ROLES_REQUIRING_REGISTRATION, type Role } from "@/lib/roles";
import { todayLocalISO } from "@/lib/dates";
import { RegistrationFlow } from "@/components/club/RegistrationFlow";
import { supabase } from "@/integrations/supabase/client";
import { ValidationConsole } from "@/components/club/ValidationConsole";
import { PaymentsAdmin, PaymentsParent } from "@/components/club/Payments";
import { Attendance } from "@/components/club/Attendance";
import { Chats } from "@/components/club/Chats";
import { NewsBoard } from "@/components/club/NewsBoard";
import { RoleManager } from "@/components/club/RoleManager";
import { FamilyProvisioning } from "@/components/club/FamilyProvisioning";
import { PlayerView } from "@/components/club/PlayerView";
import { FamilySelector } from "@/components/club/FamilySelector";
import { TeamsManager } from "@/components/club/TeamsManager";
import { ConvocatoriesManager } from "@/components/club/ConvocatoriesManager";
import { ConvocatoriesPlayer } from "@/components/club/ConvocatoriesPlayer";
import { MyDocuments } from "@/components/club/MyDocuments";
import { PlayerDocuments } from "@/components/club/PlayerDocuments";
import { DorsalManager } from "@/components/club/DorsalManager";
import { EquipmentSizes } from "@/components/club/EquipmentSizes";
import { Calendars } from "@/components/club/Calendars";
import { FamilyMatches } from "@/components/club/FamilyMatches";
import { PushToggle } from "@/components/club/PushToggle";
import { NextMatchday } from "@/components/club/NextMatchday";
import { ClubSettings } from "@/components/club/ClubSettings";
import { RegistrationRequests } from "@/components/club/RegistrationRequests";
import { ChangePinCard } from "@/components/club/ChangePinCard";
import { AddChildrenDialog } from "@/components/club/AddChildrenDialog";
import { useLogoUrl } from "@/hooks/use-branding";
import {
  LayoutDashboard,
  ShieldCheck,
  Wallet,
  ClipboardCheck,
  MessagesSquare,
  Newspaper,
  RefreshCw,
  Menu,
  X,
  LogOut,
  Zap,
  FileText,
  Shirt,
  Hash,
  CalendarDays,
  CalendarRange,
  IdCard,
  KeyRound,
  Settings,
  Users2,
  Inbox,
  ArrowLeftRight,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "SBT Maspalomas · Gestión del Club" },
      {
        name: "description",
        content:
          "Aplicación del club SBT Maspalomas: registro y documentación, calendarios, cuotas, convocatorias, asistencia, chats y cartelera.",
      },
    ],
  }),
  component: ClubApp,
});

type View =
  | "inicio"
  | "documentacion"
  | "validacion"
  | "solicitudes"
  | "pagos"
  | "asistencia"
  | "chats"
  | "cartelera"
  | "miembros"
  | "equipos"
  | "convocatorias"
  | "mis-convocatorias"
  | "fichas"
  | "dorsales"
  | "tallas"
  | "calendarios"
  | "jornada"
  | "cuentas"
  | "ajustes";

/** "child" = perfil de un hijo dentro de una cuenta familiar (no es un rol de la BD). */
type MenuRole = Role | "child";

const NAV: { id: View; label: string; icon: typeof LayoutDashboard; roles: MenuRole[] }[] = [
  {
    id: "inicio",
    label: "Inicio",
    icon: LayoutDashboard,
    roles: ["admin", "coach", "family", "senior", "staff", "child"],
  },
  {
    id: "cartelera",
    label: "Cartelera",
    icon: Newspaper,
    roles: ["admin", "coach", "family", "senior", "staff", "child"],
  },
  {
    id: "calendarios",
    label: "Calendarios",
    icon: CalendarDays,
    roles: ["admin", "coach", "family", "senior", "staff", "child"],
  },
  {
    id: "jornada",
    label: "Próxima jornada",
    icon: CalendarRange,
    roles: ["admin", "coach", "family", "senior", "staff", "child"],
  },
  {
    id: "documentacion",
    label: "Documentación",
    icon: FileText,
    roles: ["family", "senior", "staff"],
  },
  { id: "miembros", label: "Miembros", icon: Users2, roles: ["admin"] },
  { id: "solicitudes", label: "Solicitudes", icon: Inbox, roles: ["admin"] },
  { id: "cuentas", label: "Cuentas de familias", icon: KeyRound, roles: ["admin"] },
  { id: "fichas", label: "Fichas jugadores", icon: IdCard, roles: ["admin"] },
  { id: "equipos", label: "Equipos", icon: Zap, roles: ["admin"] },
  { id: "convocatorias", label: "Convocatorias", icon: ClipboardCheck, roles: ["admin", "coach"] },
  {
    id: "mis-convocatorias",
    label: "Mis convocatorias",
    icon: ClipboardCheck,
    roles: ["senior", "child"],
  },
  { id: "dorsales", label: "Dorsales", icon: Hash, roles: ["admin", "coach"] },
  { id: "tallas", label: "Talla equipación", icon: Shirt, roles: ["family", "senior"] },
  { id: "validacion", label: "Validación docs.", icon: ShieldCheck, roles: ["admin"] },
  { id: "pagos", label: "Cuotas y pagos", icon: Wallet, roles: ["admin", "family", "senior"] },
  {
    id: "asistencia",
    label: "Control de asistencia",
    icon: ClipboardCheck,
    roles: ["admin", "coach"],
  },
  {
    id: "chats",
    label: "Chats",
    icon: MessagesSquare,
    roles: ["admin", "coach", "family", "senior", "staff", "child"],
  },
  { id: "ajustes", label: "Configuración", icon: Settings, roles: ["admin"] },
];

function FullScreenMessage({ text }: { text: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="space-y-3 text-center">
        <RefreshCw className="mx-auto h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

/** Estado del registro obligatorio: null = comprobando, "error" = no se pudo comprobar. */
type RegistrationState = boolean | null | "error";

function ClubApp() {
  const auth = useAuth();
  const navigate = useNavigate();
  const { logoUrl } = useLogoUrl();
  const [view, setView] = useState<View>("inicio");
  const [pendingPrivateFamilyId, setPendingPrivateFamilyId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [registration, setRegistration] = useState<RegistrationState>(null);

  const needsRegistration = !!auth.role && ROLES_REQUIRING_REGISTRATION.includes(auth.role);
  const userId = auth.user?.id ?? null;

  // ¿Ha completado ya el registro obligatorio? (admin y entrenador no lo necesitan)
  const checkRegistration = useCallback(async () => {
    if (!userId || !needsRegistration) {
      setRegistration(true);
      return;
    }
    setRegistration(null);
    const { data, error } = await supabase
      .from("registrations")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "adult")
      .limit(1);
    if (error) {
      // No damos el registro por hecho: se ofrece reintentar.
      console.error("checkRegistration", error);
      setRegistration("error");
      return;
    }
    setRegistration((data ?? []).length > 0);
  }, [userId, needsRegistration]);

  useEffect(() => {
    checkRegistration();
  }, [checkRegistration]);

  // Abrir el chat privado con una familia (lanzado desde «Miembros»).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ familyId?: string }>).detail;
      setPendingPrivateFamilyId(detail?.familyId ?? null);
      setView("chats");
    };
    window.addEventListener("open-private-chat", onOpen as EventListener);
    return () => window.removeEventListener("open-private-chat", onOpen as EventListener);
  }, []);

  // Si no hay rol tras cargar (p. ej. tras cerrar sesión), volver a /auth.
  useEffect(() => {
    if (!auth.loading && !auth.role) navigate({ to: "/auth" });
  }, [auth.loading, auth.role, navigate]);

  // Cuentas creadas por el club: cambiar la contraseña temporal antes de nada.
  useEffect(() => {
    if (!auth.loading && auth.mustChangePassword) navigate({ to: "/set-password" });
  }, [auth.loading, auth.mustChangePassword, navigate]);

  if (auth.loading) return <FullScreenMessage text="Cargando..." />;
  if (!auth.role || auth.mustChangePassword) return null;

  const handleSignOut = async () => {
    await auth.signOut();
    navigate({ to: "/auth" });
  };

  if (registration === null) return <FullScreenMessage text="Comprobando tu registro..." />;

  if (registration === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <Toaster theme="dark" position="top-center" />
        <div className="max-w-sm space-y-4 text-center">
          <h2 className="text-lg font-bold">No hemos podido comprobar tu registro</h2>
          <p className="text-sm text-muted-foreground">
            Revisa tu conexión a internet y vuelve a intentarlo.
          </p>
          <div className="flex justify-center gap-2">
            <Button onClick={checkRegistration}>
              <RefreshCw className="mr-1 h-4 w-4" /> Reintentar
            </Button>
            <Button variant="outline" onClick={handleSignOut}>
              Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Registro obligatorio pendiente: no se muestra nada más hasta completarlo.
  if (registration === false) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Toaster theme="dark" position="top-center" />
        <div className="mx-auto max-w-2xl px-4 py-8">
          <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-4 text-center">
            <h2 className="text-lg font-bold text-primary">Completa tu registro</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Antes de entrar necesitamos tus datos personales, tu documentación y, si eres
              responsable de menores, los datos de tus hijos.
            </p>
          </div>
          <RegistrationFlow
            onComplete={async () => {
              await auth.reloadAll();
              setRegistration(true);
            }}
          />
          <div className="mt-6 text-center">
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="mr-1 h-3.5 w-3.5" /> cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Cuenta familiar con hijos: selector de perfiles hasta elegir uno.
  if (auth.role === "family" && !auth.activeProfile) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Toaster theme="dark" position="top-center" />
        <FamilySelector />
      </div>
    );
  }

  const isChildProfile = auth.role === "family" && auth.activeProfile?.kind === "child";
  const childId =
    auth.activeProfile?.kind === "child" && isChildProfile ? auth.activeProfile.childId : undefined;
  const activeChild =
    childId && auth.family ? (auth.family.children.find((c) => c.id === childId) ?? null) : null;

  const menuRole: MenuRole = isChildProfile ? "child" : auth.role;
  const items = NAV.filter((n) => n.roles.includes(menuRole));
  const current = items.some((i) => i.id === view) ? view : "inicio";

  const displayName = isChildProfile
    ? (activeChild?.full_name ?? "Jugador/a")
    : auth.fullName || auth.user?.email || "Usuario";
  const roleLabel = isChildProfile ? "Perfil jugador/a" : ROLE_LABELS[auth.role];
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const chats = (
    <Chats
      initialPrivateFamilyId={pendingPrivateFamilyId}
      onConsumedPrivateChat={() => setPendingPrivateFamilyId(null)}
    />
  );
  const role = auth.role;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster theme="dark" position="top-center" />

      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <button
            className="shrink-0 lg:hidden"
            onClick={() => setNavOpen((v) => !v)}
            aria-label={navOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {navOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <img
              src={logoUrl}
              alt="SBT Maspalomas"
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-black uppercase tracking-wider">
                SBT Maspalomas
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                El Baloncesto en el Sur · Gran Canaria
              </div>
            </div>
          </div>
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5 sm:flex-initial">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                {initials || "U"}
              </div>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-semibold">{displayName}</div>
                <div className="truncate text-[10px] text-primary">{roleLabel}</div>
              </div>
            </div>
            {role === "family" && (auth.family?.children.length ?? 0) > 0 && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  auth.clearProfile();
                  setView("inicio");
                }}
                title="Cambiar de perfil"
                aria-label="Cambiar de perfil"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              onClick={handleSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[220px_1fr]">
        <aside className={`${navOpen ? "block" : "hidden"} lg:block`}>
          <nav className="space-y-1 rounded-xl border border-border bg-surface p-2">
            {items.map((n) => {
              const I = n.icon;
              const active = current === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    setView(n.id);
                    setNavOpen(false);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center justify-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${active ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-surface-elevated"}`}
                >
                  <I className="h-4 w-4" />
                  {n.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 rounded-xl border border-border bg-surface p-3 text-xs text-muted-foreground">
            <div className="mb-1 font-semibold text-foreground">Sesión activa</div>
            {displayName} <span className="text-primary">· {roleLabel}</span>
            {auth.family?.reference_code && (
              <div className="mt-1">
                Cuenta:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {auth.family.reference_code}
                </span>
              </div>
            )}
          </div>
        </aside>

        <main className="space-y-4">
          {isChildProfile ? (
            <>
              {current === "inicio" && <PlayerView childId={childId} />}
              {current === "mis-convocatorias" && <ConvocatoriesPlayer playerId={childId} />}
              {current === "cartelera" && <NewsBoard />}
              {current === "calendarios" && <Calendars />}
              {current === "jornada" && <NextMatchday />}
              {current === "chats" && chats}
            </>
          ) : (
            <>
              {current === "inicio" && <Home setView={setView} />}
              {current === "cartelera" && <NewsBoard />}
              {current === "calendarios" && <Calendars />}
              {current === "jornada" && <NextMatchday />}
              {current === "documentacion" && <MyDocuments />}
              {current === "miembros" && role === "admin" && <RoleManager />}
              {current === "solicitudes" && role === "admin" && <RegistrationRequests />}
              {current === "cuentas" && role === "admin" && <FamilyProvisioning />}
              {current === "fichas" && role === "admin" && <PlayerDocuments />}
              {current === "equipos" && role === "admin" && <TeamsManager />}
              {current === "convocatorias" && <ConvocatoriesManager />}
              {current === "mis-convocatorias" && role === "senior" && (
                <ConvocatoriesPlayer playerId={auth.selfPlayerId ?? undefined} />
              )}
              {current === "dorsales" && <DorsalManager />}
              {current === "tallas" && role === "family" && <EquipmentSizes />}
              {current === "tallas" && role === "senior" && (
                <EquipmentSizes playerId={auth.selfPlayerId ?? undefined} />
              )}
              {current === "validacion" && role === "admin" && <ValidationConsole />}
              {current === "pagos" && role === "admin" && <PaymentsAdmin />}
              {current === "pagos" && role === "family" && <PaymentsParent />}
              {current === "pagos" && role === "senior" && (
                <PaymentsParent playerId={auth.selfPlayerId ?? undefined} />
              )}
              {current === "asistencia" && <Attendance />}
              {current === "chats" && chats}
              {current === "ajustes" && role === "admin" && <ClubSettings />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

interface AdminStats {
  players: number;
  pendingDocs: number;
  approvedDocs: number;
  rejectedDocs: number;
  pendingPayments: number;
}

/** Número de filas de una consulta HEAD con `count: "exact"` (no descarga datos). */
async function countOf(
  q: PromiseLike<{ count: number | null; error: unknown }>,
  what: string,
): Promise<number> {
  const { count, error } = await q;
  if (error) console.error(`count(${what})`, error);
  return count ?? 0;
}

function useAdminStats(enabled: boolean): AdminStats | null {
  const [stats, setStats] = useState<AdminStats | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const head = { count: "exact" as const, head: true };
    const regs = (status: string) =>
      countOf(
        supabase.from("registrations").select("id", head).eq("doc_status", status),
        `registrations.${status}`,
      );
    Promise.all([
      countOf(supabase.from("players").select("id", head), "players"),
      regs("pending"),
      regs("approved"),
      regs("rejected"),
      countOf(supabase.from("payments").select("id", head).eq("status", "pending"), "payments"),
    ]).then(([players, pendingDocs, approvedDocs, rejectedDocs, pendingPayments]) => {
      if (active) setStats({ players, pendingDocs, approvedDocs, rejectedDocs, pendingPayments });
    });
    return () => {
      active = false;
    };
  }, [enabled]);
  return stats;
}

/** Próximos partidos programados (desde hoy). */
function useUpcomingMatchCount(): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    supabase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .gte("match_date", todayLocalISO())
      .then(({ count }) => setN(count ?? 0));
  }, []);
  return n;
}

/** Solicitud de rol (entrenador/staff) aún no aprobada por el club. */
function usePendingRoleRequest(): string | null {
  const auth = useAuth();
  const [requested, setRequested] = useState<string | null>(null);
  const userId = auth.user?.id;
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("registrations")
      .select("requested_role")
      .eq("user_id", userId)
      .eq("type", "adult")
      .maybeSingle()
      .then(({ data }) => setRequested(data?.requested_role ?? null));
  }, [userId]);
  if (requested !== "coach" && requested !== "staff") return null;
  return auth.roles.includes(requested) ? null : requested;
}

/**
 * Mensajes privados del club a esta familia aún sin leer (aviso destacado del
 * panel de adultos responsables). Solo se consulta si `familyId` está definido.
 */
function useUnreadClubMessages(familyId: string | null, userId: string | null): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!familyId || !userId) return;
    let active = true;
    supabase
      .from("private_messages")
      .select("id", { count: "exact", head: true })
      .eq("receiver_family_id", familyId)
      .eq("is_read", false)
      .neq("sender_id", userId)
      .then(({ count, error }) => {
        if (error) console.error("count(private_messages sin leer)", error);
        if (active) setN(count ?? 0);
      });
    return () => {
      active = false;
    };
  }, [familyId, userId]);
  return n;
}

function Home({ setView }: { setView: (v: View) => void }) {
  const auth = useAuth();
  const role = auth.role;
  const stats = useAdminStats(role === "admin");
  const upcoming = useUpcomingMatchCount();
  const pendingRole = usePendingRoleRequest();
  const displayName = auth.fullName || auth.user?.email || "Usuario";
  const isAdultFamilyProfile = role === "family" && auth.activeProfile?.kind === "adult";
  const hasChildren = (auth.family?.children.length ?? 0) > 0;
  const familyId = auth.family?.id ?? null;
  const unreadClubMessages = useUnreadClubMessages(
    role === "family" ? familyId : null,
    auth.user?.id ?? null,
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-gradient-to-br from-surface to-surface-elevated p-5">
        {isAdultFamilyProfile && hasChildren ? (
          <>
            <div className="text-xs uppercase tracking-widest text-primary">
              Panel de responsables
            </div>
            <h1 className="mt-1 text-2xl font-black">
              Bienvenidos responsables de {auth.family?.reference_code ?? "esta cuenta"}
            </h1>
            <div className="mt-3 rounded-lg border border-border bg-background p-3">
              <div className="text-sm font-semibold">{auth.fullName}</div>
              <div className="text-xs text-muted-foreground">{auth.user?.email}</div>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs uppercase tracking-widest text-primary">Bienvenido</div>
            <h1 className="mt-1 text-2xl font-black">{displayName}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {role === "admin" &&
                "Tienes control total: finanzas, validación documental, mensajería y cartelera."}
              {role === "coach" &&
                "Gestiona las convocatorias y la asistencia de tus equipos y comunícate con las familias."}
              {role === "senior" &&
                "Consulta tus convocatorias, tu cuota y los chats de tu equipo."}
              {role === "staff" && "Consulta la cartelera, los partidos y los avisos del club."}
              {role === "family" && "Consulta la cartelera, los partidos y los avisos del club."}
            </p>
          </>
        )}
      </div>

      {pendingRole && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <div className="font-semibold">Solicitud pendiente</div>
          <div className="text-muted-foreground">
            Has pedido el rol de {ROLE_LABELS[pendingRole as Role]}. El club revisará tu solicitud;
            mientras tanto puedes usar la app como cualquier otro miembro.
          </div>
        </div>
      )}

      {role === "admin" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Jugadores" value={stats?.players} />
          <Stat label="Registros aprobados" value={stats?.approvedDocs} tone="success" />
          <Stat label="Registros pendientes" value={stats?.pendingDocs} tone="warning" />
          <Stat label="Cuotas pendientes" value={stats?.pendingPayments} tone="destructive" />
        </div>
      )}

      {/* Familias: los accesos a Chats y Cuotas están en el menú; aquí solo se
          destacan las comunicaciones importantes pendientes de revisar. */}
      {role === "family" && unreadClubMessages > 0 && familyId && (
        <button
          onClick={() =>
            window.dispatchEvent(new CustomEvent("open-private-chat", { detail: { familyId } }))
          }
          className="flex w-full items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-left transition-colors hover:bg-primary/15"
        >
          <MessagesSquare className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <div className="font-semibold">
              {unreadClubMessages === 1
                ? "Tienes 1 mensaje del club sin leer"
                : `Tienes ${unreadClubMessages} mensajes del club sin leer`}
            </div>
            <div className="text-xs text-muted-foreground">
              Pulsa para abrir el chat privado con la administración.
            </div>
          </div>
        </button>
      )}

      {isAdultFamilyProfile && hasChildren && (
        <FamilyMatches onOpenCalendar={() => setView("calendarios")} />
      )}

      {(isAdultFamilyProfile || role === "senior" || role === "coach") && <PushToggle />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuickAction
          onClick={() => setView("calendarios")}
          title="Calendarios"
          desc={
            upcoming === null
              ? "Cargando…"
              : `${upcoming} partidos programados · filtra por equipo y fechas`
          }
        />
        <QuickAction
          onClick={() => setView("jornada")}
          title="Próxima jornada"
          desc={
            role === "admin" || role === "coach"
              ? "Partidos de los próximos 7 días · exportar imagen"
              : "Partidos de los próximos 7 días"
          }
        />
        {role !== "family" && (
          <QuickAction
            onClick={() => setView("chats")}
            title="Chats del club"
            desc="Equipo, familias y difusión"
          />
        )}
        {role === "admin" && (
          <>
            <QuickAction
              onClick={() => setView("validacion")}
              title="Validar documentos"
              desc={`${stats?.pendingDocs ?? "…"} pendientes · ${stats?.rejectedDocs ?? "…"} rechazados`}
            />
            <QuickAction
              onClick={() => setView("solicitudes")}
              title="Solicitudes de equipo y rol"
              desc="Equipos y roles pedidos al registrarse"
            />
          </>
        )}
        {role === "coach" && (
          <QuickAction
            onClick={() => setView("asistencia")}
            title="Control de asistencia"
            desc="Entreno y partido"
          />
        )}
        {(role === "family" || role === "senior") && (
          <>
            {role === "senior" && (
              <QuickAction
                onClick={() => setView("pagos")}
                title="Mis cuotas"
                desc="Estado, cómo pagar y justificantes"
              />
            )}
            <QuickAction
              onClick={() => setView("documentacion")}
              title="Documentación"
              desc={
                isAdultFamilyProfile
                  ? "Documentos de toda la familia y fichas federativas"
                  : "Estado de tus documentos y ficha federativa"
              }
            />
          </>
        )}
      </div>

      {isAdultFamilyProfile && <AddChildrenDialog />}

      {isAdultFamilyProfile && hasChildren && <ChangePinCard />}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | undefined;
  tone?: "success" | "warning" | "destructive";
}) {
  const toneCls =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "destructive"
          ? "text-destructive"
          : "text-primary";
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <div className={`text-3xl font-black ${toneCls}`}>{value ?? "…"}</div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

function QuickAction({
  title,
  desc,
  onClick,
}: {
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:border-primary hover:bg-surface-elevated"
    >
      <div className="font-semibold">{title}</div>
      <div className="text-xs text-muted-foreground">{desc}</div>
    </button>
  );
}
