import { describe, expect, it } from "vitest";
import { ageOn, deadlineToDate, localISODate, seasonFor } from "../dates";

describe("fechas", () => {
  it("formatea la fecha local como AAAA-MM-DD", () => {
    expect(localISODate(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  });

  it("calcula la edad cumplida", () => {
    expect(ageOn("2008-06-15", new Date(2026, 5, 14))).toBe(17);
    expect(ageOn("2008-06-15", new Date(2026, 5, 15))).toBe(18);
  });

  it("la temporada va de julio a junio", () => {
    expect(seasonFor(new Date(2026, 6, 1))).toBe("2026-2027");
    expect(seasonFor(new Date(2027, 5, 30))).toBe("2026-2027");
  });

  it("convierte plazos tipo «15 Sep» en fechas de la temporada", () => {
    expect(deadlineToDate("15 Sep", "2026-2027")).toBe("2026-09-15");
    expect(deadlineToDate("1 Feb", "2026-2027")).toBe("2027-02-01");
    expect(deadlineToDate("15 Ene", "2026-2027")).toBe("2027-01-15");
    expect(deadlineToDate("mañana", "2026-2027")).toBeNull();
  });
});
