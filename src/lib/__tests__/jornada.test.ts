import { describe, expect, it } from "vitest";
import {
  DEFAULT_JORNADA_STYLE,
  addDaysISO,
  buildJornada,
  jornadaWindow,
  longDate,
  parseJornadaStyle,
  posterRange,
  shortCategory,
  weekdayName,
} from "../jornada";
import type { MatchRow } from "../matches";

function match(over: Partial<MatchRow>): MatchRow {
  return {
    id: "m",
    team_id: "t1",
    opponent: "Fénix",
    is_home: true,
    match_date: "2026-12-21",
    match_time: "18:00",
    venue: "Pab. El Tablero",
    venue_address: null,
    phase: null,
    match_number: null,
    status: "scheduled",
    notes: null,
    created_by: null,
    updated_by: null,
    competition: null,
    is_provisional: false,
    schedule_changed_at: null,
    created_at: "",
    updated_at: "",
    ...over,
  } as MatchRow;
}

describe("próxima jornada", () => {
  it("suma días cruzando meses y años", () => {
    expect(addDaysISO("2026-12-28", 6)).toBe("2027-01-03");
    expect(addDaysISO("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("la ventana son los 7 días desde hoy y se desplaza por semanas", () => {
    expect(jornadaWindow("2026-12-21")).toEqual({ start: "2026-12-21", end: "2026-12-27" });
    expect(jornadaWindow("2026-12-21", 1)).toEqual({ start: "2026-12-28", end: "2027-01-03" });
  });

  it("agrupa por día, ordena por hora y respeta la ventana", () => {
    const teams = [{ id: "t1", name: "Infantil A", category: "Infantil (12-13 años)" }];
    const days = buildJornada(
      [
        match({ id: "a", match_date: "2026-12-26", match_time: "20:00", is_home: false }),
        match({ id: "b", match_date: "2026-12-26", match_time: "12:30" }),
        match({ id: "c", match_date: "2026-12-23" }),
        match({ id: "fuera", match_date: "2026-12-28" }),
      ],
      teams,
      { start: "2026-12-21", end: "2026-12-27", clubName: "SBT Maspalomas", labelMode: "category" },
    );
    expect(days.map((d) => d.date)).toEqual(["2026-12-23", "2026-12-26"]);
    expect(days[1].entries.map((e) => e.id)).toEqual(["b", "a"]);
    expect(days[1].entries[0]).toMatchObject({
      local: "SBT Maspalomas",
      visitante: "Fénix",
      teamLabel: "Infantil",
    });
    expect(days[1].entries[1]).toMatchObject({ local: "Fénix", visitante: "SBT Maspalomas" });
  });

  it("formatea fechas en español", () => {
    expect(weekdayName("2026-12-16")).toBe("Miércoles");
    expect(longDate("2026-12-16")).toBe("16 de diciembre de 2026");
    expect(posterRange("2026-12-21", "2026-12-27")).toBe("21 – 27 / DIC / 2026");
    expect(posterRange("2026-09-28", "2026-10-04")).toBe("28 / SEP – 04 / OCT / 2026");
    expect(posterRange("2026-12-28", "2027-01-03")).toBe("28 / DIC / 2026 – 03 / ENE / 2027");
  });

  it("acorta la categoría quitando el rango de edades", () => {
    expect(shortCategory("Mini (10-11 años)")).toBe("Mini");
    expect(shortCategory("Senior")).toBe("Senior");
  });
});

describe("estilo del cartel", () => {
  it("usa los valores por defecto si no hay estilo o es inválido", () => {
    expect(parseJornadaStyle(null)).toEqual(DEFAULT_JORNADA_STYLE);
    expect(parseJornadaStyle("no es json")).toEqual(DEFAULT_JORNADA_STYLE);
    expect(parseJornadaStyle("[1,2]")).toEqual(DEFAULT_JORNADA_STYLE);
  });

  it("conserva los campos válidos y descarta los inválidos", () => {
    const s = parseJornadaStyle(
      JSON.stringify({
        title: "  JORNADA  ",
        clubName: "",
        accentColor: "#00ff00",
        rowBg: "red",
        fontFamily: "Comic Sans",
        showLogo: false,
        teamLabel: "name",
        footerText: "",
      }),
    );
    expect(s.title).toBe("JORNADA");
    expect(s.clubName).toBe(DEFAULT_JORNADA_STYLE.clubName);
    expect(s.accentColor).toBe("#00FF00");
    expect(s.rowBg).toBe(DEFAULT_JORNADA_STYLE.rowBg);
    expect(s.fontFamily).toBe(DEFAULT_JORNADA_STYLE.fontFamily);
    expect(s.showLogo).toBe(false);
    expect(s.teamLabel).toBe("name");
    expect(s.footerText).toBe("");
  });
});

describe("próxima jornada · cambios de horario", () => {
  it("marca los partidos con cambio reciente indicados", () => {
    const days = buildJornada(
      [match({ id: "a", match_date: "2026-12-23" }), match({ id: "b", match_date: "2026-12-24" })],
      [],
      {
        start: "2026-12-21",
        end: "2026-12-27",
        clubName: "SBT",
        labelMode: "name",
        changedIds: new Set(["b"]),
      },
    );
    expect(days.flatMap((d) => d.entries.map((e) => [e.id, e.scheduleChanged]))).toEqual([
      ["a", false],
      ["b", true],
    ]);
  });

  it("la marca del cartel está activada por defecto y se puede desactivar", () => {
    expect(parseJornadaStyle(null).markChanges).toBe(true);
    expect(parseJornadaStyle(JSON.stringify({ markChanges: false })).markChanges).toBe(false);
    expect(parseJornadaStyle(JSON.stringify({ markChanges: "no" })).markChanges).toBe(true);
  });
});
