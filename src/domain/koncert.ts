/**
 * Koncert – stavové přechody (CLAUDE.md kap. 9.1) a úlohy dráhy Koordinátor akcí:
 * FR-01 (Poptávka koncertu přijata), FR-02 (Prověřit kapelu podle kritérií, Odmítnout kapelu),
 * FR-03 (Nabídnout volné termíny, Přijmout vybraný termín), FR-08 (Rozeslat hostům zprávu o zrušení,
 * Uplatnit storno podle dohody) a podpůrné „Ukončit koncert“.
 */
import { zapsatAudit } from './audit';
import { jeIsoDatum, prahaDatum, prahaNaInstant, pridatDny } from './cas';
import { formatDatum, formatKc } from './format';
import { odeslat } from './notifikace';
import { overit } from './opravneni';
import {
  aktualniDohoda,
  chyba,
  najitKapelu,
  najitKoncert,
  ok,
  podepsanaDohoda,
  probihaNahrada,
  upravitDohodu,
  upravitKapelu,
  upravitKoncert,
} from './pomocne';
import { noveId, novyToken } from './tokeny';
import type { Aktor, Kapela, Koncert, StavKoncertu, Stav, Vysledek } from './types';

export const VYCHOZI_KAPACITA = 60;

/** Povolené přechody koncertu (kap. 9.1). Klíč „Z>DO“, hodnota = spouštěč. */
export const PRECHODY_KONCERTU: Record<string, string> = {
  'POPTAVKA>PROVERENO': 'prověření „Vyhovuje“ (FR-02)',
  'POPTAVKA>NESJEDNANO': 'prověření „Nevyhovuje“ (FR-02)',
  'PROVERENO>PROVERENO': 'nabídka / výběr termínu (FR-03)',
  'PROVERENO>KE_SCHVALENI': 'předání dohody ke schválení (FR-04)',
  'KE_SCHVALENI>PROVERENO': 'majitel vrátil dohodu (FR-05)',
  'KE_SCHVALENI>ODESLANO_K_PODPISU': 'majitel schválil, dohoda odeslána (FR-05, FR-06)',
  'ODESLANO_K_PODPISU>SJEDNANO': 'kapela potvrdila dohodu (FR-06); u náhrady i odmítnutí náhradní kapelou (R-08)',
  'ODESLANO_K_PODPISU>NESJEDNANO': 'kapela odmítla dohodu (FR-06)',
  'SJEDNANO>KE_SCHVALENI': 'převod na náhradní kapelu po T-7 (FR-07)',
  'SJEDNANO>ZRUSENO': 'zrušení s důvodem (FR-08)',
  'KE_SCHVALENI>ZRUSENO': 'zrušení během převodu na náhradní kapelu (FR-08, kap. 9.1)',
  'ODESLANO_K_PODPISU>ZRUSENO': 'zrušení během převodu na náhradní kapelu (FR-08, kap. 9.1)',
  'SJEDNANO>UKONCENO': 'Ukončit koncert (podpůrné pro FR-12)',
  'UKONCENO>VYUCTOVANO': 'majitel schválil vyúčtování (FR-13)',
};

export function jePovolenyPrechod(z: StavKoncertu, na: StavKoncertu): boolean {
  return `${z}>${na}` in PRECHODY_KONCERTU;
}

/**
 * NFR-04, kap. 9.1 – jediné místo, kde se mění `Koncert.stav`. Nepovolený přechod odmítne
 * a každý povolený zapíše do auditní stopy.
 */
export function prechodKoncertu(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  novy: StavKoncertu,
  poznamka?: string,
  zmena: Partial<Koncert> = {},
): Vysledek {
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (!jePovolenyPrechod(k.stav, novy)) {
    return chyba(`Nepovolený přechod koncertu ze stavu ${k.stav} do stavu ${novy}.`, undefined, 'PRECHOD');
  }
  let s = upravitKoncert(stav, koncertId, { ...zmena, stav: novy });
  s = zapsatAudit(s, kdo, {
    entita: 'KONCERT',
    entita_id: koncertId,
    koncert_id: koncertId,
    puvodni_stav: k.stav,
    novy_stav: novy,
    poznamka,
  });
  return ok(s);
}

// ---------------------------------------------------------------- FR-01

export interface VstupPoptavky {
  nazev: string;
  kontaktni_osoba?: string;
  email: string;
  telefon?: string;
  zanr?: string;
  odkaz_ukazky?: string;
  reference?: string;
  pozadovany_termin_poznamka?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function jeEmail(s: string): boolean {
  return EMAIL_RE.test(s.trim());
}

/** FR-01 – Start „Poptávka koncertu přijata“: zaeviduje kapelu a koncert ve stavu POPTAVKA. */
export function zalozitPoptavku(stav: Stav, kdo: Aktor, v: VstupPoptavky): Vysledek<{ koncertId: string }> {
  const odepreno = overit(kdo, 'PROCES_SJEDNANI');
  if (odepreno) return odepreno;
  const pole: string[] = [];
  if (!v.nazev.trim()) pole.push('nazev');
  if (!jeEmail(v.email)) pole.push('email');
  if (pole.length) {
    return chyba(
      pole.includes('nazev') ? 'Vyplňte název kapely.' : 'Vyplňte platný e-mail kapely.',
      pole,
    );
  }
  const volitelne = (s?: string) => (s && s.trim() ? s.trim() : undefined);
  const kapela: Kapela = {
    id: noveId('kap'),
    nazev: v.nazev.trim(),
    email: v.email.trim(),
    kontaktni_osoba: volitelne(v.kontaktni_osoba),
    telefon: volitelne(v.telefon),
    zanr: volitelne(v.zanr),
    odkaz_ukazky: volitelne(v.odkaz_ukazky),
    reference: volitelne(v.reference),
    vysledek_provereni: 'NEPROVERENA',
    nahradni: false,
  };
  const koncert: Koncert = {
    id: noveId('kon'),
    kapela_id: kapela.id,
    pozadovany_termin_poznamka: volitelne(v.pozadovany_termin_poznamka),
    nabidnute_terminy: [],
    kapacita: VYCHOZI_KAPACITA,
    stav: 'POPTAVKA',
    rezervace_uzavreny: false,
    vytvoreno_kdy: stav.ted,
  };
  let s: Stav = { ...stav, kapely: [...stav.kapely, kapela], koncerty: [...stav.koncerty, koncert] };
  s = zapsatAudit(s, kdo, {
    entita: 'KONCERT',
    entita_id: koncert.id,
    koncert_id: koncert.id,
    novy_stav: 'POPTAVKA',
    poznamka: `Poptávka koncertu přijata (${kapela.nazev})`,
  });
  return ok(s, { koncertId: koncert.id });
}

// ---------------------------------------------------------------- FR-02

export interface VstupProvereni {
  zanr: boolean | null;
  reference: boolean | null;
  honorar: boolean | null;
  poznamka?: string;
  vysledek: 'VYHOVUJE' | 'NEVYHOVUJE' | null;
}

/** FR-02 – návrh výsledku pro UI: je-li některé kritérium „Ne“, předvyplní „Nevyhovuje“. */
export function navrhnoutVysledek(v: Pick<VstupProvereni, 'zanr' | 'reference' | 'honorar'>) {
  if (v.zanr === false || v.reference === false || v.honorar === false) return 'NEVYHOVUJE' as const;
  if (v.zanr && v.reference && v.honorar) return 'VYHOVUJE' as const;
  return null;
}

/**
 * FR-02, UC01, AC-01 – User Task „Prověřit kapelu podle kritérií“; při „Nevyhovuje“
 * Send Task „Odmítnout kapelu“ (odmítací e-mail) a konec „Koncert nesjednán“.
 */
export function proveritKapelu(stav: Stav, kdo: Aktor, koncertId: string, v: VstupProvereni): Vysledek {
  const odepreno = overit(kdo, 'PROCES_SJEDNANI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (k.stav !== 'POPTAVKA') return chyba('Prověřit lze jen koncert ve stavu Poptávka.');
  const chybi = (['zanr', 'reference', 'honorar'] as const).filter((p) => v[p] === null);
  if (chybi.length) return chyba('Vyplňte všechna kritéria.', chybi);
  if (!v.vysledek) return chyba('Zvolte výsledek prověření.', ['vysledek']);
  const kapela = najitKapelu(stav, k.kapela_id);
  if (!kapela) return chyba('Kapela nebyla nalezena.');

  let s = upravitKapelu(stav, kapela.id, {
    vysledek_provereni: v.vysledek,
    kriteria: {
      zanr: !!v.zanr,
      reference: !!v.reference,
      honorar: !!v.honorar,
      ...(v.poznamka?.trim() ? { poznamka: v.poznamka.trim() } : {}),
    },
  });
  if (v.vysledek === 'VYHOVUJE') {
    return prechodKoncertu(s, kdo, koncertId, 'PROVERENO', 'Kapela vyhovuje kritériím');
  }
  const r = prechodKoncertu(s, kdo, koncertId, 'NESJEDNANO', 'Kapela nevyhovuje kritériím – Odmítnout kapelu');
  if (!r.ok) return r;
  s = odeslat(r.state, {
    typ: 'ODMITNUTI',
    prijemce: kapela.email,
    koncert_id: koncertId,
    predmet: 'Odpověď na poptávku koncertu',
    text:
      `Dobrý den, děkujeme za zájem o koncert v naší pizzerii. ` +
      `Kapela ${kapela.nazev} bohužel nesplňuje naše kritéria, koncert proto nesjednáme. ` +
      `Koordinátor akcí`,
  });
  return ok(s);
}

/** Správa kapel – příznak náhradní kapely (vstup pro FR-07 „Zajistit náhradní kapelu“). */
export function nastavitNahradni(stav: Stav, kdo: Aktor, kapelaId: string, nahradni: boolean): Vysledek {
  const odepreno = overit(kdo, 'SPRAVA_KAPEL');
  if (odepreno) return odepreno;
  if (!najitKapelu(stav, kapelaId)) return chyba('Kapela nebyla nalezena.');
  return ok(upravitKapelu(stav, kapelaId, { nahradni }));
}

// ---------------------------------------------------------------- FR-03

/** Stavy, ve kterých koncert blokuje svůj termín ve „Sdíleném kalendáři akcí“. */
const BLOKUJICI: StavKoncertu[] = [
  'PROVERENO',
  'KE_SCHVALENI',
  'ODESLANO_K_PODPISU',
  'SJEDNANO',
  'UKONCENO',
  'VYUCTOVANO',
];

/** FR-03, AC-02 – obsazené termíny (termín je obsazený od okamžiku, kdy ho kapela vybere). */
export function obsazeneTerminy(stav: Stav, krome?: string): Map<string, Koncert> {
  const m = new Map<string, Koncert>();
  for (const k of stav.koncerty) {
    if (k.id !== krome && k.datum && BLOKUJICI.includes(k.stav)) m.set(k.datum, k);
  }
  return m;
}

export function jeTerminVolny(stav: Stav, datum: string, krome?: string): boolean {
  return !obsazeneTerminy(stav, krome).has(datum);
}

/** FR-03, UC02 krok 1 – Send Task „Nabídnout volné termíny“ (1–5 volných termínů, e-mail s odkazem). */
export function nabidnoutTerminy(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  terminy: string[],
): Vysledek<{ token: string }> {
  const odepreno = overit(kdo, 'PROCES_SJEDNANI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (k.stav !== 'PROVERENO') return chyba('Termíny lze nabídnout jen prověřené kapele.');
  if (k.datum) return chyba('Kapela už termín vybrala.');
  const unikatni = [...new Set(terminy)].sort();
  if (unikatni.length < 1 || unikatni.length > 5) return chyba('Nabídněte 1 až 5 termínů.', ['terminy']);
  if (unikatni.some((d) => !jeIsoDatum(d))) return chyba('Termín není platné datum.', ['terminy']);
  const dnes = prahaDatum(stav.ted);
  const minule = unikatni.find((d) => d <= dnes);
  if (minule) return chyba(`Termín ${formatDatum(minule)} už nelze nabídnout (není v budoucnu).`, ['terminy']);
  const obsazeny = unikatni.find((d) => !jeTerminVolny(stav, d, koncertId));
  if (obsazeny) return chyba(`Termín ${formatDatum(obsazeny)} je v kalendáři obsazený.`, ['terminy']);
  const kapela = najitKapelu(stav, k.kapela_id);
  if (!kapela) return chyba('Kapela nebyla nalezena.');

  const token = novyToken();
  let s = upravitKoncert(stav, koncertId, {
    nabidnute_terminy: unikatni,
    nabidka_token: token,
    nabidka_odeslana_kdy: stav.ted,
    nabidka_token_pouzit: false,
  });
  const r = prechodKoncertu(s, kdo, koncertId, 'PROVERENO', `Nabídnout volné termíny: ${unikatni.map(formatDatum).join(', ')}`);
  if (!r.ok) return r;
  s = odeslat(r.state, {
    typ: 'NABIDKA_TERMINU',
    prijemce: kapela.email,
    koncert_id: koncertId,
    predmet: 'Volné termíny pro koncert v pizzerii',
    text:
      `Dobrý den, pro kapelu ${kapela.nazev} nabízíme tyto volné termíny: ` +
      `${unikatni.map(formatDatum).join(', ')}. Vyberte prosím jeden termín přes odkaz níže.`,
    odkaz: `/kapela/${token}`,
  });
  return ok(s, { token });
}

/** NFR-10 – token je platný nejdéle do konce dne `datum` (místní čas). */
export function tokenPlatnyKDatu(stav: Stav, datum: string): boolean {
  return stav.ted < prahaNaInstant(pridatDny(datum, 1));
}

/** FR-03, UC02 krok 2, AC-02 – Receive Task „Přijmout vybraný termín“ (kapela přes token). */
export function vybratTermin(stav: Stav, token: string, datum: string): Vysledek {
  const k = stav.koncerty.find((x) => x.nabidka_token === token);
  if (!k) return chyba('Odkaz je neplatný.', undefined, 'NEPLATNY');
  if (k.nabidka_token_pouzit || k.datum) return chyba('Odkaz již byl použit', undefined, 'POUZIT');
  const posledni = k.nabidnute_terminy[k.nabidnute_terminy.length - 1];
  if (k.stav !== 'PROVERENO' || !posledni || !tokenPlatnyKDatu(stav, posledni)) {
    return chyba('Platnost odkazu vypršela.', undefined, 'VYPRSEL');
  }
  if (!k.nabidnute_terminy.includes(datum)) return chyba('Vyberte jeden z nabídnutých termínů.');
  if (datum <= prahaDatum(stav.ted)) return chyba('Tento termín už nelze vybrat.');
  if (!jeTerminVolny(stav, datum, k.id)) {
    return chyba('Tento termín mezitím obsadil jiný koncert. Vyberte jiný termín.', undefined, 'OBSAZENO');
  }
  const s = upravitKoncert(stav, k.id, { datum, nabidka_token_pouzit: true });
  return prechodKoncertu(s, { typ: 'KAPELA' }, k.id, 'PROVERENO', `Přijmout vybraný termín: ${formatDatum(datum)}`);
}

// ---------------------------------------------------------------- FR-08

/** FR-08 – storno: při výpadku kapely (milník BEZ_ODPOVEDI) dle dohody, jinak 0 Kč. */
export function vypocitatStorno(stav: Stav, koncertId: string): number {
  const vypadek = stav.milniky.some((m) => m.koncert_id === koncertId && m.vysledek === 'BEZ_ODPOVEDI');
  if (!vypadek) return 0;
  return podepsanaDohoda(stav, koncertId)?.storno_castka ?? 0;
}

/**
 * FR-08, AC-08 – zrušení koncertu s povinným důvodem: Service Task „Rozeslat hostům zprávu o zrušení“,
 * Send Task „Uplatnit storno podle dohody“, konec „Koncert zrušen včas“.
 */
export function zrusitKoncert(
  stav: Stav,
  kdo: Aktor,
  koncertId: string,
  duvod: string,
): Vysledek<{ pocetZprav: number; storno: number }> {
  const odepreno = overit(kdo, 'NAHRADA_ZRUSENI');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (!duvod.trim()) return chyba('Vyplňte důvod zrušení.', ['duvod']);
  const behemNahrady = (k.stav === 'KE_SCHVALENI' || k.stav === 'ODESLANO_K_PODPISU') && probihaNahrada(stav, k.id);
  if (k.stav !== 'SJEDNANO' && !behemNahrady) {
    return chyba('Zrušit lze jen sjednaný koncert (nebo koncert během převodu na náhradní kapelu).', undefined, 'PRECHOD');
  }

  const storno = vypocitatStorno(stav, k.id);
  const platna = podepsanaDohoda(stav, k.id);
  const kapelaVypadku = najitKapelu(stav, platna?.kapela_id ?? k.kapela_id);
  let s = stav;

  // náhradní dohoda v běhu přestává platit (odkaz nelze použít)
  const rozpracovana = aktualniDohoda(s, k.id);
  if (rozpracovana && behemNahrady) s = upravitDohodu(s, rozpracovana.id, { token_pouzit: true });

  const r = prechodKoncertu(s, kdo, k.id, 'ZRUSENO', `Koncert zrušen včas – důvod: ${duvod.trim()}`, {
    duvod_zruseni: duvod.trim(),
    storno_castka: storno,
  });
  if (!r.ok) return r;
  s = r.state;

  // Service Task „Rozeslat hostům zprávu o zrušení“ (vstup: Rezervační databáze)
  const platne = s.rezervace.filter((x) => x.koncert_id === k.id && x.stav === 'POTVRZENA');
  for (const rez of platne) {
    s = { ...s, rezervace: s.rezervace.map((x) => (x.id === rez.id ? { ...x, stav: 'ZRUSENA_KONCERTEM' } : x)) };
    s = zapsatAudit(s, kdo, {
      entita: 'REZERVACE',
      entita_id: rez.id,
      koncert_id: k.id,
      puvodni_stav: 'POTVRZENA',
      novy_stav: 'ZRUSENA_KONCERTEM',
    });
    s = odeslat(s, {
      typ: 'ZRUSENI',
      prijemce: rez.email,
      koncert_id: k.id,
      rezervace_id: rez.id,
      predmet: `Koncert ${formatDatum(k.datum)} je zrušen`,
      text:
        `Dobrý den, s lítostí oznamujeme, že koncert ${formatDatum(k.datum)} je zrušen. ` +
        `Vaše rezervace ${rez.kod} (${rez.pocet_osob} os.) proto neplatí. Omlouváme se. Pizzerie`,
    });
  }

  // Send Task „Uplatnit storno podle dohody“
  if (kapelaVypadku) {
    s = odeslat(s, {
      typ: 'STORNO',
      prijemce: kapelaVypadku.email,
      koncert_id: k.id,
      predmet:
        storno > 0
          ? `Zrušení koncertu ${formatDatum(k.datum)} – uplatnění storna`
          : `Zrušení koncertu ${formatDatum(k.datum)}`,
      text:
        storno > 0
          ? `Dobrý den, koncert ${formatDatum(k.datum)} rušíme, protože kapela ${kapelaVypadku.nazev} nepotvrdila ` +
            `účast v dohodnutém milníku. Podle dohody uplatňujeme storno ${formatKc(storno)}. Důvod: ${duvod.trim()}`
          : `Dobrý den, oznamujeme, že koncert ${formatDatum(k.datum)} je zrušen. Důvod: ${duvod.trim()}. ` +
            `Storno se neuplatňuje.`,
    });
  }
  return ok(s, { pocetZprav: platne.length, storno });
}

// ---------------------------------------------------------------- Ukončit koncert

/** Podpůrné pro FR-12 – úloha „Ukončit koncert do 22:00“ jako tlačítko (stav UKONCENO, N-03). */
export function ukoncitKoncert(stav: Stav, kdo: Aktor, koncertId: string): Vysledek {
  const odepreno = overit(kdo, 'UKONCIT_KONCERT');
  if (odepreno) return odepreno;
  const k = najitKoncert(stav, koncertId);
  if (!k) return chyba('Koncert nebyl nalezen.');
  if (k.stav !== 'SJEDNANO' || !k.datum) return chyba('Ukončit lze jen sjednaný koncert.', undefined, 'PRECHOD');
  if (stav.ted < prahaNaInstant(k.datum, k.cas_zacatku ?? '00:00')) {
    return chyba(`Koncert lze ukončit nejdříve v den koncertu v ${k.cas_zacatku ?? '00:00'}.`);
  }
  return prechodKoncertu(stav, kdo, koncertId, 'UKONCENO', 'Ukončit koncert do 22:00');
}
