/** NFR-02, NFR-04, NFR-10 – oprávnění, audit, tokeny. */
import { describe, expect, it } from 'vitest';
import { historieKoncertu } from '../audit';
import { prahaCas, prahaDatum, prahaNaInstant } from '../cas';
import { potvrditDohodu, zobrazitDohodu } from '../dohoda';
import { formatDatum, formatDatumCas, formatKc } from '../format';
import { MATICE, smi } from '../opravneni';
import { DELKA_TOKENU, novyToken } from '../tokeny';
import { KOORD, KUCHYNE, MAJITEL, OBSLUHA, ocekavatOk, odeslany, posun, sjednany, startStav } from './pomocnik';

describe('NFR-02 přístup podle rolí', () => {
  it('AC-19: uživatel s rolí KUCHYNE otevře dohodu → „Přístup odepřen“', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const r = zobrazitDohodu(k.state, KUCHYNE, k.koncertId);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.chyba).toBe('Přístup odepřen');
    expect(zobrazitDohodu(k.state, OBSLUHA, k.koncertId).ok).toBe(false);
    expect(ocekavatOk(zobrazitDohodu(k.state, MAJITEL, k.koncertId)).data?.stav).toBe('PODEPSANA');
    expect(ocekavatOk(zobrazitDohodu(k.state, KOORD, k.koncertId)).data).toBeDefined();
  });

  it('kap. 6.3: matice oprávnění odpovídá zadání', () => {
    expect(MATICE.SCHVALIT_DOHODU).toEqual(['MAJITEL']);
    expect(MATICE.SCHVALIT_VYUCTOVANI).toEqual(['MAJITEL']);
    expect(smi('KUCHYNE', 'CIST_SEZNAM_HOSTU')).toBe(true);
    expect(smi('KUCHYNE', 'ODBAVENI')).toBe(false);
    expect(smi('OBSLUHA', 'TELEFONICKA_REZERVACE')).toBe(true);
    expect(smi('MAJITEL', 'TELEFONICKA_REZERVACE')).toBe(false);
    expect(smi('MAJITEL', 'HISTORIE_ZPRAVY')).toBe(true);
    expect(smi('OBSLUHA', 'HISTORIE_ZPRAVY')).toBe(false);
    expect(smi(undefined, 'CIST_DOHODU')).toBe(false);
  });
});

describe('NFR-04 auditní stopa', () => {
  it('NFR-04: každý stavový přechod koncertu a dohody zapíše záznam s časem a uživatelem', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const h = historieKoncertu(k.state, k.koncertId);
    const koncert = h.filter((a) => a.entita === 'KONCERT').map((a) => a.novy_stav);
    expect(koncert).toEqual(['POPTAVKA', 'PROVERENO', 'PROVERENO', 'PROVERENO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'SJEDNANO']);
    const dohoda = h.filter((a) => a.entita === 'DOHODA').map((a) => a.novy_stav);
    expect(dohoda).toEqual(['NAVRH', 'KE_SCHVALENI', 'SCHVALENA', 'ODESLANA', 'PODEPSANA']);
    expect(h.find((a) => a.novy_stav === 'SCHVALENA')?.uzivatel_id).toBe('usr_majitel');
    expect(h.find((a) => a.novy_stav === 'PODEPSANA')?.uzivatel_id).toBe('KAPELA');
    expect(h.every((a) => a.cas === k.state.ted)).toBe(true);
  });

  it('NFR-04: audit je append-only – posun času jen přidává záznamy, původní se nemění', () => {
    const k = sjednany(startStav(), '2027-03-20');
    const s = posun(k.state, '2027-03-19', '12:00');
    expect(s.audit.slice(0, k.state.audit.length)).toEqual(k.state.audit);
    const casovac = s.audit.slice(k.state.audit.length);
    expect(casovac.length).toBeGreaterThan(0);
    expect(casovac.every((a) => a.uzivatel_id === undefined)).toBe(true);
  });
});

describe('NFR-10 jednorázové odkazy', () => {
  it('NFR-10: token má min. 32 znaků, je URL-safe a náhodný', () => {
    const t = novyToken();
    expect(t.length).toBe(DELKA_TOKENU);
    expect(t.length).toBeGreaterThanOrEqual(32);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(new Set(Array.from({ length: 200 }, novyToken)).size).toBe(200);
  });

  it('NFR-10: token dohody je jednorázový a po datu koncertu neplatí', () => {
    const o = odeslany(startStav(), '2027-03-20');
    const poDatu = posun(o.state, '2027-03-21', '00:00');
    const r = potvrditDohodu(poDatu, o.token);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kod).toBe('VYPRSEL');
    // v poslední den ještě platí
    expect(potvrditDohodu(posun(o.state, '2027-03-20', '23:59'), o.token).ok).toBe(true);
  });
});

describe('NFR-05 čas v pásmu Europe/Prague', () => {
  it('NFR-05: převod místního času na okamžik respektuje zimní i letní čas', () => {
    expect(prahaNaInstant('2027-03-08', '10:00')).toBe('2027-03-08T09:00:00.000Z');
    expect(prahaNaInstant('2027-07-01', '10:00')).toBe('2027-07-01T08:00:00.000Z');
    expect(prahaNaInstant('2027-03-28', '09:00')).toBe('2027-03-28T07:00:00.000Z'); // den přechodu na letní čas
    expect(prahaDatum('2027-03-17T23:30:00.000Z')).toBe('2027-03-18');
    expect(prahaCas('2027-03-17T23:30:00.000Z')).toBe('00:30');
  });

  it('kap. 13: formát „4 000 Kč“, „20. 3. 2027“, „09:00“', () => {
    expect(formatKc(4000).replace(/\s/g, ' ')).toBe('4 000 Kč');
    expect(formatDatum('2027-03-20')).toBe('20. 3. 2027');
    expect(formatDatumCas(prahaNaInstant('2027-03-20', '09:00'))).toBe('20. 3. 2027 09:00');
  });
});
