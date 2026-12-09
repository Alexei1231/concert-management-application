import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { formatDatum, textZbyvajiciMista } from '../domain/format';
import { duvodNelzeRezervovat, rezervacePodleTokenu, volnaMista, zrusitRezervaci } from '../domain/rezervace';
import type { Rezervace } from '../domain/types';
import { RezervacniFormular } from '../components/RezervacniFormular';
import { Hlaska } from '../components/spolecne';
import { store, useStore } from '../store/store';

export function VerejnaHlavicka({ kdo }: { kdo: string }) {
  return <Hlaska typ="info">Veřejná stránka bez přihlášení – takto ji vidí {kdo}.</Hlaska>;
}

/** FR-09, UC-S3, NFR-08 – veřejná stránka koncertu → formulář → potvrzení (3 kroky). */
export function VerejnyKoncert() {
  const { id } = useParams();
  const { stav } = useStore();
  const [krok, setKrok] = useState<'info' | 'formular'>('info');
  const [hotovo, setHotovo] = useState<Rezervace | null>(null);
  const k = stav.koncerty.find((x) => x.id === id);
  const viditelny = k && k.datum && ['SJEDNANO', 'ZRUSENO', 'UKONCENO', 'VYUCTOVANO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU'].includes(k.stav) && k.verejny_odkaz;
  if (!k || !viditelny) {
    return (
      <div className="panel verejna">
        <h1>Koncert nenalezen</h1>
      </div>
    );
  }
  const kapela = stav.kapely.find((x) => x.id === k.kapela_id);
  // FR-09/FR-10: po uzávěrce nebo u zrušeného koncertu se důvod ukáže hned, ne až po kliknutí
  const nelze = duvodNelzeRezervovat(stav, k);
  return (
    <div className="verejna">
      <VerejnaHlavicka kdo="host" />
      <div className="panel">
        <h1>
          Koncert: {kapela?.nazev}
        </h1>
        <dl className="udaje">
          <dt>Datum</dt>
          <dd>{formatDatum(k.datum)}</dd>
          <dt>Čas</dt>
          <dd>
            {k.cas_zacatku} – {k.cas_konce}
          </dd>
          {kapela?.zanr && (
            <>
              <dt>Žánr</dt>
              <dd>{kapela.zanr}</dd>
            </>
          )}
          <dt>Volná místa</dt>
          <dd>{nelze ? '–' : textZbyvajiciMista(volnaMista(stav, k))}</dd>
        </dl>
        {k.stav === 'ZRUSENO' ? <Hlaska typ="chyba">Koncert je zrušen.</Hlaska> : !hotovo && <Hlaska typ="info">{nelze}</Hlaska>}
        {hotovo ? (
          <Hlaska typ="ok">
            Děkujeme, rezervace je potvrzená. Kód rezervace: <strong>{hotovo.kod}</strong> ({hotovo.pocet_osob} os.). Potvrzení s odkazem pro zrušení
            jsme poslali na {hotovo.email}.
          </Hlaska>
        ) : krok === 'info' ? (
          <div className="akce">
            <button type="button" onClick={() => setKrok('formular')} disabled={!!nelze}>
              Rezervovat
            </button>
          </div>
        ) : (
          <>
            <h2 style={{ marginTop: '1rem' }}>Rezervace</h2>
            <RezervacniFormular koncertId={k.id} kdo={{ typ: 'HOST' }} onUspech={setHotovo} />
          </>
        )}
      </div>
    </div>
  );
}

/** FR-09 – zrušení rezervace hostem přes odkaz z potvrzovacího e-mailu. */
export function ZrusitRezervaci() {
  const { token } = useParams();
  const { stav } = useStore();
  const [vysledek, setVysledek] = useState<{ ok: boolean; text: string } | null>(null);
  const r = rezervacePodleTokenu(stav, token ?? '');
  const k = r && stav.koncerty.find((x) => x.id === r.koncert_id);
  return (
    <div className="verejna">
      <VerejnaHlavicka kdo="host" />
      <div className="panel">
        <h1>Zrušení rezervace</h1>
        {!r || !k ? (
          <Hlaska typ="chyba">Odkaz je neplatný.</Hlaska>
        ) : (
          <>
            <p>
              Rezervace <strong>{r.kod}</strong> na koncert {formatDatum(k.datum)} pro {r.pocet_osob} os.
            </p>
            {vysledek ? (
              <Hlaska typ={vysledek.ok ? 'ok' : 'chyba'}>{vysledek.text}</Hlaska>
            ) : r.stav !== 'POTVRZENA' ? (
              <Hlaska typ="info">Rezervace už byla zrušena.</Hlaska>
            ) : (
              <div className="akce">
                <button
                  type="button"
                  className="nebezpecne"
                  onClick={() => {
                    const v = store.provest((s) => zrusitRezervaci(s, token ?? ''));
                    setVysledek(v.ok ? { ok: true, text: 'Rezervace byla zrušena.' } : { ok: false, text: v.chyba });
                  }}
                >
                  Zrušit rezervaci
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
