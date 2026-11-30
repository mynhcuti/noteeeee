import type { RecurrenceRule, SupportedLocale } from "@/types/database";

export interface RelationshipDuration {
  totalDays: number;
  years: number;
  months: number;
  days: number;
}

/**
 * Parses a YYYY-MM-DD local calendar string without UTC timezone shift.
 */
export function parseLocalCalendarDate(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const clean = dateStr.split("T")[0] ?? dateStr;
  const [y, m, d] = clean.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) {
    throw new Error(`Invalid local date format: ${dateStr}`);
  }
  return { year: y, month: m, day: d };
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

/**
 * Calculates exact relationship duration (total days + broken down years/months/days)
 * using calendar-accurate UTC date math to avoid DST/timezone drift.
 */
export function calculateRelationshipDuration(
  startDateStr: string | null | undefined,
  referenceDate: Date = new Date()
): RelationshipDuration | null {
  if (!startDateStr) return null;
  const start = parseLocalCalendarDate(startDateStr);
  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (refUtc < startUtc) {
    return { totalDays: 0, years: 0, months: 0, days: 0 };
  }

  const totalDays = Math.floor((refUtc - startUtc) / 86_400_000);

  let years = referenceDate.getFullYear() - start.year;
  let months = referenceDate.getMonth() + 1 - start.month;
  let days = referenceDate.getDate() - start.day;

  if (days < 0) {
    const prevMonth =
      referenceDate.getMonth() === 0 ? 12 : referenceDate.getMonth();
    const prevYear =
      referenceDate.getMonth() === 0
        ? referenceDate.getFullYear() - 1
        : referenceDate.getFullYear();
    days += daysInMonth(prevYear, prevMonth);
    months -= 1;
  }

  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    totalDays,
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
  };
}

/**
 * Computes the next upcoming local calendar occurrence and days remaining
 * for one-time or recurring events (yearly, monthly, weekly), preserving intended local date
 * and gracefully handling Feb 29 leap-year birthdays/anniversaries.
 */
export function calculateDaysUntilEvent(
  localDateStr: string,
  recurrence: RecurrenceRule = "none",
  referenceDate: Date = new Date()
): { nextDate: string; daysUntil: number; isPast: boolean } {
  const base = parseLocalCalendarDate(localDateStr);
  const todayYear = referenceDate.getFullYear();
  const todayMonth = referenceDate.getMonth() + 1;
  const todayDay = referenceDate.getDate();
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);

  const toIsoDate = (y: number, m: number, d: number) =>
    `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  if (recurrence === "none") {
    const targetUtc = Date.UTC(base.year, base.month - 1, base.day);
    const diff = Math.round((targetUtc - todayUtc) / 86_400_000);
    return {
      nextDate: toIsoDate(base.year, base.month, base.day),
      daysUntil: diff,
      isPast: diff < 0,
    };
  }

  if (recurrence === "yearly") {
    let candidateYear = todayYear;
    let clampedDay = Math.min(base.day, daysInMonth(candidateYear, base.month));
    let candidateUtc = Date.UTC(candidateYear, base.month - 1, clampedDay);
    if (candidateUtc < todayUtc) {
      candidateYear += 1;
      clampedDay = Math.min(base.day, daysInMonth(candidateYear, base.month));
      candidateUtc = Date.UTC(candidateYear, base.month - 1, clampedDay);
    }
    return {
      nextDate: toIsoDate(candidateYear, base.month, clampedDay),
      daysUntil: Math.round((candidateUtc - todayUtc) / 86_400_000),
      isPast: false,
    };
  }

  if (recurrence === "monthly") {
    let candidateYear = todayYear;
    let candidateMonth = todayMonth;
    let clampedDay = Math.min(
      base.day,
      daysInMonth(candidateYear, candidateMonth)
    );
    let candidateUtc = Date.UTC(candidateYear, candidateMonth - 1, clampedDay);
    if (candidateUtc < todayUtc) {
      candidateMonth += 1;
      if (candidateMonth > 12) {
        candidateMonth = 1;
        candidateYear += 1;
      }
      clampedDay = Math.min(
        base.day,
        daysInMonth(candidateYear, candidateMonth)
      );
      candidateUtc = Date.UTC(candidateYear, candidateMonth - 1, clampedDay);
    }
    return {
      nextDate: toIsoDate(candidateYear, candidateMonth, clampedDay),
      daysUntil: Math.round((candidateUtc - todayUtc) / 86_400_000),
      isPast: false,
    };
  }

  // weekly
  const baseUtc = Date.UTC(base.year, base.month - 1, base.day);
  if (baseUtc >= todayUtc) {
    return {
      nextDate: toIsoDate(base.year, base.month, base.day),
      daysUntil: Math.round((baseUtc - todayUtc) / 86_400_000),
      isPast: false,
    };
  }
  const diffDays = Math.floor((todayUtc - baseUtc) / 86_400_000);
  const remainder = diffDays % 7;
  const daysUntil = remainder === 0 ? 0 : 7 - remainder;
  const nextObj = new Date(todayUtc + daysUntil * 86_400_000);
  return {
    nextDate: toIsoDate(
      nextObj.getUTCFullYear(),
      nextObj.getUTCMonth() + 1,
      nextObj.getUTCDate()
    ),
    daysUntil,
    isPast: false,
  };
}

/**
 * Formats financial values using integer cents/minor units math to prevent float drift.
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency = "VND",
  locale: SupportedLocale = "vi"
): string {
  if (amount === null || amount === undefined || amount === "") {
    return "—";
  }
  const numeric =
    typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (Number.isNaN(numeric)) return "—";

  const intlLocale = locale === "vi" ? "vi-VN" : "en-US";
  const upperCurrency = currency.toUpperCase();
  const isZeroDecimal = upperCurrency === "VND" || upperCurrency === "JPY";

  try {
    return new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: upperCurrency,
      maximumFractionDigits: isZeroDecimal ? 0 : 2,
      minimumFractionDigits: isZeroDecimal ? 0 : 2,
    }).format(isZeroDecimal ? Math.round(numeric) : Math.round(numeric * 100) / 100);
  } catch {
    return `${numeric.toLocaleString(intlLocale)} ${upperCurrency}`;
  }
}

/**
 * Sums financial numbers accurately using 2-decimal fixed integer arithmetic.
 */
export function sumDecimalAmounts(
  values: Array<number | string | null | undefined>
): number {
  const totalMinor = values.reduce<number>((acc, val) => {
    if (val === null || val === undefined || val === "") return acc;
    const num = typeof val === "string" ? Number.parseFloat(val) : val;
    if (Number.isNaN(num)) return acc;
    return acc + Math.round(num * 100);
  }, 0);
  return totalMinor / 100;
}

export function formatLocalizedDate(
  dateInput: string | Date | null | undefined,
  locale: SupportedLocale = "vi",
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateInput) return "—";
  const intlLocale = locale === "vi" ? "vi-VN" : "en-US";
  let dateObj: Date;
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const { year, month, day } = parseLocalCalendarDate(dateInput);
    dateObj = new Date(year, month - 1, day);
  } else {
    dateObj = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  }
  if (Number.isNaN(dateObj.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat(
    intlLocale,
    options ?? { day: "2-digit", month: "short", year: "numeric" }
  ).format(dateObj);
}

/**
 * Normalizes Vietnamese & English text for diacritic-insensitive matching.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates a safe storage filename preserving extension and preventing path traversal.
 */
export function sanitizeStorageFileName(originalName: string): string {
  const baseName = originalName.split(/[/\\]/).pop() ?? "file";
  const lastDot = baseName.lastIndexOf(".");
  const rawStem = lastDot > 0 ? baseName.slice(0, lastDot) : baseName;
  const rawExt = lastDot > 0 ? baseName.slice(lastDot + 1) : "";

  const cleanStem = normalizeSearchText(rawStem)
    .replace(/\s+/g, "-")
    .slice(0, 48) || "attachment";
  const cleanExt = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10);

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return cleanExt
    ? `${cleanStem}-${uniqueSuffix}.${cleanExt}`
    : `${cleanStem}-${uniqueSuffix}`;
}

/**
 * Compares a wishlist gift name against recorded gift history to flag possible duplicates
 * based solely on stored records (never claiming uniqueness beyond stored history).
 */
export function findPossibleDuplicateGifts<
  T extends { id: string; name: string; given_date?: string | null }
>(candidateName: string, recordedGifts: T[]): T[] {
  const normCandidate = normalizeSearchText(candidateName);
  if (normCandidate.length < 3) return [];
  const candidateTokens = new Set(
    normCandidate.split(" ").filter((tok) => tok.length >= 3)
  );

  return recordedGifts.filter((gift) => {
    const normGift = normalizeSearchText(gift.name);
    if (!normGift) return false;
    if (normGift.includes(normCandidate) || normCandidate.includes(normGift)) {
      return true;
    }
    if (candidateTokens.size === 0) return false;
    const giftTokens = normGift.split(" ").filter((tok) => tok.length >= 3);
    const overlap = giftTokens.filter((tok) => candidateTokens.has(tok)).length;
    return (
      overlap >= 2 ||
      (candidateTokens.size === 1 && overlap === 1 && normCandidate.length >= 5)
    );
  });
}
