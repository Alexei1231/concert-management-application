/** FR-08, TS-02 – zrušení koncertu, storno a zprávy hostům. */
import { describe, expect, it } from 'vitest';
import { zrusitKoncert } from '../koncert';
import { platneRezervace } from '../rezervace';
import { KOORD, MAJITEL, naplnit, ocekavatOk, posun, rezervovat, sjednany, startStav } from './pomocnik';

describe('FR-08 zrušení koncertu', () => {
  it('AC-08: 25 platných rezervací → okamžitě 25 zpráv, rezervace ZRUSENA_KONCERTEM a kapela dostala e-mail se stornem', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    let s = naplnit(k.state, k.koncertId, 25, 2);
    s = posun(s, '2027-03-14', '09:00'); // T-7 bez odpovědi → výpadek kapely
    const pred = s.notifikace.length;
    const r = ocekavatOk(zrusitKoncert(s, KOORD, k.koncertId, 'Kapela nepotvrdila účast, náhrada nenalezena'));
    const nove = r.state.notifikace.slice(pred);
    const hostum = nove.filter((n) => n.typ === 'ZRUSENI');
    expect(hostum).toHaveLength(25);
    expect(new Set(hostum.map((n) => n.prijemce)).size).toBe(25);
    expect(hostum.every((n) => n.odeslano_kdy === s.ted)).toBe(true);
    expect(r.state.rezervace.every((x) => x.stav === 'ZRUSENA_KONCERTEM')).toBe(true);
    const storno = nove.find((n) => n.typ === 'STORNO');
    expect(storno?.prijemce).toBe(r.state.kapely[0].email);
    expect(storno?.text).toMatch(/2\s000 Kč/);
    expect(r.state.koncerty[0]).toMatchObject({ stav: 'ZRUSENO', storno_castka: 2000 });
    expect(r.data).toEqual({ pocetZprav: 25, storno: 2000 });
  });

  it('FR-08: zrušení bez výpadku kapely → storno 0 Kč a kapela dostane jen oznámení', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const r = ocekavatOk(zrusitKoncert(k.state, KOORD, k.koncertId, 'Havárie v sále'));
    expect(r.data.storno).toBe(0);
    expect(r.state.notifikace.at(-1)?.text).toContain('Storno se neuplatňuje');
  });

  it('FR-08: zrušení koncertu bez důvodu selže', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const r = zrusitKoncert(k.state, KOORD, k.koncertId, '  ');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.pole).toEqual(['duvod']);
  });

  it('FR-08: zrušit může jen koordinátor (majitel jen čte)', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    expect(zrusitKoncert(k.state, MAJITEL, k.koncertId, 'x').ok).toBe(false);
  });

  it('FR-08, TS-02: koncert ZRUSENO nepřijímá rezervace', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const s = ocekavatOk(zrusitKoncert(k.state, KOORD, k.koncertId, 'Důvod')).state;
    const r = rezervovat(s, k.koncertId, 2);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.chyba).toContain('zrušen');
    expect(platneRezervace(s, k.koncertId)).toHaveLength(0);
  });
});
