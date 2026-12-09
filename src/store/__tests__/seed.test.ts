/** Kap. 8.11 – demo data vznikají přes doménové funkce (zároveň integrační test happy path TS-01 do ukončení). */
import { describe, expect, it } from 'vitest';
import { VYCHOZI_CAS } from '../../domain/clock';
import { obsazenoMist } from '../../domain/rezervace';
import { vytvoritDemoData } from '../seed';

describe('seed data', () => {
  const s = vytvoritDemoData();
  const podle = (nazev: string) => {
    const kapela = s.kapely.find((k) => k.nazev === nazev)!;
    return s.koncerty.find((k) => k.kapela_id === kapela.id)!;
  };

  it('kap. 8.11: výchozí čas 8. 3. 2027 10:00 a koncerty ve stavech POPTAVKA, SJEDNANO, UKONCENO', () => {
    expect(s.ted).toBe(VYCHOZI_CAS);
    expect(podle('Sýrová Pětka').stav).toBe('POPTAVKA');
    expect(podle('The Pepperonis')).toMatchObject({ stav: 'SJEDNANO', datum: '2027-03-18' });
    expect(podle('Mozzarella Jazz Trio')).toMatchObject({ stav: 'UKONCENO', datum: '2027-03-07' });
    expect(podle('Hlučná Garáž').stav).toBe('NESJEDNANO');
  });

  it('kap. 8.11: kapely – 1 nová, 2 vyhovující (1 náhradní), 1 nevyhovující', () => {
    expect(s.kapely.map((k) => [k.nazev, k.vysledek_provereni, k.nahradni])).toEqual([
      ['Mozzarella Jazz Trio', 'VYHOVUJE', true],
      ['The Pepperonis', 'VYHOVUJE', false],
      ['Hlučná Garáž', 'NEVYHOVUJE', false],
      ['Sýrová Pětka', 'NEPROVERENA', false],
    ]);
  });

  it('kap. 8.11: sjednaný koncert má kolem 40 osob v rezervacích', () => {
    const n = obsazenoMist(s, podle('The Pepperonis').id);
    expect(n).toBeGreaterThanOrEqual(35);
    expect(n).toBeLessThanOrEqual(45);
  });
});
