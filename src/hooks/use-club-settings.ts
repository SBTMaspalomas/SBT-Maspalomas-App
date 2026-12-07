import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// ==================== DATOS DE PAGO DEL CLUB ====================
// Se guardan en la tabla `app_settings` (clave → valor). Los edita el
// administrador en «Configuración» y los ven las familias en «Cuotas y pagos».

export const PAYMENT_SETTING_KEYS = {
  iban: "payment_iban",
  bizum: "payment_bizum",
  concept: "payment_concept",
  holder: "payment_holder",
} as const;

export interface PaymentInfo {
  iban: string;
  bizum: string;
  concept: string;
  holder: string;
}

const EMPTY: PaymentInfo = { iban: "", bizum: "", concept: "", holder: "" };

export function usePaymentInfo() {
  const [info, setInfo] = useState<PaymentInfo>(EMPTY);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", Object.values(PAYMENT_SETTING_KEYS));
    if (error) console.error("usePaymentInfo", error);
    const byKey = new Map((data ?? []).map((r) => [r.key, r.value ?? ""]));
    setInfo({
      iban: byKey.get(PAYMENT_SETTING_KEYS.iban) ?? "",
      bizum: byKey.get(PAYMENT_SETTING_KEYS.bizum) ?? "",
      concept: byKey.get(PAYMENT_SETTING_KEYS.concept) ?? "",
      holder: byKey.get(PAYMENT_SETTING_KEYS.holder) ?? "",
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { info, loading, reload };
}

/** Guarda los datos de pago (solo administrador; lo impone la base de datos). */
export async function savePaymentInfo(info: PaymentInfo) {
  const rows = (Object.keys(PAYMENT_SETTING_KEYS) as (keyof PaymentInfo)[]).map((k) => ({
    key: PAYMENT_SETTING_KEYS[k],
    value: info[k].trim() || null,
  }));
  const { error } = await supabase.from("app_settings").upsert(rows, { onConflict: "key" });
  if (error) throw error;
}
