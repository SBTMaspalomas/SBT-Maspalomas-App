import { describe, expect, it } from "vitest";
import type { MatchRow } from "../matches";
import { parseMatchesCsv, parseMatchTime, planMatchImport, toMatchPayload } from "../matchesCsv";

const TEAM = { id: "80c6b220-24eb-4699-9039-cc4824826cf2", name: "Pre-Cadete Masculino" };

function existingMatch(over: Partial<MatchRow>): MatchRow {
  return {
    id: "m1",
    team_id: TEAM.id,
    opponent: "Gran Canaria",
    is_home: true,
    match_date: "2027-01-09",
    match_time: "11:00",
    venue: null,
    venue_address: null,
    phase: null,
    match_number: "96464",
    notes: null,
    status: "scheduled",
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

describe("importación de partidos (CSV)", () => {
  it("lee alias de cabecera, separador «;», fechas DD/MM/AAAA y condición", () => {
    const res = parseMatchesCsv(
      "Equipo;Rival;Local_Visitante;Fecha partido;Hora;Cod. Partido\n" +
        "Pre-Cadete Masculino;Claret Azul;visitante;13/03/2027;16.30;96499\n",
    );
    expect(res.fatal).toBeNull();
    expect([...res.present].sort()).toEqual(["hora", "numero_acta"]);
    expect(res.rows[0]).toMatchObject({
      is_home: false,
      match_date: "2027-03-13",
      match_time: "16:30",
      match_number: "96499",
      errors: [],
    });
  });

  it("exige las columnas obligatorias y valida cada fila", () => {
    expect(parseMatchesCsv("equipo,rival,fecha\nA,B,2027-01-01").fatal).toMatch(/condicion/);
    const res = parseMatchesCsv(
      "equipo,rival,condicion,fecha,hora,numero_acta\n" +
        "A,,quizá,ayer,25:00,1\n" +
        "A,B,CASA,2027-01-01,,2\n" +
        "A,C,FUERA,2027-01-02,,2\n",
    );
    expect(res.rows[0].errors).toHaveLength(4);
    expect(res.rows[1].errors).toEqual([]);
    expect(res.rows[2].errors[0]).toMatch(/repetido/);
  });

  it("normaliza la hora", () => {
    expect(parseMatchTime("9:30").value).toBe("09:30");
    expect(parseMatchTime("11:00:00").value).toBe("11:00");
    expect(parseMatchTime("").value).toBeNull();
    expect(parseMatchTime("tarde").error).toBeDefined();
  });

  it("planifica nuevo, actualizar, sin cambios, duplicado y error", () => {
    const res = parseMatchesCsv(
      [
        "equipo;rival;condicion;fecha;hora;numero_acta",
        "Pre-Cadete Masculino;Gran Canaria;CASA;2027-01-09;11:00;96464",
        "pre-cadete masculino;Gran Canaria;CASA;2027-01-09;12:00;96465",
        "Pre-Cadete Masculino;Telde;FUERA;2027-01-31;09:30;96477",
        "Pre-Cadete Masculino;Canterbury;CASA;2027-02-20;11:00;",
        "Infantil A;Claret;CASA;2027-02-20;11:00;",
      ].join("\n"),
    );
    const existing = [
      existingMatch({}),
      existingMatch({ id: "m2", match_number: "96465", match_time: "10:00" }),
      existingMatch({
        id: "m3",
        match_number: null,
        opponent: "canterbury",
        match_date: "2027-02-20",
      }),
    ];
    const plans = planMatchImport(res.rows, [TEAM], existing, res.present);
    expect(plans.map((p) => p.kind)).toEqual([
      "unchanged",
      "update",
      "insert",
      "duplicate",
      "error",
    ]);
  });

  it("no actualiza un nº de acta que pertenece a otro equipo", () => {
    const res = parseMatchesCsv(
      "equipo,rival,condicion,fecha,numero_acta\nPre-Cadete Masculino,X,CASA,2027-01-01,96464",
    );
    const plans = planMatchImport(
      res.rows,
      [TEAM],
      [existingMatch({ team_id: "otro" })],
      res.present,
    );
    expect(plans[0]).toMatchObject({ kind: "error" });
  });

  it("solo envía las columnas opcionales presentes y nunca el estado", () => {
    const res = parseMatchesCsv("equipo,rival,condicion,fecha,pabellon\nA,B,CASA,2027-01-01,");
    const payload = toMatchPayload(res.rows[0], TEAM.id, res.present, "u1");
    expect(payload).toEqual({
      team_id: TEAM.id,
      opponent: "B",
      is_home: true,
      match_date: "2027-01-01",
      match_number: null,
      created_by: "u1",
      is_provisional: false,
      venue: null,
    });
  });

  it("lee competición y provisional, y valida sus valores", () => {
    const res = parseMatchesCsv(
      "equipo;rival;condicion;fecha;competicion;provisional\n" +
        "A;B;CASA;2027-01-01;Insular;\n" +
        "A;C;CASA;2027-01-02;autonómica;si\n" +
        "A;D;CASA;2027-01-03;liga;quizá\n",
    );
    expect(res.present.has("competicion")).toBe(true);
    expect(res.rows[0]).toMatchObject({ competition: "insular", is_provisional: null, errors: [] });
    expect(res.rows[1]).toMatchObject({ competition: "autonomica", is_provisional: true });
    expect(res.rows[2].errors).toHaveLength(2);
  });

  it("provisional: valor del CSV, si no el guardado, si no por defecto según competición", () => {
    const res = parseMatchesCsv(
      "equipo;rival;condicion;fecha;competicion\nA;B;CASA;2027-01-01;INSULAR\nA;C;CASA;2027-01-02;OTRA",
    );
    const insertInsular = toMatchPayload(res.rows[0], TEAM.id, res.present, "u1");
    expect(insertInsular).toMatchObject({ competition: "insular", is_provisional: true });
    const insertOtra = toMatchPayload(res.rows[1], TEAM.id, res.present, "u1");
    expect(insertOtra.is_provisional).toBe(false);
    // Al actualizar un partido ya confirmado no se vuelve a marcar como provisional.
    const update = toMatchPayload(
      res.rows[0],
      TEAM.id,
      res.present,
      "u1",
      existingMatch({ is_provisional: false }),
    );
    expect(update.is_provisional).toBe(false);
  });

  it("detecta cambios de competición y provisional al reimportar", () => {
    const res = parseMatchesCsv(
      "equipo;rival;condicion;fecha;hora;numero_acta;competicion;provisional\n" +
        "Pre-Cadete Masculino;Gran Canaria;CASA;2027-01-09;11:00;96464;INSULAR;NO\n",
    );
    const plans = planMatchImport(
      res.rows,
      [TEAM],
      [existingMatch({ competition: "insular", is_provisional: true })],
      res.present,
    );
    expect(plans[0].kind).toBe("update");
  });
});
