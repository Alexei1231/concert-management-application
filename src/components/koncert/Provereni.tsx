import { useState } from 'react';
import { navrhnoutVysledek, proveritKapelu } from '../../domain/koncert';
import { POPISEK_PROVERENI } from '../../domain/popisky';
import type { Aktor, Kapela, Koncert } from '../../domain/types';
import { store } from '../../store/store';
import { Hlaska } from '../spolecne';

const KRITERIA = [
  ['zanr', 'Ukázky odpovídají žánru podniku'],
  ['reference', 'Alespoň 1 reference'],
  ['honorar', 'Honorář v limitu podniku'],
] as const;

type Hodnoty = { zanr: boolean | null; reference: boolean | null; honorar: boolean | null };

/** FR-02, UC01 – User Task „Prověřit kapelu podle kritérií“. */
export function Provereni({ koncert, kapela, kdo, smiUpravit }: { koncert: Koncert; kapela: Kapela; kdo: Aktor; smiUpravit: boolean }) {
  const [h, setH] = useState<Hodnoty>({ zanr: null, reference: null, honorar: null });
  const [poznamka, setPoznamka] = useState('');
  const [vysledek, setVysledek] = useState<'VYHOVUJE' | 'NEVYHOVUJE' | null>(null);
  const [chyba, setChyba] = useState('');
  const [chybnaPole, setChybnaPole] = useState<string[]>([]);

  if (koncert.stav !== 'POPTAVKA' || !smiUpravit) {
    return (
      <section className="panel">
        <h2>Prověřit kapelu podle kritérií</h2>
        <p>
          Výsledek: <strong>{POPISEK_PROVERENI[kapela.vysledek_provereni]}</strong>
        </p>
        {kapela.kriteria && (
          <ul>
            {KRITERIA.map(([k, t]) => (
              <li key={k}>
                {t}: {kapela.kriteria![k] ? 'Ano' : 'Ne'}
              </li>
            ))}
            {kapela.kriteria.poznamka && <li>Poznámka: {kapela.kriteria.poznamka}</li>}
          </ul>
        )}
      </section>
    );
  }

  function zmenit(k: keyof Hodnoty, v: boolean) {
    const nove = { ...h, [k]: v };
    setH(nove);
    setVysledek(navrhnoutVysledek(nove)); // předvyplnění; koordinátor může změnit
  }

  const vseVyplneno = h.zanr !== null && h.reference !== null && h.honorar !== null;

  function ulozit() {
    const r = store.provest((s) => proveritKapelu(s, kdo, koncert.id, { ...h, poznamka, vysledek }));
    if (!r.ok) {
      setChyba(r.chyba);
      setChybnaPole(r.pole ?? []);
    }
  }

  return (
    <section className="panel zvyrazneny">
      <h2>Prověřit kapelu podle kritérií</h2>
      <div className="tabulka">
        <table>
          <tbody>
            {KRITERIA.map(([k, t]) => (
              <tr key={k} className={chybnaPole.includes(k) ? 'chybne' : undefined}>
                <td>{t}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <label className="radek" style={{ display: 'inline-flex', margin: '0 1rem 0 0' }}>
                    <input type="radio" name={`krit-${k}`} checked={h[k] === true} onChange={() => zmenit(k, true)} /> Ano
                  </label>
                  <label className="radek" style={{ display: 'inline-flex', margin: 0 }}>
                    <input type="radio" name={`krit-${k}`} checked={h[k] === false} onChange={() => zmenit(k, false)} /> Ne
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label htmlFor="prov-poznamka">Poznámka (volitelná)</label>
      <textarea id="prov-poznamka" value={poznamka} onChange={(e) => setPoznamka(e.target.value)} />
      <label>Výsledek</label>
      <label className="radek">
        <input type="radio" name="vysledek" checked={vysledek === 'VYHOVUJE'} onChange={() => setVysledek('VYHOVUJE')} /> Vyhovuje
      </label>
      <label className="radek">
        <input type="radio" name="vysledek" checked={vysledek === 'NEVYHOVUJE'} onChange={() => setVysledek('NEVYHOVUJE')} /> Nevyhovuje
        (kapele se odešle odmítací e-mail – „Odmítnout kapelu“)
      </label>
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <div className="akce">
        <button type="button" onClick={ulozit} disabled={!vseVyplneno || !vysledek}>
          Uložit výsledek prověření
        </button>
      </div>
      {!vseVyplneno && <p className="napoveda">Výsledek nelze uložit, dokud nejsou vyplněna všechna kritéria.</p>}
    </section>
  );
}
