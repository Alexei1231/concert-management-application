import { Link } from 'react-router-dom';
import { denVTydnu, prahaDatum } from '../domain/cas';
import { formatDatum, nazevDne } from '../domain/format';
import { obsazeneTerminy } from '../domain/koncert';
import { smi } from '../domain/opravneni';
import { POPISEK_STAVU_KONCERTU } from '../domain/popisky';
import { PristupOdepren, Stitek } from '../components/spolecne';
import { useStore } from '../store/store';

/** FR-03, AC-02 – datové úložiště TO-BE „Sdílený kalendář akcí“: obsazené termíny. */
export function Kalendar() {
  const { stav, role } = useStore();
  if (!smi(role, 'CIST_SJEDNANI')) return <PristupOdepren />;
  const dnes = prahaDatum(stav.ted);
  const obsazene = [...obsazeneTerminy(stav).entries()].sort(([a], [b]) => a.localeCompare(b));
  const nabidnute = stav.koncerty.filter((k) => k.stav === 'PROVERENO' && !k.datum && k.nabidnute_terminy.length);
  return (
    <div className="panel">
      <h1>Kalendář termínů</h1>
      <p className="napoveda">Termín je obsazený od okamžiku, kdy ho kapela vybere. Obsazený termín nelze nabídnout jiné kapele.</p>
      <h2>Obsazené termíny</h2>
      <div className="tabulka">
        <table>
          <thead>
            <tr>
              <th>Datum</th>
              <th>Kapela</th>
              <th>Stav koncertu</th>
            </tr>
          </thead>
          <tbody>
            {obsazene.map(([datum, k]) => (
              <tr key={datum} style={datum < dnes ? { opacity: 0.55 } : undefined}>
                <td>
                  {nazevDne(denVTydnu(datum))} {formatDatum(datum)}
                </td>
                <td>
                  <Link to={`/koncerty/${k.id}`}>{stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}</Link>
                </td>
                <td>
                  <Stitek stav={k.stav}>{POPISEK_STAVU_KONCERTU[k.stav]}</Stitek>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nabidnute.length > 0 && (
        <>
          <h2 style={{ marginTop: '1rem' }}>Nabídnuto, zatím nevybráno</h2>
          <ul>
            {nabidnute.map((k) => (
              <li key={k.id}>
                {stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}: {k.nabidnute_terminy.map(formatDatum).join(', ')}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
