import { nastavitNahradni } from '../domain/koncert';
import { smi } from '../domain/opravneni';
import { POPISEK_PROVERENI } from '../domain/popisky';
import { PristupOdepren, Stitek } from '../components/spolecne';
import { store, useStore } from '../store/store';

/** Kap. 8.10 – Kapely včetně příznaku náhradní (vstup pro „Zajistit náhradní kapelu“, FR-07). */
export function Kapely() {
  const { stav, role, kdo } = useStore();
  if (!smi(role, 'SPRAVA_KAPEL')) return <PristupOdepren />;
  return (
    <div className="panel">
      <h1>Kapely</h1>
      <p className="napoveda">Náhradní kapelu lze nabídnout po výpadku v T-7, pokud je prověřená s výsledkem Vyhovuje a má příznak náhradní.</p>
      <div className="tabulka">
        <table>
          <thead>
            <tr>
              <th>Název</th>
              <th>Žánr</th>
              <th>Kontakt</th>
              <th>Prověření</th>
              <th>Náhradní</th>
            </tr>
          </thead>
          <tbody>
            {stav.kapely.map((k) => (
              <tr key={k.id}>
                <td>{k.nazev}</td>
                <td>{k.zanr ?? '–'}</td>
                <td>
                  {k.email}
                  {k.telefon && <br />}
                  {k.telefon}
                </td>
                <td>
                  <Stitek stav={k.vysledek_provereni === 'VYHOVUJE' ? 'SJEDNANO' : k.vysledek_provereni === 'NEVYHOVUJE' ? 'ZRUSENO' : ''}>
                    {POPISEK_PROVERENI[k.vysledek_provereni]}
                  </Stitek>
                </td>
                <td>
                  <label className="radek" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={k.nahradni}
                      disabled={k.vysledek_provereni !== 'VYHOVUJE'}
                      onChange={(e) => store.provest((s) => nastavitNahradni(s, kdo, k.id, e.target.checked))}
                    />
                    náhradní
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
