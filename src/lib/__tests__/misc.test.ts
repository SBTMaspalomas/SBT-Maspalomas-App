import { describe, expect, it } from "vitest";
import { localVisitante, sortMatches } from "../matches";
import { parsePlayersCsv } from "../playersCsv";
import { toLoginEmail } from "../username";
import { toCsv } from "../csvExport";

describe("partidos", () => {
  it("ordena por fecha y hora", () => {
    const sorted = sortMatches([
      { match_date: "2026-10-02", match_time: "10:00" },
      { match_date: "2026-10-01", match_time: "18:00" },
      { match_date: "2026-10-01", match_time: "09:00" },
    ]);
    expect(sorted.map((m) => `${m.match_date} ${m.match_time}`)).toEqual([
      "2026-10-01 09:00",
      "2026-10-01 18:00",
      "2026-10-02 10:00",
    ]);
  });

  it("pone primero al equipo local", () => {
    expect(localVisitante({ is_home: false, opponent: "Rival" }, "SBT")).toEqual({
      local: "Rival",
      visitante: "SBT",
    });
  });
});

describe("importación de jugadores (CSV)", () => {
  it("detecta el separador «;» y marca errores por fila", () => {
    const res = parsePlayersCsv(
      "nombre;apellidos;fecha_nacimiento;tipo_documento\nJuan;Pérez;2012-05-14;DNI\n;Sin nombre;;\n",
    );
    expect(res.fatal).toBeNull();
    expect(res.rows).toHaveLength(2);
    expect(res.rows[0].full_name).toBe("Juan Pérez");
    expect(res.rows[0].errors).toEqual([]);
    expect(res.rows[1].errors.length).toBeGreaterThan(0);
  });

  it("falla si falta una columna obligatoria", () => {
    expect(parsePlayersCsv("nombre\nJuan").fatal).toMatch(/apellidos/);
  });
});

describe("otros", () => {
  it("convierte un nombre de usuario en el correo interno", () => {
    expect(toLoginEmail(" Ana.Perez ")).toBe("ana.perez@sbtmaspalomas.local");
    expect(toLoginEmail("ana@correo.es")).toBe("ana@correo.es");
  });

  it("CSV para Excel: «;» y comillas cuando hace falta", () => {
    expect(toCsv(["a", "b"], [["x;y", 'di "hola"']])).toBe('a;b\r\n"x;y";"di ""hola"""');
  });
});
