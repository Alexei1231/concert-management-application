import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDatum } from '../domain/format';
import { smi } from '../domain/opravneni';
import { POPISEK_STAVU_KONCERTU } from '../domain/popisky';
import { vyzadujeAkci } from '../domain/prehled';
import { obsazenoMist } from '../domain/rezervace';
import type { StavKoncertu } from '../domain/types';
import { jeVyuctovaniZpozdene } from '../domain/vyuctovani';
import { PristupOdepren, Stitek } from '../components/spolecne';
import { useStore } from '../store/store';

/** Kap. 8.10 – Přehled koncertů (Koordinátor; Majitel čtení) s filtrem a štítky „Vyžaduje akci“, „Zpožděné“. */
export function Prehled() {
  const { stav, role } = useStore();
  const [filtr, setFiltr] = useState<StavKoncertu | 'VSE' | 'AKCE'>('VSE');
  if (!smi(role, 'CIST_SJEDNANI')) return <PristupOdepren />;

  const radky = [...stav.koncerty]
    .map((k) => ({ k, akce: vyzadujeAkci(stav, k, role), zpozdene: jeVyuctovaniZpozdene(stav, k) }))
    .filter(({ k, akce }) => filtr === 'VSE' || (filtr === 'AKCE' ? !!akce : k.stav === filtr))
    .sort((a, b) => (a.k.datum ?? '9999') .localeCompare(b.k.datum ?? '9999') || a.k.vytvoreno_kdy.localeCompare(b.k.vytvoreno_kdy));

  return (
    <div className="panel">
      <h1>Přehled koncertů</h1>
      <label htmlFor="filtr">Filtr podle stavu</label>
      <select id="filtr" value={filtr} onChange={(e) => setFiltr(e.target.value as typeof filtr)} style={{ maxWidth: 320 }}>
        <option value="VSE">Všechny</option>
        <option value="AKCE">Vyžaduje akci</option>
        {(Object.keys(POPISEK_STAVU_KONCERTU) as StavKoncertu[]).map((s) => (
          <option key={s} value={s}>
            {POPISEK_STAVU_KONCERTU[s]}
          </option>
        ))}
      </select>
      <div className="tabulka" style={{ marginTop: '1rem' }}>
        <table>
          <thead>
            <tr>
              <th>Datum</th>
              <th>Kapela</th>
              <th>Stav</th>
              <th className="cislo">Rezervováno</th>
              <th>Úkol</th>
            </tr>
          </thead>
          <tbody>
            {radky.map(({ k, akce, zpozdene }) => (
              <tr key={k.id}>
                <td>{k.datum ? formatDatum(k.datum) : <span className="napoveda">termín nevybrán</span>}</td>
                <td>
                  <Link to={`/koncerty/${k.id}`}>{stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}</Link>
                </td>
                <td>
                  <Stitek stav={k.stav}>{POPISEK_STAVU_KONCERTU[k.stav]}</Stitek>
                </td>
                <td className="cislo">{k.datum ? `${obsazenoMist(stav, k.id)} / ${k.kapacita}` : '–'}</td>
                <td>
                  {akce && <Stitek stav="akce">Vyžaduje akci: {akce}</Stitek>} {zpozdene && <Stitek stav="zpozdene">Zpožděné</Stitek>}
                </td>
              </tr>
            ))}
            {!radky.length && (
              <tr>
                <td colSpan={5} className="napoveda">
                  Žádné koncerty.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
