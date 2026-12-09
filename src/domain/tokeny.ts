/**
 * NFR-10 – jednorázové odkazy pro kapelu a hosty: náhodný token min. 32 znaků, URL-safe.
 * FR-09 – kód rezervace: 6 znaků bez zaměnitelných znaků (bez O, I, 0, 1).
 */

const URL_ABECEDA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; // 64 znaků
/** A–Z bez O a I (24 znaků) + 2–9 (8 znaků) = 32 znaků → rovnoměrné rozdělení přes bajt % 32. */
export const ABECEDA_KODU = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const DELKA_TOKENU = 43;
export const DELKA_KODU = 6;

function nahodneBajty(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

function nahodnyRetezec(abeceda: string, delka: number): string {
  // délka abecedy je mocnina dvou (64 nebo 32), takže modulo nezkresluje rozdělení
  return Array.from(nahodneBajty(delka), (b) => abeceda[b % abeceda.length]).join('');
}

/** NFR-10: token pro jednorázový odkaz (43 znaků, ~256 bitů náhodnosti). */
export function novyToken(): string {
  return nahodnyRetezec(URL_ABECEDA, DELKA_TOKENU);
}

/** Interní identifikátor entity. */
export function noveId(prefix: string): string {
  return `${prefix}_${nahodnyRetezec(URL_ABECEDA.slice(0, 62), 12)}`;
}

/** FR-09: unikátní 6místný kód rezervace. */
export function novyKodRezervace(existujici: Iterable<string>): string {
  const pouzite = new Set(existujici);
  for (;;) {
    const kod = nahodnyRetezec(ABECEDA_KODU, DELKA_KODU);
    if (!pouzite.has(kod)) return kod;
  }
}
