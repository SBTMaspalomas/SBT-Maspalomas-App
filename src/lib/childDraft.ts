import { ageOn } from "@/lib/dates";
import { isValidDocument, normalizeDocument } from "@/lib/validation";

// Datos de un menor en los formularios de registro. Los comparten el registro
// inicial (RegistrationFlow) y «Añadir hijo/a» (AddChildrenDialog), que envían el
// mismo formato a las RPC complete_registration / add_family_children.
// Los campos visuales están en src/components/club/ChildForm.tsx.

export type DocTypeOption = "DNI" | "NIE" | "Pasaporte";

export interface TeamOption {
  id: string;
  name: string;
  category: string;
}

export interface ChildDraft {
  firstName: string;
  lastName: string;
  birthDate: string;
  docType: DocTypeOption;
  docNumber: string;
  teamId: string;
}

export const EMPTY_CHILD: ChildDraft = {
  firstName: "",
  lastName: "",
  birthDate: "",
  docType: "DNI",
  docNumber: "",
  teamId: "",
};

/** ¿Se ha empezado a rellenar? (el tipo de documento tiene valor por defecto). */
export const childHasData = (c: ChildDraft): boolean =>
  Object.entries(c).some(([k, v]) => k !== "docType" && String(v).trim() !== "");

/** Valida un menor. Devuelve el mensaje de error o null. */
export function childProblem(c: ChildDraft): string | null {
  if (!c.firstName.trim() || !c.lastName.trim()) return "Nombre y apellidos del menor";
  if (!c.birthDate) return "Fecha de nacimiento del menor";
  if (ageOn(c.birthDate) >= 18) return "El menor debe tener menos de 18 años";
  if (c.docNumber.trim() && !isValidDocument(c.docType, c.docNumber))
    return `El ${c.docType} del menor no es válido`;
  return null;
}

/** Formato que esperan las RPC de registro para un menor nuevo. */
export function childToPayload(c: ChildDraft) {
  return {
    first_name: c.firstName.trim(),
    last_name: c.lastName.trim(),
    birth_date: c.birthDate,
    doc_type: c.docType,
    doc_number: c.docNumber.trim() ? normalizeDocument(c.docNumber) : null,
    team_id: c.teamId || null,
  };
}
