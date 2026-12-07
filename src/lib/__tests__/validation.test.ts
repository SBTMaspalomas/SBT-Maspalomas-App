import { describe, expect, it } from "vitest";
import {
  formatIBAN,
  isValidDNI,
  isValidDocument,
  isValidNIE,
  isValidPassport,
  isValidSpanishIBAN,
  normalizeDocument,
} from "../validation";

describe("documentos de identidad", () => {
  it("acepta un DNI con letra correcta y rechaza la incorrecta", () => {
    expect(isValidDNI("12345678Z")).toBe(true);
    expect(isValidDNI("12345678-z")).toBe(true);
    expect(isValidDNI("12345678A")).toBe(false);
    expect(isValidDNI("1234567Z")).toBe(false);
  });

  it("acepta un NIE con letra correcta", () => {
    expect(isValidNIE("X1234567L")).toBe(true);
    expect(isValidNIE("X1234567A")).toBe(false);
    expect(isValidNIE("A1234567L")).toBe(false);
  });

  it("pasaporte: 5-20 caracteres alfanuméricos", () => {
    expect(isValidPassport("AB12345")).toBe(true);
    expect(isValidPassport("A12")).toBe(false);
  });

  it("valida según el tipo y normaliza", () => {
    expect(isValidDocument("DNI", "12345678Z")).toBe(true);
    expect(isValidDocument("NIE", "12345678Z")).toBe(false);
    expect(isValidDocument("Otro", "12345678Z")).toBe(false);
    expect(normalizeDocument(" 12345678-z ")).toBe("12345678Z");
  });
});

describe("IBAN", () => {
  it("valida dígitos de control de un IBAN español", () => {
    expect(isValidSpanishIBAN("ES91 2100 0418 4502 0005 1332")).toBe(true);
    expect(isValidSpanishIBAN("ES92 2100 0418 4502 0005 1332")).toBe(false);
    expect(isValidSpanishIBAN("DE89370400440532013000")).toBe(false);
  });

  it("formatea en grupos de cuatro", () => {
    expect(formatIBAN("es9121000418450200051332")).toBe("ES91 2100 0418 4502 0005 1332");
  });
});
