import { formatDatumCas } from '../domain/format';
import type { AuditZaznam, Stav } from '../domain/types';

/** NFR-04: auditní stopa (čas, uživatel, změna stavu). */
export function Historie({ zaznamy, stav }: { zaznamy: AuditZaznam[]; stav: Stav }) {
  const kdo = (id?: string) => {
    if (!id) return 'systém (časovač)';
    if (id === 'KAPELA') return 'kapela (odkaz)';
    if (id === 'HOST') return 'host (online)';
    return stav.uzivatele.find((u) => u.id === id)?.jmeno ?? id;
  };
  if (!zaznamy.length) return <p className="napoveda">Žádné záznamy.</p>;
  return (
    <div className="tabulka">
      <table>
        <thead>
          <tr>
            <th>Čas</th>
            <th>Entita</th>
            <th>Změna</th>
            <th>Kdo</th>
            <th>Poznámka</th>
          </tr>
        </thead>
        <tbody>
          {[...zaznamy].reverse().map((a) => (
            <tr key={a.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{formatDatumCas(a.cas)}</td>
              <td>{a.entita}</td>
              <td>
                {a.puvodni_stav ? `${a.puvodni_stav} → ` : ''}
                {a.novy_stav}
              </td>
              <td>{kdo(a.uzivatel_id)}</td>
              <td>{a.poznamka}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
