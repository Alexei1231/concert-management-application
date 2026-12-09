import { Link } from 'react-router-dom';
import { formatDatumCas } from '../../domain/format';
import { POPISEK_STAVU_REZERVACE } from '../../domain/popisky';
import { jsouRezervaceUzavreny, obsazenoMist, okamzikUzaverky } from '../../domain/rezervace';
import type { Koncert } from '../../domain/types';
import { useStore } from '../../store/store';
import { Stitek } from '../spolecne';

/** FR-09, FR-10 – rezervace koncertu (Rezervační databáze) a odkaz na veřejnou stránku. */
export function RezervacePanel({ koncert }: { koncert: Koncert }) {
  const { stav } = useStore();
  if (!koncert.datum || !['SJEDNANO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'ZRUSENO', 'UKONCENO', 'VYUCTOVANO'].includes(koncert.stav)) return null;
  const rezervace = stav.rezervace.filter((r) => r.koncert_id === koncert.id);
  if (!rezervace.length && koncert.stav !== 'SJEDNANO') return null;
  const verejnyOdkaz = `${window.location.origin}${window.location.pathname}#/koncert/${koncert.id}`;
  return (
    <section className="panel">
      <h2>Online rezervace</h2>
      <p>
        Obsazeno <strong>{obsazenoMist(stav, koncert.id)}</strong> z {koncert.kapacita} míst · uzávěrka {formatDatumCas(okamzikUzaverky(koncert.datum))}{' '}
        {jsouRezervaceUzavreny(stav, koncert) && <Stitek stav="CEKA">Rezervace uzavřeny</Stitek>}
      </p>
      <p>
        Veřejná stránka koncertu s rezervací: <Link to={`/koncert/${koncert.id}`}>otevřít</Link>{' '}
        <button type="button" className="druhotne" onClick={() => navigator.clipboard?.writeText(verejnyOdkaz)}>
          Kopírovat odkaz
        </button>
        {koncert.rezervace_uzavreny && (
          <>
            {' · '}
            <Link to={`/seznam-hostu/${koncert.id}`}>Seznam hostů</Link>
          </>
        )}
      </p>
      <details>
        <summary>Rezervace ({rezervace.length})</summary>
        <div className="tabulka">
          <table>
            <thead>
              <tr>
                <th>Kód</th>
                <th>Jméno</th>
                <th className="cislo">Osob</th>
                <th>Kanál</th>
                <th>Stav</th>
                <th>Vytvořeno</th>
              </tr>
            </thead>
            <tbody>
              {rezervace.map((r) => (
                <tr key={r.id}>
                  <td>{r.kod}</td>
                  <td>{r.jmeno}</td>
                  <td className="cislo">{r.pocet_osob}</td>
                  <td>{r.kanal === 'ONLINE' ? 'online' : 'telefon'}</td>
                  <td>
                    <Stitek stav={r.stav}>{POPISEK_STAVU_REZERVACE[r.stav]}</Stitek> {r.prisel && '✔ přišel'}
                  </td>
                  <td>{formatDatumCas(r.vytvoreno_kdy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
