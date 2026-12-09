/** Převod hodnoty číselného inputu na celé číslo; prázdné → null. */
export function cislo(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}
