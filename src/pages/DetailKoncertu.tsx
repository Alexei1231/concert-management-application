import { Link, useParams } from 'react-router-dom';
import { historieKoncertu } from '../domain/audit';
import { formatDatum } from '../domain/format';
import { zpravyKoncertu } from '../domain/notifikace';
import { smi } from '../domain/opravneni';
import { POPISEK_STAVU_KONCERTU } from '../domain/popisky';
import { vyzadujeAkci } from '../domain/prehled';
import type { StavKoncertu } from '../domain/types';
import { Historie } from '../components/Historie';
import { DohodaPanel } from '../components/koncert/Dohoda';
import { MilnikyPanel } from '../components/koncert/Milniky';
import { Provereni } from '../components/koncert/Provereni';
import { RezervacePanel } from '../components/koncert/Rezervace';
import { Terminy } from '../components/koncert/Terminy';
import { VyuctovaniPanel } from '../components/koncert/Vyuctovani';
import { PristupOdepren, Stitek } from '../components/spolecne';
import { SeznamZprav } from '../components/Zpravy';
import { useStore } from '../store/store';

const OSA: StavKoncertu[] = ['POPTAVKA', 'PROVERENO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'SJEDNANO', 'UKONCENO', 'VYUCTOVANO'];

/** Časová osa stavů koncertu (kap. 9.1). */
function CasovaOsa({ stav }: { stav: StavKoncertu }) {
  const i = OSA.indexOf(stav);
  return (
    <ol className="osa" aria-label="Časová osa stavů">
      {OSA.map((s, j) => (
        <li key={s} className={j === i ? 'aktualni' : i >= 0 && j < i ? 'hotovo' : ''}>
          {POPISEK_STAVU_KONCERTU[s]}
        </li>
      ))}
      {i < 0 && <li className="aktualni">{POPISEK_STAVU_KONCERTU[stav]}</li>}
    </ol>
  );
}

/** Kap. 8.10 – Detail koncertu (Koordinátor, Majitel). */
export function DetailKoncertu() {
  const { id } = useParams();
  const { stav, role, kdo } = useStore();
  if (!smi(role, 'CIST_SJEDNANI')) return <PristupOdepren />;
  const koncert = stav.koncerty.find((k) => k.id === id);
  if (!koncert) return <div className="panel">Koncert nebyl nalezen.</div>;
  const kapela = stav.kapely.find((k) => k.id === koncert.kapela_id)!;
  const akce = vyzadujeAkci(stav, koncert, role);
  const smiUpravit = smi(role, 'PROCES_SJEDNANI');

  return (
    <>
      <div className="panel">
        <p>
          <Link to="/koncerty">← Přehled koncertů</Link>
        </p>
        <h1>
          {kapela.nazev} {koncert.datum && `· ${formatDatum(koncert.datum)}`} <Stitek stav={koncert.stav}>{POPISEK_STAVU_KONCERTU[koncert.stav]}</Stitek>
        </h1>
        <CasovaOsa stav={koncert.stav} />
        {akce && <Stitek stav="akce">Vyžaduje akci: {akce}</Stitek>}
        {koncert.stav === 'ZRUSENO' && (
          <p>
            Koncert zrušen včas. Důvod: {koncert.duvod_zruseni}. Storno: {koncert.storno_castka ?? 0} Kč.
          </p>
        )}
        <details style={{ marginTop: '0.6rem' }}>
          <summary>Údaje kapely</summary>
          <dl className="udaje">
            <dt>Kontaktní osoba</dt>
            <dd>{kapela.kontaktni_osoba ?? '–'}</dd>
            <dt>E-mail</dt>
            <dd>{kapela.email}</dd>
            <dt>Telefon</dt>
            <dd>{kapela.telefon ?? '–'}</dd>
            <dt>Žánr</dt>
            <dd>{kapela.zanr ?? '–'}</dd>
            <dt>Ukázky</dt>
            <dd>{kapela.odkaz_ukazky ?? '–'}</dd>
            <dt>Reference</dt>
            <dd>{kapela.reference ?? '–'}</dd>
          </dl>
        </details>
      </div>
      <Provereni koncert={koncert} kapela={kapela} kdo={kdo} smiUpravit={smiUpravit} />
      <Terminy koncert={koncert} kdo={kdo} smiUpravit={smiUpravit} />
      <DohodaPanel koncert={koncert} kdo={kdo} role={role} />
      <MilnikyPanel koncert={koncert} kdo={kdo} role={role} />
      <RezervacePanel koncert={koncert} />
      <VyuctovaniPanel key={`${koncert.id}-${koncert.stav}`} koncert={koncert} kdo={kdo} role={role} />
      {smi(role, 'HISTORIE_ZPRAVY') && (
        <>
          <section className="panel">
            <details>
              <summary>
                <strong>Historie (auditní stopa)</strong>
              </summary>
              <Historie zaznamy={historieKoncertu(stav, koncert.id)} stav={stav} />
            </details>
          </section>
          <section className="panel">
            <details>
              <summary>
                <strong>Odeslané zprávy ke koncertu ({zpravyKoncertu(stav, koncert.id).length})</strong>
              </summary>
              <SeznamZprav zpravy={zpravyKoncertu(stav, koncert.id)} />
            </details>
          </section>
        </>
      )}
    </>
  );
}
