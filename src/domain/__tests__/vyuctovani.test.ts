/** FR-12, FR-13, UC03, IF-03 – vyúčtování. */
import { describe, expect, it } from 'vitest';
import { ukoncitKoncert } from '../koncert';
import {
  evidovatVyplatu,
  importovatPokladnu,
  jeVyuctovaniZpozdene,
  parsovatPokladnu,
  predatVyuctovaniKeKontrole,
  schvalitVyuctovani,
  sestavitVyuctovani,
  varovaniVyplaty,
  vratitVyuctovani,
  vypocitatHonorar,
  vyuctovaniKoncertu,
} from '../vyuctovani';
import { KOORD, MAJITEL, ocekavatOk, posun, sjednany, startStav } from './pomocnik';

function ukonceny() {
  const k = sjednany(startStav(), '2027-03-20');
  const s = ocekavatOk(ukoncitKoncert(posun(k.state, '2027-03-20', '22:00'), KOORD, k.koncertId)).state;
  return { s, id: k.koncertId };
}

const CSV = 'datum;typ;castka\n2027-03-20;VSTUPNE;3000\n2027-03-20;VSTUPNE;2000\n2027-03-20;TRZBA;17500\n';

describe('FR-12 Sestavit vyúčtování koncertu', () => {
  it('AC-16: vstupné 5 000 Kč a honorář 80 % → honorář 4 000 Kč', () => {
    expect(vypocitatHonorar(5000, 80)).toBe(4000);
    const { s, id } = ukonceny();
    const r = ocekavatOk(sestavitVyuctovani(s, KOORD, id, { vstupne: 5000, trzba: 17500, naklady_suroviny: 6000, jidlo_kapela: 800 }));
    expect(r.data.vyuctovani).toMatchObject({ honorar: 4000, vysledek: 17500 + 5000 - 6000 - 800 - 4000, stav: 'ROZPRACOVANO' });
  });

  it('FR-12: honorář se zaokrouhluje na celé Kč', () => {
    expect(vypocitatHonorar(3333, 80)).toBe(2666);
    expect(vypocitatHonorar(1005, 50)).toBe(503);
  });

  it('FR-12: vyúčtování nejde sestavit před UKONCENO', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = sestavitVyuctovani(k.state, KOORD, k.koncertId, { vstupne: 1, trzba: 1, naklady_suroviny: 0, jidlo_kapela: 0 });
    expect(r.ok).toBe(false);
  });

  it('IF-03: import CSV sečte řádky podle typu; jiné datum je chyba; druhý import chce potvrzení', () => {
    const { s, id } = ukonceny();
    const r = ocekavatOk(importovatPokladnu(s, KOORD, id, CSV));
    expect(r.data.vyuctovani).toMatchObject({ vstupne: 5000, trzba: 17500, honorar: 4000, zdroj_dat: 'IMPORT' });
    const druhy = importovatPokladnu(r.state, KOORD, id, CSV);
    expect(druhy.ok).toBe(false);
    if (!druhy.ok) {
      expect(druhy.kod).toBe('POTVRDIT_PREPIS');
      expect(druhy.chyba).toBe('Přepsat dříve importovaná data?');
    }
    expect(importovatPokladnu(r.state, KOORD, id, CSV, true).ok).toBe(true);
    const jine = parsovatPokladnu('datum;typ;castka\n2027-03-21;VSTUPNE;100', '2027-03-20');
    expect(jine).toEqual({ ok: false, chyba: 'Soubor obsahuje jiné datum než koncert' });
    expect(parsovatPokladnu('datum;typ;castka\n2027-03-20;VSTUPNE;-5', '2027-03-20').ok).toBe(false);
    expect(parsovatPokladnu('2027-03-20;VSTUPNE;5', '2027-03-20').ok).toBe(false);
    // soubor uložený z Excelu začíná znakem BOM
    const sBom = String.fromCharCode(0xfeff) + ['datum;typ;castka', '2027-03-20;TRZBA;10', ''].join(String.fromCharCode(13, 10));
    expect(parsovatPokladnu(sBom, '2027-03-20')).toEqual({ ok: true, data: { vstupne: 0, trzba: 10 } });
  });

  it('FR-12: varování, když se částka výplaty liší od honoráře', () => {
    expect(varovaniVyplaty({ honorar: 4000, castka_vyplaty: 3500 })).toBe('Částka výplaty se liší od vypočteného honoráře');
    expect(varovaniVyplaty({ honorar: 4000, castka_vyplaty: 4000 })).toBeUndefined();
  });

  it('AC-17: bez čísla dokladu výplaty nelze vyúčtování předat ke kontrole', () => {
    const { s, id } = ukonceny();
    let st = ocekavatOk(importovatPokladnu(s, KOORD, id, CSV)).state;
    st = ocekavatOk(evidovatVyplatu(st, KOORD, id, { vyplaceno_kdy: '2027-03-21', castka_vyplaty: 4000, doklad_vyplaty: '' })).state;
    const r = predatVyuctovaniKeKontrole(st, KOORD, id);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.pole).toEqual(['doklad_vyplaty']);
    st = ocekavatOk(evidovatVyplatu(st, KOORD, id, { vyplaceno_kdy: '2027-03-21', castka_vyplaty: 4000, doklad_vyplaty: 'VYP-2027-014' })).state;
    st = ocekavatOk(predatVyuctovaniKeKontrole(st, KOORD, id)).state;
    expect(vyuctovaniKoncertu(st, id)?.stav).toBe('KE_KONTROLE');
  });
});

describe('FR-13 Zkontrolovat vyúčtování', () => {
  function keKontrole() {
    const { s, id } = ukonceny();
    let st = ocekavatOk(importovatPokladnu(s, KOORD, id, CSV)).state;
    st = ocekavatOk(evidovatVyplatu(st, KOORD, id, { vyplaceno_kdy: '2027-03-21', castka_vyplaty: 4000, doklad_vyplaty: 'VYP-1' })).state;
    return { st: ocekavatOk(predatVyuctovaniKeKontrole(st, KOORD, id)).state, id };
  }

  it('AC-18: po schválení je vyúčtování UZAVRENO, koncert VYUCTOVANO a pole nelze upravit', () => {
    const { st, id } = keKontrole();
    const s = ocekavatOk(schvalitVyuctovani(st, MAJITEL, id)).state;
    expect(vyuctovaniKoncertu(s, id)).toMatchObject({ stav: 'UZAVRENO', zkontroloval_id: 'usr_majitel', uzavreno_kdy: s.ted });
    expect(s.koncerty[0].stav).toBe('VYUCTOVANO');
    const uprava = sestavitVyuctovani(s, KOORD, id, { vstupne: 1, trzba: 1, naklady_suroviny: 1, jidlo_kapela: 1 });
    expect(uprava.ok).toBe(false);
    if (!uprava.ok) expect(uprava.chyba).toBe('Uzavřené vyúčtování nelze upravit.');
    expect(evidovatVyplatu(s, KOORD, id, { vyplaceno_kdy: '2027-03-22', castka_vyplaty: 1, doklad_vyplaty: 'x' }).ok).toBe(false);
    expect(importovatPokladnu(s, KOORD, id, CSV, true).ok).toBe(false);
  });

  it('FR-13, UC03 alt. 5a: vrácení vyžaduje komentář → VRACENO, koordinátor opraví a znovu předá', () => {
    const { st, id } = keKontrole();
    expect(vratitVyuctovani(st, MAJITEL, id, '').ok).toBe(false);
    let s = ocekavatOk(vratitVyuctovani(st, MAJITEL, id, 'Doplňte náklady na suroviny.')).state;
    expect(vyuctovaniKoncertu(s, id)).toMatchObject({ stav: 'VRACENO', komentar_majitele: 'Doplňte náklady na suroviny.' });
    s = ocekavatOk(sestavitVyuctovani(s, KOORD, id, { vstupne: 5000, trzba: 17500, naklady_suroviny: 6200, jidlo_kapela: 700 })).state;
    s = ocekavatOk(predatVyuctovaniKeKontrole(s, KOORD, id)).state;
    expect(vyuctovaniKoncertu(s, id)?.stav).toBe('KE_KONTROLE');
    expect(schvalitVyuctovani(s, KOORD, id).ok).toBe(false); // jen majitel
  });

  it('FR-12: vyúčtování neuzavřené do 24 h od konce koncertu je „Zpožděné“', () => {
    const { st, id } = keKontrole();
    const k = () => st.koncerty[0];
    expect(jeVyuctovaniZpozdene(st, k())).toBe(false);
    const pozde = posun(st, '2027-03-21', '22:01');
    expect(jeVyuctovaniZpozdene(pozde, pozde.koncerty[0])).toBe(true);
    const vcas = ocekavatOk(schvalitVyuctovani(posun(st, '2027-03-21', '21:00'), MAJITEL, id)).state;
    expect(jeVyuctovaniZpozdene(posun(vcas, '2027-03-25'), vcas.koncerty[0])).toBe(false);
  });
});
