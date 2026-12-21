import { describe, expect, it } from "vitest";
import { computeOverallStatus, docFieldsFor, docState, requiredDocs } from "../docStatus";

const adultComplete = {
  type: "adult",
  photo_url: "a",
  photo_status: "approved",
  dni_front_url: "b",
  dni_front_status: "approved",
  dni_back_url: "c",
  dni_back_status: "approved",
  signature_url: "d",
  signature_status: "approved",
};

describe("semáforo de documentación", () => {
  it("al menor se le pide la ficha federativa; su foto y documento cuentan si se suben", () => {
    expect(requiredDocs({ type: "minor" })).toEqual(["federativa_status"]);
    expect(requiredDocs({ type: "minor", photo_url: "p", dni_back_url: "b" })).toEqual([
      "photo_status",
      "dni_back_status",
      "federativa_status",
    ]);
  });

  it("la familia aporta foto y documento de todos; la firma solo del adulto", () => {
    expect(docFieldsFor("minor")).toEqual([
      "photo_status",
      "dni_front_status",
      "dni_back_status",
      "federativa_status",
    ]);
    expect(docFieldsFor("adult")).toContain("signature_status");
  });

  it("al adulto la federativa solo le cuenta si la ha subido", () => {
    expect(requiredDocs(adultComplete)).not.toContain("federativa_status");
    expect(requiredDocs({ ...adultComplete, federativa_pdf_url: "x" })).toContain(
      "federativa_status",
    );
  });

  it("sin fichero el documento está «sin aportar»", () => {
    expect(docState({ type: "adult", photo_status: "approved" }, "photo_status")).toBe("missing");
  });

  it("verde si todo aprobado, rojo si algo rechazado, ámbar en otro caso", () => {
    expect(computeOverallStatus(adultComplete)).toBe("approved");
    expect(computeOverallStatus({ ...adultComplete, dni_back_status: "rejected" })).toBe(
      "rejected",
    );
    expect(computeOverallStatus({ ...adultComplete, signature_url: null })).toBe("pending");
    expect(
      computeOverallStatus({ ...adultComplete, federativa_pdf_url: "x", federativa_status: null }),
    ).toBe("pending");
  });
});
