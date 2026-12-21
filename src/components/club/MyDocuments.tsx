import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Clock, XCircle, Upload, RefreshCw, CircleDashed } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadOwnDoc, dataUrlToBlob } from "@/lib/storage";
import { userMessage } from "@/lib/errors";
import {
  computeOverallStatus,
  docFieldsFor,
  docState,
  DOC_LABELS,
  DOC_URL_FIELD,
  type DocField,
  type DocStatus,
} from "@/lib/docStatus";
import { SignaturePad } from "./SignaturePad";
import { FederativaDoc } from "./FederativaDoc";

interface RegRow {
  id: string;
  type: string;
  full_name: string | null;
  reject_reason: string | null;
  photo_url: string | null;
  photo_status: string | null;
  dni_front_url: string | null;
  dni_front_status: string | null;
  dni_back_url: string | null;
  dni_back_status: string | null;
  signature_url: string | null;
  signature_status: string | null;
  federativa_pdf_url: string | null;
  federativa_status: string | null;
}

const STATE_UI: Record<DocStatus | "missing", { label: string; cls: string; icon: typeof Clock }> =
  {
    missing: {
      label: "Sin aportar",
      cls: "border-border text-muted-foreground",
      icon: CircleDashed,
    },
    pending: {
      label: "En revisión",
      cls: "border-yellow-500/30 bg-yellow-500/10 text-yellow-400",
      icon: Clock,
    },
    approved: {
      label: "Aprobado",
      cls: "border-green-500/30 bg-green-500/10 text-green-400",
      icon: CheckCircle2,
    },
    rejected: {
      label: "Rechazado",
      cls: "border-red-500/30 bg-red-500/10 text-red-400",
      icon: XCircle,
    },
  };

/** Documentos que la familia aporta desde cada tarjeta: los de `docFieldsFor`
 * salvo la ficha federativa, que tiene su propio apartado más abajo. */
const selfServiceFields = (type: string): DocField[] =>
  docFieldsFor(type).filter((f) => f !== "federativa_status");

/**
 * «Documentación»: documentos de toda la familia (el adulto y cada hijo/a):
 * estado, motivo de rechazo y opción de subir lo que falte o sustituir lo que no
 * esté aprobado. Al subir un documento vuelve a quedar «En revisión» y uno ya
 * aprobado no se puede cambiar (lo garantiza la base de datos, registrations_guard,
 * no solo esta pantalla).
 */
export function MyDocuments() {
  const { user } = useAuth();
  const [rows, setRows] = useState<RegRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [signature, setSignature] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("registrations")
      .select(
        "id, type, full_name, reject_reason, photo_url, photo_status, dni_front_url, dni_front_status, dni_back_url, dni_back_status, signature_url, signature_status, federativa_pdf_url, federativa_status",
      )
      .eq("user_id", user.id)
      .order("type", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) toast.error(userMessage(error, "No se pudo cargar tu documentación"));
    setRows((data ?? []) as RegRow[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const saveDoc = async (reg: RegRow, field: DocField, file: Blob, name: string) => {
    if (!user) return;
    setBusy(`${reg.id}-${field}`);
    try {
      const path = await uploadOwnDoc(user.id, "documentos", file, name);
      const patch: TablesUpdate<"registrations"> = {};
      patch[DOC_URL_FIELD[field]] = path;
      const { error } = await supabase.from("registrations").update(patch).eq("id", reg.id);
      if (error) throw error;
      toast.success(`${DOC_LABELS[field]} enviado. Queda pendiente de revisión.`);
      await load();
    } catch (err) {
      toast.error(userMessage(err, "No se pudo subir el documento"));
    } finally {
      setBusy(null);
    }
  };

  const saveSignature = async (reg: RegRow) => {
    if (!signature) return toast.error("Dibuja tu firma");
    await saveDoc(reg, "signature_status", await dataUrlToBlob(signature), "firma.png");
    setSigningId(null);
    setSignature("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Documentación</h2>
          <p className="text-sm text-muted-foreground">
            {rows.some((r) => r.type === "minor")
              ? "Documentos de toda la familia: los tuyos y los de cada hijo/a."
              : "Tus documentos."}{" "}
            Puedes subir lo que falte y sustituir lo ya subido mientras el club no lo haya validado.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} aria-label="Recargar">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {!loading && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No tienes registros todavía.</p>
      )}

      {rows.map((reg) => {
        const overall = computeOverallStatus(reg);
        const O = STATE_UI[overall];
        const fields = selfServiceFields(reg.type);
        return (
          <Card key={reg.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                {reg.full_name}
                <span className="text-xs font-normal text-muted-foreground">
                  ({reg.type === "adult" ? "adulto" : "menor"})
                </span>
                <Badge variant="outline" className={`ml-auto ${O.cls}`}>
                  <O.icon className="mr-1 h-3 w-3" />
                  {O.label}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {overall === "rejected" && reg.reject_reason && (
                <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-sm">
                  <span className="font-semibold">Motivo del rechazo: </span>
                  {reg.reject_reason}
                </div>
              )}
              {reg.type === "minor" && (
                <p className="text-xs text-muted-foreground">
                  Foto y documento de identidad del menor (si lo tiene). Su ficha federativa firmada
                  se sube en el apartado de abajo.
                </p>
              )}
              {fields.map((field) => {
                const state = docState(reg, field);
                const S = STATE_UI[state];
                const canSend = state !== "approved";
                const key = `${reg.id}-${field}`;
                const inputId = `mydoc-${key}`;
                return (
                  <div
                    key={field}
                    className="flex flex-wrap items-center gap-2 rounded border border-border bg-background p-2"
                  >
                    <span className="text-sm">{DOC_LABELS[field]}</span>
                    <Badge variant="outline" className={`text-[10px] ${S.cls}`}>
                      <S.icon className="mr-1 h-2.5 w-2.5" />
                      {S.label}
                    </Badge>
                    {canSend && field !== "signature_status" && (
                      <label
                        htmlFor={inputId}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:border-primary"
                      >
                        <Upload className="h-3 w-3" />
                        {busy === key ? "Subiendo…" : state === "missing" ? "Subir" : "Sustituir"}
                        <input
                          id={inputId}
                          type="file"
                          accept={field === "photo_status" ? "image/*" : "image/*,application/pdf"}
                          className="sr-only"
                          disabled={busy !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) saveDoc(reg, field, f, f.name);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                    {canSend && field === "signature_status" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="ml-auto h-7 text-xs"
                        onClick={() => setSigningId(signingId === reg.id ? null : reg.id)}
                      >
                        {state === "missing" ? "Firmar" : "Volver a firmar"}
                      </Button>
                    )}
                  </div>
                );
              })}
              {signingId === reg.id && (
                <div className="space-y-2 rounded border border-border p-2">
                  <SignaturePad value={signature} onChange={(s) => setSignature(s || "")} />
                  <Button
                    size="sm"
                    onClick={() => saveSignature(reg)}
                    disabled={busy !== null}
                    className="w-full"
                  >
                    Enviar firma
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <FederativaDoc />
    </div>
  );
}
