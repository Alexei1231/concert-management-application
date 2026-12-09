/**
 * Dohoda s kapelou – FR-04 („Připravit dohodu podle šablony“), FR-05 („Schválit dohodu s kapelou“),
 * FR-06 („Odeslat dohodu k podpisu“, „Přijmout podepsanou dohodu“) a převod na náhradní kapelu
 * z FR-07 („Zajistit náhradní kapelu“). Přechody dohody: CLAUDE.md kap. 9.2.
 */
import { zapsatAudit } from './audit';
import { jeCas, prahaNaInstant, pridatDny } from './cas';
import { formatDatum, formatKc } from './format';
import { prechodKoncertu, tokenPlatnyKDatu } from './koncert';
import { emailRole, odeslat } from './notifikace';
import { overit } from './opravneni';
import {
  aktualniDohoda,
  chyba,
  najitKapelu,
  najitKoncert,
  nazevKapely,
  ok,
  podepsanaDohoda,
  probihaNahrada,
  upravitDohodu,
} from './pomocne';
import { noveId, novyToken } from './tokeny';
import type { Aktor, Dohoda, Kapela, Milnik, StavDohody, Stav, Vysledek } from './types';

export const MAX_KONEC = '22:00';
export const VYCHOZI_TECHNIKA = 'Kapela veze vlastní ozvučení';

export type VstupDohody = Pick<
  Dohoda,
  | 'cas_prijezdu'
  | 'cas_zacatku'
  | 'cas_konce'
  | 'technicke_zajisteni'
  | 'honorar_procento'
  | 'storno_podminky'
  | 'storno_castka'
>;

/** Datový objekt TO-BE „Dohoda s kapelou (šablona)“ – výchozí hodnoty. */
export function sablonaDohody(): VstupDohody {
  return {
    cas_prijezdu: '',
    cas_zacatku: '',
    cas_konce: MAX_KONEC,
    technicke_zajisteni: VYCHOZI_TECHNIKA,
    honorar_procento: null,
    storno_podminky: '',
    storno_castka: null,
  };
}

/** Milníky T-7 a T-1 dopočítané z data koncertu (zobrazují se v dohodě, FR-04). */
export function milnikyZData(datum: string): { t7: string; t1: string } {
  return { t7: prahaNaInstant(pridatDny(datum, -7), '09:00'), t1: prahaNaInstant(pridatDny(datum, -1), '09:00') };
}

export interface ChybaPole {
  pole: keyof VstupDohody;
  zprava: string;
}

/** FR-04, AC-03 – kontrola povinných polí dohody. */
export function validovatDohodu(d: VstupDohody): ChybaPole[] {
  const ch: ChybaPole[] = [];
  if (!jeCas(d.cas_prijezdu)) ch.push({ pole: 'cas_prijezdu', zprava: 'Vyplňte čas příjezdu.' });
  if (!jeCas(d.cas_zacatku)) ch.push({ pole: 'cas_zacatku', zprava: 'Vyplňte čas začátku.' });
  if (!jeCas(d.cas_konce)) ch.push({ pole: 'cas_konce', zprava: 'Vyplňte čas konce.' });
  else if (d.cas_konce > MAX_KONEC) ch.push({ pole: 'cas_konce', zprava: 'Konec koncertu může být nejpozději ve 22:00.' });
  if (jeCas(d.cas_zacatku) && jeCas(d.cas_konce) && d.cas_zacatku >= d.cas_konce) {
    ch.push({ pole: 'cas_zacatku', zprava: 'Začátek musí být před koncem koncertu.' });
  }
  if (jeCas(d.cas_prijezdu) && jeCas(d.cas_zacatku) && d.cas_prijezdu > d.cas_zacatku) {
    ch.push({ pole: 'cas_prijezdu', zprava: 'Příjezd musí být nejpozději v čase začátku.' });
  }
  if (!d.technicke_zajisteni.trim()) ch.push({ pole: 'technicke_zajisteni', zprava: 'Vyplňte technické zajištění.' });
  const h = d.honorar_procento;
  if (h === null || !Number.isInteger(h) || h < 0 || h > 100) {
    ch.push({ pole: 'honorar_procento', zprava: 'Honorář musí být celé číslo 0–100 %.' });
  }
  if (!d.storno_podminky.trim()) ch.push({ pole: 'storno_podminky', zprava: 'Vyplňte storno podmínky.' });
  const st = d.storno_castka;
  if (st === null || !Number.isInteger(st) || st < 0) {
    ch.push({ pole: 'storno_castka', zprava: 'Vyplňte storno částku v Kč (celé nezáporné číslo).' });
  }
  return ch;
}

function prechodDohody(stav: Stav, kdo: Aktor, d: Dohoda, novy: StavDohody, zmena: Partial<Dohoda> = {}, poznamka?: string): Stav {
  const s = upravitDohodu(stav, d.id, { ...zmena, stav: novy });
  return zapsatAudit(s, kdo, {
    entita: 'DOHODA',
    entita_id: d.id,
    koncert_id: d.koncert_id,
    puvodni_stav: d.stav,
    novy_stav: novy,
    poznamka: poznamka ?? `verze ${d.verze}`,
  });
}

/** Lze dohodu koncertu upravovat? (návrh u prověřeného koncertu s termínem nebo náhradní dohoda) */
function lzeUpravovat(stav: Stav, koncertId: string): string | null {
  const k = najitKoncert(stav, koncertId);
  if (!k) return 'Koncert nebyl nalezen.';
  const d = aktualniDohoda(stav, koncertId);
  if (k.stav === 'PROVERENO') {
    if (!k.datum) return 'Dohodu lze připravit až poté, co kapela vybere termín.';
    if (d && d.stav !== 'NAVRH') return 'Dohodu v tomto stavu nelze upravit.';
    return null;
  }
  if (k.stav === 'KE_SCHVALENI' && d && d.verze > 1 && d.stav === 'NAVRH') return null;
  return 'Dohodu v tomto stavu koncertu nelze upravit.';
}

/** FR-04, UC02 krok 3–4 – User Task „Připravit dohodu podle šablony“: uloží rozpracovaný návrh. */
export function ulozitDohodu(stav: Stav, kdo: Aktor, koncertId: string, v: VstupDohody): Vysledek<{ dohodaId: string }> {
  const odepreno = overit(kdo, 'PROCES_SJEDNANI');
  if (odepreno) return odepreno;
  const nelze = lzeUpravovat(stav, koncertId);
  if (nelze) return chyba(nelze);
  const k = najitKoncert(stav, koncertId)!;
  const d = aktualniDohoda(stav, koncertId);
  if (d) return ok(upravitDohodu(stav, d.id, { ...v }), { dohodaId: d.id });
  const nova: Dohoda = {
    id: noveId('doh'),
    koncert_id: koncertId,
    kapela_id: k.kapela_id,
    verze: 1,
    ...v,
    stav: 'NAVRH',
  };
  let s: Stav = { ...stav, dohody: [...stav.dohody, nova] };
  s = zapsatAudit(s, kdo, {
    entita: 'DOHODA',
    entita_id: nova.id,
    koncert_id: koncertId,
    novy_stav: 'NAVRH',
    poznamka: 'Připravit dohodu podle šablony (verze 1)',
  });
  return ok(s, { dohodaId: nova.id });
}

/** FR-04, UC02 krok 5, AC-03 – předání úplné dohody majiteli ke schválení (neúplnou nelze předat). */
export function predatDohoduKeSchvaleni(stav: Stav, kdo: Aktor, koncertId: string, v: VstupDohody): Vysledek {
  const ulozeno = ulozitDohodu(stav, kdo, koncertId, v);
  if (!ulozeno.ok) return ulozeno;
  const chyby = validovatDohodu(v);
  if (chyby.length) {
    return chyba(chyby.map((c) => c.zprava).join(' '), chyby.map((c) => c.pole), 'NEUPLNA');
  }
  let s = ulozeno.state;
  const d = aktualniDohoda(s, koncertId)!;
  const k = najitKoncert(s, koncertId)!;
  s = prechodDohody(s, kdo, d, 'KE_SCHVALENI', { komentar_majitele: d.komentar_majitele });
  if (k.stav === 'PROVERENO') {
    const r = prechodKoncertu(s, kdo, koncertId, 'KE_SCHVALENI', 'Dohoda předána ke schválení');
    if (!r.ok) return r;
    s = r.state;
  }
  // UC-S1: systém upozorní majitele
  s = odeslat(s, {
    typ: 'DOHODA',
    prijemce: emailRole(s, 'MAJITEL'),
    koncert_id: koncertId,
    predmet: `Dohoda ke schválení: ${nazevKapely(s, d.kapela_id)}, ${formatDatum(k.datum)}`,
    text: `Koordinátor předal ke schválení dohodu s kapelou ${nazevKapely(s, d.kapela_id)} na koncert ${formatDatum(k.datum)} (verze ${d.verze}).`,
    odkaz: `/koncerty/${koncertId}`,
  });
  return ok(s);
}

function textDohody(d: Dohoda, kapela: Kapela | undefined, datum: string): string {
  return (
    `Kapela: ${kapela?.nazev ?? ''}; datum: ${formatDatum(datum)}; příjezd ${d.cas_prijezdu}, ` +
    `začátek ${d.cas_zacatku}, konec ${d.cas_konce}; technika: ${d.technicke_zajisteni}; ` +
    `honorář ${d.honorar_procento} % z prodaného vstupného; storno: ${d.storno_podminky} ` +
    `(${formatKc(d.storno_castka ?? 0)}); potvrzení účasti T-7: ${formatDatum(pridatDny(datum, -7))} 09:00, ` +
    `ověření příjezdu T-1: ${formatDatum(pridatDny(datum, -1))} 09:00`
  );
}

/**
 * FR-05, FR-06, UC-S1 – User Task „Schválit dohodu s kapelou“; schválení dohodu rovnou odešle
 * (Send Task „Odeslat dohodu k podpisu“) s jednorázovým odkazem.
 */
export function schvalitDohodu(stav: Stav, kdo: Aktor, koncertId: string): Vysledek<{ token: string }> {
  const odepreno = overit(kdo, 'SCHVALIT_DOHODU');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  const d = aktualniDohoda(stav, koncertId);
  if (!k || !d || !k.datum) return chyba('Dohoda nebyla nalezena.');
  if (d.stav !== 'KE_SCHVALENI' || k.stav !== 'KE_SCHVALENI') return chyba('Dohoda není ke schválení.');
  const token = novyToken();
  const uzivatel = kdo.typ === 'UZIVATEL' ? kdo.uzivatel_id : undefined;
  let s = prechodDohody(stav, kdo, d, 'SCHVALENA', { schvalil_id: uzivatel, schvaleno_kdy: stav.ted, komentar_majitele: undefined });
  s = prechodDohody(s, kdo, { ...d, stav: 'SCHVALENA' }, 'ODESLANA', { token, token_pouzit: false }, 'Odeslat dohodu k podpisu');
  const r = prechodKoncertu(s, kdo, koncertId, 'ODESLANO_K_PODPISU', 'Dohoda schválena a odeslána k podpisu');
  if (!r.ok) return r;
  const kapela = najitKapelu(r.state, d.kapela_id);
  s = odeslat(r.state, {
    typ: 'DOHODA',
    prijemce: kapela?.email ?? '',
    koncert_id: koncertId,
    predmet: `Dohoda k podpisu – koncert ${formatDatum(k.datum)}`,
    text: `Dobrý den, posíláme dohodu o koncertu k potvrzení. ${textDohody(d, kapela, k.datum)}. Potvrďte nebo odmítněte ji prosím přes odkaz níže.`,
    odkaz: `/kapela/${token}`,
  });
  return ok(s, { token });
}

/** FR-05, AC-04 – majitel vrátí dohodu s povinným komentářem (dohoda NAVRH, R-02). */
export function vratitDohodu(stav: Stav, kdo: Aktor, koncertId: string, komentar: string): Vysledek {
  const odepreno = overit(kdo, 'SCHVALIT_DOHODU');
  if (odepreno) return odepreno;
  if (!komentar.trim()) return chyba('Vyplňte komentář – bez něj nelze dohodu vrátit.', ['komentar']);
  const k = najitKoncert(stav, koncertId);
  const d = aktualniDohoda(stav, koncertId);
  if (!k || !d) return chyba('Dohoda nebyla nalezena.');
  if (d.stav !== 'KE_SCHVALENI') return chyba('Dohoda není ke schválení.');
  let s = prechodDohody(stav, kdo, d, 'NAVRH', { komentar_majitele: komentar.trim() }, `Vráceno: ${komentar.trim()}`);
  if (d.verze === 1) {
    const r = prechodKoncertu(s, kdo, koncertId, 'PROVERENO', 'Majitel vrátil dohodu k úpravě');
    if (!r.ok) return r;
    s = r.state;
  }
  s = odeslat(s, {
    typ: 'UPOZORNENI',
    prijemce: emailRole(s, 'KOORDINATOR'),
    koncert_id: koncertId,
    predmet: `Dohoda vrácena k úpravě: ${nazevKapely(s, d.kapela_id)}`,
    text: `Majitel vrátil dohodu na koncert ${formatDatum(k.datum)} s komentářem: „${komentar.trim()}“`,
    odkaz: `/koncerty/${koncertId}`,
  });
  return ok(s);
}

/** Dohoda podle tokenu pro stránku kapely (bez kontroly platnosti). */
export function dohodaPodleTokenu(stav: Stav, token: string): Dohoda | undefined {
  return stav.dohody.find((d) => d.token === token);
}

function overitTokenDohody(stav: Stav, token: string): { d: Dohoda } | { ch: ReturnType<typeof chyba> } {
  const d = dohodaPodleTokenu(stav, token);
  if (!d) return { ch: chyba('Odkaz je neplatný.', undefined, 'NEPLATNY') };
  if (d.token_pouzit || d.stav !== 'ODESLANA') return { ch: chyba('Odkaz již byl použit', undefined, 'POUZIT') };
  const k = najitKoncert(stav, d.koncert_id);
  if (!k || !k.datum || k.stav !== 'ODESLANO_K_PODPISU' || !tokenPlatnyKDatu(stav, k.datum)) {
    return { ch: chyba('Platnost odkazu vypršela.', undefined, 'VYPRSEL') };
  }
  return { d };
}

/**
 * FR-06, UC02 krok 6–7, AC-05 – Receive Task „Přijmout podepsanou dohodu“: dohoda PODEPSANA s časem,
 * koncert SJEDNANO, odkaz už nelze použít. U náhradní dohody se milník T-7 označí jako vyřešený náhradou.
 */
export function potvrditDohodu(stav: Stav, token: string): Vysledek {
  const t = overitTokenDohody(stav, token);
  if ('ch' in t) return t.ch;
  const d = t.d;
  const k = najitKoncert(stav, d.koncert_id)!;
  const kapela: Aktor = { typ: 'KAPELA' };
  let s = prechodDohody(stav, kapela, d, 'PODEPSANA', { podepsano_kdy: stav.ted, token_pouzit: true }, 'Přijmout podepsanou dohodu');
  const r = prechodKoncertu(s, kapela, k.id, 'SJEDNANO', d.verze > 1 ? 'Náhradní kapela podepsala dohodu' : 'Kapela podepsala dohodu', {
    kapela_id: d.kapela_id,
    cas_zacatku: d.cas_zacatku,
    cas_konce: d.cas_konce,
    uzaverka_rezervaci: prahaNaInstant(pridatDny(k.datum!, -2), '00:00'),
    verejny_odkaz: `/koncert/${k.id}`,
  });
  if (!r.ok) return r;
  s = r.state;
  if (d.verze > 1) {
    for (const m of s.milniky.filter((x) => x.koncert_id === k.id && x.typ === 'T7' && x.vysledek === 'BEZ_ODPOVEDI')) {
      s = { ...s, milniky: s.milniky.map((x) => (x.id === m.id ? { ...x, vysledek: 'VYRESENO_NAHRADOU' } : x)) };
      s = zapsatAudit(s, kapela, {
        entita: 'MILNIK',
        entita_id: m.id,
        koncert_id: k.id,
        puvodni_stav: 'BEZ_ODPOVEDI',
        novy_stav: 'VYRESENO_NAHRADOU',
      });
    }
  }
  return ok(s);
}

/**
 * FR-06, UC02 alt. 6a – kapela dohodu odmítne: konec „Koncert nesjednán“, termín se uvolní.
 * U náhradní dohody (R-08) se koncert vrací do SJEDNANO s původní kapelou a koordinátor rozhodne dál.
 */
export function odmitnoutDohodu(stav: Stav, token: string): Vysledek {
  const t = overitTokenDohody(stav, token);
  if ('ch' in t) return t.ch;
  const d = t.d;
  const k = najitKoncert(stav, d.koncert_id)!;
  const kapela: Aktor = { typ: 'KAPELA' };
  let s = prechodDohody(stav, kapela, d, 'ODMITNUTA', { token_pouzit: true }, 'Kapela dohodu odmítla');
  if (d.verze === 1) {
    return prechodKoncertu(s, kapela, k.id, 'NESJEDNANO', 'Kapela dohodu nepodepsala – termín uvolněn');
  }
  const puvodni = podepsanaDohoda(s, k.id);
  const r = prechodKoncertu(s, kapela, k.id, 'SJEDNANO', 'Náhradní kapela dohodu odmítla (R-08)', {
    kapela_id: puvodni?.kapela_id ?? k.kapela_id,
  });
  if (!r.ok) return r;
  s = odeslat(r.state, {
    typ: 'UPOZORNENI',
    prijemce: emailRole(r.state, 'KOORDINATOR'),
    koncert_id: k.id,
    predmet: `Náhradní kapela odmítla dohodu – koncert ${formatDatum(k.datum)}`,
    text: `Kapela ${nazevKapely(r.state, d.kapela_id)} odmítla dohodu. Zvolte jinou náhradní kapelu, nebo koncert zrušte.`,
    odkaz: `/koncerty/${k.id}`,
  });
  return ok(s);
}

// ---------------------------------------------------------------- FR-07 náhrada

function milnikyKoncertu(stav: Stav, koncertId: string): Milnik[] {
  return stav.milniky.filter((m) => m.koncert_id === koncertId);
}

/** FR-07 – lze koncert převést na náhradní kapelu? (jen po výpadku v T-7, ne po T-1) */
export function lzeZajistitNahradu(stav: Stav, koncertId: string): boolean {
  const k = najitKoncert(stav, koncertId);
  if (!k || k.stav !== 'SJEDNANO') return false;
  const ms = milnikyKoncertu(stav, koncertId);
  return ms.some((m) => m.typ === 'T7' && m.vysledek === 'BEZ_ODPOVEDI') && !ms.some((m) => m.typ === 'T1');
}

/** FR-07, UC-S2 – seznam náhradních kapel (nahradni = true, vysledek_provereni = VYHOVUJE). */
export function nahradniKapely(stav: Stav, koncertId: string): Kapela[] {
  const k = najitKoncert(stav, koncertId);
  return stav.kapely.filter((x) => x.nahradni && x.vysledek_provereni === 'VYHOVUJE' && x.id !== k?.kapela_id);
}

/**
 * FR-07, UC-S2 – User Task „Zajistit náhradní kapelu“: převod koncertu na náhradní kapelu vytvoří
 * novou verzi dohody (termín zůstává), která projde znovu FR-04 až FR-06.
 */
export function prevestNaNahradniKapelu(stav: Stav, kdo: Aktor, koncertId: string, kapelaId: string): Vysledek {
  const odepreno = overit(kdo, 'NAHRADA_ZRUSENI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (!lzeZajistitNahradu(stav, koncertId) || probihaNahrada(stav, koncertId)) {
    return chyba('Náhradní kapelu lze zajistit jen po výpadku kapely v milníku T-7 (po T-1 jen zrušení).');
  }
  const nova = nahradniKapely(stav, koncertId).find((x) => x.id === kapelaId);
  if (!nova) return chyba('Vybraná kapela není prověřená náhradní kapela.');
  const puvodni = podepsanaDohoda(stav, koncertId) ?? aktualniDohoda(stav, koncertId);
  if (!puvodni) return chyba('Koncert nemá dohodu.');
  const verze = Math.max(...stav.dohody.filter((d) => d.koncert_id === koncertId).map((d) => d.verze)) + 1;
  const dohoda: Dohoda = {
    id: noveId('doh'),
    koncert_id: koncertId,
    kapela_id: nova.id,
    verze,
    cas_prijezdu: puvodni.cas_prijezdu,
    cas_zacatku: puvodni.cas_zacatku,
    cas_konce: puvodni.cas_konce,
    technicke_zajisteni: puvodni.technicke_zajisteni,
    honorar_procento: puvodni.honorar_procento,
    storno_podminky: puvodni.storno_podminky,
    storno_castka: puvodni.storno_castka,
    stav: 'NAVRH',
  };
  let s: Stav = { ...stav, dohody: [...stav.dohody, dohoda] };
  s = zapsatAudit(s, kdo, {
    entita: 'DOHODA',
    entita_id: dohoda.id,
    koncert_id: koncertId,
    novy_stav: 'NAVRH',
    poznamka: `Náhradní dohoda verze ${verze} pro kapelu ${nova.nazev}`,
  });
  return prechodKoncertu(s, kdo, koncertId, 'KE_SCHVALENI', `Zajistit náhradní kapelu: ${nova.nazev}`, { kapela_id: nova.id });
}

/** NFR-02, AC-19 – zobrazení dohody; role bez oprávnění (např. KUCHYNE) dostane „Přístup odepřen“. */
export function zobrazitDohodu(stav: Stav, kdo: Aktor, koncertId: string): Vysledek<Dohoda | undefined> {
  const odepreno = overit(kdo, 'CIST_DOHODU');
  if (odepreno) return odepreno;
  return ok(stav, aktualniDohoda(stav, koncertId));
}
