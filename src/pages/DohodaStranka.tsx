import { Link, useParams } from 'react-router-dom';
import { zobrazitDohodu } from '../domain/dohoda';
import { DohodaDetail } from '../components/koncert/Dohoda';
import { PristupOdepren } from '../components/spolecne';
import { useStore } from '../store/store';

/** NFR-02, AC-19 – zobrazení dohody; role bez oprávnění (Kuchyně, Obsluha) vidí „Přístup odepřen“. */
export function DohodaStranka() {
  const { id = '' } = useParams();
  const { stav, kdo } = useStore();
  const r = zobrazitDohodu(stav, kdo, id);
  if (!r.ok) return <PristupOdepren />;
  const k = stav.koncerty.find((x) => x.id === id);
  if (!k || !r.data) return <div className="panel">Dohoda nebyla nalezena.</div>;
  return (
    <div className="panel">
      <h1>Dohoda s kapelou</h1>
      <DohodaDetail dohoda={r.data} koncert={k} stav={stav} />
      <p>
        <Link to={`/koncerty/${id}`}>Detail koncertu</Link>
      </p>
    </div>
  );
}
