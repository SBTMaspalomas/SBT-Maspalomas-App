import { describe, expect, it } from "vitest";
import {
  DEFAULT_CALENDAR_FILTER,
  competitionLabel,
  defaultProvisional,
  filterMatches,
  groupMatches,
  isRecentlyChanged,
  parseCalendarPrefs,
  resolveRange,
  resolveTeamIds,
  type CalendarFilter,
} from "../calendar";
import type { MatchRow } from "../matches";

function match(over: Partial<MatchRow>): MatchRow {
  return {
    id: "m",
    team_id: "t1",
    opponent: "Fénix",
    is_home: true,
    match_date: "2027-01-09",
    match_time: "18:00",
    venue: null,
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
  };
}

const f = (over: Partial<CalendarFilter>): CalendarFilter => ({
  ...DEFAULT_CALENDAR_FILTER,
  ...over,
});

const TODAY = "2027-01-06"; // miércoles

describe("calendarios", () => {
  it("resuelve los rangos de fechas", () => {
    expect(resolveRange(f({ range: "upcoming" }), TODAY)).toEqual({ from: TODAY, to: null });
    expect(resolveRange(f({ range: "week" }), TODAY)).toEqual({
      from: "2027-01-04",
      to: "2027-01-10",
    });
    expect(resolveRange(f({ range: "week" }), "2027-01-10")).toEqual({
      from: "2027-01-04",
      to: "2027-01-10",
    });
    expect(resolveRange(f({ range: "month" }), "2028-02-15")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(resolveRange(f({ range: "custom", from: "2027-02-01", to: "" }), TODAY)).toEqual({
      from: "2027-02-01",
      to: null,
    });
    expect(resolveRange(f({ range: "all" }), TODAY)).toEqual({ from: null, to: null });
  });

  it("«mis equipos» sin equipos propios equivale a todos", () => {
    expect(resolveTeamIds(f({ teamScope: "mine" }), null)).toBeNull();
    expect(resolveTeamIds(f({ teamScope: "mine" }), ["a"])).toEqual(new Set(["a"]));
    expect(resolveTeamIds(f({ teamScope: "all" }), ["a"])).toBeNull();
    expect(resolveTeamIds(f({ teamScope: "custom", teamIds: ["b"] }), ["a"])).toEqual(
      new Set(["b"]),
    );
  });

  it("filtra por equipo, fechas, competición y condición, en orden cronológico", () => {
    const list = [
      match({ id: "late", match_date: "2027-01-20", team_id: "t1" }),
      match({ id: "past", match_date: "2027-01-01", team_id: "t1" }),
      match({ id: "other", match_date: "2027-01-08", team_id: "t2" }),
      match({ id: "early", match_date: "2027-01-08", team_id: "t1", competition: "insular" }),
      match({ id: "away", match_date: "2027-01-09", team_id: "t1", is_home: false }),
    ];
    const ids = (flt: CalendarFilter, mine: string[] | null = ["t1"]) =>
      filterMatches(list, flt, { today: TODAY, myTeamIds: mine }).map((m) => m.id);

    expect(ids(f({}))).toEqual(["early", "away", "late"]);
    expect(ids(f({ teamScope: "all" }))).toEqual(["other", "early", "away", "late"]);
    expect(ids(f({ range: "all" }))).toEqual(["past", "early", "away", "late"]);
    expect(ids(f({ competition: "insular" }))).toEqual(["early"]);
    expect(ids(f({ homeAway: "away" }))).toEqual(["away"]);
    expect(ids(f({ range: "week" }))).toEqual(["early", "away"]);
  });

  it("agrupa por día (cronológico) o por equipo (alfabético)", () => {
    const list = [
      match({ id: "a", match_date: "2027-01-08", team_id: "t2" }),
      match({ id: "b", match_date: "2027-01-09", team_id: "t1" }),
      match({ id: "c", match_date: "2027-01-09", team_id: "t2" }),
    ];
    const names: Record<string, string> = { t1: "Mini", t2: "Cadete" };
    const byDate = groupMatches(list, "date", (id) => names[id]);
    expect(byDate.map((g) => [g.label, g.matches.length])).toEqual([
      ["Viernes, 8 de enero de 2027", 1],
      ["Sábado, 9 de enero de 2027", 2],
    ]);
    const byTeam = groupMatches(list, "team", (id) => names[id]);
    expect(byTeam.map((g) => [g.label, g.matches.map((m) => m.id)])).toEqual([
      ["Cadete", ["a", "c"]],
      ["Mini", ["b"]],
    ]);
  });

  it("avisa de cambios de horario recientes solo en partidos futuros", () => {
    const now = new Date("2027-01-06T12:00:00Z");
    const recent = "2027-01-04T10:00:00Z";
    const old = "2026-12-20T10:00:00Z";
    expect(isRecentlyChanged(match({ schedule_changed_at: recent }), now, TODAY)).toBe(true);
    expect(isRecentlyChanged(match({ schedule_changed_at: old }), now, TODAY)).toBe(false);
    expect(isRecentlyChanged(match({ schedule_changed_at: null }), now, TODAY)).toBe(false);
    expect(
      isRecentlyChanged(
        match({ schedule_changed_at: recent, match_date: "2027-01-02" }),
        now,
        TODAY,
      ),
    ).toBe(false);
  });

  it("competición: etiquetas y horario provisional por defecto", () => {
    expect(competitionLabel("autonomica")).toBe("Autonómica");
    expect(competitionLabel(null)).toBe("");
    expect(defaultProvisional("insular")).toBe(true);
    expect(defaultProvisional("autonomica")).toBe(false);
  });

  it("lee las preferencias guardadas tolerando datos corruptos", () => {
    expect(parseCalendarPrefs(null)).toEqual(DEFAULT_CALENDAR_FILTER);
    expect(parseCalendarPrefs("{no json")).toEqual(DEFAULT_CALENDAR_FILTER);
    expect(
      parseCalendarPrefs(
        JSON.stringify({
          teamScope: "custom",
          teamIds: ["a", 3],
          range: "month",
          from: "ayer",
          competition: "insular",
          homeAway: "x",
          groupBy: "team",
        }),
      ),
    ).toEqual({
      ...DEFAULT_CALENDAR_FILTER,
      teamScope: "custom",
      teamIds: ["a"],
      range: "month",
      competition: "insular",
      groupBy: "team",
    });
  });
});
