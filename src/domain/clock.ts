/**
 * Simulovaný čas aplikace (CLAUDE.md kap. 8.4, NFR-05, Z-03).
 * Jediné místo v aplikaci, kde se smí číst skutečný čas (`new Date()`).
 */
import { normalizovat } from './cas';
import { vyhodnot } from './scheduler';
import type { Stav, Vysledek } from './types';

/** Výchozí simulovaný čas demo dat: pondělí 8. 3. 2027 10:00 (Europe/Prague). */
export const VYCHOZI_CAS = '2027-03-08T09:00:00.000Z';

/** Aktuální simulovaný čas aplikace. */
export function ted(stav: Stav): string {
  return stav.ted;
}

/** Skutečný čas počítače (pro tlačítko „Teď (skutečný čas)“). */
export function skutecnyCas(): string {
  return new Date().toISOString();
}

/**
 * Posune simulovaný čas a provede všechny časovače v intervalu (původní čas, nový čas]
 * v chronologickém pořadí. Posun zpět je zakázán (porušil by provedené časovače).
 */
export function nastavitCas(stav: Stav, novyCas: string): Vysledek {
  let novy: string;
  try {
    novy = normalizovat(novyCas);
  } catch {
    return { ok: false, chyba: 'Zadejte platné datum a čas.' };
  }
  if (novy < stav.ted) {
    return {
      ok: false,
      chyba: 'Čas nelze vrátit zpět – časovače už proběhly. Pro nový začátek použijte „Reset dat“.',
    };
  }
  const vyhodnoceno = vyhodnot({ ...stav, ted: novy }, stav.vyhodnoceno_do, novy);
  return { ok: true, state: { ...vyhodnoceno, ted: novy, vyhodnoceno_do: novy }, data: undefined };
}

/** NFR-05: dohnání zmeškaných spuštění při načtení aplikace. */
export function dohnatCasovace(stav: Stav): Stav {
  if (stav.vyhodnoceno_do >= stav.ted) return stav;
  return { ...vyhodnot(stav, stav.vyhodnoceno_do, stav.ted), vyhodnoceno_do: stav.ted };
}
