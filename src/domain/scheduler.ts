/**
 * Vyhodnocení časovačů (CLAUDE.md kap. 8.4–8.5, NFR-05, Z-03).
 * `vyhodnot(stav, od, do)` provede všechny časovače s okamžikem v intervalu (od, do] v chronologickém
 * pořadí. Protože se čas nevrací zpět, každý časovač s pevným okamžikem proběhne právě jednou.
 * Po každém provedení se kandidáti přepočítají, takže časovač může vzniknout z předchozího
 * (např. lhůta T-7 vzniká až odesláním žádosti T-7).
 */
import { zapsatAudit } from './audit';
import { prahaDatum, prahaNaInstant, pridatDny, pridatHodiny } from './cas';
import { formatDatum } from './format';
import { okamzikZadosti, SYSTEM, vyhodnotitLhutu, vyzadatPotvrzeni } from './milniky';
import { emailRole, odeslat } from './notifikace';
import { nazevKapely, probihaNahrada } from './pomocne';
import { anonymizovat, okamzikUzaverky, uzavritRezervace } from './rezervace';
import type { Koncert, Stav } from './types';

export type TypCasovace =
  | 'UZAVERKA'
  | 'T7_ZADOST'
  | 'T7_LHUTA'
  | 'T1_ZADOST'
  | 'T1_NAHRADA_NEPODEPSANA'
  | 'T1_LHUTA'
  | 'NABIDKA_3_DNY'
  | 'ANONYMIZACE';

export interface Casovac {
  cas: string;
  typ: TypCasovace;
  koncertId?: string;
  milnikId?: string;
  popis: string;
}

/** Pořadí časovačů se stejným okamžikem (deterministické). */
const PORADI: Record<TypCasovace, number> = {
  UZAVERKA: 0,
  T7_LHUTA: 1,
  T1_LHUTA: 2,
  T7_ZADOST: 3,
  T1_ZADOST: 4,
  T1_NAHRADA_NEPODEPSANA: 5,
  NABIDKA_3_DNY: 6,
  ANONYMIZACE: 7,
};

function nahrada(stav: Stav, k: Koncert): boolean {
  return (k.stav === 'KE_SCHVALENI' || k.stav === 'ODESLANO_K_PODPISU') && probihaNahrada(stav, k.id);
}

/** Všechny časovače, které podle aktuálního stavu existují (bez ohledu na čas). */
export function naplanovaneCasovace(stav: Stav, po: string): Casovac[] {
  const c: Casovac[] = [];
  for (const k of stav.koncerty) {
    if (k.stav === 'PROVERENO' && !k.datum && k.nabidka_odeslana_kdy && !k.nabidka_token_pouzit) {
      c.push({
        cas: pridatHodiny(k.nabidka_odeslana_kdy, 72),
        typ: 'NABIDKA_3_DNY',
        koncertId: k.id,
        popis: 'Kapela nevybrala termín do 3 dnů',
      });
    }
    if (!k.datum) continue;
    const sjednano = k.stav === 'SJEDNANO';
    if ((sjednano || nahrada(stav, k)) && !k.rezervace_uzavreny) {
      c.push({ cas: okamzikUzaverky(k.datum), typ: 'UZAVERKA', koncertId: k.id, popis: 'Uzávěrka rezervací (T-2)' });
    }
    const milniky = stav.milniky.filter((m) => m.koncert_id === k.id);
    const t7 = milniky.find((m) => m.typ === 'T7');
    const t1 = milniky.find((m) => m.typ === 'T1');
    if (sjednano && !t7) {
      c.push({ cas: okamzikZadosti(k.datum, 'T7'), typ: 'T7_ZADOST', koncertId: k.id, popis: 'T-7 dní před koncertem' });
    }
    if (sjednano && !t1) {
      c.push({ cas: okamzikZadosti(k.datum, 'T1'), typ: 'T1_ZADOST', koncertId: k.id, popis: 'T-1 den před koncertem' });
    }
    if (nahrada(stav, k) && !t1) {
      c.push({
        cas: okamzikZadosti(k.datum, 'T1'),
        typ: 'T1_NAHRADA_NEPODEPSANA',
        koncertId: k.id,
        popis: 'T-1: náhradní kapela dosud nepodepsala dohodu',
      });
    }
    for (const m of milniky) {
      if (m.vysledek === 'CEKA') {
        c.push({
          cas: m.lhuta_odpovedi,
          typ: m.typ === 'T7' ? 'T7_LHUTA' : 'T1_LHUTA',
          koncertId: k.id,
          milnikId: m.id,
          popis: m.typ === 'T7' ? '24 h bez odpovědi' : 'Bez potvrzení do 12:00',
        });
      }
    }
  }
  // Anonymizace denně v 03:00 – nejbližší výskyt po okamžiku `po`
  let den = prahaDatum(po);
  let anon = prahaNaInstant(den, '03:00');
  if (anon <= po) {
    den = pridatDny(den, 1);
    anon = prahaNaInstant(den, '03:00');
  }
  c.push({ cas: anon, typ: 'ANONYMIZACE', popis: 'Anonymizace osobních údajů (NFR-03)' });
  return c;
}

function provest(stav: Stav, c: Casovac): Stav {
  const k = c.koncertId ? stav.koncerty.find((x) => x.id === c.koncertId) : undefined;
  switch (c.typ) {
    case 'UZAVERKA':
      return uzavritRezervace(stav, c.koncertId!);
    case 'T7_ZADOST':
      return vyzadatPotvrzeni(stav, k!, 'T7');
    case 'T1_ZADOST':
      return vyzadatPotvrzeni(stav, k!, 'T1');
    case 'T7_LHUTA':
    case 'T1_LHUTA': {
      const m = stav.milniky.find((x) => x.id === c.milnikId);
      return m ? vyhodnotitLhutu(stav, m) : stav;
    }
    case 'T1_NAHRADA_NEPODEPSANA': {
      const s = zapsatAudit(stav, SYSTEM, {
        entita: 'KONCERT',
        entita_id: k!.id,
        koncert_id: k!.id,
        puvodni_stav: k!.stav,
        novy_stav: k!.stav,
        poznamka: c.popis,
      });
      return odeslat(s, {
        typ: 'UPOZORNENI',
        prijemce: emailRole(s, 'KOORDINATOR'),
        koncert_id: k!.id,
        predmet: `Náhradní kapela nepodepsala dohodu do T-1 – koncert ${formatDatum(k!.datum)}`,
        text: `Kapela ${nazevKapely(s, k!.kapela_id)} dosud nepodepsala náhradní dohodu. Zvažte zrušení koncertu.`,
        odkaz: `/koncerty/${k!.id}`,
      });
    }
    case 'NABIDKA_3_DNY':
      return odeslat(stav, {
        typ: 'UPOZORNENI',
        prijemce: emailRole(stav, 'KOORDINATOR'),
        koncert_id: k!.id,
        predmet: `Kapela ${nazevKapely(stav, k!.kapela_id)} nevybrala termín do 3 dnů`,
        text: 'Kapela zatím nevybrala žádný z nabídnutých termínů. Kontaktujte ji, nabídka zůstává platná.',
        odkaz: `/koncerty/${k!.id}`,
      });
    case 'ANONYMIZACE':
      return anonymizovat(stav);
  }
}

/**
 * Provede časovače s okamžikem v intervalu (od, do] chronologicky. Během provádění se `stav.ted`
 * nastavuje na okamžik časovače (e-maily a audit nesou správný čas). Vrací stav s `ted = do`.
 */
export function vyhodnot(stav: Stav, od: string, doCasu: string): Stav {
  let s = stav;
  let kurzor = od;
  for (let pojistka = 0; pojistka < 100000; pojistka++) {
    const dalsi = naplanovaneCasovace(s, kurzor)
      .filter((c) => c.cas > kurzor && c.cas <= doCasu)
      .sort((a, b) => (a.cas === b.cas ? PORADI[a.typ] - PORADI[b.typ] : a.cas < b.cas ? -1 : 1));
    if (!dalsi.length) break;
    const c = dalsi[0];
    // všechny časovače se stejným okamžikem provedeme a pak posuneme kurzor
    const stejne = dalsi.filter((x) => x.cas === c.cas);
    s = { ...s, ted: c.cas };
    for (const x of stejne) s = provest(s, x);
    kurzor = c.cas;
  }
  return { ...s, ted: doCasu };
}

/** Přehled nejbližších časovačů pro UI (např. „Co se stane při posunu času“). */
export function nejblizsiCasovace(stav: Stav, pocet = 5): Casovac[] {
  return naplanovaneCasovace(stav, stav.ted)
    .filter((c) => c.cas > stav.ted && c.typ !== 'ANONYMIZACE')
    .sort((a, b) => (a.cas < b.cas ? -1 : 1))
    .slice(0, pocet);
}

