/**
 * Rezervace – FR-09 (Service Task „Přijímat online rezervace a posílat potvrzení“),
 * FR-10 („Uzávěrka rezervací (T-2)“, „Uzavřít rezervace a vytvořit seznam hostů“),
 * FR-11 („Odbavit hosty a prodat vstupenky“ – odbavení) a NFR-03 (anonymizace).
 */
import { zapsatAudit } from './audit';
import { prahaDatum, prahaNaInstant, pridatDny } from './cas';
import { formatDatum, normalizovatText, textZbyvajiciMista } from './format';
import { jeEmail } from './koncert';
import { SYSTEM } from './milniky';
import { emailRole, odeslat } from './notifikace';
import { overit } from './opravneni';
import { chyba, najitKoncert, nazevKapely, ok, upravitKoncert } from './pomocne';
import { noveId, novyKodRezervace, novyToken } from './tokeny';
import type { Aktor, Koncert, Rezervace, SeznamHostu, Stav, Vysledek } from './types';

export const MIN_OSOB = 1;
export const MAX_OSOB = 8;
export const ANONYMIZOVANO = 'anonymizováno';
export const UZAVRENO_TEXT = 'Rezervace jsou uzavřeny';

export interface VstupRezervace {
  jmeno: string;
  telefon: string;
  email: string;
  pocet_osob: number;
  souhlas_gdpr: boolean;
}

export function platneRezervace(stav: Stav, koncertId: string): Rezervace[] {
  return stav.rezervace.filter((r) => r.koncert_id === koncertId && r.stav === 'POTVRZENA');
}

export function obsazenoMist(stav: Stav, koncertId: string): number {
  return platneRezervace(stav, koncertId).reduce((s, r) => s + r.pocet_osob, 0);
}

export function volnaMista(stav: Stav, koncert: Koncert): number {
  return Math.max(0, koncert.kapacita - obsazenoMist(stav, koncert.id));
}

/** Okamžik uzávěrky: D−2 00:00 (Europe/Prague). */
export function okamzikUzaverky(datum: string): string {
  return prahaNaInstant(pridatDny(datum, -2), '00:00');
}

/** FR-10 – jsou rezervace koncertu uzavřené? (příznak ze scheduleru nebo už nastal okamžik uzávěrky) */
export function jsouRezervaceUzavreny(stav: Stav, k: Koncert): boolean {
  return k.rezervace_uzavreny || (!!k.datum && stav.ted >= okamzikUzaverky(k.datum));
}

/** FR-09 – lze na koncert rezervovat? Vrací důvod, proč ne, nebo null. */
export function duvodNelzeRezervovat(stav: Stav, k: Koncert | undefined): string | null {
  if (!k) return 'Koncert nebyl nalezen.';
  if (k.stav === 'ZRUSENO') return 'Koncert je zrušen, rezervace nejsou možné.';
  if (k.stav !== 'SJEDNANO' || !k.datum) {
    return jsouRezervaceUzavreny(stav, k) ? UZAVRENO_TEXT : 'Na tento koncert zatím nelze rezervovat.';
  }
  if (jsouRezervaceUzavreny(stav, k)) return UZAVRENO_TEXT;
  return null;
}

/** FR-09, AC-09 – validace formuláře rezervace. */
export function validovatRezervaci(v: VstupRezervace): { pole: string; zprava: string }[] {
  const ch: { pole: string; zprava: string }[] = [];
  if (!v.jmeno.trim()) ch.push({ pole: 'jmeno', zprava: 'Vyplňte jméno.' });
  if (!v.telefon.trim()) ch.push({ pole: 'telefon', zprava: 'Vyplňte telefon.' });
  else if (!/^\+?[0-9 ]{9,16}$/.test(v.telefon.trim())) ch.push({ pole: 'telefon', zprava: 'Telefon není ve správném tvaru.' });
  if (!v.email.trim()) ch.push({ pole: 'email', zprava: 'Vyplňte e-mail.' });
  else if (!jeEmail(v.email)) ch.push({ pole: 'email', zprava: 'E-mail není ve správném formátu.' });
  if (!Number.isInteger(v.pocet_osob) || v.pocet_osob < MIN_OSOB || v.pocet_osob > MAX_OSOB) {
    ch.push({ pole: 'pocet_osob', zprava: `Počet osob musí být celé číslo ${MIN_OSOB}–${MAX_OSOB}.` });
  }
  if (v.souhlas_gdpr !== true) ch.push({ pole: 'souhlas_gdpr', zprava: 'Pro rezervaci je nutný souhlas se zpracováním údajů.' });
  return ch;
}

/**
 * FR-09, UC-S3, AC-09 až AC-12 – Service Task „Přijímat online rezervace a posílat potvrzení“.
 * Host (kanál ONLINE) nebo Obsluha/Koordinátor (telefonická rezervace, kanál TELEFON).
 * Kontrola kapacity probíhá nad aktuálním stavem – dvě rezervace nad stejným stavem nepřekročí kapacitu (AC-11).
 */
export function vytvoritRezervaci(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  v: VstupRezervace,
): Vysledek<{ rezervace: Rezervace }> {
  let kanal: Rezervace['kanal'];
  if (kdo.typ === 'HOST') kanal = 'ONLINE';
  else {
    const odepreno = overit(kdo, 'TELEFONICKA_REZERVACE');
    if (odepreno) return odepreno;
    kanal = 'TELEFON';
  }
  const k = najitKoncert(stav, koncertId);
  const nelze = duvodNelzeRezervovat(stav, k);
  if (nelze) return chyba(nelze, undefined, nelze === UZAVRENO_TEXT ? 'UZAVRENO' : 'NELZE');
  const chyby = validovatRezervaci(v);
  if (chyby.length) return chyba(chyby.map((c) => c.zprava).join(' '), chyby.map((c) => c.pole), 'VALIDACE');
  const volno = volnaMista(stav, k!);
  if (v.pocet_osob > volno) {
    return chyba(`Kapacita nestačí. ${textZbyvajiciMista(volno)}.`, ['pocet_osob'], 'KAPACITA');
  }
  const rezervace: Rezervace = {
    id: noveId('rez'),
    koncert_id: koncertId,
    kod: novyKodRezervace(stav.rezervace.map((r) => r.kod)),
    jmeno: v.jmeno.trim(),
    telefon: v.telefon.trim(),
    email: v.email.trim(),
    pocet_osob: v.pocet_osob,
    kanal,
    stav: 'POTVRZENA',
    prisel: false,
    souhlas_gdpr: true,
    vytvoreno_kdy: stav.ted,
    token_zruseni: novyToken(),
  };
  let s: Stav = { ...stav, rezervace: [...stav.rezervace, rezervace] };
  s = zapsatAudit(s, kdo, {
    entita: 'REZERVACE',
    entita_id: rezervace.id,
    koncert_id: koncertId,
    novy_stav: 'POTVRZENA',
    poznamka: `${rezervace.kod}, ${rezervace.pocet_osob} os., ${kanal === 'ONLINE' ? 'online' : 'telefonicky'}`,
  });
  // „Automatické potvrzení“ – do 1 minuty = okamžitě (Z-02)
  s = odeslat(s, {
    typ: 'POTVRZENI_REZERVACE',
    prijemce: rezervace.email,
    koncert_id: koncertId,
    rezervace_id: rezervace.id,
    predmet: `Potvrzení rezervace ${rezervace.kod} – koncert ${formatDatum(k!.datum)}`,
    text:
      `Dobrý den, potvrzujeme rezervaci na koncert ${nazevKapely(s, k!.kapela_id)} ${formatDatum(k!.datum)} ` +
      `od ${k!.cas_zacatku ?? ''} pro ${rezervace.pocet_osob} os. Kód rezervace: ${rezervace.kod}. ` +
      `Rezervaci můžete zrušit do ${formatDatum(pridatDny(k!.datum!, -3))} 23:59 přes odkaz níže.`,
    odkaz: `/rezervace/zrusit/${rezervace.token_zruseni}`,
  });
  return ok(s, { rezervace });
}

export function rezervacePodleTokenu(stav: Stav, token: string): Rezervace | undefined {
  return stav.rezervace.find((r) => r.token_zruseni === token);
}

/** FR-09 – zrušení rezervace hostem přes odkaz z e-mailu (jen do uzávěrky, stav ZRUSENA_HOSTEM). */
export function zrusitRezervaci(stav: Stav, token: string): Vysledek {
  const r = rezervacePodleTokenu(stav, token);
  if (!r) return chyba('Odkaz je neplatný.', undefined, 'NEPLATNY');
  if (r.stav !== 'POTVRZENA') return chyba('Rezervace už byla zrušena.', undefined, 'POUZIT');
  const k = najitKoncert(stav, r.koncert_id);
  if (!k || !k.datum) return chyba('Koncert nebyl nalezen.');
  if (jsouRezervaceUzavreny(stav, k)) {
    return chyba(`${UZAVRENO_TEXT} – rezervaci už nelze zrušit online. Kontaktujte prosím pizzerii.`, undefined, 'UZAVRENO');
  }
  if (k.stav !== 'SJEDNANO') return chyba('Rezervaci už nelze zrušit.');
  let s: Stav = { ...stav, rezervace: stav.rezervace.map((x) => (x.id === r.id ? { ...x, stav: 'ZRUSENA_HOSTEM' } : x)) };
  s = zapsatAudit(s, { typ: 'HOST' }, {
    entita: 'REZERVACE',
    entita_id: r.id,
    koncert_id: r.koncert_id,
    puvodni_stav: 'POTVRZENA',
    novy_stav: 'ZRUSENA_HOSTEM',
  });
  return ok(s);
}

/**
 * FR-10, AC-13, AC-14 – časovač „Uzávěrka rezervací (T-2)“ a Service Task „Uzavřít rezervace a vytvořit
 * seznam hostů“: vznikne „Seznam hostů (počet osob, kontakty)“ a kuchyně dostane e-mail s počtem osob
 * (vstup pro „Nakoupit suroviny podle počtu hostů“). Seznam vzniká i při nule rezervací.
 */
export function uzavritRezervace(stav: Stav, koncertId: string): Stav {
  const k = najitKoncert(stav, koncertId);
  if (!k || k.rezervace_uzavreny) return stav;
  const platne = platneRezervace(stav, koncertId);
  const soucet = platne.reduce((s, r) => s + r.pocet_osob, 0);
  const seznam: SeznamHostu = {
    id: noveId('szn'),
    koncert_id: koncertId,
    vytvoreno_kdy: stav.ted,
    pocet_rezervaci: platne.length,
    soucet_osob: soucet,
  };
  let s = upravitKoncert(stav, koncertId, { rezervace_uzavreny: true });
  s = { ...s, seznamy_hostu: [...s.seznamy_hostu, seznam] };
  s = zapsatAudit(s, SYSTEM, {
    entita: 'KONCERT',
    entita_id: koncertId,
    koncert_id: koncertId,
    puvodni_stav: k.stav,
    novy_stav: k.stav,
    poznamka: `Uzavřít rezervace a vytvořit seznam hostů: ${platne.length} rezervací, ${soucet} osob`,
  });
  const kapela = nazevKapely(s, k.kapela_id);
  s = odeslat(s, {
    typ: 'SEZNAM_HOSTU',
    prijemce: emailRole(s, 'KUCHYNE'),
    koncert_id: koncertId,
    predmet: `Počet hostů na koncert ${formatDatum(k.datum)}: ${soucet} osob`,
    text: `Rezervace na koncert ${kapela} ${formatDatum(k.datum)} jsou uzavřeny. Počet hostů: ${soucet} osob (${platne.length} rezervací). Seznam hostů je v odkazu.`,
    odkaz: `/seznam-hostu/${koncertId}`,
  });
  s = odeslat(s, {
    typ: 'SEZNAM_HOSTU',
    prijemce: emailRole(s, 'KOORDINATOR'),
    koncert_id: koncertId,
    predmet: `Rezervace uzavřeny – koncert ${formatDatum(k.datum)}: ${soucet} osob`,
    text: `Seznam hostů na koncert ${kapela} ${formatDatum(k.datum)} je k dispozici: ${platne.length} rezervací, ${soucet} osob.`,
    odkaz: `/seznam-hostu/${koncertId}`,
  });
  return s;
}

/** FR-10 – seznam hostů (jméno, počet osob, telefon, kód) pro role s oprávněním. */
export function seznamHostu(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
): Vysledek<{ seznam: SeznamHostu | undefined; hoste: Rezervace[] }> {
  const odepreno = overit(kdo, 'CIST_SEZNAM_HOSTU');
  if (odepreno) return odepreno;
  const seznam = stav.seznamy_hostu.find((x) => x.koncert_id === koncertId);
  const hoste = platneRezervace(stav, koncertId).sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs'));
  return ok(stav, { seznam, hoste });
}

/** FR-11 – je dnes (simulované datum) den koncertu? */
export function jeDenKoncertu(stav: Stav, k: Koncert): boolean {
  return !!k.datum && prahaDatum(stav.ted) === k.datum;
}

/** FR-11 – vyhledání podle části jména (bez ohledu na diakritiku a velikost písmen) nebo podle kódu. */
export function vyhledatRezervace(rezervace: Rezervace[], dotaz: string): Rezervace[] {
  const q = normalizovatText(dotaz);
  if (!q) return rezervace;
  return rezervace.filter((r) => normalizovatText(r.jmeno).includes(q) || r.kod.toLowerCase() === q);
}

/** FR-11, AC-15 – počet přišlých a nepřišlých osob. */
export function statistikaPrichodu(stav: Stav, koncertId: string): { prislo: number; neprislo: number } {
  let prislo = 0;
  let neprislo = 0;
  for (const r of platneRezervace(stav, koncertId)) {
    if (r.prisel) prislo += r.pocet_osob;
    else neprislo += r.pocet_osob;
  }
  return { prislo, neprislo };
}

/** FR-11, AC-15 – část úlohy „Odbavit hosty a prodat vstupenky“: označení (nebo vrácení) příchodu hosta. */
export function oznacitPrichod(stav: Stav, kdo: Aktor, rezervaceId: string, prisel: boolean): Vysledek {
  const odepreno = overit(kdo, 'ODBAVENI');
  if (odepreno) return odepreno;
  const r = stav.rezervace.find((x) => x.id === rezervaceId);
  if (!r) return chyba('Rezervace nebyla nalezena.');
  const k = najitKoncert(stav, r.koncert_id);
  if (!k || k.stav !== 'SJEDNANO' || !jeDenKoncertu(stav, k)) {
    return chyba('Odbavení hostů je možné jen v den koncertu.');
  }
  if (r.stav !== 'POTVRZENA') return chyba('Rezervace není platná.');
  return ok({ ...stav, rezervace: stav.rezervace.map((x) => (x.id === r.id ? { ...x, prisel } : x)) });
}

/** NFR-03, AC-20 – anonymizace osobních údajů hostů koncertů s datem D < (dnes − 30 dní). */
export function anonymizovat(stav: Stav): Stav {
  const hranice = pridatDny(prahaDatum(stav.ted), -30);
  const stare = new Set(stav.koncerty.filter((k) => k.datum && k.datum < hranice).map((k) => k.id));
  const nove = new Set<string>();
  const rezervace = stav.rezervace.map((r) => {
    if (!stare.has(r.koncert_id) || r.anonymizovano) return r;
    nove.add(r.id);
    return { ...r, jmeno: ANONYMIZOVANO, telefon: ANONYMIZOVANO, email: ANONYMIZOVANO, anonymizovano: true };
  });
  if (!nove.size) return stav;
  // e-mailová adresa hosta je i v simulovaných odeslaných zprávách (Z-02)
  const notifikace = stav.notifikace.map((n) =>
    n.rezervace_id && nove.has(n.rezervace_id) ? { ...n, prijemce: ANONYMIZOVANO } : n,
  );
  return { ...stav, rezervace, notifikace };
}
