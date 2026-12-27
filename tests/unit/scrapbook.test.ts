import { describe, expect, it } from "vitest";
import {
  orderedWidgets,
  scrapbookDate,
} from "../../src/features/dashboard/dates";

describe("Scrapbook", () => {
  it("uses the workspace day near midnight", () => {
    const day = scrapbookDate(
      new Date("2026-12-31T17:05:00Z"),
      "Asia/Ho_Chi_Minh",
    );
    expect(day.today).toBe("2027-01-01");
    expect(day.hour).toBe(0);
    expect(day.past[0]).toBe("2026-01-01");
  });
  it("excludes invalid leap days", () => {
    const day = scrapbookDate(new Date("2024-02-29T03:00:00Z"), "UTC");
    expect(day.past[0]).toBe("2020-02-29");
    expect(day.past).not.toContain("2023-02-29");
  });
  it("handles legacy time zones and layouts", () => {
    expect(
      scrapbookDate(new Date("2024-02-29T03:00:00Z"), "bad-zone").hour,
    ).toBe(10);
    expect(
      orderedWidgets(["notes", "old", "notes"], ["daily", "notes", "tasks"]),
    ).toEqual(["notes", "daily", "tasks"]);
  });
});
