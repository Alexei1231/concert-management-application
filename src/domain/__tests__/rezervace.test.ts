/** FR-09, FR-10, FR-11, NFR-03, UC-S3, TS-04 – rezervace, uzávěrka, odbavení, anonymizace. */
import { describe, expect, it } from 'vitest';
import { textZbyvajiciMista } from '../format';
import { ukoncitKoncert } from '../koncert';
import {
  ANONYMIZOVANO,
  obsazenoMist,
  oznacitPrichod,
  seznamHostu,
  statistikaPrichodu,
  vyhledatRezervace,
  vytvoritRezervaci,
  zrusitRezervaci,
} from '../rezervace';
import { ABECEDA_KODU } from '../tokeny';
import { HOST, KOORD, KUCHYNE, OBSLUHA, naplnit, ocekavatOk, posun, rezervovat, sjednany, startStav } from './pomocnik';

const VSTUP = { jmeno: 'Jana Dvořáková', telefon: '+420 777 111 222', email: 'jana@example.com', pocet_osob: 2, souhlas_gdpr: true };

describe('FR-09 online rezervace', () => {
  it('AC-09: bez souhlasu nebo s počtem osob 9 se rezervace neuloží a formulář ukáže chybu', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const bezSouhlasu = vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, souhlas_gdpr: false });
    expect(bezSouhlasu.ok).toBe(false);
    if (!bezSouhlasu.ok) expect(bezSouhlasu.pole).toEqual(['souhlas_gdpr']);
    const devet = vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, pocet_osob: 9 });
    expect(devet.ok).toBe(false);
    if (!devet.ok) expect(devet.pole).toEqual(['pocet_osob']);
    expect(vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, pocet_osob: 0 }).ok).toBe(false);
    expect(vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, pocet_osob: 2.5 }).ok).toBe(false);
    expect(vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, email: 'jana@' }).ok).toBe(false);
    expect(vytvoritRezervaci(k.state, HOST, k.koncertId, { ...VSTUP, jmeno: '' }).ok).toBe(false);
    expect(k.state.rezervace).toHaveLength(0);
  });

  it('AC-10: kapacita 60, obsazeno 57 → 4 osoby odmítnuty („Zbývají 3 místa“), 3 osoby projdou', () => {
    const k = sjednany(startStav(), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 7, 8); // 56
    s = ocekavatOk(rezervovat(s, k.koncertId, 1)).state; // 57
    expect(obsazenoMist(s, k.koncertId)).toBe(57);
    const ctyri = rezervovat(s, k.koncertId, 4);
    expect(ctyri.ok).toBe(false);
    if (!ctyri.ok) {
      expect(ctyri.chyba).toContain('Zbývají 3 místa');
      expect(ctyri.kod).toBe('KAPACITA');
    }
    s = ocekavatOk(rezervovat(s, k.koncertId, 3)).state;
    expect(obsazenoMist(s, k.koncertId)).toBe(60);
    const dalsi = rezervovat(s, k.koncertId, 1);
    expect(dalsi.ok).toBe(false);
    if (!dalsi.ok) expect(dalsi.chyba).toContain('Koncert je vyprodaný');
  });

  it('AC-11: dva hosté současně rezervují poslední 2 místa po 2 osobách → uspěje právě jeden', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const s = naplnit(k.state, k.koncertId, 29, 2); // 58
    const prvni = rezervovat(s, k.koncertId, 2);
    expect(prvni.ok).toBe(true);
    // druhé volání nad stavem po prvním (store provádí akce sériově nad aktuálním stavem)
    const druhy = rezervovat(prvni.ok ? prvni.state : s, k.koncertId, 2);
    expect(druhy.ok).toBe(false);
    if (prvni.ok) expect(obsazenoMist(prvni.state, k.koncertId)).toBe(60);
  });

  it('AC-12: po rezervaci odejde okamžitě e-mail s 6místným kódem a odkazem pro zrušení', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = ocekavatOk(vytvoritRezervaci(k.state, HOST, k.koncertId, VSTUP));
    const rez = r.data.rezervace;
    expect(rez.kod).toMatch(new RegExp(`^[${ABECEDA_KODU}]{6}$`));
    expect(rez.kod).not.toMatch(/[OI01]/);
    expect(rez.kanal).toBe('ONLINE');
    const email = r.state.notifikace.at(-1)!;
    expect(email).toMatchObject({
      typ: 'POTVRZENI_REZERVACE',
      prijemce: 'jana@example.com',
      odeslano_kdy: k.state.ted,
      odkaz: `/rezervace/zrusit/${rez.token_zruseni}`,
    });
    expect(email.text).toContain(rez.kod);
  });

  it('FR-09: kódy rezervací jsou unikátní', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const s = naplnit(k.state, k.koncertId, 30, 2);
    expect(new Set(s.rezervace.map((r) => r.kod)).size).toBe(30);
  });

  it('FR-09: telefonickou rezervaci zadá obsluha (kanál TELEFON), kuchyně nesmí', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = ocekavatOk(vytvoritRezervaci(k.state, OBSLUHA, k.koncertId, VSTUP));
    expect(r.data.rezervace.kanal).toBe('TELEFON');
    expect(vytvoritRezervaci(k.state, KUCHYNE, k.koncertId, VSTUP).ok).toBe(false);
  });

  it('FR-09: host může rezervaci zrušit přes odkaz do uzávěrky (ZRUSENA_HOSTEM), odkaz je jednorázový', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = ocekavatOk(vytvoritRezervaci(k.state, HOST, k.koncertId, VSTUP));
    const s = ocekavatOk(zrusitRezervaci(r.state, r.data.rezervace.token_zruseni)).state;
    expect(s.rezervace[0].stav).toBe('ZRUSENA_HOSTEM');
    expect(obsazenoMist(s, k.koncertId)).toBe(0);
    expect(zrusitRezervaci(s, r.data.rezervace.token_zruseni).ok).toBe(false);
  });

  it('FR-09: skloňování zbývajících míst', () => {
    expect(textZbyvajiciMista(0)).toBe('Koncert je vyprodaný');
    expect(textZbyvajiciMista(1)).toBe('Zbývá 1 místo');
    expect(textZbyvajiciMista(3)).toBe('Zbývají 3 místa');
    expect(textZbyvajiciMista(5)).toBe('Zbývá 5 míst');
  });

  it('FR-09: rezervovat nelze koncert, který ještě není sjednaný', () => {
    const s = startStav();
    expect(rezervovat(s, 'neexistuje', 2).ok).toBe(false);
  });
});

describe('FR-10 uzávěrka rezervací (T-2)', () => {
  it('AC-13: koncert 20. 3. → 18. 3. 00:00 formulář hlásí „Rezervace jsou uzavřeny“ a seznam hostů je k dispozici', () => {
    const k = sjednany(startStav(), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 3, 2);
    s = posun(s, '2027-03-17', '23:59');
    expect(rezervovat(s, k.koncertId, 1).ok).toBe(true);
    s = posun(s, '2027-03-18', '00:00');
    const r = rezervovat(s, k.koncertId, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.chyba).toBe('Rezervace jsou uzavřeny');
    expect(s.koncerty[0].rezervace_uzavreny).toBe(true);
    const seznam = ocekavatOk(seznamHostu(s, OBSLUHA, k.koncertId)).data;
    expect(seznam.seznam).toMatchObject({ pocet_rezervaci: 3, soucet_osob: 6 });
    expect(seznam.hoste).toHaveLength(3);
  });

  it('AC-14: po uzávěrce dostane kuchyně e-mail se součtem osob rovným součtu platných rezervací', () => {
    const k = sjednany(startStav(), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 4, 3); // 12
    const r = ocekavatOk(rezervovat(s, k.koncertId, 5)); // 17
    s = ocekavatOk(zrusitRezervaci(r.state, r.data.rezervace.token_zruseni)).state; // zpět 12
    s = posun(s, '2027-03-18', '00:00');
    const email = s.notifikace.find((n) => n.typ === 'SEZNAM_HOSTU' && n.prijemce === 'kuchyne@pizzerie.example');
    expect(email?.predmet).toBe('Počet hostů na koncert 20. 3. 2027: 12 osob');
    expect(email?.odkaz).toBe(`/seznam-hostu/${k.koncertId}`);
  });

  it('FR-10: uzávěrka zakazuje i zrušení rezervace hostem', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = ocekavatOk(vytvoritRezervaci(k.state, HOST, k.koncertId, VSTUP));
    const s = posun(r.state, '2027-03-18', '00:00');
    const z = zrusitRezervaci(s, r.data.rezervace.token_zruseni);
    expect(z.ok).toBe(false);
    if (!z.ok) expect(z.chyba).toContain('Rezervace jsou uzavřeny');
    expect(s.rezervace[0].stav).toBe('POTVRZENA');
  });

  it('FR-10: seznam hostů vzniká i pro koncert s nulou rezervací', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const s = posun(k.state, '2027-03-18', '00:00');
    expect(s.seznamy_hostu[0]).toMatchObject({ pocet_rezervaci: 0, soucet_osob: 0 });
  });
});

describe('FR-11 odbavení hostů', () => {
  it('AC-15: označení příchodu zvýší počet přišlých o počet osob rezervace; lze vrátit', () => {
    const k = sjednany(startStav(), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 2, 3);
    s = ocekavatOk(rezervovat(s, k.koncertId, 4, 'Šárka Žižková')).state;
    s = posun(s, '2027-03-20', '18:30');
    expect(statistikaPrichodu(s, k.koncertId)).toEqual({ prislo: 0, neprislo: 10 });
    const sarka = vyhledatRezervace(s.rezervace, 'sarka ziz')[0];
    expect(sarka.jmeno).toBe('Šárka Žižková');
    s = ocekavatOk(oznacitPrichod(s, OBSLUHA, sarka.id, true)).state;
    expect(statistikaPrichodu(s, k.koncertId)).toEqual({ prislo: 4, neprislo: 6 });
    s = ocekavatOk(oznacitPrichod(s, OBSLUHA, sarka.id, false)).state;
    expect(statistikaPrichodu(s, k.koncertId).prislo).toBe(0);
  });

  it('FR-11: vyhledání podle kódu; odbavení jen v den koncertu', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = ocekavatOk(rezervovat(k.state, k.koncertId, 2));
    expect(vyhledatRezervace(r.state.rezervace, r.data.rezervace.kod.toLowerCase())).toHaveLength(1);
    expect(oznacitPrichod(r.state, OBSLUHA, r.data.rezervace.id, true).ok).toBe(false);
  });

  it('Ukončit koncert: nejdříve v den koncertu v čase začátku', () => {
    const k = sjednany(startStav(), '2027-03-20');
    expect(ukoncitKoncert(posun(k.state, '2027-03-20', '18:59'), KOORD, k.koncertId).ok).toBe(false);
    const s = ocekavatOk(ukoncitKoncert(posun(k.state, '2027-03-20', '19:00'), KOORD, k.koncertId)).state;
    expect(s.koncerty[0].stav).toBe('UKONCENO');
  });
});

describe('NFR-03 anonymizace', () => {
  it('AC-20: koncert proběhl před 31 dny → osobní údaje jeho rezervací jsou anonymizovány', () => {
    const k = sjednany(startStav(), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 3, 2);
    s = posun(s, '2027-04-19', '12:00'); // 30 dní po koncertu – ještě ne
    expect(s.rezervace.some((r) => r.anonymizovano)).toBe(false);
    s = posun(s, '2027-04-20', '03:00'); // 31 dní po koncertu, denní běh v 03:00
    expect(s.rezervace.every((r) => r.anonymizovano && r.jmeno === ANONYMIZOVANO && r.email === ANONYMIZOVANO && r.telefon === ANONYMIZOVANO)).toBe(true);
    expect(s.notifikace.filter((n) => n.rezervace_id).every((n) => n.prijemce === ANONYMIZOVANO)).toBe(true);
    // počet osob a kód zůstávají (statistika)
    expect(s.rezervace.reduce((a, r) => a + r.pocet_osob, 0)).toBe(6);
  });
});
