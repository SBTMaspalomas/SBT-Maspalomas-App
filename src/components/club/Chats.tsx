import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { userMessage } from "@/lib/errors";
import { uniqueChannelName } from "@/lib/realtime";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Send,
  Megaphone,
  Users,
  Baby,
  MessageSquareLock,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Dumbbell,
  Briefcase,
} from "lucide-react";
import { channelKey, effectiveState, type ChatChannelConfig } from "@/lib/chatChannels";

type ChannelKind = "team" | "family" | "broadcast" | "private" | "admins" | "coaches" | "staff";

interface Channel {
  id: string;
  label: string;
  icon: typeof Users;
  kind: ChannelKind;
  teamId?: string;
  familyId?: string; // private (admin<->family)
  familyLabel?: string;
  canWrite: boolean;
  readOnlyReason?: string; // e.g. canal cerrado por el administrador
  restricted?: string; // reason if restricted (e.g. U12)
}

interface TeamRow {
  id: string;
  name: string;
  category: string;
  age_category: string | null;
}
interface PlayerRow {
  id: string;
  team_id: string | null;
}
interface FamilyRow {
  id: string;
  reference_code: string | null;
  head_profile_id: string | null;
  head_email: string | null;
}
interface GroupMsg {
  id: string;
  channel_type: "team" | "family" | "broadcast";
  team_id: string | null;
  sender_id: string;
  sender_name: string;
  message_text: string;
  created_at: string;
}
interface PrivateMsg {
  id: string;
  sender_id: string;
  receiver_family_id: string;
  message_text: string;
  is_read: boolean;
  created_at: string;
}

const isU12 = (t?: TeamRow) => (t?.age_category ?? "U14+") === "U12";

interface ChatsProps {
  /** Familia cuyo chat privado debe abrirse al montar (lo dispara el admin desde Miembros). */
  initialPrivateFamilyId?: string | null;
  /** Se llama cuando el chat privado solicitado ya se ha seleccionado. */
  onConsumedPrivateChat?: () => void;
}

export function Chats({ initialPrivateFamilyId, onConsumedPrivateChat }: ChatsProps = {}) {
  const { user, role, roles, fullName, family, activeProfile, selfPlayerId, coachTeamIds } =
    useAuth();
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [families, setFamilies] = useState<FamilyRow[]>([]);
  // Equipos (principal + adicionales) de cada jugador propio: hijos o ficha senior.
  const [teamsByPlayer, setTeamsByPlayer] = useState<Map<string, string[]>>(new Map());
  const [channelConfig, setChannelConfig] = useState<Map<string, ChatChannelConfig>>(new Map());
  const [groupMsgs, setGroupMsgs] = useState<GroupMsg[]>([]);
  const [privateMsgs, setPrivateMsgs] = useState<PrivateMsg[]>([]);
  const [active, setActive] = useState<string>("");
  const [text, setText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const isChildProfile = role === "family" && activeProfile?.kind === "child";
  const isAdultFamily = role === "family" && activeProfile?.kind === "adult";
  const currentChildId =
    isChildProfile && activeProfile.kind === "child" ? activeProfile.childId : null;

  // Load reference data
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const ownPlayerIds = [
        ...(family?.children ?? []).map((c) => c.id),
        ...(selfPlayerId ? [selfPlayerId] : []),
      ];
      const [teamsR, playersR, extraR, familiesR, configR] = await Promise.all([
        supabase.from("teams").select("id, name, category, age_category").order("name"),
        ownPlayerIds.length
          ? supabase.from("players").select("id, team_id").in("id", ownPlayerIds)
          : Promise.resolve({ data: [] as PlayerRow[], error: null }),
        ownPlayerIds.length
          ? supabase.from("player_teams").select("player_id, team_id").in("player_id", ownPlayerIds)
          : Promise.resolve({ data: [] as { player_id: string; team_id: string }[], error: null }),
        role === "admin"
          ? supabase
              .from("families_meta")
              .select("id, reference_code, head_profile_id, head_email")
              .order("reference_code")
          : Promise.resolve({ data: [], error: null } as { data: FamilyRow[]; error: null }),
        supabase.from("chat_channels").select("channel_key, kind, team_id, enabled, status"),
      ]);
      if (!active) return;
      setTeams((teamsR.data ?? []) as TeamRow[]);
      const byPlayer = new Map<string, string[]>();
      const add = (pid: string, tid: string | null) => {
        if (!tid) return;
        const arr = byPlayer.get(pid) ?? [];
        if (!arr.includes(tid)) arr.push(tid);
        byPlayer.set(pid, arr);
      };
      (playersR.data ?? []).forEach((p) => add(p.id, p.team_id));
      (extraR.data ?? []).forEach((r) => add(r.player_id, r.team_id));
      setTeamsByPlayer(byPlayer);
      setFamilies((familiesR.data ?? []) as FamilyRow[]);
      const cfgMap = new Map<string, ChatChannelConfig>();
      ((configR.data ?? []) as ChatChannelConfig[]).forEach((c) => cfgMap.set(c.channel_key, c));
      setChannelConfig(cfgMap);
    })();
    return () => {
      active = false;
    };
  }, [user, role, family, selfPlayerId]);

  // Build channel list
  const channels = useMemo<Channel[]>(() => {
    if (!user || !role) return [];
    const list: Channel[] = [];
    const teamById = new Map(teams.map((t) => [t.id, t]));
    const teamsOf = (playerId: string) =>
      (teamsByPlayer.get(playerId) ?? [])
        .map((id) => teamById.get(id))
        .filter((x): x is TeamRow => !!x);
    const teamChannel = (t: TeamRow): Channel => ({
      id: `team-${t.id}`,
      kind: "team",
      teamId: t.id,
      label: `Equipo · ${t.name}`,
      icon: Users,
      canWrite: true,
    });
    const readOnlyBroadcast: Channel = {
      id: "broadcast",
      kind: "broadcast",
      label: "Canal de Difusión",
      icon: Megaphone,
      canWrite: false,
    };

    // Canales de rol (Administradores / Entrenadores / Staff). El admin participa
    // en los tres; entrenadores y staff en el suyo. Se basan en el array de roles
    // (un usuario puede tener varios) y no van asociados a ningún equipo.
    const roleSet = new Set(roles);
    if (roleSet.has("admin")) {
      list.push({
        id: "admins",
        kind: "admins",
        label: "Administradores",
        icon: ShieldCheck,
        canWrite: true,
      });
      list.push({
        id: "coaches",
        kind: "coaches",
        label: "Entrenadores",
        icon: Dumbbell,
        canWrite: true,
      });
      list.push({ id: "staff", kind: "staff", label: "Staff", icon: Briefcase, canWrite: true });
    } else {
      if (roleSet.has("coach"))
        list.push({
          id: "coaches",
          kind: "coaches",
          label: "Entrenadores",
          icon: Dumbbell,
          canWrite: true,
        });
      if (roleSet.has("staff"))
        list.push({ id: "staff", kind: "staff", label: "Staff", icon: Briefcase, canWrite: true });
    }

    if (role === "admin") {
      teams.forEach((t) => {
        if (!isU12(t)) {
          list.push({
            id: `team-${t.id}`,
            kind: "team",
            teamId: t.id,
            label: `Equipo · ${t.name}`,
            icon: Users,
            canWrite: true,
          });
        }
        list.push({
          id: `family-${t.id}`,
          kind: "family",
          teamId: t.id,
          label: `Familias · ${t.name}`,
          icon: Baby,
          canWrite: true,
        });
      });
      list.push({
        id: "broadcast",
        kind: "broadcast",
        label: "Canal de Difusión",
        icon: Megaphone,
        canWrite: true,
      });
      families
        .filter((f) => f.head_profile_id)
        .forEach((f) => {
          list.push({
            id: `private-${f.id}`,
            kind: "private",
            familyId: f.id,
            familyLabel: f.reference_code || f.head_email || "Familia",
            label: `Privado · ${f.reference_code || f.head_email || "Familia"}`,
            icon: MessageSquareLock,
            canWrite: true,
          });
        });
    } else if (role === "coach") {
      coachTeamIds.forEach((tid) => {
        const t = teamById.get(tid);
        if (!t) return;
        if (!isU12(t)) list.push(teamChannel(t));
        list.push({
          id: `family-${t.id}`,
          kind: "family",
          teamId: t.id,
          label: `Familias · ${t.name}`,
          icon: Baby,
          canWrite: true,
        });
      });
      list.push({ ...readOnlyBroadcast, canWrite: true });
    } else if (role === "family") {
      const children = family?.children ?? [];
      if (isChildProfile) {
        // Perfil del hijo: solo el chat de sus equipos que no sean U12.
        teamsOf(currentChildId ?? "")
          .filter((t) => !isU12(t))
          .forEach((t) => list.push(teamChannel(t)));
      } else {
        // Adulto responsable: chat de familias de cada equipo de sus hijos y,
        // si el equipo no es U12, también el chat de equipo (decisión P4).
        children.forEach((c) =>
          teamsOf(c.id).forEach((t) => {
            list.push({
              id: `family-${t.id}`,
              kind: "family",
              teamId: t.id,
              label: `Familias · ${t.name}`,
              icon: Baby,
              canWrite: true,
            });
            if (!isU12(t)) list.push(teamChannel(t));
          }),
        );
        list.push(readOnlyBroadcast);
      }
      // Chat privado con la administración (solo adulto).
      if (isAdultFamily && family) {
        list.push({
          id: `private-${family.id}`,
          kind: "private",
          familyId: family.id,
          label: "Privado · Administración",
          icon: MessageSquareLock,
          canWrite: true,
        });
      }
    } else if (role === "senior" || role === "staff") {
      // Senior: chat de sus equipos (no U12). Ambos: difusión en solo lectura.
      if (role === "senior" && selfPlayerId) {
        teamsOf(selfPlayerId)
          .filter((t) => !isU12(t))
          .forEach((t) => list.push(teamChannel(t)));
      }
      list.push(readOnlyBroadcast);
    }

    // Aplica la configuración del administrador a los canales gestionables:
    // los desactivados/archivados se ocultan y los cerrados quedan en solo lectura.
    // Los canales privados (admin<->familia) no se gestionan desde aquí.
    const configured = list.flatMap<Channel>((c) => {
      if (c.kind === "private") return [c];
      const st = effectiveState(channelConfig.get(channelKey(c.kind, c.teamId)));
      if (!st.visible) return [];
      if (!st.writable)
        return [{ ...c, canWrite: false, readOnlyReason: "Canal cerrado por el administrador." }];
      return [c];
    });

    // De-duplicate by id
    const seen = new Set<string>();
    return configured.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  }, [
    user,
    role,
    roles,
    teams,
    coachTeamIds,
    families,
    teamsByPlayer,
    selfPlayerId,
    family,
    isChildProfile,
    isAdultFamily,
    currentChildId,
    channelConfig,
  ]);

  // Auto-select first channel
  useEffect(() => {
    if (channels.length && !channels.find((c) => c.id === active)) setActive(channels[0].id);
    if (!channels.length) setActive("");
  }, [channels, active]);

  // El admin abre un chat privado concreto desde Miembros: cuando la lista de
  // canales ya incluye el privado de esa familia, seleccionarlo directamente.
  useEffect(() => {
    if (!initialPrivateFamilyId) return;
    const match = channels.find((c) => c.id === `private-${initialPrivateFamilyId}`);
    if (match) {
      setActive(match.id);
      onConsumedPrivateChat?.();
    }
  }, [initialPrivateFamilyId, channels, onConsumedPrivateChat]);

  // Listen for admin "open private chat" event
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ familyId: string }>).detail;
      if (!detail?.familyId) return;
      const target = `private-${detail.familyId}`;
      const match = channels.find((c) => c.id === target);
      if (match) setActive(match.id);
    };
    window.addEventListener("open-private-chat", onOpen);
    return () => window.removeEventListener("open-private-chat", onOpen);
  }, [channels]);

  const channel = channels.find((c) => c.id === active);

  // La carga y la suscripción dependen solo de la IDENTIDAD del canal activo
  // (tipo, equipo, familia), no del objeto `channel`: la lista de canales se
  // recalcula varias veces mientras llegan equipos/configuración y cada vez crea
  // objetos nuevos. Depender del objeto rehacía la suscripción en bucle.
  const channelKind = channel?.kind;
  const channelTeamId = channel?.teamId;
  const channelFamilyId = channel?.familyId;
  const userId = user?.id;

  // Load messages for active channel and subscribe realtime
  useEffect(() => {
    if (!channelKind || !userId) return;
    let cancelled = false;

    (async () => {
      if (channelKind === "private" && channelFamilyId) {
        const { data } = await supabase
          .from("private_messages")
          .select("id, sender_id, receiver_family_id, message_text, is_read, created_at")
          .eq("receiver_family_id", channelFamilyId)
          .order("created_at", { ascending: true });
        if (cancelled) return;
        setPrivateMsgs((data ?? []) as PrivateMsg[]);
        // Mark incoming as read (family reading admin msgs, or admin reading family msgs)
        const unread = (data ?? [])
          .filter((m) => !m.is_read && m.sender_id !== userId)
          .map((m) => m.id);
        if (unread.length) {
          supabase
            .from("private_messages")
            .update({ is_read: true })
            .in("id", unread)
            .then(({ error }) => {
              if (error) console.error("Chats: error marcando mensajes como leídos", error);
            });
        }
      } else {
        let q = supabase
          .from("team_messages")
          .select("id, channel_type, team_id, sender_id, sender_name, message_text, created_at")
          .eq("channel_type", channelKind)
          .order("created_at", { ascending: true })
          .limit(200);
        if (channelKind !== "broadcast" && channelTeamId) q = q.eq("team_id", channelTeamId);
        const { data } = await q;
        if (cancelled) return;
        setGroupMsgs((data ?? []) as GroupMsg[]);
      }
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }), 30);
    })();

    // Realtime (nombre único por suscripción: ver uniqueChannelName).
    const baseName =
      channelKind === "private"
        ? `private-${channelFamilyId}`
        : `team-${channelKind}-${channelTeamId ?? "all"}`;
    const ch = supabase
      .channel(uniqueChannelName(baseName))
      .on(
        "postgres_changes",
        channelKind === "private"
          ? {
              event: "INSERT",
              schema: "public",
              table: "private_messages",
              filter: `receiver_family_id=eq.${channelFamilyId}`,
            }
          : channelTeamId
            ? {
                event: "INSERT",
                schema: "public",
                table: "team_messages",
                filter: `team_id=eq.${channelTeamId}`,
              }
            : // Difusión: sin team_id, no filtramos por columna en el servidor. El filtro
              // por channel_type no entrega los eventos de forma fiable, así que
              // escuchamos todos los INSERT (RLS ya limita las filas visibles) y
              // filtramos por channel_type en el cliente, más abajo.
              { event: "INSERT", schema: "public", table: "team_messages" },
        (payload) => {
          if (channelKind === "private") {
            const msg = payload.new as PrivateMsg;
            setPrivateMsgs((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          } else {
            const msg = payload.new as GroupMsg;
            if (msg.channel_type !== channelKind) return;
            if (channelTeamId && msg.team_id !== channelTeamId) return;
            setGroupMsgs((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          }
          setTimeout(
            () => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }),
            30,
          );
        },
      )
      .subscribe((status, err) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
          console.error(`Chats: la suscripción en tiempo real falló (${status})`, err);
      });

    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [channelKind, channelTeamId, channelFamilyId, userId]);

  const send = useCallback(async () => {
    if (!user || !channel || !text.trim()) return;
    const body = text.trim();
    setText("");
    const scrollToEnd = () =>
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }), 30);
    // Añadimos el mensaje al estado a partir de la fila devuelta por la BD (no de un
    // id temporal): así aparece de inmediato en todos los canales —incluido el de
    // difusión, donde el eco de realtime no llega de forma fiable— y la
    // deduplicación por id evita duplicados cuando además sí llegue el evento.
    if (channel.kind === "private" && channel.familyId) {
      const { data, error } = await supabase
        .from("private_messages")
        .insert({ sender_id: user.id, receiver_family_id: channel.familyId, message_text: body })
        .select("id, sender_id, receiver_family_id, message_text, is_read, created_at")
        .single();
      if (error) {
        toast.error(userMessage(error, "No se pudo enviar el mensaje"));
        setText(body);
        return;
      }
      if (data) {
        const msg = data as PrivateMsg;
        setPrivateMsgs((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        scrollToEnd();
      }
    } else {
      const { data, error } = await supabase
        .from("team_messages")
        .insert({
          channel_type: channel.kind,
          team_id: channel.teamId ?? null,
          sender_id: user.id,
          // El nombre definitivo lo pone la base de datos a partir del perfil
          // (no se puede suplantar a otro remitente).
          sender_name: fullName || user.email || "Usuario",
          message_text: body,
        })
        .select("id, channel_type, team_id, sender_id, sender_name, message_text, created_at")
        .single();
      if (error) {
        toast.error(userMessage(error, "No se pudo enviar el mensaje"));
        setText(body);
        return;
      }
      if (data) {
        const msg = data as GroupMsg;
        setGroupMsgs((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        scrollToEnd();
      }
    }
  }, [user, channel, text, fullName]);

  if (!channels.length) {
    return (
      <Card>
        <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
          <ShieldAlert className="mx-auto h-6 w-6 text-warning" />
          <div className="font-semibold text-foreground">No hay chats disponibles</div>
          <p>
            {isChildProfile
              ? "Tu equipo es categoría U12: la comunicación se gestiona desde el chat de familias con los adultos responsables."
              : "Aún no tienes canales asignados."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const currentMsgs =
    channel?.kind === "private"
      ? privateMsgs.map((m) => ({
          id: m.id,
          mine: m.sender_id === user!.id,
          name: m.sender_id === user!.id ? "Yo" : role === "admin" ? "Familia" : "Administración",
          text: m.message_text,
        }))
      : groupMsgs.map((m) => ({
          id: m.id,
          mine: m.sender_id === user!.id,
          name: m.sender_name,
          text: m.message_text,
        }));

  return (
    <Card>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 sm:grid-cols-[240px_1fr]">
          <div className="max-h-[420px] overflow-y-auto border-b border-border sm:border-b-0 sm:border-r">
            {channels.map((c) => {
              const I = c.icon;
              const isActive = c.id === active;
              return (
                <button
                  key={c.id}
                  onClick={() => setActive(c.id)}
                  className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors ${isActive ? "bg-primary/15 text-primary" : "hover:bg-surface"}`}
                >
                  <I className="h-4 w-4 shrink-0" />
                  <span className="truncate">{c.label}</span>
                  {c.kind === "private" && <Lock className="ml-auto h-3 w-3 opacity-70" />}
                </button>
              );
            })}
          </div>
          <div className="flex h-[420px] flex-col">
            {channel?.kind === "private" && (
              <div className="flex items-center gap-2 border-b border-border bg-surface/60 px-3 py-2 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" />
                Conversación privada · solo visible en el perfil de Adultos Responsables.
              </div>
            )}
            <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
              {currentMsgs.length === 0 && (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Sin mensajes todavía.
                </div>
              )}
              {currentMsgs.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.mine ? "bg-primary text-primary-foreground" : "bg-surface"}`}
                  >
                    {!m.mine && (
                      <div className="mb-0.5 text-[10px] font-semibold opacity-70">{m.name}</div>
                    )}
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border p-2">
              {channel?.canWrite ? (
                <div className="flex gap-2">
                  <Input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send()}
                    placeholder="Escribe un mensaje..."
                  />
                  <Button onClick={send}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="px-2 py-1.5 text-center text-xs text-muted-foreground">
                  {channel?.readOnlyReason ??
                    "Canal solo lectura · únicamente entrenador/admin escriben."}
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
