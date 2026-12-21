import { useState, useMemo, useEffect } from "react";
import { useAuth, type FamilyChild } from "@/lib/auth-context";
import { useMatches } from "@/hooks/use-matches";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  UserCog,
  Baby,
  ShieldCheck,
  CalendarDays,
  ArrowLeft,
  LogOut,
  Trophy,
  Dumbbell,
  Megaphone,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSignedPlayerDoc } from "@/lib/storage";
import { AvatarUpload } from "./AvatarUpload";
import { PinPad } from "./PinPad";
import { weekRangeLocal } from "@/lib/dates";

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function ageFrom(birth: string | null) {
  if (!birth) return null;
  const b = new Date(birth);
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a;
}

export function FamilySelector() {
  const auth = useAuth();
  // pick: elegir perfil · pin: introducir PIN · create: crear PIN (primera vez)
  const [mode, setMode] = useState<"pick" | "pin" | "create">("pick");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [firstPin, setFirstPin] = useState<string | null>(null);

  const family = auth.family;
  const children = family?.children ?? [];

  const back = () => {
    setMode("pick");
    setFirstPin(null);
    setResetKey((k) => k + 1);
  };

  const handleSubmitPin = async (value: string) => {
    setBusy(true);
    const result = await auth.selectAdult(value);
    setBusy(false);
    if (result === "ok") {
      toast.success("Bienvenido, adulto responsable");
      return;
    }
    setResetKey((k) => k + 1);
    if (result === "not_set") {
      toast.info("Todavía no tienes PIN. Créalo ahora.");
      setMode("create");
    } else if (result === "locked") {
      toast.error("Demasiados intentos fallidos. Espera 5 minutos y vuelve a probar.");
    } else {
      toast.error("PIN incorrecto");
    }
  };

  // Crear PIN: se pide dos veces para evitar errores de tecleo.
  const handleCreatePin = async (value: string) => {
    if (!firstPin) {
      setFirstPin(value);
      setResetKey((k) => k + 1);
      return;
    }
    if (value !== firstPin) {
      toast.error("Los dos PIN no coinciden. Empieza de nuevo.");
      setFirstPin(null);
      setResetKey((k) => k + 1);
      return;
    }
    setBusy(true);
    try {
      await auth.setAdultPin(value);
      const result = await auth.selectAdult(value);
      if (result === "ok") toast.success("PIN creado. Recuérdalo: lo necesitarás para entrar.");
    } catch (err) {
      console.error(err);
      toast.error("No se pudo guardar el PIN. Inténtalo de nuevo.");
      setFirstPin(null);
      setResetKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  };

  if (mode === "pin" || mode === "create") {
    const creating = mode === "create";
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-background to-surface p-6">
        <div className="mx-auto max-w-sm space-y-6 text-center">
          <button
            onClick={back}
            className="mx-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> volver a perfiles
          </button>
          <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
            <ShieldCheck className="h-10 w-10" />
          </div>
          <div>
            <h2 className="text-2xl font-black">Adultos Responsables</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {!creating && "Introduce el PIN de 4 dígitos para acceder."}
              {creating && !firstPin && "Elige un PIN de 4 dígitos para proteger este perfil."}
              {creating && firstPin && "Repite el PIN para confirmarlo."}
            </p>
          </div>
          <PinPad
            resetKey={resetKey}
            disabled={busy}
            label={creating ? "Nuevo PIN" : "PIN"}
            onComplete={creating ? handleCreatePin : handleSubmitPin}
          />
          <p className="text-[11px] text-muted-foreground">
            El PIN evita que los menores entren en el perfil de los adultos. Si lo olvidas, pide al
            club que lo restablezca.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-background to-surface px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="text-center">
          <div className="text-xs uppercase tracking-widest text-primary">SBT Maspalomas</div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">Escoge tu avatar para entrar</h1>
          {family?.reference_code && (
            <p className="mt-2 text-sm text-muted-foreground">
              Cuenta{" "}
              <span className="font-mono font-semibold text-foreground">
                {family.reference_code}
              </span>
            </p>
          )}
        </div>

        <div className="mx-auto grid grid-cols-2 gap-4 sm:grid-cols-4">
          <ProfileTile
            label="Adultos Responsables"
            sub="PIN protegido"
            tone="primary"
            icon={<UserCog className="h-10 w-10" />}
            onClick={() => setMode("pin")}
          />
          {children.map((c) => (
            <ChildTile key={c.id} child={c} onClick={() => auth.selectChild(c.id)} />
          ))}
          {children.length === 0 && (
            <div className="col-span-1 rounded-2xl border border-dashed border-border bg-surface p-4 text-center text-xs text-muted-foreground sm:col-span-3">
              Aún no hay hijos vinculados a esta cuenta. Entra como adulto responsable y pulsa
              «Añadir hijo/a» para inscribirlos.
            </div>
          )}
        </div>

        {/* Resumen de equipos y cuotas */}
        <FamilyTeams children={children} />

        <FamilyAgenda children={children} />

        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={() => auth.signOut()}>
            <LogOut className="mr-1 h-3.5 w-3.5" /> cerrar sesión
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProfileTile({
  label,
  sub,
  icon,
  tone,
  onClick,
}: {
  label: string;
  sub?: string;
  icon: React.ReactNode;
  tone?: "primary" | "child";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center gap-2 rounded-2xl p-3 transition-transform hover:-translate-y-1"
    >
      <div
        className={`grid h-24 w-24 place-items-center rounded-2xl shadow-lg ring-2 ring-transparent transition-all group-hover:ring-primary sm:h-28 sm:w-28 ${
          tone === "primary"
            ? "bg-gradient-to-br from-primary to-primary/60 text-primary-foreground"
            : "bg-gradient-to-br from-surface-elevated to-surface text-foreground"
        }`}
      >
        {icon}
      </div>
      <div className="text-center">
        <div className="text-sm font-bold">{label}</div>
        {sub && (
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{sub}</div>
        )}
      </div>
    </button>
  );
}

function ChildTile({ child, onClick }: { child: FamilyChild; onClick: () => void }) {
  const age = ageFrom(child.birth_date);
  const [teamName, setTeamName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const signedAvatar = useSignedPlayerDoc(avatarUrl);

  useEffect(() => {
    if (!child.team_id) return;
    supabase
      .from("teams")
      .select("id, name, category")
      .then(({ data }) => {
        const t = (data ?? []).find((x) => x.id === child.team_id);
        if (t) setTeamName(`${t.name} (${t.category})`);
      });
  }, [child.team_id]);

  useEffect(() => {
    supabase
      .from("players")
      .select("avatar_url")
      .eq("id", child.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && data.avatar_url) setAvatarUrl(data.avatar_url);
      });
  }, [child.id]);

  return (
    <div className="group flex flex-col items-center gap-2 rounded-2xl p-3 transition-transform hover:-translate-y-1">
      <div className="relative">
        <button
          onClick={onClick}
          className="grid h-24 w-24 place-items-center rounded-2xl bg-gradient-to-br from-success/70 to-primary/60 text-primary-foreground shadow-lg ring-2 ring-transparent transition-all group-hover:ring-primary sm:h-28 sm:w-28 overflow-hidden"
        >
          {signedAvatar ? (
            <img src={signedAvatar} alt={child.full_name} className="h-full w-full object-cover" />
          ) : (
            <span className="text-2xl font-black sm:text-3xl">{initials(child.full_name)}</span>
          )}
        </button>
        <AvatarUpload
          currentUrl={avatarUrl}
          entityId={child.id}
          entityType="player"
          onUploaded={(url) => setAvatarUrl(url)}
        />
      </div>
      <button onClick={onClick} className="text-center">
        <div className="text-sm font-bold">{child.full_name}</div>
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {teamName ?? (child.team_id ? "Cargando..." : "SIN EQUIPO")}
        </div>
        {age !== null && <div className="text-[10px] text-muted-foreground">{age} años</div>}
      </button>
    </div>
  );
}

function FamilyTeams({ children }: { children: FamilyChild[] }) {
  const [teams, setTeams] = useState<Array<{ id: string; name: string; category: string }>>([]);

  useEffect(() => {
    const teamKeys = children.map((c) => c.team_id).filter(Boolean) as string[];
    if (teamKeys.length > 0) {
      supabase
        .from("teams")
        .select("id, name, category")
        .then(({ data }) => {
          if (data) setTeams(data);
        });
    }
  }, [children]);

  if (children.length === 0) return null;

  return (
    <div className="space-y-4">
      {teams.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-black uppercase tracking-wide">Equipos</h3>
          </div>
          <div className="space-y-2">
            {children.map((child) => {
              const team = teams.find((t) => t.id === child.team_id);
              if (!team) return null;
              return (
                <div
                  key={child.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-background p-3"
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                    <Baby className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{child.full_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {team.name} · {team.category}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface WeekItem {
  key: string;
  date: string;
  time: string | null;
  kind: "match" | "training";
  childName: string;
  detail: string;
}

interface PinnedNotice {
  id: string;
  title: string;
  body: string | null;
}

/**
 * Destacados bajo los avatares: partidos y entrenamientos de la familia en la
 * semana en curso (lunes a domingo) y los avisos fijados del club en la Cartelera.
 * Tiene en cuenta todos los equipos de cada hijo (principal + `player_teams`) y
 * las convocatorias en las que le han «doblado».
 */
function FamilyAgenda({ children }: { children: FamilyChild[] }) {
  const { matches } = useMatches();
  const [teamsByChild, setTeamsByChild] = useState<Map<string, Set<string>>>(new Map());
  const [trainings, setTrainings] = useState<WeekItem[]>([]);
  const [notices, setNotices] = useState<PinnedNotice[]>([]);
  const week = useMemo(() => weekRangeLocal(), []);
  const childKey = children.map((c) => `${c.id}:${c.team_id ?? ""}`).join(",");

  useEffect(() => {
    if (children.length === 0) return;
    let active = true;
    const ids = children.map((c) => c.id);
    (async () => {
      const [ptRes, convRes, extraRes, annRes] = await Promise.all([
        supabase.from("player_teams").select("player_id, team_id").in("player_id", ids),
        supabase
          .from("convocatorias")
          .select("id, team_id, date, time, location, type")
          .eq("type", "training")
          .gte("date", week.start)
          .lte("date", week.end),
        supabase
          .from("convocatoria_extra_players")
          .select("convocatoria_id, player_id")
          .in("player_id", ids),
        supabase
          .from("announcements")
          .select("id, title, body")
          .eq("pinned", true)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);
      if (!active) return;
      const byChild = new Map<string, Set<string>>();
      children.forEach((c) => byChild.set(c.id, new Set(c.team_id ? [c.team_id] : [])));
      (ptRes.data ?? []).forEach((r) => byChild.get(r.player_id)?.add(r.team_id));
      setTeamsByChild(byChild);

      const doubled = new Map<string, string[]>(); // convocatoria → hijos doblados
      (extraRes.data ?? []).forEach((r) =>
        doubled.set(r.convocatoria_id, [...(doubled.get(r.convocatoria_id) ?? []), r.player_id]),
      );
      const items: WeekItem[] = [];
      (convRes.data ?? []).forEach((cv) => {
        children.forEach((c) => {
          const inTeam = !!cv.team_id && byChild.get(c.id)?.has(cv.team_id);
          if (!inTeam && !(doubled.get(cv.id) ?? []).includes(c.id)) return;
          items.push({
            key: `t-${cv.id}-${c.id}`,
            date: cv.date,
            time: cv.time,
            kind: "training",
            childName: c.full_name,
            detail: cv.location ? `Entrenamiento · ${cv.location}` : "Entrenamiento",
          });
        });
      });
      setTrainings(items);
      setNotices((annRes.data ?? []) as PinnedNotice[]);
    })();
    return () => {
      active = false;
    };
    // childKey resume `children`; week es fijo durante la vida del componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childKey, week]);

  const items = useMemo(() => {
    const rows: WeekItem[] = [...trainings];
    children.forEach((c) => {
      const teamIds = teamsByChild.get(c.id);
      if (!teamIds) return;
      matches
        .filter(
          (m) =>
            !!m.team_id &&
            teamIds.has(m.team_id) &&
            m.status === "scheduled" &&
            m.match_date >= week.start &&
            m.match_date <= week.end,
        )
        .forEach((m) =>
          rows.push({
            key: `m-${m.id}-${c.id}`,
            date: m.match_date,
            time: m.match_time,
            kind: "match",
            childName: c.full_name,
            detail: `vs ${m.opponent} · ${m.is_home ? "en casa" : "fuera"}`,
          }),
        );
    });
    return rows.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
  }, [matches, children, teamsByChild, trainings, week]);

  if (children.length === 0) return null;

  return (
    <div className="space-y-4">
      {notices.length > 0 && (
        <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4">
          <div className="mb-2 flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-warning" />
            <h3 className="text-sm font-black uppercase tracking-wide">Avisos del club</h3>
          </div>
          <ul className="space-y-1.5">
            {notices.map((n) => (
              <li key={n.id} className="text-sm">
                <span className="font-semibold">{n.title}</span>
                {n.body && <span className="text-muted-foreground"> — {n.body}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-black uppercase tracking-wide">Plan semanal</h3>
          <span className="ml-auto rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
            Semana en curso
          </span>
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin partidos ni entrenamientos programados esta semana.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((it) => (
              <li
                key={it.key}
                className="flex items-start gap-3 rounded-lg border border-border bg-background p-3"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                  {it.kind === "match" ? (
                    <Trophy className="h-4 w-4" />
                  ) : (
                    <Dumbbell className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm">
                    <span className="font-semibold">
                      {new Date(`${it.date}T00:00:00`).toLocaleDateString("es-ES", {
                        weekday: "long",
                        day: "2-digit",
                        month: "short",
                      })}
                      {it.time ? ` · ${it.time.slice(0, 5)}` : ""}
                    </span>
                    <span className="text-muted-foreground">
                      {it.kind === "match" ? " — juega " : " — entrena "}
                    </span>
                    <span className="font-bold">{it.childName.split(" ")[0]}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{it.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
