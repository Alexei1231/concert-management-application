import { Link } from 'react-router-dom';
import { formatDatum, formatKc } from '../domain/format';
import { smi } from '../domain/opravneni';
import { aktualniDohoda } from '../domain/pomocne';
import { jeVyuctovaniZpozdene, vyuctovaniKoncertu } from '../domain/vyuctovani';
import { PristupOdepren, Stitek } from '../components/spolecne';
import { useStore } from '../store/store';

/** FR-05, UC-S1 – dohody čekající na „Schválit dohodu s kapelou“. */
export function KeSchvaleni() {
  const { stav, role } = useStore();
  if (!smi(role, 'CIST_DOHODU')) return <PristupOdepren />;
  const seznam = stav.koncerty.filter((k) => aktualniDohoda(stav, k.id)?.stav === 'KE_SCHVALENI');
  return (
    <div className="panel">
      <h1>Ke schválení</h1>
      {!seznam.length && <p className="napoveda">Žádná dohoda nečeká na schválení.</p>}
      <ul>
        {seznam.map((k) => {
          const d = aktualniDohoda(stav, k.id)!;
          return (
            <li key={k.id}>
              <Link to={`/koncerty/${k.id}`}>
                {stav.kapely.find((x) => x.id === d.kapela_id)?.nazev} – {formatDatum(k.datum)}
              </Link>{' '}
              (verze {d.verze}, honorář {d.honorar_procento} %)
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** FR-13, UC03 – vyúčtování čekající na „Zkontrolovat vyúčtování“. */
export function KeKontrole() {
  const { stav, role } = useStore();
  if (!smi(role, 'CIST_VYUCTOVANI')) return <PristupOdepren />;
  const seznam = stav.koncerty.filter((k) => vyuctovaniKoncertu(stav, k.id)?.stav === 'KE_KONTROLE');
  return (
    <div className="panel">
      <h1>Ke kontrole</h1>
      {!seznam.length && <p className="napoveda">Žádné vyúčtování nečeká na kontrolu.</p>}
      <ul>
        {seznam.map((k) => (
          <li key={k.id}>
            <Link to={`/koncerty/${k.id}`}>
              {stav.kapely.find((x) => x.id === k.kapela_id)?.nazev} – {formatDatum(k.datum)}
            </Link>{' '}
            (výsledek {formatKc(vyuctovaniKoncertu(stav, k.id)!.vysledek)}) {jeVyuctovaniZpozdene(stav, k) && <Stitek stav="zpozdene">Zpožděné</Stitek>}
          </li>
        ))}
      </ul>
    </div>
  );
}
