// Validaciones de documentos de identidad españoles e IBAN.

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

/** DNI: 8 dígitos + letra de control. */
export function isValidDNI(value: string): boolean {
  const v = value.toUpperCase().replace(/[\s-]/g, "");
  const m = /^(\d{8})([A-Z])$/.exec(v);
  if (!m) return false;
  return DNI_LETTERS[Number(m[1]) % 23] === m[2];
}

/** NIE: X/Y/Z + 7 dígitos + letra de control. */
export function isValidNIE(value: string): boolean {
  const v = value.toUpperCase().replace(/[\s-]/g, "");
  const m = /^([XYZ])(\d{7})([A-Z])$/.exec(v);
  if (!m) return false;
  const prefix = { X: "0", Y: "1", Z: "2" }[m[1] as "X" | "Y" | "Z"];
  return DNI_LETTERS[Number(prefix + m[2]) % 23] === m[3];
}

/** Pasaporte: no hay formato único internacional; se exige 5-20 caracteres alfanuméricos. */
export function isValidPassport(value: string): boolean {
  return /^[A-Z0-9]{5,20}$/i.test(value.replace(/[\s-]/g, ""));
}

export type DocType = "DNI" | "NIE" | "Pasaporte";

/** Valida un número de documento según su tipo. */
export function isValidDocument(type: string, number: string): boolean {
  if (type === "DNI") return isValidDNI(number);
  if (type === "NIE") return isValidNIE(number);
  if (type === "Pasaporte") return isValidPassport(number);
  return false;
}

/** Normaliza un documento: mayúsculas y sin espacios ni guiones. */
export function normalizeDocument(number: string): string {
  return number.toUpperCase().replace(/[\s-]/g, "");
}

/** IBAN español: ES + 22 dígitos, con dígitos de control válidos (módulo 97). */
export function isValidSpanishIBAN(value: string): boolean {
  const v = value.toUpperCase().replace(/\s/g, "");
  if (!/^ES\d{22}$/.test(v)) return false;
  const rearranged = v.slice(4) + v.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const ch of numeric) rest = (rest * 10 + Number(ch)) % 97;
  return rest === 1;
}

/** Formatea un IBAN en grupos de 4 para mostrarlo. */
export function formatIBAN(value: string): string {
  return value
    .toUpperCase()
    .replace(/\s/g, "")
    .replace(/(.{4})/g, "$1 ")
    .trim();
}
