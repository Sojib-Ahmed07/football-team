import { describe, expect, it } from "vitest";
import { parseBulkPlayers } from "./validation";

describe("parseBulkPlayers", () => {
  it("parses names, ratings and positions in any order", () => {
    const { rows, errors } = parseBulkPlayers("Rakib 8 FWD\nSami, 6.5, GK\nTanvir\nAbdul Karim 7\n\nMD Hasan gk 5");
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { name: "Rakib", nickname: null, rating: 8, position: "FWD", notes: null },
      { name: "Sami", nickname: null, rating: 6.5, position: "GK", notes: null },
      { name: "Tanvir", nickname: null, rating: 5, position: "MID", notes: null },
      { name: "Abdul Karim", nickname: null, rating: 7, position: "MID", notes: null },
      { name: "MD Hasan", nickname: null, rating: 5, position: "GK", notes: null },
    ]);
  });
  it("reports out-of-range ratings", () => {
    const { rows, errors } = parseBulkPlayers("Bad 15");
    expect(rows).toHaveLength(0);
    expect(errors[0]).toMatch(/Line 1/);
  });
});
