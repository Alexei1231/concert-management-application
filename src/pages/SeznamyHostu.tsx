import { Link, useParams } from 'react-router-dom';
import { prahaDatum } from '../domain/cas';
import { formatDatum, formatDatumCas } from '../domain/format';
import { smi } from '../domain/opravneni';
import { obsazenoMist, seznamHostu } from '../domain/rezervace';
import { PristupOdepren } from '../components/spolecne';
import { useStore } from '../store/store';

/** FR-10 – seznamy hostů nadcházejících koncertů (Kuchyně, Obsluha, Koordinátor, Majitel). */
export function SeznamyHostu() {
  const { stav, role } = useStore();
  if (!smi(role, 'CIST_SEZNAM_HOSTU')) return <PristupOdepren />;
  const dnes = prahaDatum(stav.ted);
  const koncerty = stav.koncerty
    .filter((k) => k.datum && k.datum >= dnes && ['SJEDNANO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'UKONCENO'].includes(k.stav))
    .sort((a, b) => a.datum!.localeCompare(b.datum!));
  return (
    <div className="panel">
      <h1>Seznamy hostů</h1>
      <p className="napoveda">Seznam hostů vzniká automaticky při uzávěrce rezervací (T-2, 00:00). Kuchyně podle něj nakupuje suroviny.</p>
      <div className="tabulka">
        <table>
          <thead>
            <tr>
              <th>Koncert</th>
              <th>Kapela</th>
              <th className="cislo">Počet osob</th>
              <th>Seznam hostů</th>
            </tr>
          </thead>
          <tbody>
            {koncerty.map((k) => {
              const sz = stav.seznamy_hostu.find((x) => x.koncert_id === k.id);
              return (
                <tr key={k.id}>
                  <td>{formatDatum(k.datum)}</td>
                  <td>{stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}</td>
                  <td className="cislo">
                    <strong>{sz ? sz.soucet_osob : obsazenoMist(stav, k.id)}</strong>
                    {!sz && <span className="napoveda"> (průběžně)</span>}
                  </td>
                  <td>{sz ? <Link to={`/seznam-hostu/${k.id}`}>otevřít</Link> : <span className="napoveda">vznikne při uzávěrce</span>}</td>
                </tr>
              );
            })}
            {!koncerty.length && (
              <tr>
                <td colSpan={4} className="napoveda">
                  Žádné nadcházející koncerty.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** FR-10 – datový objekt „Seznam hostů (počet osob, kontakty)“, tisková stránka. */
export function SeznamHostu() {
  const { id } = useParams();
  const { stav, kdo } = useStore();
  const r = seznamHostu(stav, kdo, id ?? '');
  if (!r.ok) return <PristupOdepren />;
  const k = stav.koncerty.find((x) => x.id === id);
  if (!k) return <div className="panel">Koncert nebyl nalezen.</div>;
  const { seznam, hoste } = r.data;
  return (
    <div className="panel">
      <h1>
        Seznam hostů – {stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}, {formatDatum(k.datum)}
      </h1>
      {seznam ? (
        <p>
          Vytvořeno při uzávěrce {formatDatumCas(seznam.vytvoreno_kdy)}: <strong>{seznam.soucet_osob} osob</strong> ({seznam.pocet_rezervaci} rezervací)
        </p>
      ) : (
        <p className="napoveda">Rezervace ještě nejsou uzavřené – seznam je průběžný.</p>
      )}
      <div className="tabulka">
        <table>
          <thead>
            <tr>
              <th>Jméno</th>
              <th className="cislo">Osob</th>
              <th>Telefon</th>
              <th>Kód</th>
              <th>Přišel</th>
            </tr>
          </thead>
          <tbody>
            {hoste.map((h) => (
              <tr key={h.id}>
                <td>{h.jmeno}</td>
                <td className="cislo">{h.pocet_osob}</td>
                <td>{h.telefon}</td>
                <td>{h.kod}</td>
                <td>{h.prisel ? '✔' : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Celkem</th>
              <th className="cislo">{hoste.reduce((s, h) => s + h.pocet_osob, 0)}</th>
              <th colSpan={3}></th>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="akce netisknout">
        <button type="button" onClick={() => window.print()}>
          Vytisknout
        </button>
      </div>
    </div>
  );
}
