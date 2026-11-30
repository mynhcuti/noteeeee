import { describe, expect, it } from "vitest";
import {
  calculateDaysUntilEvent,
  calculateRelationshipDuration,
  findPossibleDuplicateGifts,
  formatCurrency,
  normalizeSearchText,
  sanitizeStorageFileName,
  sumDecimalAmounts,
} from "@/lib/utils/format";

describe("Date, Countdown, Currency & Gift Intelligence Utilities", () => {
  it("calculates exact relationship duration across leap years and month boundaries", () => {
    const ref = new Date(2026, 10, 27); // Nov 27, 2026
    const res = calculateRelationshipDuration("2024-02-14", ref);
    expect(res).not.toBeNull();
    expect(res?.years).toBe(2);
    expect(res?.months).toBe(9);
    expect(res?.days).toBe(13);
    expect(res?.totalDays).toBe(1017);
  });

  it("returns zeroed duration if start date is in the future", () => {
    const ref = new Date(2026, 0, 1);
    const res = calculateRelationshipDuration("2026-05-01", ref);
    expect(res).toEqual({ totalDays: 0, years: 0, months: 0, days: 0 });
  });

  it("computes yearly recurring countdowns preserving local calendar date & leap day", () => {
    const ref = new Date(2026, 10, 20); // Nov 20, 2026
    const upcomingSameYear = calculateDaysUntilEvent("2022-11-25", "yearly", ref);
    expect(upcomingSameYear.nextDate).toBe("2026-11-25");
    expect(upcomingSameYear.daysUntil).toBe(5);
    expect(upcomingSameYear.isPast).toBe(false);

    const passedInYear = calculateDaysUntilEvent("2020-02-29", "yearly", ref);
    // 2027 is not a leap year -> clamps cleanly to 2027-02-28
    expect(passedInYear.nextDate).toBe("2027-02-28");
    expect(passedInYear.isPast).toBe(false);
  });

  it("handles decimal financial summation without floating-point drift", () => {
    expect(sumDecimalAmounts([0.1, 0.2, "19.99", null, undefined])).toBe(20.29);
    expect(sumDecimalAmounts([500000, 250000, -150000])).toBe(600000);
  });

  it("formats VND without decimals and USD with 2 decimals", () => {
    const vnd = formatCurrency(350000, "VND", "vi");
    expect(vnd).toContain("350");
    const usd = formatCurrency(49.5, "USD", "en");
    expect(usd).toBe("$49.50");
  });

  it("normalizes Vietnamese diacritics including đ/Đ for search", () => {
    expect(normalizeSearchText("Đà Lạt Mộng Mơ — Hoa Mẫu Đơn")).toBe(
      "da lat mong mo hoa mau don"
    );
  });

  it("sanitizes storage filenames and blocks directory traversal", () => {
    const safe = sanitizeStorageFileName("../../Ảnh Kỷ Niệm!.PNG");
    expect(safe).not.toContain("..");
    expect(safe).not.toContain("/");
    expect(safe.startsWith("anh-ky-niem-")).toBe(true);
    expect(safe.endsWith(".png")).toBe(true);
  });

  it("identifies possible duplicate gifts from recorded history", () => {
    const history = [
      { id: "1", name: "Nước hoa Jo Malone Peony & Blush Suede" },
      { id: "2", name: "Túi xách Charles & Keith màu kem" },
    ];
    const matches = findPossibleDuplicateGifts("Nước hoa Jo Malone", history);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.id).toBe("1");

    const noMatches = findPossibleDuplicateGifts("Máy ảnh Fujifilm", history);
    expect(noMatches).toHaveLength(0);
  });
});
