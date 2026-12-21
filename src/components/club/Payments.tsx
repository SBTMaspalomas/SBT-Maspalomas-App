import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Eye,
  Copy,
  Landmark,
  Send,
  Download,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSignedPlayerDocs, uploadOwnDoc } from "@/lib/storage";
import { useAuth } from "@/lib/auth-context";
import { userMessage } from "@/lib/errors";
import { deadlineToDate, seasonFor, todayLocalISO } from "@/lib/dates";
import { downloadCsv } from "@/lib/csvExport";
import { usePaymentInfo } from "@/hooks/use-club-settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  CuotaAnual,
  FeeSchedulesEditor,
  feeTypeForCategory,
  useFeeSchedules,
  type FeeType,
} from "./CuotaAnual";

type PaymentStatus = "pending" | "paid" | "rejected";

interface Payment {
  id: string;
  player_id: string | null;
  family_id: string | null;
  player_name: string | null;
  amount: number;
  period: string;
  status: PaymentStatus;
  receipt_url: string | null;
  created_at: string;
  paid_at: string | null;
  season: string | null;
  fee_type: string | null;
  installment_no: number | null;
  due_date: string | null;
}

const statusConfig: Record<PaymentStatus, { label: string; icon: typeof Clock; color: string }> = {
  pending: {
    label: "Pendiente",
    icon: Clock,
    color: "border-yellow-500/30 bg-yellow-500/10 text-yellow-400",
  },
  paid: {
    label: "Pagado",
    icon: CheckCircle2,
    color: "border-green-500/30 bg-green-500/10 text-green-400",
  },
  rejected: {
    label: "Rechazado",
    icon: XCircle,
    color: "border-red-500/30 bg-red-500/10 text-red-400",
  },
};

const euros = (n: number) => `${Number(n).toFixed(2)} €`;
const fmtDate = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("es-ES") : "—";

interface Receipt {
  id: string;
  payment_id: string;
  file_path: string;
  created_at: string;
}

/**
 * Historial de justificantes por cuota (tabla `payment_receipts`, solo lectura
 * para la familia). Cambiar `reloadKey` fuerza una nueva lectura.
 */
function usePaymentReceipts(paymentIds: string[], reloadKey = 0): Map<string, Receipt[]> {
  const [map, setMap] = useState<Map<string, Receipt[]>>(new Map());
  const key = [...paymentIds].sort().join(",");
  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setMap(new Map());
      return;
    }
    let active = true;
    supabase
      .from("payment_receipts")
      .select("id, payment_id, file_path, created_at")
      .in("payment_id", ids)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) console.error("payment_receipts", error);
        if (!active) return;
        const next = new Map<string, Receipt[]>();
        for (const r of (data ?? []) as Receipt[])
          next.set(r.payment_id, [...(next.get(r.payment_id) ?? []), r]);
        setMap(next);
      });
    return () => {
      active = false;
    };
  }, [key, reloadKey]);
  return map;
}

/**
 * Lista de justificantes de una cuota, del más antiguo al más reciente, sin
 * opción de cambiarlos. Si aún no hay historial (datos anteriores), muestra el
 * justificante actual de la cuota.
 */
function ReceiptHistory({ payment, receipts }: { payment: Payment; receipts: Receipt[] }) {
  const paths = receipts.length
    ? receipts.map((r) => r.file_path)
    : payment.receipt_url
      ? [payment.receipt_url]
      : [];
  const signed = useSignedPlayerDocs(paths);
  if (paths.length === 0) return null;
  return (
    <ul className="space-y-1">
      {paths.map((path, i) => {
        const isLast = i === paths.length - 1;
        const when = receipts[i]?.created_at;
        const url = signed.get(path);
        return (
          <li key={path} className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Justificante {i + 1}
              {when ? ` · ${new Date(when).toLocaleDateString("es-ES")}` : ""}
              {!isLast && " · sustituido"}
            </span>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-primary hover:underline"
              >
                <Eye className="h-3.5 w-3.5" /> Ver
              </a>
            ) : (
              <span className="text-muted-foreground">Preparando…</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ==================== TIPO DE CUOTA (payment_plans) ====================
type PlanKind = "installments" | "single";

interface PaymentPlan {
  player_id: string;
  season: string;
  plan: PlanKind;
  confirmed_at: string;
}

const PLAN_LABEL: Record<PlanKind, string> = {
  installments: "Tres pagos",
  single: "Pago único",
};

const planKey = (playerId: string, season: string) => `${playerId}|${season}`;

/** Cuota de temporada (plazos 1-3 o pago único 0), a la que se aplica un tipo de cuota. */
const isSeasonFee = (p: Payment) => !!p.player_id && !!p.season && p.installment_no != null;

/** Tipo de cuota que reflejan las cuotas emitidas de un jugador y temporada. */
const planOfRows = (rows: Payment[]): PlanKind =>
  rows.some((p) => p.installment_no === 0) ? "single" : "installments";

/**
 * Tipo de cuota confirmado por jugador y temporada (clave `planKey`). Sin
 * entrada, la familia aún no lo ha confirmado. Cambiar `reloadKey` relee.
 */
function usePaymentPlans(playerIds: string[], reloadKey = 0): Map<string, PaymentPlan> {
  const [map, setMap] = useState<Map<string, PaymentPlan>>(new Map());
  const key = Array.from(new Set(playerIds)).sort().join(",");
  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setMap(new Map());
      return;
    }
    let active = true;
    supabase
      .from("payment_plans")
      .select("player_id, season, plan, confirmed_at")
      .in("player_id", ids)
      .then(({ data, error }) => {
        if (error) console.error("payment_plans", error);
        if (!active) return;
        setMap(
          new Map(
            ((data ?? []) as PaymentPlan[]).map((pl) => [planKey(pl.player_id, pl.season), pl]),
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [key, reloadKey]);
  return map;
}

/** Estado visible de una cuota pendiente: ¿tiene justificante en revisión? */
function pendingLabel(p: Payment): string {
  if (p.status !== "pending") return statusConfig[p.status].label;
  return p.receipt_url ? "Justificante en revisión" : "Pendiente de pago";
}

// ==================== EMISIÓN DE CUOTAS (ADMIN) ====================
function EmitSeasonFees({ onEmitted }: { onEmitted: () => void }) {
  const { schedules } = useFeeSchedules();
  const [season, setSeason] = useState(seasonFor());
  const [dates, setDates] = useState<[string, string, string]>(["", "", ""]);
  const [busy, setBusy] = useState(false);

  // Propone las fechas a partir de los plazos configurados (p. ej. «15 Sep»).
  useEffect(() => {
    const d = schedules.federado.deadlines;
    setDates([
      deadlineToDate(d[0], season) ?? "",
      deadlineToDate(d[1], season) ?? "",
      deadlineToDate(d[2], season) ?? "",
    ]);
  }, [season, schedules]);

  const emit = async () => {
    if (!/^\d{4}-\d{4}$/.test(season)) return toast.error("La temporada debe ser AAAA-AAAA");
    if (dates.some((d) => !d)) return toast.error("Indica las tres fechas límite");
    setBusy(true);
    const { data, error } = await supabase.rpc("emit_season_fees", {
      _season: season,
      _due_dates: dates,
      _player_ids: null,
    });
    setBusy(false);
    if (error) return toast.error(userMessage(error, "No se pudieron emitir las cuotas"));
    toast.success(
      data
        ? `Se han emitido ${data} cuotas nuevas.`
        : "No había cuotas nuevas que emitir (ya estaban emitidas).",
    );
    onEmitted();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Send className="h-4 w-4" /> Emitir cuotas de la temporada
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Crea los tres plazos de cada jugador que tenga equipo asignado, con el importe de su tipo
          de cuota (Senior, Federado o Escuela). Se puede repetir sin miedo: no duplica las cuotas
          ya emitidas, así que sirve también para los jugadores que se incorporen más tarde.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <Label htmlFor="emit-season">Temporada</Label>
            <Input id="emit-season" value={season} onChange={(e) => setSeason(e.target.value)} />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <Label htmlFor={`emit-d${i}`}>Fecha límite plazo {i + 1}</Label>
              <Input
                id={`emit-d${i}`}
                type="date"
                value={dates[i]}
                onChange={(e) =>
                  setDates((prev) => {
                    const next = [...prev] as [string, string, string];
                    next[i] = e.target.value;
                    return next;
                  })
                }
              />
            </div>
          ))}
        </div>
        <Button onClick={emit} disabled={busy}>
          {busy ? "Emitiendo…" : "Emitir cuotas"}
        </Button>
      </CardContent>
    </Card>
  );
}

// ==================== ADMIN ====================
export function PaymentsAdmin() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [playerTeam, setPlayerTeam] = useState<Map<string, string>>(new Map());
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Payment | null>(null);
  const [fSeason, setFSeason] = useState("all");
  const [fStatus, setFStatus] = useState("all");
  const [fTeam, setFTeam] = useState("all");
  const [search, setSearch] = useState("");
  const receiptsByPayment = usePaymentReceipts(selected ? [selected.id] : []);
  const [plansVersion, setPlansVersion] = useState(0);
  const selectedPlans = usePaymentPlans(
    selected?.player_id ? [selected.player_id] : [],
    plansVersion,
  );
  const [changingPlan, setChangingPlan] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [paymentsRes, playersRes, teamsRes] = await Promise.all([
      supabase.from("payments").select("*").order("created_at", { ascending: false }),
      supabase.from("players").select("id, team_id"),
      supabase.from("teams").select("id, name").order("name"),
    ]);
    if (paymentsRes.error) toast.error(userMessage(paymentsRes.error, "Error al cargar cuotas"));
    setPayments((paymentsRes.data ?? []) as Payment[]);
    setPlayerTeam(
      new Map(
        (playersRes.data ?? []).filter((p) => p.team_id).map((p) => [p.id, p.team_id as string]),
      ),
    );
    setTeams(teamsRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updatePaymentStatus = async (paymentId: string, status: PaymentStatus) => {
    const { error } = await supabase
      .from("payments")
      .update({ status, paid_at: status === "paid" ? new Date().toISOString() : null })
      .eq("id", paymentId);
    if (error) return toast.error(userMessage(error, "Error al actualizar la cuota"));
    toast.success(`Cuota marcada como «${statusConfig[status].label}»`);
    setSelected(null);
    loadData();
  };

  // El admin puede cambiar el tipo de cuota en cualquier momento (también
  // después de que la familia lo confirme). Lo ya pagado se respeta.
  const changePlan = async (payment: Payment, plan: PlanKind) => {
    if (
      !window.confirm(
        `¿Cambiar la cuota de ${payment.player_name} (temporada ${payment.season}) a «${PLAN_LABEL[plan]}»? ` +
          "Se rehacen las cuotas pendientes; lo ya pagado se respeta.",
      )
    )
      return;
    setChangingPlan(true);
    const { error } = await supabase.rpc("choose_payment_plan", {
      _player_id: payment.player_id!,
      _season: payment.season!,
      _plan: plan,
    });
    setChangingPlan(false);
    if (error) return toast.error(userMessage(error, "No se pudo cambiar el tipo de cuota"));
    toast.success(`Tipo de cuota cambiado a «${PLAN_LABEL[plan]}»`);
    setPlansVersion((v) => v + 1);
    setSelected(null);
    loadData();
  };

  const seasons = useMemo(
    () => Array.from(new Set(payments.map((p) => p.season).filter(Boolean))) as string[],
    [payments],
  );
  const teamName = (id: string | undefined) => teams.find((t) => t.id === id)?.name ?? "";

  const filtered = payments.filter((p) => {
    if (fSeason !== "all" && p.season !== fSeason) return false;
    if (fStatus === "review" && !(p.status === "pending" && p.receipt_url)) return false;
    if (fStatus !== "all" && fStatus !== "review" && p.status !== fStatus) return false;
    if (fTeam !== "all" && (!p.player_id || playerTeam.get(p.player_id) !== fTeam)) return false;
    if (search && !(p.player_name ?? "").toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalAmount = filtered.reduce((sum, p) => sum + Number(p.amount), 0);
  const paidAmount = filtered
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const inReview = filtered.filter((p) => p.status === "pending" && p.receipt_url).length;

  const exportCsv = () =>
    downloadCsv(
      `cuotas_${todayLocalISO()}.csv`,
      ["Jugador", "Equipo", "Temporada", "Concepto", "Importe", "Vence", "Estado", "Pagado el"],
      filtered.map((p) => [
        p.player_name,
        teamName(p.player_id ? playerTeam.get(p.player_id) : undefined),
        p.season,
        p.period,
        Number(p.amount).toFixed(2).replace(".", ","),
        p.due_date,
        pendingLabel(p),
        p.paid_at ? p.paid_at.slice(0, 10) : "",
      ]),
    );

  return (
    <div className="space-y-4">
      <FeeSchedulesEditor />
      <EmitSeasonFees onEmitted={loadData} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Cuotas (filtro)</div>
          <div className="text-lg font-bold">{filtered.length}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Justificantes por revisar</div>
          <div className="text-lg font-bold text-yellow-500">{inReview}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Importe total</div>
          <div className="text-lg font-bold">{euros(totalAmount)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Cobrado</div>
          <div className="text-lg font-bold text-green-500">{euros(paidAmount)}</div>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Gestión de cuotas</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="mr-1 h-4 w-4" /> Exportar
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={loading}
              aria-label="Recargar"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <Input
              placeholder="Buscar jugador…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar jugador"
            />
            <Select value={fSeason} onValueChange={setFSeason}>
              <SelectTrigger aria-label="Temporada">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las temporadas</SelectItem>
                {seasons.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fStatus} onValueChange={setFStatus}>
              <SelectTrigger aria-label="Estado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="review">Justificante por revisar</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="paid">Pagadas</SelectItem>
                <SelectItem value="rejected">Rechazadas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={fTeam} onValueChange={setFTeam}>
              <SelectTrigger aria-label="Equipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los equipos</SelectItem>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Cargando...</p>
          ) : filtered.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No hay cuotas con estos filtros
            </p>
          ) : (
            filtered.map((payment) => {
              const config = statusConfig[payment.status];
              const Icon = config.icon;
              return (
                <button
                  key={payment.id}
                  onClick={() => setSelected(payment)}
                  className="w-full rounded-lg border border-border p-3 text-left transition hover:border-primary hover:bg-primary/5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{payment.player_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {payment.period} · {euros(payment.amount)}
                        {payment.due_date && ` · vence ${fmtDate(payment.due_date)}`}
                      </div>
                    </div>
                    {payment.receipt_url && payment.status === "pending" && (
                      <FileText className="h-4 w-4 text-yellow-500" aria-label="Con justificante" />
                    )}
                    <Badge variant="outline" className={config.color}>
                      <Icon className="mr-1 h-3 w-3" />
                      {config.label}
                    </Badge>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.player_name}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Concepto:</span>
                  <p className="font-medium">{selected.period}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Importe:</span>
                  <p className="font-medium">{euros(selected.amount)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Estado:</span>
                  <p className="font-medium">{pendingLabel(selected)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Vence:</span>
                  <p className="font-medium">{fmtDate(selected.due_date)}</p>
                </div>
              </div>

              {isSeasonFee(selected) &&
                (() => {
                  const confirmed = selectedPlans.get(
                    planKey(selected.player_id!, selected.season!),
                  );
                  const current: PlanKind =
                    confirmed?.plan ?? (selected.installment_no === 0 ? "single" : "installments");
                  const other: PlanKind = current === "single" ? "installments" : "single";
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-sm">
                      <div>
                        <span className="text-muted-foreground">Tipo de cuota: </span>
                        <span className="font-medium">{PLAN_LABEL[current]}</span>
                        <p className="text-xs text-muted-foreground">
                          {confirmed
                            ? `Confirmado el ${new Date(confirmed.confirmed_at).toLocaleDateString("es-ES")}`
                            : "La familia aún no lo ha confirmado"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={changingPlan}
                        onClick={() => changePlan(selected, other)}
                      >
                        Cambiar a {PLAN_LABEL[other].toLowerCase()}
                      </Button>
                    </div>
                  );
                })()}

              {selected.receipt_url ? (
                <div className="rounded border border-border p-3">
                  <div className="mb-2 text-sm font-medium">Justificantes</div>
                  <ReceiptHistory
                    payment={selected}
                    receipts={receiptsByPayment.get(selected.id) ?? []}
                  />
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sin justificante.</p>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => updatePaymentStatus(selected.id, "pending")}
                  className="flex-1"
                >
                  <Clock className="mr-2 h-4 w-4" /> Pendiente
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={() => updatePaymentStatus(selected.id, "paid")}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" /> Pagada
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => updatePaymentStatus(selected.id, "rejected")}
                  className="flex-1"
                >
                  <XCircle className="mr-2 h-4 w-4" /> Rechazar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ==================== CÓMO PAGAR (FAMILIA/SENIOR) ====================
function HowToPay() {
  const { info, loading } = usePaymentInfo();
  if (loading) return null;
  if (!info.iban && !info.bizum) {
    return (
      <Card className="p-4 text-sm text-muted-foreground">
        El club todavía no ha publicado los datos para pagar. Consulta con la administración.
      </Card>
    );
  }
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\s/g, ""));
      toast.success(`${what} copiado`);
    } catch {
      toast.error("No se pudo copiar");
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Landmark className="h-4 w-4" /> Cómo pagar
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {info.iban && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Transferencia:</span>
            <span className="font-mono font-semibold">{info.iban}</span>
            <Button
              size="sm"
              variant="ghost"
              className="h-7"
              onClick={() => copy(info.iban, "IBAN")}
              aria-label="Copiar IBAN"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
        {info.holder && (
          <div>
            <span className="text-muted-foreground">Titular:</span> {info.holder}
          </div>
        )}
        {info.bizum && (
          <div>
            <span className="text-muted-foreground">Bizum:</span>{" "}
            <span className="font-semibold">{info.bizum}</span>
          </div>
        )}
        {info.concept && (
          <div>
            <span className="text-muted-foreground">Concepto:</span> {info.concept}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Después de pagar, sube el justificante en la cuota correspondiente.
        </p>
      </CardContent>
    </Card>
  );
}

// ==================== FAMILIA / SENIOR ====================
export function PaymentsParent({ playerId }: { playerId?: string } = {}) {
  const { user, family } = useAuth();
  const { schedules } = useFeeSchedules();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [feeTypes, setFeeTypes] = useState<FeeType[]>([]);
  const [receiptsVersion, setReceiptsVersion] = useState(0);
  const receiptsByPayment = usePaymentReceipts(
    payments.map((p) => p.id),
    receiptsVersion,
  );
  const [plansVersion, setPlansVersion] = useState(0);
  const plans = usePaymentPlans(
    payments.filter(isSeasonFee).map((p) => p.player_id!),
    plansVersion,
  );
  // Elección provisional (aún sin confirmar) por jugador y temporada.
  const [choices, setChoices] = useState<Record<string, PlanKind>>({});
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);

  // Tipos de cuota aplicables según el equipo de los hijos o del propio senior.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let teamIds = (family?.children ?? [])
        .map((c) => c.team_id)
        .filter((id): id is string => Boolean(id));
      if (teamIds.length === 0 && playerId) {
        const { data: self } = await supabase
          .from("players")
          .select("team_id")
          .eq("id", playerId)
          .maybeSingle();
        if (self?.team_id) teamIds = [self.team_id];
      }
      if (cancelled) return;
      if (teamIds.length === 0) return setFeeTypes([]);
      const { data } = await supabase.from("teams").select("id, category").in("id", teamIds);
      if (!cancelled) setFeeTypes((data ?? []).map((t) => feeTypeForCategory(t.category)));
    })();
    return () => {
      cancelled = true;
    };
  }, [family?.children, playerId]);

  const loadPayments = useCallback(async () => {
    // Familia: cuotas por family_id. Jugador SENIOR: por player_id.
    if (!family?.id && !playerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let query = supabase
      .from("payments")
      .select("*")
      .order("season", { ascending: false })
      .order("installment_no", { ascending: true });
    query = family?.id ? query.eq("family_id", family.id) : query.eq("player_id", playerId!);
    const { data, error } = await query;
    if (error) toast.error(userMessage(error, "No se pudieron cargar tus cuotas"));
    setPayments((data ?? []) as Payment[]);
    setLoading(false);
  }, [family?.id, playerId]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleUploadReceipt = async (paymentId: string, file: File) => {
    if (!user) return;
    setUploadingId(paymentId);
    try {
      // Carpeta propia del usuario: es lo que permiten las reglas de Storage.
      const path = await uploadOwnDoc(user.id, `payments/${paymentId}`, file, file.name);
      // Se añade al historial (no se puede sustituir ni borrar) y la cuota
      // queda pendiente de revisión por el club.
      const { error } = await supabase.rpc("add_payment_receipt", {
        _payment_id: paymentId,
        _path: path,
      });
      if (error) throw error;
      toast.success("Justificante enviado. El club lo revisará.");
      setReceiptsVersion((v) => v + 1);
      loadPayments();
    } catch (err) {
      toast.error(userMessage(err, "No se pudo subir el justificante"));
    } finally {
      setUploadingId(null);
    }
  };

  // Confirmar el tipo de cuota: después la familia ya no lo puede cambiar.
  const confirmPlan = async (pId: string, season: string, plan: PlanKind, amount?: number) => {
    if (
      !window.confirm(
        `Vas a confirmar «${PLAN_LABEL[plan]}»${amount != null ? ` (${euros(amount)})` : ""}. ` +
          "Después no podrás cambiarlo; si lo necesitas, tendrás que pedírselo al club. ¿Confirmar?",
      )
    )
      return;
    setConfirmingKey(planKey(pId, season));
    const { error } = await supabase.rpc("choose_payment_plan", {
      _player_id: pId,
      _season: season,
      _plan: plan,
    });
    setConfirmingKey(null);
    if (error) return toast.error(userMessage(error, "No se pudo confirmar el tipo de cuota"));
    toast.success("Tipo de cuota confirmado");
    setPlansVersion((v) => v + 1);
    loadPayments();
  };

  // Agrupar por jugador y temporada.
  const groups = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const p of payments) {
      const key = `${p.player_id ?? p.player_name}|${p.season ?? "—"}`;
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return Array.from(map.values());
  }, [payments]);

  const today = todayLocalISO();

  // Situación de cada jugador/temporada: tipo de cuota (confirmado o la
  // elección provisional) e importes de cada opción.
  const views = groups.map((group) => {
    const first = group[0];
    const seasonFee = isSeasonFee(first);
    const key = seasonFee ? planKey(first.player_id!, first.season!) : "";
    const confirmed = seasonFee ? plans.get(key) : undefined;
    const emitted = planOfRows(group);
    const unpaid = group
      .filter((p) => p.status !== "paid")
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const schedule = first.fee_type ? schedules[first.fee_type as FeeType] : undefined;
    // Importe pendiente de cada opción: el de las cuotas emitidas si coincide
    // con ellas; si no, el de la tabla de cuotas.
    const amountFor = (plan: PlanKind): number | undefined =>
      plan === emitted
        ? unpaid
        : !schedule
          ? undefined
          : plan === "single"
            ? schedule.single
            : schedule.installments.reduce((sum, n) => sum + n, 0);
    const plazos = group.filter((p) => (p.installment_no ?? 0) >= 1);
    const p1 = plazos.find((p) => p.installment_no === 1);
    const canSingle =
      emitted === "single" ||
      (plazos.length === 3 &&
        plazos.every((p) => p.status === "pending" && !p.receipt_url) &&
        !!p1?.due_date &&
        today <= p1.due_date);
    const needsChoice = seasonFee && !confirmed;
    const selected: PlanKind = needsChoice ? (choices[key] ?? emitted) : emitted;
    const pending = needsChoice ? (amountFor(selected) ?? unpaid) : unpaid;
    const toPay = needsChoice
      ? selected === "single"
        ? 1
        : plazos.length
      : group.filter((p) => p.status !== "paid").length;
    return {
      group,
      first,
      key,
      confirmed,
      needsChoice,
      selected,
      amountFor,
      canSingle,
      pending,
      toPay,
    };
  });

  const pendingAmount = views.reduce((sum, v) => sum + v.pending, 0);
  const paidAmount = payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + Number(p.amount), 0);
  const pendingCount = views.reduce((sum, v) => sum + v.toPay, 0);
  const provisional = views.some((v) => v.needsChoice);
  const allPaid = payments.length > 0 && pendingCount === 0;

  return (
    <div className="space-y-4">
      <HowToPay />
      <CuotaAnual types={feeTypes} />

      <Card className="bg-gradient-to-r from-primary/10 to-primary/5 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-muted-foreground">Estado general</div>
            <div className="mt-1 text-2xl font-bold">
              {payments.length === 0
                ? "Sin cuotas emitidas"
                : allPaid
                  ? "✓ Al día"
                  : `${pendingCount} por pagar`}
            </div>
          </div>
          <div className="space-y-1 text-right">
            <div>
              <div className="text-xs text-muted-foreground">
                Importe pendiente{provisional && " (provisional)"}
              </div>
              <div className="text-lg font-bold text-orange-500">{euros(pendingAmount)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Importe total</div>
              <div className="text-sm font-semibold">
                {euros(paidAmount + pendingAmount)}
                <span className="ml-1 text-xs font-normal text-green-500">
                  ({euros(paidAmount)} pagado)
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Cargando...</p>
      ) : (
        views.map(
          ({
            group,
            first,
            key,
            confirmed,
            needsChoice,
            selected,
            amountFor,
            canSingle,
            pending,
          }) => (
            <Card key={`${first.player_id}-${first.season}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {first.player_name}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    {first.season ? `· Temporada ${first.season}` : ""}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {needsChoice && (
                  <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <p className="text-sm font-medium">Elige el tipo de cuota</p>
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="Tipo de cuota"
                    >
                      {(["installments", "single"] as PlanKind[]).map((plan) => {
                        const amount = amountFor(plan);
                        const disabled = amount == null || (plan === "single" && !canSingle);
                        const active = selected === plan;
                        return (
                          <button
                            key={plan}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={disabled}
                            onClick={() => setChoices((prev) => ({ ...prev, [key]: plan }))}
                            className={`rounded-md border p-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              active
                                ? "border-primary bg-primary/10"
                                : "border-border hover:border-primary"
                            }`}
                          >
                            <div className="text-sm font-semibold">{PLAN_LABEL[plan]}</div>
                            <div className="text-xs text-muted-foreground">
                              {amount != null ? euros(amount) : "—"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {!canSingle && (
                      <p className="text-xs text-muted-foreground">
                        El pago único solo se puede elegir antes de que venza el primer plazo.
                      </p>
                    )}
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Importe pendiente (provisional)</span>
                      <span className="font-bold text-orange-500">{euros(pending)}</span>
                    </div>
                    <Button
                      size="sm"
                      className="w-full"
                      disabled={confirmingKey === key}
                      onClick={() =>
                        confirmPlan(first.player_id!, first.season!, selected, amountFor(selected))
                      }
                    >
                      {confirmingKey === key ? "Confirmando…" : "Confirmar cuota"}
                    </Button>
                  </div>
                )}
                {confirmed && (
                  <p className="text-xs text-muted-foreground">
                    Tipo de cuota:{" "}
                    <span className="font-medium text-foreground">
                      {PLAN_LABEL[confirmed.plan]}
                    </span>{" "}
                    · confirmado. Para cambiarlo, contacta con el club.
                  </p>
                )}
                {!needsChoice &&
                  group.map((payment) => {
                    const config = statusConfig[payment.status];
                    const Icon = config.icon;
                    // Un justificante enviado no se cambia: solo se puede aportar
                    // otro si el club rechazó el anterior.
                    const canUpload =
                      payment.status !== "paid" &&
                      (!payment.receipt_url || payment.status === "rejected");
                    const inputId = `receipt-${payment.id}`;
                    return (
                      <div key={payment.id} className={`rounded-lg border p-3 ${config.color}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-foreground">
                              {payment.period}
                            </div>
                            {payment.due_date && (
                              <div className="text-xs text-muted-foreground">
                                Fecha límite: {fmtDate(payment.due_date)}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-foreground">
                              {euros(payment.amount)}
                            </div>
                            <Badge variant="outline" className="mt-1 text-xs">
                              <Icon className="mr-1 h-3 w-3" />
                              {pendingLabel(payment)}
                            </Badge>
                          </div>
                        </div>
                        {payment.status === "rejected" && (
                          <p className="mt-1 text-xs">
                            El club no ha podido validar el justificante. Revisa el importe y sube
                            uno nuevo, o contacta con la administración.
                          </p>
                        )}
                        {canUpload && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <label
                              htmlFor={inputId}
                              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded border border-dashed border-border px-3 py-2 text-xs text-foreground transition hover:border-primary"
                            >
                              <Upload className="h-4 w-4" />
                              {uploadingId === payment.id
                                ? "Subiendo…"
                                : payment.receipt_url
                                  ? "Subir un nuevo justificante"
                                  : "Subir justificante"}
                              <input
                                id={inputId}
                                type="file"
                                className="sr-only"
                                accept="image/*,application/pdf"
                                disabled={uploadingId !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleUploadReceipt(payment.id, file);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          </div>
                        )}
                        {payment.receipt_url && (
                          <div className="mt-2 rounded bg-background p-2">
                            <ReceiptHistory
                              payment={payment}
                              receipts={receiptsByPayment.get(payment.id) ?? []}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
              </CardContent>
            </Card>
          ),
        )
      )}
    </div>
  );
}
