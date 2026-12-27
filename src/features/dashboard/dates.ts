export function scrapbookDate(now: Date, timeZone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    timeZone = "Asia/Ho_Chi_Minh";
  }
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((p) => [p.type, p.value]),
  );
  const today = [parts.year, parts.month, parts.day].join("-");
  const past = Array.from(
    { length: 100 },
    (_, i) => String(Number(parts.year) - 1 - i) + today.slice(4),
  ).filter((day) => new Date(day).toISOString().startsWith(day));
  return { today, past, hour: Number(parts.hour) };
}
export function orderedWidgets(saved: string[], ids: string[]) {
  return [...new Set([...saved, ...ids])].filter((id) => ids.includes(id));
}
