import { toast } from "sonner";

/** Copia un texto al portapapeles y avisa del resultado. */
export async function copyText(text: string, label = "Copiado") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  } catch {
    toast.error("No se pudo copiar");
  }
}
