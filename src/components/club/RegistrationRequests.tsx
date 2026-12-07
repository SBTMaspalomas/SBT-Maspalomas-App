import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Inbox, RefreshCw, Check, X, UserCog, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { userMessage } from "@/lib/errors";

interface RoleRequest {
  registrationId: string;
  userId: string;
  name: string;
  email: string | null;
  role: "coach" | "staff";
  hasChildren: boolean;
}

interface TeamRequest {
  registrationId: string;
  playerId: string;
  playerName: string;
  currentTeam: string | null;
  requestedTeamId: string;
  requestedTeam: string;
  hasPrimaryTeam: boolean;
}

/**
 * «Solicitudes» (administrador). En el registro, las familias piden un equipo
 * para cada hijo (y los senior para sí mismos) y algunos adultos piden ser
 * entrenador o staff. Nada de eso se aplica solo: el club lo confirma aquí.
 * (Decisiones P1 y P2 en GUIA_DECISIONES.md.)
 */
export function RegistrationRequests() {
  const [roleRequests, setRoleRequests] = useState<RoleRequest[]>([]);
  const [teamRequests, setTeamRequests] = useState<TeamRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [regsRes, rolesRes, playersRes, ptRes, teamsRes, famRes] = await Promise.all([
      supabase
        .from("registrations")
        .select("id, user_id, type, full_name, email, requested_role, requested_team_id, player_id")
        .or("requested_role.in.(coach,staff),requested_team_id.not.is.null")
        .order("created_at", { ascending: true }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("players").select("id, full_name, team_id, family_id"),
      supabase.from("player_teams").select("player_id, team_id"),
      supabase.from("teams").select("id, name, category"),
      supabase.from("families_meta").select("id, head_profile_id"),
    ]);
    const err =
      regsRes.error ??
      rolesRes.error ??
      playersRes.error ??
      ptRes.error ??
      teamsRes.error ??
      famRes.error;
    if (err) toast.error(userMessage(err, "No se pudieron cargar las solicitudes"));

    const roleSet = new Set((rolesRes.data ?? []).map((r) => `${r.user_id}|${r.role}`));
    const players = new Map((playersRes.data ?? []).map((p) => [p.id, p]));
    const inTeam = new Set((ptRes.data ?? []).map((r) => `${r.player_id}|${r.team_id}`));
    const teamName = (id: string | null) => {
      const t = (teamsRes.data ?? []).find((x) => x.id === id);
      return t ? `${t.name} (${t.category})` : null;
    };
    const familyOf = new Map((famRes.data ?? []).map((f) => [f.head_profile_id, f.id]));
    const familiesWithKids = new Set((playersRes.data ?? []).map((p) => p.family_id));

    const rr: RoleRequest[] = [];
    const tr: TeamRequest[] = [];
    for (const r of regsRes.data ?? []) {
      if (
        r.type === "adult" &&
        r.user_id &&
        (r.requested_role === "coach" || r.requested_role === "staff") &&
        !roleSet.has(`${r.user_id}|${r.requested_role}`)
      ) {
        const fam = familyOf.get(r.user_id);
        rr.push({
          registrationId: r.id,
          userId: r.user_id,
          name: r.full_name ?? "—",
          email: r.email,
          role: r.requested_role,
          hasChildren: !!fam && familiesWithKids.has(fam),
        });
      }
      if (r.requested_team_id && r.player_id) {
        const p = players.get(r.player_id);
        // Ya está en ese equipo → la solicitud está cumplida.
        if (!p || p.team_id === r.requested_team_id) continue;
        if (inTeam.has(`${p.id}|${r.requested_team_id}`)) continue;
        tr.push({
          registrationId: r.id,
          playerId: p.id,
          playerName: p.full_name,
          currentTeam: teamName(p.team_id),
          requestedTeamId: r.requested_team_id,
          requestedTeam: teamName(r.requested_team_id) ?? "Equipo eliminado",
          hasPrimaryTeam: !!p.team_id,
        });
      }
    }
    setRoleRequests(rr);
    setTeamRequests(tr);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dismiss = async (registrationId: string, what: "role" | "team") => {
    setBusy(registrationId + what);
    const { error } = await supabase
      .from("registrations")
      .update(what === "role" ? { requested_role: null } : { requested_team_id: null })
      .eq("id", registrationId);
    setBusy(null);
    if (error) return toast.error(userMessage(error));
    toast.success("Solicitud descartada");
    load();
  };

  const grantRole = async (req: RoleRequest) => {
    setBusy(req.registrationId + "role");
    try {
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: req.userId, role: req.role });
      if (error) throw error;
      // Sin hijos a su cargo, el rol «Familia» que se da por defecto sobra.
      if (!req.hasChildren) {
        await supabase.from("user_roles").delete().eq("user_id", req.userId).eq("role", "family");
      }
      toast.success(
        `${req.name} ya es ${ROLE_LABELS[req.role as Role].toLowerCase()}.${
          req.role === "coach" ? " Asígnale sus equipos en «Miembros»." : ""
        }`,
      );
      load();
    } catch (err) {
      toast.error(userMessage(err, "No se pudo conceder el rol"));
    } finally {
      setBusy(null);
    }
  };

  const assignTeam = async (req: TeamRequest) => {
    setBusy(req.registrationId + "team");
    try {
      const { error } = await supabase
        .from("player_teams")
        .upsert(
          { player_id: req.playerId, team_id: req.requestedTeamId },
          { onConflict: "player_id,team_id", ignoreDuplicates: true },
        );
      if (error) throw error;
      // Si aún no tenía equipo principal, este pasa a serlo.
      if (!req.hasPrimaryTeam) {
        const { error: e2 } = await supabase
          .from("players")
          .update({ team_id: req.requestedTeamId })
          .eq("id", req.playerId);
        if (e2) throw e2;
      }
      toast.success(`${req.playerName} asignado a ${req.requestedTeam}`);
      load();
    } catch (err) {
      toast.error(userMessage(err, "No se pudo asignar el equipo"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Inbox className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-black">Solicitudes</h2>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={load}
          disabled={loading}
          aria-label="Recargar"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" /> Equipos solicitados ({teamRequests.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!loading && teamRequests.length === 0 && (
            <p className="text-sm text-muted-foreground">No hay solicitudes de equipo.</p>
          )}
          {teamRequests.map((r) => (
            <div
              key={r.registrationId}
              className="flex flex-wrap items-center gap-2 rounded border border-border bg-background p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{r.playerName}</div>
                <div className="text-xs text-muted-foreground">
                  Pide: <span className="text-foreground">{r.requestedTeam}</span>
                  {" · "}Ahora: {r.currentTeam ?? "sin equipo"}
                </div>
              </div>
              <Button size="sm" onClick={() => assignTeam(r)} disabled={busy !== null}>
                <Check className="mr-1 h-3.5 w-3.5" /> Asignar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => dismiss(r.registrationId, "team")}
                disabled={busy !== null}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Descartar
              </Button>
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">
            Para cambiar el equipo de alguien sin solicitud, usa «Equipos» → asignación de
            jugadores.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCog className="h-4 w-4" /> Roles solicitados ({roleRequests.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!loading && roleRequests.length === 0 && (
            <p className="text-sm text-muted-foreground">No hay solicitudes de rol.</p>
          )}
          {roleRequests.map((r) => (
            <div
              key={r.registrationId}
              className="flex flex-wrap items-center gap-2 rounded border border-border bg-background p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{r.name}</div>
                <div className="text-xs text-muted-foreground">
                  {r.email ?? ""} · pide ser{" "}
                  <span className="text-foreground">{ROLE_LABELS[r.role as Role]}</span>
                </div>
              </div>
              <Button size="sm" onClick={() => grantRole(r)} disabled={busy !== null}>
                <Check className="mr-1 h-3.5 w-3.5" /> Conceder
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => dismiss(r.registrationId, "role")}
                disabled={busy !== null}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Descartar
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
