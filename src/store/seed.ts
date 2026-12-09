/**
 * Demo data (CLAUDE.md kap. 8.11). Vznikají přehráním procesu přes doménové funkce a simulovaný čas,
 * takže jsou konzistentní s pravidly (stavy, audit, odeslané zprávy, milníky).
 * Výchozí simulovaný čas: pondělí 8. 3. 2027 10:00. Všechna jména a adresy jsou fiktivní.
 */
import { prahaNaInstant } from '../domain/cas';
import { nastavitCas, VYCHOZI_CAS } from '../domain/clock';
import { potvrditDohodu, predatDohoduKeSchvaleni, sablonaDohody, schvalitDohodu, type VstupDohody } from '../domain/dohoda';
import {
  nabidnoutTerminy,
  nastavitNahradni,
  proveritKapelu,
  ukoncitKoncert,
  vybratTermin,
  zalozitPoptavku,
  type VstupPoptavky,
} from '../domain/koncert';
import { potvrditMilnik } from '../domain/milniky';
import { oznacitPrichod, vytvoritRezervaci, zrusitRezervaci } from '../domain/rezervace';
import { aktorRole, prazdnyStav } from '../domain/stav';
import type { Stav, Vysledek } from '../domain/types';

/** Koncert (c) – ukončený včera, připravený na vyúčtování. */
export const DATUM_UKONCENEHO = '2027-03-07';
/** Koncert (b) – sjednaný, 10 dní od výchozího času. */
export const DATUM_SJEDNANEHO = '2027-03-18';

function krok<D>(r: Vysledek<D>, popis: string): { state: Stav; data: D } {
  if (!r.ok) throw new Error(`Seed: krok „${popis}“ selhal: ${r.chyba}`);
  return r;
}

const DOHODA: VstupDohody = {
  ...sablonaDohody(),
  cas_prijezdu: '17:30',
  cas_zacatku: '19:00',
  cas_konce: '22:00',
  honorar_procento: 80,
  storno_podminky:
    'Nepotvrdí-li kapela účast v milníku T-7 nebo příjezd v T-1 a koncert se zruší, uhradí kapela pizzerii storno.',
  storno_castka: 2000,
};

const HOSTE: [string, number, 'ONLINE' | 'TELEFON'][] = [
  ['Jana Dvořáková', 2, 'ONLINE'],
  ['Martin Černý', 4, 'ONLINE'],
  ['Šárka Žižková', 3, 'TELEFON'],
  ['Tomáš Procházka', 2, 'ONLINE'],
  ['Kateřina Veselá', 5, 'ONLINE'],
  ['Jiří Horák', 2, 'TELEFON'],
  ['Lenka Marková', 3, 'ONLINE'],
  ['Pavel Kučera', 4, 'ONLINE'],
  ['Alena Pokorná', 2, 'ONLINE'],
  ['Ondřej Beneš', 3, 'ONLINE'],
  ['Michaela Fialová', 2, 'TELEFON'],
  ['David Sedláček', 4, 'ONLINE'],
  ['Petra Doležalová', 2, 'ONLINE'],
  ['Radek Zeman', 2, 'ONLINE'],
];

function bezDiakritiky(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function vytvoritDemoData(): Stav {
  const koord = aktorRole(prazdnyStav(''), 'KOORDINATOR');
  const majitel = aktorRole(prazdnyStav(''), 'MAJITEL');
  const obsluha = aktorRole(prazdnyStav(''), 'OBSLUHA');
  let s = prazdnyStav(prahaNaInstant('2027-02-01', '10:00'));
  const naCas = (datum: string, cas: string) => {
    s = krok(nastavitCas(s, prahaNaInstant(datum, cas)), `čas ${datum} ${cas}`).state;
  };

  function sjednat(v: VstupPoptavky, terminy: string[], vybrany: string, dny: [string, string, string]): string {
    const p = krok(zalozitPoptavku(s, koord, v), 'poptávka');
    const id = p.data.koncertId;
    s = krok(proveritKapelu(p.state, koord, id, { zanr: true, reference: true, honorar: true, vysledek: 'VYHOVUJE' }), 'prověření').state;
    const n = krok(nabidnoutTerminy(s, koord, id, terminy), 'nabídka termínů');
    s = n.state;
    naCas(dny[0], '09:00');
    s = krok(vybratTermin(s, n.data.token, vybrany), 'výběr termínu').state;
    s = krok(predatDohoduKeSchvaleni(s, koord, id, DOHODA), 'předání dohody').state;
    naCas(dny[1], '14:00');
    const sch = krok(schvalitDohodu(s, majitel, id), 'schválení dohody');
    s = sch.state;
    naCas(dny[2], '10:00');
    s = krok(potvrditDohodu(s, sch.data.token), 'podpis dohody').state;
    return id;
  }

  let hostIndex = 0;
  function rezervovat(koncertId: string, pocet: number): void {
    for (let i = 0; i < pocet; i++) {
      const [jmeno, osob, kanal] = HOSTE[hostIndex % HOSTE.length];
      const cislo = Math.floor(hostIndex / HOSTE.length);
      hostIndex++;
      const r = vytvoritRezervaci(s, kanal === 'ONLINE' ? { typ: 'HOST' } : obsluha, koncertId, {
        jmeno,
        telefon: `+420 7${String(10000000 + hostIndex * 7919).slice(0, 8)}`,
        email: `${bezDiakritiky(jmeno).replace(' ', '.')}${cislo || ''}@example.com`,
        pocet_osob: osob,
        souhlas_gdpr: true,
      });
      s = krok(r, `rezervace ${jmeno}`).state;
    }
  }

  // (c) Mozzarella Jazz Trio – koncert 7. 3. 2027, náhradní kapela
  const c = sjednat(
    {
      nazev: 'Mozzarella Jazz Trio',
      kontaktni_osoba: 'Karel Bárta',
      email: 'mozzarella.trio@kapela.example',
      telefon: '+420 731 222 333',
      zanr: 'jazz',
      odkaz_ukazky: 'https://example.com/mozzarella-trio',
      reference: 'Kavárna U Mostu, Jazzové léto 2026',
      pozadovany_termin_poznamka: 'začátek března, víkend',
    },
    ['2027-03-07', '2027-03-14'],
    '2027-03-07',
    ['2027-02-02', '2027-02-02', '2027-02-03'],
  );
  s = krok(nastavitNahradni(s, koord, s.koncerty.find((k) => k.id === c)!.kapela_id, true), 'náhradní kapela').state;
  naCas('2027-02-05', '18:20');
  rezervovat(c, 6);

  // (b) The Pepperonis – koncert 18. 3. 2027
  naCas('2027-02-10', '10:00');
  const b = sjednat(
    {
      nazev: 'The Pepperonis',
      kontaktni_osoba: 'Lukáš Malý',
      email: 'pepperonis@kapela.example',
      telefon: '+420 602 444 555',
      zanr: 'swing / rock’n’roll',
      odkaz_ukazky: 'https://example.com/pepperonis',
      reference: 'Restaurace Na Rohu (3 koncerty)',
      pozadovany_termin_poznamka: 'polovina března',
    },
    ['2027-03-18', '2027-03-25'],
    '2027-03-18',
    ['2027-02-11', '2027-02-12', '2027-02-13'],
  );

  // nevyhovující kapela
  naCas('2027-02-15', '11:00');
  const g = krok(
    zalozitPoptavku(s, koord, {
      nazev: 'Hlučná Garáž',
      email: 'hlucna.garaz@kapela.example',
      zanr: 'hardcore punk',
      pozadovany_termin_poznamka: 'kdykoli v březnu',
    }),
    'poptávka Hlučná Garáž',
  );
  s = krok(
    proveritKapelu(g.state, koord, g.data.koncertId, {
      zanr: false,
      reference: false,
      honorar: true,
      poznamka: 'Žánr neodpovídá rodinnému podniku, chybí reference.',
      vysledek: 'NEVYHOVUJE',
    }),
    'prověření Hlučná Garáž',
  ).state;

  naCas('2027-02-16', '20:00');
  rezervovat(b, 5);
  rezervovat(c, 4);
  // host zruší rezervaci
  const zrusena = s.rezervace.filter((r) => r.koncert_id === c).at(-1)!;
  naCas('2027-02-20', '09:15');
  s = krok(zrusitRezervaci(s, zrusena.token_zruseni), 'zrušení rezervace hostem').state;

  // T-7 koncertu (c) = 28. 2. 09:00 → kapela potvrdí
  naCas('2027-02-28', '11:00');
  const t7c = s.milniky.find((m) => m.koncert_id === c && m.typ === 'T7')!;
  s = krok(potvrditMilnik(s, t7c.token), 'T-7 (c)').state;
  naCas('2027-03-02', '19:00');
  rezervovat(b, 4);
  rezervovat(c, 2);
  // uzávěrka (c) 5. 3. 00:00, T-1 (c) 6. 3. 09:00 → potvrzeno
  naCas('2027-03-06', '09:40');
  const t1c = s.milniky.find((m) => m.koncert_id === c && m.typ === 'T1')!;
  s = krok(potvrditMilnik(s, t1c.token), 'T-1 (c)').state;
  naCas('2027-03-06', '12:30');
  rezervovat(b, 5);

  // den koncertu (c): odbavení a ukončení
  naCas('2027-03-07', '18:45');
  const platneC = s.rezervace.filter((r) => r.koncert_id === c && r.stav === 'POTVRZENA');
  platneC.slice(0, platneC.length - 1).forEach((r) => {
    s = krok(oznacitPrichod(s, obsluha, r.id, true), 'odbavení').state;
  });
  naCas('2027-03-07', '22:00');
  s = krok(ukoncitKoncert(s, koord, c), 'ukončení koncertu').state;

  // (a) nová poptávka
  naCas('2027-03-08', '09:30');
  s = krok(
    zalozitPoptavku(s, koord, {
      nazev: 'Sýrová Pětka',
      kontaktni_osoba: 'Marie Králová',
      email: 'syrova.petka@kapela.example',
      telefon: '+420 608 777 888',
      zanr: 'folk / bluegrass',
      odkaz_ukazky: 'https://example.com/syrova-petka',
      reference: 'Pivovar Pod Lípou',
      pozadovany_termin_poznamka: 'duben, pátek',
    }),
    'poptávka Sýrová Pětka',
  ).state;

  naCas('2027-03-08', '10:00');
  if (s.ted !== VYCHOZI_CAS) throw new Error('Seed: nesouhlasí výchozí čas');
  return s;
}
