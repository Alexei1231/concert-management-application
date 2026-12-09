/**
 * Pomocný modul pro časové výpočty v pásmu Europe/Prague (NFR-05).
 * Všechny okamžiky jsou ISO řetězce v UTC (výstup `toISOString()`), proto je lze
 * porovnávat lexikograficky. Data koncertů jsou ISO data 'YYYY-MM-DD' v místním čase.
 * Modul nikdy nečte aktuální čas – ten poskytuje jen `clock.ts`.
 */

export const PASMO = 'Europe/Prague';

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PASMO,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

interface Casti {
  rok: number;
  mesic: number;
  den: number;
  hodina: number;
  minuta: number;
  sekunda: number;
}

function castiVPraze(ms: number): Casti {
  const p: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value);
  }
  return { rok: p.year, mesic: p.month, den: p.day, hodina: p.hour, minuta: p.minute, sekunda: p.second };
}

/** Posun pásma Europe/Prague oproti UTC v minutách pro daný okamžik. */
function posunMinut(ms: number): number {
  const c = castiVPraze(ms);
  const jakoUtc = Date.UTC(c.rok, c.mesic - 1, c.den, c.hodina, c.minuta, c.sekunda);
  return Math.round((jakoUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

function parseDatum(datum: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  if (!m) throw new Error(`Neplatné datum: ${datum}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function parseCas(cas: string): [number, number] {
  const m = /^(\d{2}):(\d{2})$/.exec(cas);
  if (!m) throw new Error(`Neplatný čas: ${cas}`);
  return [Number(m[1]), Number(m[2])];
}

/** Místní datum a čas v Praze → okamžik (ISO UTC). */
export function prahaNaInstant(datum: string, cas = '00:00'): string {
  const [r, mo, d] = parseDatum(datum);
  const [h, mi] = parseCas(cas);
  const odhad = Date.UTC(r, mo - 1, d, h, mi);
  let vysledek = odhad - posunMinut(odhad) * 60000;
  // korekce kolem přechodu letního času
  vysledek = odhad - posunMinut(vysledek) * 60000;
  return new Date(vysledek).toISOString();
}

/** Okamžik → místní datum v Praze 'YYYY-MM-DD'. */
export function prahaDatum(iso: string): string {
  const c = castiVPraze(Date.parse(iso));
  return `${c.rok}-${String(c.mesic).padStart(2, '0')}-${String(c.den).padStart(2, '0')}`;
}

/** Okamžik → místní čas v Praze 'HH:MM'. */
export function prahaCas(iso: string): string {
  const c = castiVPraze(Date.parse(iso));
  return `${String(c.hodina).padStart(2, '0')}:${String(c.minuta).padStart(2, '0')}`;
}

/** Přičte k ISO datu n kalendářních dní. */
export function pridatDny(datum: string, n: number): string {
  const [r, mo, d] = parseDatum(datum);
  return new Date(Date.UTC(r, mo - 1, d + n)).toISOString().slice(0, 10);
}

/** Přičte k okamžiku n hodin (skutečných, ne kalendářních). */
export function pridatHodiny(iso: string, n: number): string {
  return new Date(Date.parse(iso) + n * 3600000).toISOString();
}

/** Normalizuje libovolný ISO zápis okamžiku na tvar `toISOString()`. */
export function normalizovat(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`Neplatný okamžik: ${iso}`);
  return new Date(ms).toISOString();
}

export function jeIsoDatum(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [r, mo, d] = parseDatum(s);
  const dt = new Date(Date.UTC(r, mo - 1, d));
  return dt.getUTCFullYear() === r && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function jeCas(s: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}

/** Den v týdnu (0 = neděle) pro ISO datum. */
export function denVTydnu(datum: string): number {
  const [r, mo, d] = parseDatum(datum);
  return new Date(Date.UTC(r, mo - 1, d)).getUTCDay();
}
