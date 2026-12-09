/**
 * Vyúčtování – FR-12 („Sestavit vyúčtování koncertu“, „Vyplatit honorář převodem“, import z „Pokladní
 * systém“ IF-03) a FR-13 („Zkontrolovat vyúčtování“). Výpočty: CLAUDE.md kap. 8.6, přechody kap. 9.3.
 */
import { zapsatAudit } from './audit';
import { jeIsoDatum, prahaNaInstant, pridatHodiny } from './cas';
import { formatDatum, formatKc } from './format';
import { prechodKoncertu } from './koncert';
import { emailRole, odeslat } from './notifikace';
import { overit } from './opravneni';
import { chyba, najitKoncert, nazevKapely, ok, podepsanaDohoda } from './pomocne';
import { noveId } from './tokeny';
import type { Aktor, Koncert, StavVyuctovani, Stav, Vysledek, Vyuctovani } from './types';

export const UZAVRENE_NELZE = 'Uzavřené vyúčtování nelze upravit.';

/** FR-12, AC-16 – honorář = round(vstupné × % / 100), celé Kč. */
export function vypocitatHonorar(vstupne: number, procento: number): number {
  return Math.round((vstupne * procento) / 100);
}

/** FR-12 – výsledek = tržba + vstupné − suroviny − jídlo pro kapelu − honorář. */
export function vypocitatVysledek(v: Pick<Vyuctovani, 'trzba' | 'vstupne' | 'naklady_suroviny' | 'jidlo_kapela' | 'honorar'>): number {
  return v.trzba + v.vstupne - v.naklady_suroviny - v.jidlo_kapela - v.honorar;
}

export function vyuctovaniKoncertu(stav: Stav, koncertId: string): Vyuctovani | undefined {
  return stav.vyuctovani.find((v) => v.koncert_id === koncertId);
}

/** FR-12 – lhůta pro uzavření: datum + čas konce + 24 h. */
export function lhutaVyuctovani(k: Koncert): string | undefined {
  if (!k.datum) return undefined;
  return pridatHodiny(prahaNaInstant(k.datum, k.cas_konce ?? '22:00'), 24);
}

/** FR-12, UC03 – štítek „Zpožděné“: vyúčtování nebylo UZAVRENO do 24 h od konce koncertu. */
export function jeVyuctovaniZpozdene(stav: Stav, k: Koncert): boolean {
  if (k.stav !== 'UKONCENO' && k.stav !== 'VYUCTOVANO') return false;
  const lhuta = lhutaVyuctovani(k);
  if (!lhuta) return false;
  const v = vyuctovaniKoncertu(stav, k.id);
  if (v?.stav === 'UZAVRENO') return !!v.uzavreno_kdy && v.uzavreno_kdy > lhuta;
  return stav.ted > lhuta;
}

// ---------------------------------------------------------------- import CSV (IF-03)

export interface DataPokladny {
  vstupne: number;
  trzba: number;
}

/** FR-12, IF-03 – parsování CSV z pokladního systému (oddělovač ';', hlavička datum;typ;castka). */
export function parsovatPokladnu(csv: string, datumKoncertu: string): { ok: true; data: DataPokladny } | { ok: false; chyba: string } {
  const radky = (csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv) // BOM z Excelu
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  if (!radky.length) return { ok: false, chyba: 'Soubor je prázdný.' };
  const hlavicka = radky[0].split(';').map((x) => x.trim().toLowerCase());
  if (hlavicka.join(';') !== 'datum;typ;castka') {
    return { ok: false, chyba: 'Chybí hlavička „datum;typ;castka“.' };
  }
  const data: DataPokladny = { vstupne: 0, trzba: 0 };
  for (let i = 1; i < radky.length; i++) {
    const bunky = radky[i].split(';').map((x) => x.trim());
    if (bunky.length !== 3) return { ok: false, chyba: `Řádek ${i + 1} nemá 3 sloupce.` };
    const [datum, typ, castka] = bunky;
    if (!jeIsoDatum(datum)) return { ok: false, chyba: `Řádek ${i + 1}: neplatné datum.` };
    if (datum !== datumKoncertu) return { ok: false, chyba: 'Soubor obsahuje jiné datum než koncert' };
    if (!/^\d+$/.test(castka)) return { ok: false, chyba: `Řádek ${i + 1}: částka musí být nezáporné celé číslo.` };
    if (typ === 'VSTUPNE') data.vstupne += Number(castka);
    else if (typ === 'TRZBA') data.trzba += Number(castka);
    else return { ok: false, chyba: `Řádek ${i + 1}: neznámý typ „${typ}“ (povoleno VSTUPNE, TRZBA).` };
  }
  return { ok: true, data };
}

// ---------------------------------------------------------------- sestavení

export interface VstupVyuctovani {
  vstupne: number;
  trzba: number;
  naklady_suroviny: number;
  jidlo_kapela: number;
}

function lzeEditovat(stav: Stav, kdo: Aktor, koncertId: string): { k: Koncert; v?: Vyuctovani; procento: number } | ReturnType<typeof chyba> {
  const odepreno = overit(kdo, 'VYUCTOVANI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  const v = vyuctovaniKoncertu(stav, koncertId);
  if (v?.stav === 'UZAVRENO' || k.stav === 'VYUCTOVANO') return chyba(UZAVRENE_NELZE, undefined, 'UZAVRENO');
  if (k.stav !== 'UKONCENO') return chyba('Vyúčtování lze sestavit, až je koncert ukončen.', undefined, 'PRECHOD');
  if (v?.stav === 'KE_KONTROLE') return chyba('Vyúčtování je u majitele ke kontrole a nelze ho upravit.');
  const d = podepsanaDohoda(stav, koncertId);
  return { k, v, procento: d?.honorar_procento ?? 0 };
}

function overitCastky(v: VstupVyuctovani): string[] {
  return (Object.keys(v) as (keyof VstupVyuctovani)[]).filter((p) => !Number.isInteger(v[p]) || v[p] < 0);
}

/** FR-12, UC03 kroky 1–3, AC-16 – Task „Sestavit vyúčtování koncertu“; systém vypočte honorář podle dohody. */
export function sestavitVyuctovani(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  vstup: VstupVyuctovani,
  zdroj: Vyuctovani['zdroj_dat'] = 'RUCNE',
): Vysledek<{ vyuctovani: Vyuctovani }> {
  const e = lzeEditovat(stav, kdo, koncertId);
  if ('ok' in e) return e;
  const spatne = overitCastky(vstup);
  if (spatne.length) return chyba('Částky musí být nezáporná celá čísla (Kč).', spatne);
  const honorar = vypocitatHonorar(vstup.vstupne, e.procento);
  const zaklad = { ...vstup, honorar };
  const vysledek = vypocitatVysledek(zaklad);
  let s = stav;
  let v: Vyuctovani;
  if (e.v) {
    v = { ...e.v, ...zaklad, vysledek, zdroj_dat: zdroj };
    s = { ...s, vyuctovani: s.vyuctovani.map((x) => (x.id === v.id ? v : x)) };
  } else {
    v = { id: noveId('vyu'), koncert_id: koncertId, ...zaklad, vysledek, zdroj_dat: zdroj, stav: 'ROZPRACOVANO' };
    s = { ...s, vyuctovani: [...s.vyuctovani, v] };
    s = zapsatAudit(s, kdo, {
      entita: 'VYUCTOVANI',
      entita_id: v.id,
      koncert_id: koncertId,
      novy_stav: 'ROZPRACOVANO',
      poznamka: 'Sestavit vyúčtování koncertu',
    });
  }
  return ok(s, { vyuctovani: v });
}

/**
 * FR-12, IF-03 – import CSV z pokladního systému. Druhý import vyžaduje potvrzení
 * „Přepsat dříve importovaná data?“ (kód POTVRDIT_PREPIS).
 */
export function importovatPokladnu(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  csv: string,
  prepsat = false,
): Vysledek<{ vyuctovani: Vyuctovani }> {
  const e = lzeEditovat(stav, kdo, koncertId);
  if ('ok' in e) return e;
  const p = parsovatPokladnu(csv, e.k.datum ?? '');
  if (!p.ok) return chyba(p.chyba, ['soubor']);
  if (e.v?.zdroj_dat === 'IMPORT' && !prepsat) {
    return chyba('Přepsat dříve importovaná data?', undefined, 'POTVRDIT_PREPIS');
  }
  return sestavitVyuctovani(
    stav,
    kdo,
    koncertId,
    {
      vstupne: p.data.vstupne,
      trzba: p.data.trzba,
      naklady_suroviny: e.v?.naklady_suroviny ?? 0,
      jidlo_kapela: e.v?.jidlo_kapela ?? 0,
    },
    'IMPORT',
  );
}

export interface VstupVyplaty {
  vyplaceno_kdy: string; // ISO datum
  castka_vyplaty: number;
  doklad_vyplaty: string;
}

/** FR-12, UC03 krok 4 – Send Task „Vyplatit honorář převodem“: evidence výplaty s číslem dokladu. */
export function evidovatVyplatu(stav: Stav, kdo: Aktor, koncertId: string, vstup: VstupVyplaty): Vysledek<{ varovani?: string }> {
  const e = lzeEditovat(stav, kdo, koncertId);
  if ('ok' in e) return e;
  if (!e.v) return chyba('Nejdřív sestavte vyúčtování.');
  const pole: string[] = [];
  if (!jeIsoDatum(vstup.vyplaceno_kdy)) pole.push('vyplaceno_kdy');
  if (!Number.isInteger(vstup.castka_vyplaty) || vstup.castka_vyplaty < 0) pole.push('castka_vyplaty');
  if (pole.length) return chyba('Vyplňte datum a částku výplaty.', pole);
  const v: Vyuctovani = {
    ...e.v,
    vyplaceno_kdy: vstup.vyplaceno_kdy,
    castka_vyplaty: vstup.castka_vyplaty,
    doklad_vyplaty: vstup.doklad_vyplaty.trim() || undefined,
  };
  const s = { ...stav, vyuctovani: stav.vyuctovani.map((x) => (x.id === v.id ? v : x)) };
  return ok(s, { varovani: varovaniVyplaty(v) });
}

/** FR-12 – varování, pokud se částka výplaty liší od vypočteného honoráře. */
export function varovaniVyplaty(v: Pick<Vyuctovani, 'castka_vyplaty' | 'honorar'>): string | undefined {
  return v.castka_vyplaty !== undefined && v.castka_vyplaty !== v.honorar
    ? 'Částka výplaty se liší od vypočteného honoráře'
    : undefined;
}

function prechodVyuctovani(stav: Stav, kdo: Aktor, v: Vyuctovani, novy: StavVyuctovani, zmena: Partial<Vyuctovani>, poznamka?: string): Stav {
  const s = { ...stav, vyuctovani: stav.vyuctovani.map((x) => (x.id === v.id ? { ...x, ...zmena, stav: novy } : x)) };
  return zapsatAudit(s, kdo, {
    entita: 'VYUCTOVANI',
    entita_id: v.id,
    koncert_id: v.koncert_id,
    puvodni_stav: v.stav,
    novy_stav: novy,
    poznamka,
  });
}

/** FR-12, UC03 alt. 4a, AC-17 – předání ke kontrole; bez čísla dokladu výplaty není možné. */
export function predatVyuctovaniKeKontrole(stav: Stav, kdo: Aktor, koncertId: string): Vysledek {
  const e = lzeEditovat(stav, kdo, koncertId);
  if ('ok' in e) return e;
  if (!e.v) return chyba('Nejdřív sestavte vyúčtování.');
  if (!e.v.doklad_vyplaty?.trim()) return chyba('Vyplňte číslo dokladu o výplatě honoráře.', ['doklad_vyplaty']);
  if (!e.v.vyplaceno_kdy || e.v.castka_vyplaty === undefined) return chyba('Zaevidujte výplatu honoráře.', ['vyplaceno_kdy']);
  let s = prechodVyuctovani(stav, kdo, e.v, 'KE_KONTROLE', {}, 'Předáno ke kontrole');
  s = odeslat(s, {
    typ: 'UPOZORNENI',
    prijemce: emailRole(s, 'MAJITEL'),
    koncert_id: koncertId,
    predmet: `Vyúčtování ke kontrole: koncert ${formatDatum(e.k.datum)}`,
    text: `Koordinátor předal ke kontrole vyúčtování koncertu ${nazevKapely(s, e.k.kapela_id)} ${formatDatum(e.k.datum)}. Výsledek koncertu: ${formatKc(e.v.vysledek)}.`,
    odkaz: `/koncerty/${koncertId}`,
  });
  return ok(s);
}

function kontrola(stav: Stav, kdo: Aktor, koncertId: string): { k: Koncert; v: Vyuctovani } | ReturnType<typeof chyba> {
  const odepreno = overit(kdo, 'SCHVALIT_VYUCTOVANI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  const v = vyuctovaniKoncertu(stav, koncertId);
  if (!k || !v) return chyba('Vyúčtování nebylo nalezeno.');
  if (v.stav !== 'KE_KONTROLE') return chyba('Vyúčtování není ke kontrole.');
  return { k, v };
}

/** FR-13, UC03 kroky 5–6, AC-18 – User Task „Zkontrolovat vyúčtování“: schválení → UZAVRENO, koncert VYUCTOVANO. */
export function schvalitVyuctovani(stav: Stav, kdo: Aktor, koncertId: string): Vysledek {
  const e = kontrola(stav, kdo, koncertId);
  if ('ok' in e) return e;
  const s = prechodVyuctovani(
    stav,
    kdo,
    e.v,
    'UZAVRENO',
    { zkontroloval_id: kdo.typ === 'UZIVATEL' ? kdo.uzivatel_id : undefined, uzavreno_kdy: stav.ted, komentar_majitele: undefined },
    'Zkontrolovat vyúčtování – schváleno',
  );
  return prechodKoncertu(s, kdo, koncertId, 'VYUCTOVANO', 'Koncert uskutečněn a vyúčtován');
}

/** FR-13, UC03 alt. 5a – majitel vrátí vyúčtování s povinným komentářem (VRACENO). */
export function vratitVyuctovani(stav: Stav, kdo: Aktor, koncertId: string, komentar: string): Vysledek {
  const odepreno = overit(kdo, 'SCHVALIT_VYUCTOVANI');
  if (odepreno) return odepreno;
  if (!komentar.trim()) return chyba('Vyplňte komentář – bez něj nelze vyúčtování vrátit.', ['komentar']);
  const e = kontrola(stav, kdo, koncertId);
  if ('ok' in e) return e;
  let s = prechodVyuctovani(stav, kdo, e.v, 'VRACENO', { komentar_majitele: komentar.trim() }, `Vráceno: ${komentar.trim()}`);
  s = odeslat(s, {
    typ: 'UPOZORNENI',
    prijemce: emailRole(s, 'KOORDINATOR'),
    koncert_id: koncertId,
    predmet: `Vyúčtování vráceno: koncert ${formatDatum(e.k.datum)}`,
    text: `Majitel vrátil vyúčtování s komentářem: „${komentar.trim()}“`,
    odkaz: `/koncerty/${koncertId}`,
  });
  return ok(s);
}
