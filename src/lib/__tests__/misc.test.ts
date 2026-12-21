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

  it("lee el dorsal opcional y valida equipo, rango y repeticiones", () => {
    const res = parsePlayersCsv(
      [
        "nombre,apellidos,fecha_nacimiento,equipo,dorsal",
        "Ana,Ruiz,2012-01-01,Infantil A,7",
        "Eva,Gil,2012-01-01,Infantil A,",
        "Leo,Sanz,2012-01-01,,5",
        "Max,Paz,2012-01-01,Infantil A,abc",
        "Sol,Rey,2012-01-01,infantil a,7",
      ].join("\n"),
    );
    const [ana, eva, leo, max, sol] = res.rows;
    expect(ana.dorsal).toBe(7);
    expect(ana.errors).toEqual([]);
    expect(eva.dorsal).toBeNull();
    expect(eva.errors).toEqual([]);
    expect(leo.errors).toContain("El dorsal necesita un equipo");
    expect(max.errors[0]).toMatch(/Dorsal no válido/);
    expect(sol.errors[0]).toMatch(/repetido/);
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
