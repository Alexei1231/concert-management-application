/** Výchozí (prázdný) stav aplikace a uživatelé demo dat (CLAUDE.md kap. 8.11). */
import type { Aktor, Role, Stav, Uzivatel } from './types';

/** Fiktivní demo uživatelé (heslo_hash z Ú5 se nepoužívá – Z-01). */
export const UZIVATELE: Uzivatel[] = [
  { id: 'usr_koordinator', jmeno: 'Eva Nováková', email: 'koordinator@pizzerie.example', role: 'KOORDINATOR', aktivni: true },
  { id: 'usr_majitel', jmeno: 'Petr Svoboda', email: 'majitel@pizzerie.example', role: 'MAJITEL', aktivni: true },
  { id: 'usr_kuchyne', jmeno: 'kuchař Tomáš', email: 'kuchyne@pizzerie.example', role: 'KUCHYNE', aktivni: true },
  { id: 'usr_obsluha', jmeno: 'Lucie', email: 'obsluha@pizzerie.example', role: 'OBSLUHA', aktivni: true },
];

export function prazdnyStav(ted: string): Stav {
  return {
    verze: 1,
    ted,
    vyhodnoceno_do: ted,
    uzivatele: UZIVATELE,
    kapely: [],
    koncerty: [],
    dohody: [],
    milniky: [],
    rezervace: [],
    seznamy_hostu: [],
    vyuctovani: [],
    notifikace: [],
    audit: [],
  };
}

/** Aktér pro interní roli (přepínač rolí). */
export function aktorRole(stav: Pick<Stav, 'uzivatele'>, role: Role): Aktor {
  const u = stav.uzivatele.find((x) => x.role === role);
  return { typ: 'UZIVATEL', role, uzivatel_id: u?.id ?? role };
}
