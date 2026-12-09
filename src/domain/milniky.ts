/**
 * Milníky T-7 a T-1 (FR-07, AC-06, AC-07): Send Tasky „Vyžádat potvrzení účasti (T-7)“ a
 * „Ověřit příjezd kapely (T-1)“, události „24 h bez odpovědi“ a „Bez potvrzení do 12:00“.
 * Okamžiky časovačů: CLAUDE.md kap. 8.5. Vyhodnocuje je `scheduler.ts`.
 */
import { zapsatAudit } from './audit';
import { prahaNaInstant, pridatDny, pridatHodiny } from './cas';
import { formatDatum, formatDatumCas } from './format';
import { emailRole, odeslat } from './notifikace';
import { chyba, najitKapelu, najitKoncert, nazevKapely, ok } from './pomocne';
import { noveId, novyToken } from './tokeny';
import type { Koncert, Milnik, Stav, TypMilniku, Vysledek } from './types';

export const SYSTEM = { typ: 'SYSTEM' } as const;

/** Okamžik odeslání žádosti: T-7 = D−7 09:00, T-1 = D−1 09:00. */
export function okamzikZadosti(datum: string, typ: TypMilniku): string {
  return prahaNaInstant(pridatDny(datum, typ === 'T7' ? -7 : -1), '09:00');
}

/** Lhůta odpovědi: T-7 = žádost + 24 h, T-1 = D−1 12:00. */
export function lhutaOdpovedi(datum: string, typ: TypMilniku): string {
  return typ === 'T7' ? pridatHodiny(okamzikZadosti(datum, 'T7'), 24) : prahaNaInstant(pridatDny(datum, -1), '12:00');
}

/** Časovač „T-7 dní před koncertem“ / „T-1 den před koncertem“ – vytvoří milník a pošle kapele e-mail. */
export function vyzadatPotvrzeni(stav: Stav, koncert: Koncert, typ: TypMilniku): Stav {
  const kapela = najitKapelu(stav, koncert.kapela_id);
  const milnik: Milnik = {
    id: noveId('mil'),
    koncert_id: koncert.id,
    kapela_id: koncert.kapela_id,
    typ,
    odeslano_kdy: stav.ted,
    lhuta_odpovedi: lhutaOdpovedi(koncert.datum!, typ),
    vysledek: 'CEKA',
    token: novyToken(),
  };
  let s: Stav = { ...stav, milniky: [...stav.milniky, milnik] };
  s = zapsatAudit(s, SYSTEM, {
    entita: 'MILNIK',
    entita_id: milnik.id,
    koncert_id: koncert.id,
    novy_stav: 'CEKA',
    poznamka: typ === 'T7' ? 'Vyžádat potvrzení účasti (T-7)' : 'Ověřit příjezd kapely (T-1)',
  });
  const co = typ === 'T7' ? 'potvrďte prosím účast' : 'potvrďte prosím příjezd';
  return odeslat(s, {
    typ: 'MILNIK',
    prijemce: kapela?.email ?? '',
    koncert_id: koncert.id,
    predmet:
      typ === 'T7'
        ? `Potvrzení účasti na koncertu ${formatDatum(koncert.datum)} (T-7)`
        : `Ověření příjezdu na koncert ${formatDatum(koncert.datum)} (T-1)`,
    text:
      `Dobrý den, koncert kapely ${kapela?.nazev ?? ''} je ${formatDatum(koncert.datum)} od ${koncert.cas_zacatku ?? ''}. ` +
      `Podle dohody ${co} přes odkaz níže nejpozději do ${formatDatumCas(milnik.lhuta_odpovedi)}.`,
    odkaz: `/kapela/${milnik.token}`,
  });
}

/** Časovač „24 h bez odpovědi“ / „Bez potvrzení do 12:00“ – milník BEZ_ODPOVEDI a upozornění koordinátorovi. */
export function vyhodnotitLhutu(stav: Stav, milnik: Milnik): Stav {
  if (milnik.vysledek !== 'CEKA') return stav;
  const k = najitKoncert(stav, milnik.koncert_id);
  let s: Stav = {
    ...stav,
    milniky: stav.milniky.map((m) => (m.id === milnik.id ? { ...m, vysledek: 'BEZ_ODPOVEDI' } : m)),
  };
  s = zapsatAudit(s, SYSTEM, {
    entita: 'MILNIK',
    entita_id: milnik.id,
    koncert_id: milnik.koncert_id,
    puvodni_stav: 'CEKA',
    novy_stav: 'BEZ_ODPOVEDI',
    poznamka: milnik.typ === 'T7' ? '24 h bez odpovědi' : 'Bez potvrzení do 12:00',
  });
  const reseni =
    milnik.typ === 'T7'
      ? 'Zajistěte náhradní kapelu (seznam náhradních kapel je u koncertu), nebo koncert zrušte.'
      : 'Náhradu už nelze zajistit – rozhodněte o zrušení koncertu.';
  return odeslat(s, {
    typ: 'UPOZORNENI',
    prijemce: emailRole(s, 'KOORDINATOR'),
    koncert_id: milnik.koncert_id,
    predmet: `Kapela nepotvrdila ${milnik.typ === 'T7' ? 'účast (T-7)' : 'příjezd (T-1)'} – koncert ${formatDatum(k?.datum)}`,
    text: `Kapela ${nazevKapely(s, milnik.kapela_id)} neodpověděla v termínu. ${reseni}`,
    odkaz: `/koncerty/${milnik.koncert_id}`,
  });
}

export function milnikPodleTokenu(stav: Stav, token: string): Milnik | undefined {
  return stav.milniky.find((m) => m.token === token);
}

/**
 * FR-07 – zprávové události „Účast potvrzena“ / „Příjezd potvrzen“ (kapela přes token).
 * Událostní brána: platí první událost – po lhůtě odkaz hlásí vypršení.
 */
export function potvrditMilnik(stav: Stav, token: string): Vysledek {
  const m = milnikPodleTokenu(stav, token);
  if (!m) return chyba('Odkaz je neplatný.', undefined, 'NEPLATNY');
  if (m.vysledek === 'POTVRZENO') return chyba('Odkaz již byl použit', undefined, 'POUZIT');
  if (m.vysledek !== 'CEKA' || stav.ted >= m.lhuta_odpovedi) {
    return chyba('Lhůta pro potvrzení vypršela, kontaktujte koordinátora', undefined, 'VYPRSEL');
  }
  const k = najitKoncert(stav, m.koncert_id);
  if (!k || k.stav !== 'SJEDNANO') return chyba('Platnost odkazu vypršela.', undefined, 'VYPRSEL');
  let s: Stav = {
    ...stav,
    milniky: stav.milniky.map((x) => (x.id === m.id ? { ...x, vysledek: 'POTVRZENO', potvrzeno_kdy: stav.ted } : x)),
  };
  s = zapsatAudit(s, { typ: 'KAPELA' }, {
    entita: 'MILNIK',
    entita_id: m.id,
    koncert_id: m.koncert_id,
    puvodni_stav: 'CEKA',
    novy_stav: 'POTVRZENO',
    poznamka: m.typ === 'T7' ? 'Účast potvrzena' : 'Příjezd potvrzen',
  });
  return ok(s);
}
