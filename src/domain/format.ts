/** Formátování pro UI (CLAUDE.md kap. 13): „4 000 Kč“, „20. 3. 2027“, „09:00“. */
import { PASMO } from './cas';

const kc = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });

export function formatKc(castka: number): string {
  return `${kc.format(castka)} Kč`;
}

/** ISO datum 'YYYY-MM-DD' → „20. 3. 2027“ */
export function formatDatum(datum: string | undefined): string {
  if (!datum) return '–';
  const [r, m, d] = datum.split('-').map(Number);
  return `${d}. ${m}. ${r}`;
}

const datumCasFmt = new Intl.DateTimeFormat('cs-CZ', {
  timeZone: PASMO,
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Okamžik → „20. 3. 2027 09:00“ (Europe/Prague) */
export function formatDatumCas(iso: string | undefined): string {
  if (!iso) return '–';
  return datumCasFmt.format(new Date(iso)).replace(/\s+/g, ' ').replace(/ (\d{2}:\d{2})$/, ' $1');
}

const NAZVY_DNU = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
export function nazevDne(cislo: number): string {
  return NAZVY_DNU[cislo];
}

/** FR-09: skloňování „Zbývá 1 místo / Zbývají 3 místa / Zbývá 5 míst“, 0 → „Koncert je vyprodaný“. */
export function textZbyvajiciMista(n: number): string {
  if (n <= 0) return 'Koncert je vyprodaný';
  if (n === 1) return 'Zbývá 1 místo';
  if (n >= 2 && n <= 4) return `Zbývají ${n} místa`;
  return `Zbývá ${n} míst`;
}

/** Bez diakritiky a malými písmeny – pro vyhledávání (FR-11). */
export function normalizovatText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
