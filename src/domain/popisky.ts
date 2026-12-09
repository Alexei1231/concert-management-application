/** Popisky výčtů s diakritikou pro UI (CLAUDE.md kap. 9). */
import type {
  Role,
  StavDohody,
  StavKoncertu,
  StavRezervace,
  StavVyuctovani,
  TypMilniku,
  TypNotifikace,
  VysledekMilniku,
  VysledekProvereni,
} from './types';

export const POPISEK_ROLE: Record<Role, string> = {
  KOORDINATOR: 'Koordinátor akcí',
  MAJITEL: 'Majitel',
  KUCHYNE: 'Kuchyně',
  OBSLUHA: 'Obsluha',
};

export const POPISEK_STAVU_KONCERTU: Record<StavKoncertu, string> = {
  POPTAVKA: 'Poptávka',
  PROVERENO: 'Prověřeno',
  KE_SCHVALENI: 'Ke schválení',
  ODESLANO_K_PODPISU: 'Odesláno k podpisu',
  SJEDNANO: 'Sjednáno',
  NESJEDNANO: 'Nesjednáno',
  ZRUSENO: 'Zrušeno',
  UKONCENO: 'Ukončeno',
  VYUCTOVANO: 'Vyúčtováno',
};

export const POPISEK_STAVU_DOHODY: Record<StavDohody, string> = {
  NAVRH: 'Návrh',
  KE_SCHVALENI: 'Ke schválení',
  SCHVALENA: 'Schválená',
  ODESLANA: 'Odeslaná',
  PODEPSANA: 'Podepsaná',
  ODMITNUTA: 'Odmítnutá',
};

export const POPISEK_PROVERENI: Record<VysledekProvereni, string> = {
  NEPROVERENA: 'Neprověřena',
  VYHOVUJE: 'Vyhovuje',
  NEVYHOVUJE: 'Nevyhovuje',
};

export const POPISEK_MILNIKU: Record<TypMilniku, string> = {
  T7: 'T-7 (potvrzení účasti)',
  T1: 'T-1 (ověření příjezdu)',
};

export const POPISEK_VYSLEDKU_MILNIKU: Record<VysledekMilniku, string> = {
  CEKA: 'Čeká na odpověď',
  POTVRZENO: 'Potvrzeno',
  BEZ_ODPOVEDI: 'Bez odpovědi',
  VYRESENO_NAHRADOU: 'Vyřešeno náhradou',
};

export const POPISEK_STAVU_REZERVACE: Record<StavRezervace, string> = {
  POTVRZENA: 'Potvrzená',
  ZRUSENA_HOSTEM: 'Zrušená hostem',
  ZRUSENA_KONCERTEM: 'Zrušená koncertem',
};

export const POPISEK_STAVU_VYUCTOVANI: Record<StavVyuctovani, string> = {
  ROZPRACOVANO: 'Rozpracováno',
  KE_KONTROLE: 'Ke kontrole',
  VRACENO: 'Vráceno',
  UZAVRENO: 'Uzavřeno',
};

export const POPISEK_TYPU_NOTIFIKACE: Record<TypNotifikace, string> = {
  POTVRZENI_REZERVACE: 'Potvrzení rezervace',
  ZRUSENI: 'Zpráva o zrušení',
  MILNIK: 'Milník',
  ODMITNUTI: 'Odmítnutí',
  DOHODA: 'Dohoda',
  NABIDKA_TERMINU: 'Nabídka termínů',
  STORNO: 'Storno',
  SEZNAM_HOSTU: 'Seznam hostů',
  UPOZORNENI: 'Upozornění',
};
