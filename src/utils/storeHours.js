// Horário de funcionamento sempre calculado no fuso da loja (menus.timezone),
// nunca no relógio de quem abre o cardápio.
export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

export const weekOrder = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const dayNames = {
  mon: "Segunda-feira",
  tue: "Terça-feira",
  wed: "Quarta-feira",
  thu: "Quinta-feira",
  fri: "Sexta-feira",
  sat: "Sábado",
  sun: "Domingo",
};

function toMinutes(str) {
  const [h, m] = str.split(":").map(Number);
  return h * 60 + m;
}

// { dayKey: "mon".."sun", date: "YYYY-MM-DD", mins: minutos desde 00:00 } no fuso informado
export function nowInZone(timeZone, date = new Date()) {
  let fmt;
  try {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || DEFAULT_TIMEZONE,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    return nowInZone(DEFAULT_TIMEZONE, date);
  }
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    dayKey: p.weekday.toLowerCase(),
    date: `${p.year}-${p.month}-${p.day}`,
    mins: Number(p.hour) * 60 + Number(p.minute),
  };
}

// "YYYY-MM-DD" + n dias
export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function dayKeyOf(date) {
  return weekOrder[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7];
}

// Horários especiais: hours.special = [{ date: "YYYY-MM-DD", hours: "09:00-14:00" | null (fechado), message }]
// Numa data especial, o horário dela substitui o do dia da semana.
export function getSpecial(hours, date) {
  return Array.isArray(hours?.special) ? hours.special.find((s) => s?.date === date) : undefined;
}

function rangesOn(hours, date) {
  const special = getSpecial(hours, date);
  return special ? special.hours : hours?.[dayKeyOf(date)];
}

// datas especiais de hoje até `days` dias à frente, em ordem
export function upcomingSpecials(hours, timeZone, days = 7, date) {
  if (!Array.isArray(hours?.special)) return [];
  const today = nowInZone(timeZone, date).date;
  const last = addDays(today, days);
  return hours.special
    .filter((s) => s?.date && s.date >= today && s.date <= last)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => ({ ...s, offset: Math.round((Date.parse(s.date) - Date.parse(today)) / 864e5) }));
}

// "Hoje", "Amanhã" ou "Qui, 24/12"
export function specialDateLabel(date, offset) {
  if (offset === 0) return "Hoje";
  if (offset === 1) return "Amanhã";
  const [, m, d] = date.split("-");
  return `${dayNames[dayKeyOf(date)].slice(0, 3)}, ${d}/${m}`;
}

// Cada dia guarda uma string com um ou mais turnos separados por vírgula:
// "09:00-18:00" (formato antigo, continua válido) ou "11:00-14:00,18:00-23:00".
// Se o fechamento for antes da abertura ("20:00-02:00"), o turno vai até o dia seguinte.
export function splitRanges(value) {
  if (typeof value !== "string" || !value) return [];
  return value
    .split(",")
    .map((r) => r.trim().split("-"))
    .filter(([open, close]) => open && close);
}

function parseRanges(value) {
  return splitRanges(value).map(([open, close]) => ({
    open,
    close,
    openMin: toMinutes(open),
    closeMin: toMinutes(close),
    overnight: toMinutes(close) <= toMinutes(open),
  }));
}

// turno em andamento agora (de hoje ou da madrugada vindo de ontem)
function currentRange(hours, timeZone, date) {
  const { date: day, mins } = nowInZone(timeZone, date);
  const match = parseRanges(rangesOn(hours, day)).find((r) =>
    r.overnight ? mins >= r.openMin : mins >= r.openMin && mins <= r.closeMin,
  );
  if (match) return match;
  return parseRanges(rangesOn(hours, addDays(day, -1))).find((r) => r.overnight && mins < r.closeMin) || null;
}

export function isOpenNow(hours, timeZone, date) {
  return !!currentRange(hours, timeZone, date);
}

export function getClosingTime(hours, timeZone, date) {
  return currentRange(hours, timeZone, date)?.close || null;
}

export function getNextOpenInfo(hours, timeZone, date) {
  if (!hours) return null;

  const { date: today, mins } = nowInZone(timeZone, date);
  const firstOpen = (value) => parseRanges(value).sort((a, b) => a.openMin - b.openMin)[0];

  // 1. Ainda abre hoje?
  const later = parseRanges(rangesOn(hours, today))
    .filter((r) => r.openMin > mins)
    .sort((a, b) => a.openMin - b.openMin)[0];
  if (later) return { label: "hoje", time: later.open };

  // 2. Procura nos próximos dias (até 7: uma data especial pode fechar o único dia aberto da semana)
  for (let offset = 1; offset <= 7; offset++) {
    const day = addDays(today, offset);
    const first = firstOpen(rangesOn(hours, day));
    if (first) {
      const label = offset === 1 ? "amanhã" : offset === 7 ? specialDateLabel(day) : dayNames[dayKeyOf(day)];
      return { label, time: first.open };
    }
  }

  return null;
}

// minutos em relação ao UTC (ex: America/Sao_Paulo → -180)
export function zoneOffset(timeZone, date = new Date()) {
  let name;
  try {
    name = new Intl.DateTimeFormat("en-US", { timeZone: timeZone || DEFAULT_TIMEZONE, timeZoneName: "longOffset" })
      .formatToParts(date)
      .find((p) => p.type === "timeZoneName").value;
  } catch {
    return zoneOffset(DEFAULT_TIMEZONE, date);
  }
  const m = name.match(/([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

// soma minutos a "HH:MM", dando a volta na meia-noite
export function shiftTime(time, diffMin) {
  if (!diffMin) return time;
  const mins = (((toMinutes(time) + diffMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

// "UTC-4", "UTC+5:30"
export function formatOffset(offsetMin) {
  const sign = offsetMin < 0 ? "-" : "+";
  const abs = Math.abs(offsetMin);
  const mm = abs % 60;
  return `UTC${sign}${Math.floor(abs / 60)}${mm ? `:${String(mm).padStart(2, "0")}` : ""}`;
}
