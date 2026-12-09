import { Link } from 'react-router-dom';
import { formatDatumCas } from '../domain/format';
import { POPISEK_TYPU_NOTIFIKACE } from '../domain/popisky';
import type { Notifikace } from '../domain/types';

/** IF-01 (Z-02): simulované odeslané e-maily; odkazy pro kapelu a hosty jsou klikací. */
export function SeznamZprav({ zpravy, prazdne = 'Zatím nebyly odeslány žádné zprávy.' }: { zpravy: Notifikace[]; prazdne?: string }) {
  if (!zpravy.length) return <p className="napoveda">{prazdne}</p>;
  return (
    <div>
      {[...zpravy].reverse().map((z) => (
        <article className="zprava" key={z.id}>
          <div className="hlavicka">
            <span>{formatDatumCas(z.odeslano_kdy)}</span>
            <span>
              Komu: <strong>{z.prijemce}</strong>
            </span>
            <span className="stitek">{POPISEK_TYPU_NOTIFIKACE[z.typ]}</span>
          </div>
          <div className="predmet">{z.predmet}</div>
          <div>{z.text}</div>
          {z.odkaz && (
            <div>
              Odkaz v e-mailu: <Link to={z.odkaz}>otevřít{z.odkaz.startsWith('/kapela/') ? ' (stránka kapely)' : z.odkaz.startsWith('/rezervace/') ? ' (zrušení rezervace)' : ''}</Link>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
