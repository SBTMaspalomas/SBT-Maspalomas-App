import { describe, expect, it } from "vitest";
import { knownRoles, primaryRole } from "../roles";

describe("roles", () => {
  it("elige el rol principal por prioridad", () => {
    expect(primaryRole(["family", "admin"])).toBe("admin");
    expect(primaryRole(["senior", "family"])).toBe("family");
    expect(primaryRole(["staff", "coach"])).toBe("coach");
  });

  it("ignora roles históricos y, sin roles, usa «family»", () => {
    expect(knownRoles(["parent", "player", "staff"])).toEqual(["staff"]);
    expect(primaryRole(["parent"])).toBe("family");
    expect(primaryRole([])).toBe("family");
  });
});
