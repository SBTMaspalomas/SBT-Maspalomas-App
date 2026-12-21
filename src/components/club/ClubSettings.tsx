import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Landmark, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoSettings } from "./LogoSettings";
import { JornadaPosterSettings } from "./JornadaPosterSettings";
import { usePaymentInfo, savePaymentInfo, type PaymentInfo } from "@/hooks/use-club-settings";
import { isValidSpanishIBAN, formatIBAN } from "@/lib/validation";
import { userMessage } from "@/lib/errors";

/** Datos que verán las familias en «Cuotas y pagos» → «Cómo pagar». */
function PaymentSettings() {
  const { info, loading, reload } = usePaymentInfo();
  const [form, setForm] = useState<PaymentInfo>(info);
  const [saving, setSaving] = useState(false);

  useEffect(() => setForm(info), [info]);

  const set = (k: keyof PaymentInfo, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (form.iban.trim() && !isValidSpanishIBAN(form.iban)) {
      toast.error("El IBAN no es válido (formato ES + 22 dígitos)");
      return;
    }
    setSaving(true);
    try {
      await savePaymentInfo({ ...form, iban: form.iban.trim() ? formatIBAN(form.iban) : "" });
      toast.success("Datos de pago guardados");
      reload();
    } catch (err) {
      toast.error(userMessage(err, "No se pudieron guardar los datos de pago"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Landmark className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-black uppercase tracking-wider">Datos de pago del club</h3>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-xs text-muted-foreground">
          Las familias y los jugadores senior verán estos datos en «Cuotas y pagos». Deja vacío lo
          que no uséis.
        </p>
        <div>
          <Label htmlFor="pay-holder">Titular de la cuenta</Label>
          <Input
            id="pay-holder"
            value={form.holder}
            disabled={loading}
            onChange={(e) => set("holder", e.target.value)}
            placeholder="Club SBT Maspalomas"
          />
        </div>
        <div>
          <Label htmlFor="pay-iban">IBAN</Label>
          <Input
            id="pay-iban"
            value={form.iban}
            disabled={loading}
            onChange={(e) => set("iban", e.target.value)}
            placeholder="ES00 0000 0000 0000 0000 0000"
          />
        </div>
        <div>
          <Label htmlFor="pay-bizum">Bizum (teléfono o código)</Label>
          <Input
            id="pay-bizum"
            value={form.bizum}
            disabled={loading}
            onChange={(e) => set("bizum", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="pay-concept">Concepto que deben indicar</Label>
          <Input
            id="pay-concept"
            value={form.concept}
            disabled={loading}
            onChange={(e) => set("concept", e.target.value)}
            placeholder="Nombre del jugador + plazo"
          />
        </div>
        <Button onClick={save} disabled={saving || loading}>
          <Save className="mr-1 h-4 w-4" />
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </Card>
  );
}

/** Pantalla «Configuración» del administrador. */
export function ClubSettings() {
  return (
    <div className="space-y-4">
      <PaymentSettings />
      <LogoSettings />
      <JornadaPosterSettings />
    </div>
  );
}
