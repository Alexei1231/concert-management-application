/** Pomocné funkce pro testy – sestaví koncert přes doménové funkce (žádné ruční „podvrhy“ stavu). */
import { prahaNaInstant } from '../cas';
import { nastavitCas } from '../clock';
import { potvrditDohodu, predatDohoduKeSchvaleni, sablonaDohody, schvalitDohodu, type VstupDohody } from '../dohoda';
import { nabidnoutTerminy, proveritKapelu, vybratTermin, zalozitPoptavku } from '../koncert';
import { vytvoritRezervaci } from '../rezervace';
import { aktorRole, prazdnyStav } from '../stav';
import type { Stav, Vysledek } from '../types';

export function ocekavatOk<D>(r: Vysledek<D>): { state: Stav; data: D } {
  if (!r.ok) throw new Error(`Očekáván úspěch, chyba: ${r.chyba}`);
  return r;
}

export const KOORD = aktorRole(prazdnyStav(''), 'KOORDINATOR');
export const MAJITEL = aktorRole(prazdnyStav(''), 'MAJITEL');
export const KUCHYNE = aktorRole(prazdnyStav(''), 'KUCHYNE');
export const OBSLUHA = aktorRole(prazdnyStav(''), 'OBSLUHA');
export const HOST = { typ: 'HOST' } as const;

/** Místní čas Praha → ISO */
export const praha = (datum: string, cas = '00:00') => prahaNaInstant(datum, cas);

export function startStav(datum = '2027-03-01', cas = '10:00'): Stav {
  return prazdnyStav(praha(datum, cas));
}

export function posun(stav: Stav, datum: string, cas = '00:00'): Stav {
  return ocekavatOk(nastavitCas(stav, praha(datum, cas))).state;
}

export const UPLNA_DOHODA: VstupDohody = {
  ...sablonaDohody(),
  cas_prijezdu: '17:00',
  cas_zacatku: '19:00',
  cas_konce: '22:00',
  honorar_procento: 80,
  storno_podminky: 'Při zrušení kvůli kapele méně než 7 dní předem platí kapela storno.',
  storno_castka: 2000,
};

export function poptavka(stav: Stav, nazev = 'Testovací kapela') {
  return ocekavatOk(zalozitPoptavku(stav, KOORD, { nazev, email: `${nazev.replace(/\s/g, '').toLowerCase()}@kapela.example` }));
}

export function provereny(stav: Stav, nazev?: string) {
  const p = poptavka(stav, nazev);
  const s = ocekavatOk(
    proveritKapelu(p.state, KOORD, p.data.koncertId, { zanr: true, reference: true, honorar: true, vysledek: 'VYHOVUJE' }),
  ).state;
  return { state: s, koncertId: p.data.koncertId };
}

/** Koncert s vybraným termínem (PROVERENO + datum). */
export function sTerminem(stav: Stav, datum: string, nazev?: string) {
  const p = provereny(stav, nazev);
  const n = ocekavatOk(nabidnoutTerminy(p.state, KOORD, p.koncertId, [datum]));
  const s = ocekavatOk(vybratTermin(n.state, n.data.token, datum)).state;
  return { state: s, koncertId: p.koncertId };
}

/** Koncert ve stavu ODESLANO_K_PODPISU; vrací i token dohody. */
export function odeslany(stav: Stav, datum: string, nazev?: string, dohoda = UPLNA_DOHODA) {
  const t = sTerminem(stav, datum, nazev);
  const s1 = ocekavatOk(predatDohoduKeSchvaleni(t.state, KOORD, t.koncertId, dohoda)).state;
  const sch = ocekavatOk(schvalitDohodu(s1, MAJITEL, t.koncertId));
  return { state: sch.state, koncertId: t.koncertId, token: sch.data.token };
}

/** Koncert ve stavu SJEDNANO. */
export function sjednany(stav: Stav, datum: string, nazev?: string, dohoda = UPLNA_DOHODA) {
  const o = odeslany(stav, datum, nazev, dohoda);
  return { state: ocekavatOk(potvrditDohodu(o.state, o.token)).state, koncertId: o.koncertId };
}

let citac = 0;
export function rezervovat(stav: Stav, koncertId: string, pocet: number, jmeno?: string) {
  citac++;
  return vytvoritRezervaci(stav, HOST, koncertId, {
    jmeno: jmeno ?? `Host ${citac}`,
    telefon: '777123456',
    email: `host${citac}@example.com`,
    pocet_osob: pocet,
    souhlas_gdpr: true,
  });
}

/** Naplní koncert `pocet` rezervacemi po `osob` osobách. */
export function naplnit(stav: Stav, koncertId: string, pocet: number, osob = 2): Stav {
  let s = stav;
  for (let i = 0; i < pocet; i++) s = ocekavatOk(rezervovat(s, koncertId, osob)).state;
  return s;
}
