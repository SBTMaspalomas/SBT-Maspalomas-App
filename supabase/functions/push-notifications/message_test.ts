import { assertEquals } from "jsr:@std/assert@1";
import { buildMessage, scheduleText } from "./message.ts";

Deno.test("scheduleText: fecha corta, hora y pabellón", () => {
  assertEquals(scheduleText("2027-01-09", "11:30:00", "Pab. X"), "sáb 9 ene · 11:30 · Pab. X");
  assertEquals(scheduleText("2027-01-10", null, null), "dom 10 ene · hora por confirmar");
});

Deno.test("buildMessage: horario nuevo frente al primero conocido", () => {
  const msg = buildMessage(
    {
      id: "m1",
      opponent: "CB Telde",
      is_home: false,
      match_date: "2027-01-10",
      match_time: "12:30",
      venue: "Pab. Rita Hernández",
      status: "scheduled",
    },
    "Mini A",
    { old_date: "2027-01-09", old_time: "10:00", old_venue: "Pab. Rita Hernández" },
  );
  assertEquals(msg.title, "Cambio de horario · Mini A");
  assertEquals(
    msg.body,
    "vs CB Telde (fuera). Ahora: dom 10 ene · 12:30 · Pab. Rita Hernández. Antes: sáb 9 ene · 10:00 · Pab. Rita Hernández.",
  );
  assertEquals(msg.tag, "match-m1");
});
