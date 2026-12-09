/** FR-01 až FR-06, UC01, UC02, UC-S1 – sjednání koncertu. */
import { describe, expect, it } from 'vitest';
import {
  dohodaPodleTokenu,
  odmitnoutDohodu,
  potvrditDohodu,
  predatDohoduKeSchvaleni,
  sablonaDohody,
  schvalitDohodu,
  validovatDohodu,
  vratitDohodu,
} from '../dohoda';
import {
  jePovolenyPrechod,
  jeTerminVolny,
  nabidnoutTerminy,
  navrhnoutVysledek,
  prechodKoncertu,
  proveritKapelu,
  vybratTermin,
  zalozitPoptavku,
} from '../koncert';
import { aktualniDohoda } from '../pomocne';
import type { StavKoncertu } from '../types';
import { KOORD, MAJITEL, UPLNA_DOHODA, ocekavatOk, odeslany, poptavka, provereny, startStav, sTerminem } from './pomocnik';

describe('FR-01 Poptávka koncertu přijata', () => {
  it('FR-01: založí kapelu a koncert ve stavu POPTAVKA', () => {
    const r = poptavka(startStav(), 'Sýrová Pětka');
    const k = r.state.koncerty[0];
    expect(k.stav).toBe('POPTAVKA');
    expect(k.kapacita).toBe(60);
    expect(r.state.kapely[0]).toMatchObject({ nazev: 'Sýrová Pětka', vysledek_provereni: 'NEPROVERENA' });
  });

  it('FR-01: název kapely a e-mail jsou povinné', () => {
    const r = zalozitPoptavku(startStav(), KOORD, { nazev: '', email: 'spatny' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.pole).toEqual(['nazev', 'email']);
  });
});

describe('FR-02 Prověřit kapelu podle kritérií (UC01)', () => {
  it('AC-01: při „Nevyhovuje“ je koncert NESJEDNANO a kapela okamžitě dostane odmítací e-mail', () => {
    const p = poptavka(startStav(), 'Hlučná Garáž');
    const r = ocekavatOk(
      proveritKapelu(p.state, KOORD, p.data.koncertId, { zanr: false, reference: true, honorar: true, vysledek: 'NEVYHOVUJE' }),
    );
    expect(r.state.koncerty[0].stav).toBe('NESJEDNANO');
    expect(r.state.kapely[0].vysledek_provereni).toBe('NEVYHOVUJE');
    const zprava = r.state.notifikace.find((n) => n.typ === 'ODMITNUTI');
    expect(zprava?.prijemce).toBe(r.state.kapely[0].email);
    expect(zprava?.odeslano_kdy).toBe(p.state.ted);
  });

  it('AC-01: výsledek nelze uložit, dokud nejsou vyplněna všechna kritéria', () => {
    const p = poptavka(startStav());
    const r = proveritKapelu(p.state, KOORD, p.data.koncertId, { zanr: true, reference: null, honorar: true, vysledek: 'VYHOVUJE' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.pole).toEqual(['reference']);
  });

  it('FR-02: „Vyhovuje“ → PROVERENO; UI předvyplní „Nevyhovuje“, je-li některé kritérium Ne', () => {
    const p = provereny(startStav());
    expect(p.state.koncerty[0].stav).toBe('PROVERENO');
    expect(navrhnoutVysledek({ zanr: true, reference: false, honorar: true })).toBe('NEVYHOVUJE');
    expect(navrhnoutVysledek({ zanr: true, reference: true, honorar: true })).toBe('VYHOVUJE');
  });
});

describe('FR-03 Nabídnout volné termíny / Přijmout vybraný termín', () => {
  it('AC-02: termín 12. 3. vybraný kapelou je obsazený a nelze ho nabídnout jiné kapele', () => {
    const a = provereny(startStav(), 'Kapela A');
    const b = provereny(a.state, 'Kapela B');
    let s = b.state;
    const nabA = ocekavatOk(nabidnoutTerminy(s, KOORD, a.koncertId, ['2027-03-12', '2027-03-19']));
    // stejný termín lze nabídnout více kapelám, dokud ho žádná nevybere
    const nabB = ocekavatOk(nabidnoutTerminy(nabA.state, KOORD, b.koncertId, ['2027-03-12']));
    s = ocekavatOk(vybratTermin(nabB.state, nabA.data.token, '2027-03-12')).state;
    expect(jeTerminVolny(s, '2027-03-12')).toBe(false);
    // kapela B už termín vybrat nemůže
    const vyberB = vybratTermin(s, nabB.data.token, '2027-03-12');
    expect(vyberB.ok).toBe(false);
    // a nový koncert ho nemůže dostat nabídnutý
    const c = provereny(s, 'Kapela C');
    const nabC = nabidnoutTerminy(c.state, KOORD, c.koncertId, ['2027-03-12']);
    expect(nabC.ok).toBe(false);
    if (!nabC.ok) expect(nabC.chyba).toContain('obsazený');
  });

  it('FR-03: lze nabídnout 1–5 termínů, jen v budoucnu', () => {
    const p = provereny(startStav());
    const sest = ['2027-04-01', '2027-04-02', '2027-04-03', '2027-04-04', '2027-04-05', '2027-04-06'];
    expect(nabidnoutTerminy(p.state, KOORD, p.koncertId, sest).ok).toBe(false);
    expect(nabidnoutTerminy(p.state, KOORD, p.koncertId, []).ok).toBe(false);
    expect(nabidnoutTerminy(p.state, KOORD, p.koncertId, ['2027-02-01']).ok).toBe(false);
    const r = ocekavatOk(nabidnoutTerminy(p.state, KOORD, p.koncertId, sest.slice(0, 3)));
    const email = r.state.notifikace.find((n) => n.typ === 'NABIDKA_TERMINU');
    expect(email?.odkaz).toBe(`/kapela/${r.data.token}`);
  });

  it('FR-03: odkaz pro výběr termínu je jednorázový', () => {
    const p = provereny(startStav());
    const n = ocekavatOk(nabidnoutTerminy(p.state, KOORD, p.koncertId, ['2027-04-01', '2027-04-08']));
    const s = ocekavatOk(vybratTermin(n.state, n.data.token, '2027-04-01')).state;
    const znovu = vybratTermin(s, n.data.token, '2027-04-08');
    expect(znovu.ok).toBe(false);
    if (!znovu.ok) expect(znovu.chyba).toBe('Odkaz již byl použit');
  });
});

describe('FR-04 Připravit dohodu podle šablony', () => {
  it('AC-03: dohodu bez storno podmínek nelze předat ke schválení, pole se zvýrazní', () => {
    const t = sTerminem(startStav(), '2027-03-20');
    const r = predatDohoduKeSchvaleni(t.state, KOORD, t.koncertId, { ...UPLNA_DOHODA, storno_podminky: '  ' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.pole).toContain('storno_podminky');
      expect(r.chyba).toContain('Vyplňte storno podmínky.');
    }
  });

  it('FR-04: šablona předvyplní techniku a konec 22:00; konec po 22:00 není povolen', () => {
    const s = sablonaDohody();
    expect(s.technicke_zajisteni).toBe('Kapela veze vlastní ozvučení');
    expect(s.cas_konce).toBe('22:00');
    expect(validovatDohodu({ ...UPLNA_DOHODA, cas_konce: '22:30' }).map((c) => c.pole)).toContain('cas_konce');
    expect(validovatDohodu({ ...UPLNA_DOHODA, honorar_procento: 120 }).map((c) => c.pole)).toContain('honorar_procento');
    expect(validovatDohodu({ ...UPLNA_DOHODA, storno_castka: null }).map((c) => c.pole)).toContain('storno_castka');
    expect(validovatDohodu(UPLNA_DOHODA)).toEqual([]);
  });

  it('FR-04: dohodu nelze připravit bez vybraného termínu', () => {
    const p = provereny(startStav());
    expect(predatDohoduKeSchvaleni(p.state, KOORD, p.koncertId, UPLNA_DOHODA).ok).toBe(false);
  });

  it('FR-04, UC-S1: úplná dohoda → KE_SCHVALENI a majitel dostane upozornění', () => {
    const t = sTerminem(startStav(), '2027-03-20');
    const s = ocekavatOk(predatDohoduKeSchvaleni(t.state, KOORD, t.koncertId, UPLNA_DOHODA)).state;
    expect(s.koncerty[0].stav).toBe('KE_SCHVALENI');
    expect(aktualniDohoda(s, t.koncertId)?.stav).toBe('KE_SCHVALENI');
    expect(s.notifikace.some((n) => n.typ === 'DOHODA' && n.prijemce === 'majitel@pizzerie.example')).toBe(true);
  });
});

describe('FR-05 Schválit dohodu s kapelou', () => {
  it('AC-04: „Vrátit“ bez komentáře není povoleno; s komentářem je dohoda NAVRH', () => {
    const t = sTerminem(startStav(), '2027-03-20');
    const s = ocekavatOk(predatDohoduKeSchvaleni(t.state, KOORD, t.koncertId, UPLNA_DOHODA)).state;
    const bez = vratitDohodu(s, MAJITEL, t.koncertId, '   ');
    expect(bez.ok).toBe(false);
    const s2 = ocekavatOk(vratitDohodu(s, MAJITEL, t.koncertId, 'Zvyšte storno.')).state;
    const d = aktualniDohoda(s2, t.koncertId)!;
    expect(d.stav).toBe('NAVRH');
    expect(d.komentar_majitele).toBe('Zvyšte storno.');
    expect(s2.koncerty[0].stav).toBe('PROVERENO');
    expect(s2.notifikace.at(-1)?.text).toContain('Zvyšte storno.');
  });

  it('FR-05: dohodu může schválit jen majitel', () => {
    const t = sTerminem(startStav(), '2027-03-20');
    const s = ocekavatOk(predatDohoduKeSchvaleni(t.state, KOORD, t.koncertId, UPLNA_DOHODA)).state;
    const r = schvalitDohodu(s, KOORD, t.koncertId);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.chyba).toBe('Přístup odepřen');
  });

  it('FR-06: schválení dohodu rovnou odešle kapele s jednorázovým odkazem', () => {
    const o = odeslany(startStav(), '2027-03-20');
    const d = aktualniDohoda(o.state, o.koncertId)!;
    expect(d.stav).toBe('ODESLANA');
    expect(d.schvaleno_kdy).toBe(o.state.ted);
    expect(o.state.koncerty[0].stav).toBe('ODESLANO_K_PODPISU');
    expect(o.state.notifikace.at(-1)).toMatchObject({ typ: 'DOHODA', odkaz: `/kapela/${o.token}` });
  });
});

describe('FR-06 Přijmout podepsanou dohodu', () => {
  it('AC-05: po potvrzení je dohoda PODEPSANA s časem, koncert SJEDNANO a odkaz nelze použít znovu', () => {
    const o = odeslany(startStav(), '2027-03-20');
    const s = ocekavatOk(potvrditDohodu(o.state, o.token)).state;
    const d = dohodaPodleTokenu(s, o.token)!;
    expect(d.stav).toBe('PODEPSANA');
    expect(d.podepsano_kdy).toBe(s.ted);
    expect(s.koncerty[0]).toMatchObject({ stav: 'SJEDNANO', cas_zacatku: '19:00', cas_konce: '22:00' });
    const znovu = potvrditDohodu(s, o.token);
    expect(znovu.ok).toBe(false);
    if (!znovu.ok) expect(znovu.chyba).toBe('Odkaz již byl použit');
    expect(odmitnoutDohodu(s, o.token).ok).toBe(false);
  });

  it('FR-06, UC02 alt. 6a: odmítnutí → NESJEDNANO a termín se uvolní', () => {
    const o = odeslany(startStav(), '2027-03-20');
    expect(jeTerminVolny(o.state, '2027-03-20')).toBe(false);
    const s = ocekavatOk(odmitnoutDohodu(o.state, o.token)).state;
    expect(s.koncerty[0].stav).toBe('NESJEDNANO');
    expect(aktualniDohoda(s, o.koncertId)?.stav).toBe('ODMITNUTA');
    expect(jeTerminVolny(s, '2027-03-20')).toBe(true);
  });
});

describe('Kap. 9.1 – povolené stavové přechody koncertu', () => {
  const vsechny: StavKoncertu[] = [
    'POPTAVKA', 'PROVERENO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'SJEDNANO', 'NESJEDNANO', 'ZRUSENO', 'UKONCENO', 'VYUCTOVANO',
  ];
  const povolene = new Set([
    'POPTAVKA>PROVERENO', 'POPTAVKA>NESJEDNANO', 'PROVERENO>PROVERENO', 'PROVERENO>KE_SCHVALENI', 'KE_SCHVALENI>PROVERENO',
    'KE_SCHVALENI>ODESLANO_K_PODPISU', 'ODESLANO_K_PODPISU>SJEDNANO', 'ODESLANO_K_PODPISU>NESJEDNANO', 'SJEDNANO>KE_SCHVALENI',
    'SJEDNANO>ZRUSENO', 'KE_SCHVALENI>ZRUSENO', 'ODESLANO_K_PODPISU>ZRUSENO', 'SJEDNANO>UKONCENO', 'UKONCENO>VYUCTOVANO',
  ]);

  it('kap. 9.1: tabulka přechodů odpovídá zadání a jiné přechody jsou zakázané', () => {
    for (const z of vsechny) for (const na of vsechny) {
      expect(jePovolenyPrechod(z, na), `${z}>${na}`).toBe(povolene.has(`${z}>${na}`));
    }
  });

  it('kap. 9.1: doménová vrstva odmítne nepovolený přechod (POPTAVKA → SJEDNANO)', () => {
    const p = poptavka(startStav());
    const r = prechodKoncertu(p.state, KOORD, p.data.koncertId, 'SJEDNANO');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kod).toBe('PRECHOD');
    // konečné stavy nemají žádný výstupní přechod
    for (const konecny of ['NESJEDNANO', 'ZRUSENO', 'VYUCTOVANO'] as StavKoncertu[]) {
      expect(vsechny.some((na) => jePovolenyPrechod(konecny, na))).toBe(false);
    }
  });
});
