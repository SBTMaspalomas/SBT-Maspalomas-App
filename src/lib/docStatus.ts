// Estado de la documentación de un registro (semáforo).
//
// Qué documentos se exigen (decisión por defecto, ver GUIA_DECISIONES.md · D3):
//  · Adulto: foto, documento de identidad (delante y detrás) y firma. La ficha
//    federativa solo cuenta si se ha subido (la necesitan los jugadores senior).
//  · Menor:  la ficha federativa firmada. Su foto y su documento (delante y
//    detrás) los aporta la familia desde el registro o «Documentación» y cuentan
//    para el semáforo en cuanto se suben (muchos menores no tienen documento).

export type DocStatus = "pending" | "approved" | "rejected";

export type DocField =
  | "photo_status"
  | "dni_front_status"
  | "dni_back_status"
  | "signature_status"
  | "federativa_status";

export type UrlField =
  | "photo_url"
  | "dni_front_url"
  | "dni_back_url"
  | "signature_url"
  | "federativa_pdf_url";

export const DOC_URL_FIELD: Record<DocField, UrlField> = {
  photo_status: "photo_url",
  dni_front_status: "dni_front_url",
  dni_back_status: "dni_back_url",
  signature_status: "signature_url",
  federativa_status: "federativa_pdf_url",
};

export const DOC_LABELS: Record<DocField, string> = {
  photo_status: "Foto",
  dni_front_status: "Documento (delante)",
  dni_back_status: "Documento (detrás)",
  signature_status: "Firma",
  federativa_status: "Ficha federativa",
};

export type RegistrationDocs = { type: string } & Partial<Record<DocField, string | null>> &
  Partial<Record<UrlField, string | null>>;

/** Documentos de identidad que la familia aporta de cada persona (adulto o menor). */
export const IDENTITY_DOCS: DocField[] = ["photo_status", "dni_front_status", "dni_back_status"];

/** Documentos que se pueden aportar y revisar en un registro, según su tipo. */
export function docFieldsFor(type: string): DocField[] {
  return type === "minor"
    ? [...IDENTITY_DOCS, "federativa_status"]
    : [...IDENTITY_DOCS, "signature_status", "federativa_status"];
}

/** Documentos que cuentan para el semáforo de un registro. */
export function requiredDocs(reg: RegistrationDocs): DocField[] {
  if (reg.type === "minor")
    return [...IDENTITY_DOCS.filter((f) => !!reg[DOC_URL_FIELD[f]]), "federativa_status"];
  const fields: DocField[] = [
    "photo_status",
    "dni_front_status",
    "dni_back_status",
    "signature_status",
  ];
  if (reg.federativa_pdf_url) fields.push("federativa_status");
  return fields;
}

/** Estado de un documento concreto: sin fichero → pendiente de aportar. */
export function docState(reg: RegistrationDocs, field: DocField): DocStatus | "missing" {
  if (!reg[DOC_URL_FIELD[field]]) return "missing";
  const s = reg[field];
  return s === "approved" || s === "rejected" ? s : "pending";
}

/** Semáforo global: rojo si algo está rechazado, verde si todo aprobado, ámbar si no. */
export function computeOverallStatus(reg: RegistrationDocs): DocStatus {
  const states = requiredDocs(reg).map((f) => docState(reg, f));
  if (states.some((s) => s === "rejected")) return "rejected";
  if (states.length > 0 && states.every((s) => s === "approved")) return "approved";
  return "pending";
}
