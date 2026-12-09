/** FR-07, UC-S2, NFR-05 – milníky T-7 / T-1, scheduler a náhradní kapela. */
import { describe, expect, it } from 'vitest';
import { nastavitCas } from '../clock';
import {
  lzeZajistitNahradu,
  nahradniKapely,
  odmitnoutDohodu,
  potvrditDohodu,
  predatDohoduKeSchvaleni,
  prevestNaNahradniKapelu,
  schvalitDohodu,
} from '../dohoda';
import { nastavitNahradni, nabidnoutTerminy, zrusitKoncert } from '../koncert';
import { potvrditMilnik } from '../milniky';
import { aktualniDohoda } from '../pomocne';
import { platneRezervace } from '../rezervace';
import { vyhodnot } from '../scheduler';
import type { Stav } from '../types';
import { KOORD, MAJITEL, UPLNA_DOHODA, naplnit, ocekavatOk, posun, praha, provereny, sjednany, startStav } from './pomocnik';

const milnik = (s: Stav, typ: 'T7' | 'T1') => s.milniky.find((m) => m.typ === typ);

describe('FR-07 milník T-7', () => {
  it('AC-06: koncert 20. 3. → 13. 3. v 09:00 odejde žádost T-7; bez odpovědi do 14. 3. 09:00 je BEZ_ODPOVEDI a koordinátor má upozornění', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    let s = posun(k.state, '2027-03-13', '08:59');
    expect(milnik(s, 'T7')).toBeUndefined();
    s = posun(s, '2027-03-13', '09:00');
    const t7 = milnik(s, 'T7')!;
    expect(t7).toMatchObject({ vysledek: 'CEKA', odeslano_kdy: praha('2027-03-13', '09:00'), lhuta_odpovedi: praha('2027-03-14', '09:00') });
    expect(s.notifikace.at(-1)).toMatchObject({ typ: 'MILNIK', odkaz: `/kapela/${t7.token}`, prijemce: s.kapely[0].email });
    s = posun(s, '2027-03-14', '08:59');
    expect(milnik(s, 'T7')?.vysledek).toBe('CEKA');
    s = posun(s, '2027-03-14', '09:00');
    expect(milnik(s, 'T7')?.vysledek).toBe('BEZ_ODPOVEDI');
    const upozorneni = s.notifikace.filter((n) => n.typ === 'UPOZORNENI' && n.prijemce === 'koordinator@pizzerie.example');
    expect(upozorneni).toHaveLength(1);
    expect(upozorneni[0].odeslano_kdy).toBe(praha('2027-03-14', '09:00'));
    expect(lzeZajistitNahradu(s, k.koncertId)).toBe(true);
  });

  it('FR-07: potvrzení před lhůtou → POTVRZENO a lhůta už nic nedělá (událostní brána)', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    let s = posun(k.state, '2027-03-13', '10:00');
    s = ocekavatOk(potvrditMilnik(s, milnik(s, 'T7')!.token)).state;
    expect(milnik(s, 'T7')).toMatchObject({ vysledek: 'POTVRZENO', potvrzeno_kdy: praha('2027-03-13', '10:00') });
    s = posun(s, '2027-03-15', '00:00');
    expect(milnik(s, 'T7')?.vysledek).toBe('POTVRZENO');
    expect(s.notifikace.some((n) => n.typ === 'UPOZORNENI')).toBe(false);
    const znovu = potvrditMilnik(s, milnik(s, 'T7')!.token);
    expect(znovu.ok).toBe(false);
  });

  it('FR-07: po lhůtě odkaz hlásí „Lhůta pro potvrzení vypršela, kontaktujte koordinátora“', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const s = posun(k.state, '2027-03-14', '09:30');
    const r = potvrditMilnik(s, milnik(s, 'T7')!.token);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.chyba).toBe('Lhůta pro potvrzení vypršela, kontaktujte koordinátora');
  });

  it('R-04: koncert sjednaný méně než 7 dní předem nemá milník T-7, T-1 ano', () => {
    const k = sjednany(startStav('2027-03-15'), '2027-03-20');
    const s = posun(k.state, '2027-03-19', '09:00');
    expect(milnik(s, 'T7')).toBeUndefined();
    expect(milnik(s, 'T1')?.vysledek).toBe('CEKA');
  });
});

describe('FR-07 milník T-1', () => {
  it('AC-07: koncert 20. 3. → 19. 3. v 09:00 odejde žádost T-1; bez odpovědi do 19. 3. 12:00 je BEZ_ODPOVEDI', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    let s = posun(k.state, '2027-03-13', '09:30');
    s = ocekavatOk(potvrditMilnik(s, milnik(s, 'T7')!.token)).state;
    s = posun(s, '2027-03-19', '09:00');
    expect(milnik(s, 'T1')).toMatchObject({ vysledek: 'CEKA', lhuta_odpovedi: praha('2027-03-19', '12:00') });
    s = posun(s, '2027-03-19', '11:59');
    expect(milnik(s, 'T1')?.vysledek).toBe('CEKA');
    s = posun(s, '2027-03-19', '12:00');
    expect(milnik(s, 'T1')?.vysledek).toBe('BEZ_ODPOVEDI');
    expect(s.notifikace.at(-1)).toMatchObject({ typ: 'UPOZORNENI', prijemce: 'koordinator@pizzerie.example' });
  });

  it('FR-07: po T-1 BEZ_ODPOVEDI není nabídnuta náhradní kapela, jen zrušení', () => {
    let k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const nahr = provereny(k.state, 'Náhradníci');
    let s = ocekavatOk(nastavitNahradni(nahr.state, KOORD, nahr.state.kapely[1].id, true)).state;
    k = { ...k, state: s };
    s = posun(k.state, '2027-03-13', '09:30');
    s = ocekavatOk(potvrditMilnik(s, milnik(s, 'T7')!.token)).state;
    s = posun(s, '2027-03-19', '12:00');
    expect(milnik(s, 'T1')?.vysledek).toBe('BEZ_ODPOVEDI');
    expect(lzeZajistitNahradu(s, k.koncertId)).toBe(false);
    expect(prevestNaNahradniKapelu(s, KOORD, k.koncertId, s.kapely[1].id).ok).toBe(false);
    const z = ocekavatOk(zrusitKoncert(s, KOORD, k.koncertId, 'Kapela nepotvrdila příjezd'));
    expect(z.data.storno).toBe(2000);
  });
});

describe('NFR-05 scheduler', () => {
  it('NFR-05: časovače se při velkém skoku provedou chronologicky (T-7, lhůta, uzávěrka, T-1, lhůta)', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const s = posun(k.state, '2027-03-25');
    const casy = s.audit.filter((a) => a.uzivatel_id === undefined).map((a) => a.cas);
    expect(casy).toEqual([...casy].sort());
    expect(casy).toEqual([
      praha('2027-03-13', '09:00'),
      praha('2027-03-14', '09:00'),
      praha('2027-03-18', '00:00'),
      praha('2027-03-19', '09:00'),
      praha('2027-03-19', '12:00'),
    ]);
  });

  it('NFR-05: zmeškaná spuštění se doženou (dohnání od posledního vyhodnocení)', () => {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20');
    const s = vyhodnot(k.state, k.state.ted, praha('2027-03-13', '12:00'));
    expect(milnik(s, 'T7')?.odeslano_kdy).toBe(praha('2027-03-13', '09:00'));
  });

  it('kap. 8.4: čas nelze vrátit zpět', () => {
    const s = startStav('2027-03-01');
    expect(nastavitCas(s, praha('2027-02-01')).ok).toBe(false);
  });

  it('UC02 alt. 2a: kapela nevybere termín do 3 dnů → upozornění koordinátorovi (nic se neruší)', () => {
    const p = provereny(startStav('2027-03-01'));
    let s = ocekavatOk(nabidnoutTerminy(p.state, KOORD, p.koncertId, ['2027-04-10'])).state;
    s = posun(s, '2027-03-04', '09:59');
    expect(s.notifikace.some((n) => n.typ === 'UPOZORNENI')).toBe(false);
    s = posun(s, '2027-03-04', '10:00');
    expect(s.notifikace.filter((n) => n.typ === 'UPOZORNENI')).toHaveLength(1);
    expect(s.koncerty[0].stav).toBe('PROVERENO');
  });
});

describe('FR-07 Zajistit náhradní kapelu (UC-S2, TS-03)', () => {
  function poVypadkuT7() {
    const k = sjednany(startStav('2027-03-01'), '2027-03-20', 'Původní');
    const n = provereny(k.state, 'Náhradní');
    let s = ocekavatOk(nastavitNahradni(n.state, KOORD, n.state.kapely[1].id, true)).state;
    s = naplnit(s, k.koncertId, 5, 2);
    s = posun(s, '2027-03-14', '09:00');
    return { s, koncertId: k.koncertId, nahradniId: s.kapely[1].id };
  }

  it('TS-03: náhrada → nová dohoda → schválení → podpis → znovu SJEDNANO, T-7 vyřešeno náhradou, rezervace platné', () => {
    const { s: s0, koncertId, nahradniId } = poVypadkuT7();
    expect(nahradniKapely(s0, koncertId).map((x) => x.id)).toEqual([nahradniId]);
    let s = ocekavatOk(prevestNaNahradniKapelu(s0, KOORD, koncertId, nahradniId)).state;
    expect(s.koncerty[0]).toMatchObject({ stav: 'KE_SCHVALENI', kapela_id: nahradniId, datum: '2027-03-20' });
    const d2 = aktualniDohoda(s, koncertId)!;
    expect(d2).toMatchObject({ verze: 2, stav: 'NAVRH', kapela_id: nahradniId, honorar_procento: 80 });
    s = ocekavatOk(predatDohoduKeSchvaleni(s, KOORD, koncertId, UPLNA_DOHODA)).state;
    expect(s.koncerty[0].stav).toBe('KE_SCHVALENI');
    const sch = ocekavatOk(schvalitDohodu(s, MAJITEL, koncertId));
    s = ocekavatOk(potvrditDohodu(sch.state, sch.data.token)).state;
    expect(s.koncerty[0].stav).toBe('SJEDNANO');
    expect(milnik(s, 'T7')?.vysledek).toBe('VYRESENO_NAHRADOU');
    expect(platneRezervace(s, koncertId)).toHaveLength(5);
    // T-1 se vytvoří pro náhradní kapelu
    s = posun(s, '2027-03-19', '09:00');
    expect(milnik(s, 'T1')).toMatchObject({ vysledek: 'CEKA', kapela_id: nahradniId });
  });

  it('R-08: odmítne-li náhradní kapela dohodu, koncert se vrací do SJEDNANO s původní kapelou', () => {
    const { s: s0, koncertId, nahradniId } = poVypadkuT7();
    let s = ocekavatOk(prevestNaNahradniKapelu(s0, KOORD, koncertId, nahradniId)).state;
    s = ocekavatOk(predatDohoduKeSchvaleni(s, KOORD, koncertId, UPLNA_DOHODA)).state;
    const sch = ocekavatOk(schvalitDohodu(s, MAJITEL, koncertId));
    s = ocekavatOk(odmitnoutDohodu(sch.state, sch.data.token)).state;
    expect(s.koncerty[0].stav).toBe('SJEDNANO');
    expect(s.koncerty[0].kapela_id).toBe(s.kapely[0].id);
    expect(milnik(s, 'T7')?.vysledek).toBe('BEZ_ODPOVEDI');
  });

  it('kap. 9.1: během převodu lze koncert zrušit; náhrada nepodepsaná do T-1 09:00 → upozornění', () => {
    const { s: s0, koncertId, nahradniId } = poVypadkuT7();
    let s = ocekavatOk(prevestNaNahradniKapelu(s0, KOORD, koncertId, nahradniId)).state;
    s = posun(s, '2027-03-19', '09:00');
    expect(milnik(s, 'T1')).toBeUndefined();
    expect(s.notifikace.at(-1)?.predmet).toContain('nepodepsala');
    // uzávěrka proběhla i během převodu
    expect(s.koncerty[0].rezervace_uzavreny).toBe(true);
    const z = ocekavatOk(zrusitKoncert(s, KOORD, koncertId, 'Náhradu se nepodařilo zajistit'));
    expect(z.state.koncerty[0].stav).toBe('ZRUSENO');
    expect(z.data.storno).toBe(2000);
  });
});
