function utcDate(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function isoDate(date: Date) {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function parseDateInput(input: string): string | null {
  const text = input.trim();
  const iso = /^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})$/.exec(text);
  const local = /^(\d{2})[/.](\d{2})[/.](\d{4})$/.exec(text);
  if (!iso && !local) return null;
  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(local?.[3]), Number(local?.[2]), Number(local?.[1])];
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = utcDate(year, month, day);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? isoDate(date)
    : null;
}

export function dateIsAllowed(value: string, min?: string, max?: string) {
  const date = parseDateInput(value);
  return Boolean(date && (!min || date >= min) && (!max || date <= max));
}

export function shiftDate(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = utcDate(year, month, day);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

export function shiftMonth(value: string, months: number) {
  const [year, month] = value.split("-").map(Number);
  return isoDate(utcDate(year, month + months, 1)).slice(0, 7);
}

export function calendarDays(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const first = utcDate(year, monthNumber, 1);
  const offset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const value = shiftDate(`${month}-01`, index - offset);
    return { value, day: Number(value.slice(-2)), inMonth: value.startsWith(`${month}-`) };
  });
}

export function todayInUlaanbaatar(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
