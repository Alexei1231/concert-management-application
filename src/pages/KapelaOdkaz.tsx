import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { dohodaPodleTokenu, odmitnoutDohodu, potvrditDohodu } from '../domain/dohoda';
import { formatDatum, formatDatumCas } from '../domain/format';
import { jeTerminVolny, vybratTermin } from '../domain/koncert';
import { milnikPodleTokenu, potvrditMilnik } from '../domain/milniky';
import type { Stav, Vysledek } from '../domain/types';
import { DohodaDetail } from '../components/koncert/Dohoda';
import { Hlaska } from '../components/spolecne';
import { store, useStore } from '../store/store';
import { VerejnaHlavicka } from './Verejne';

const NEPLATNE_KODY = ['NEPLATNY', 'POUZIT', 'VYPRSEL'];

/** Je odkaz ještě použitelný? Doménové funkce jsou čisté, takže je lze „nanečisto“ vyzkoušet. */
function chybaOdkazu(r: Vysledek): string | null {
  return !r.ok && r.kod && NEPLATNE_KODY.includes(r.kod) ? r.chyba : null;
}

/**
 * Kap. 8.9 – stránka kapely přes jednorázový token (NFR-10): výběr termínu (FR-03), potvrzení/odmítnutí
 * dohody (FR-06), potvrzení milníku T-7 / T-1 (FR-07).
 */
export function KapelaOdkaz() {
  const { token = '' } = useParams();
  const { stav } = useStore();
  const [vysledek, setVysledek] = useState<{ ok: boolean; text: string } | null>(null);
  const [termin, setTermin] = useState('');

  function provest(fn: (s: Stav) => Vysledek, ok: string) {
    const r = store.provest(fn);
    setVysledek(r.ok ? { ok: true, text: ok } : { ok: false, text: r.chyba });
  }

  const koncertNabidky = stav.koncerty.find((k) => k.nabidka_token === token);
  const dohoda = dohodaPodleTokenu(stav, token);
  const milnik = milnikPodleTokenu(stav, token);
  let obsah;

  if (koncertNabidky) {
    const kapela = stav.kapely.find((x) => x.id === koncertNabidky.kapela_id);
    const neplatny = chybaOdkazu(vybratTermin(stav, token, koncertNabidky.nabidnute_terminy[0] ?? ''));
    obsah = (
      <>
        <h1>Výběr termínu koncertu</h1>
        <p>Kapela: {kapela?.nazev}</p>
        {neplatny && !vysledek ? (
          <Hlaska typ="chyba">{neplatny}</Hlaska>
        ) : !vysledek?.ok ? (
          <>
            {koncertNabidky.nabidnute_terminy.map((d) => (
              <label key={d} className="radek">
                <input type="radio" name="termin" value={d} checked={termin === d} disabled={!jeTerminVolny(stav, d, koncertNabidky.id)} onChange={() => setTermin(d)} />
                {formatDatum(d)} {!jeTerminVolny(stav, d, koncertNabidky.id) && '(mezitím obsazeno)'}
              </label>
            ))}
            <div className="akce">
              <button type="button" disabled={!termin} onClick={() => provest((s) => vybratTermin(s, token, termin), `Termín ${formatDatum(termin)} je vybrán a zablokován. Dohodu vám pošleme e-mailem.`)}>
                Vybrat termín
              </button>
            </div>
          </>
        ) : null}
      </>
    );
  } else if (dohoda) {
    const k = stav.koncerty.find((x) => x.id === dohoda.koncert_id)!;
    const neplatny = chybaOdkazu(potvrditDohodu(stav, token));
    obsah = (
      <>
        <h1>Dohoda o koncertu k podpisu</h1>
        <DohodaDetail dohoda={dohoda} koncert={k} stav={stav} />
        {neplatny && !vysledek ? (
          <Hlaska typ="chyba">{neplatny}</Hlaska>
        ) : !vysledek ? (
          <div className="akce">
            <button type="button" onClick={() => provest((s) => potvrditDohodu(s, token), 'Dohoda je potvrzena. Děkujeme, koncert je sjednán.')}>
              Potvrdit dohodu
            </button>
            <button
              type="button"
              className="druhotne"
              onClick={() => {
                if (window.confirm('Opravdu dohodu odmítnout?')) provest((s) => odmitnoutDohodu(s, token), 'Dohodu jste odmítli. Koncert nebude sjednán.');
              }}
            >
              Odmítnout dohodu
            </button>
          </div>
        ) : null}
      </>
    );
  } else if (milnik) {
    const k = stav.koncerty.find((x) => x.id === milnik.koncert_id)!;
    const neplatny = chybaOdkazu(potvrditMilnik(stav, token));
    obsah = (
      <>
        <h1>{milnik.typ === 'T7' ? 'Potvrzení účasti (T-7)' : 'Ověření příjezdu (T-1)'}</h1>
        <p>
          Koncert {formatDatum(k.datum)} od {k.cas_zacatku}. Odpověď nejpozději do {formatDatumCas(milnik.lhuta_odpovedi)}.
        </p>
        {neplatny && !vysledek ? (
          <Hlaska typ="chyba">{neplatny}</Hlaska>
        ) : !vysledek ? (
          <div className="akce">
            <button type="button" onClick={() => provest((s) => potvrditMilnik(s, token), milnik.typ === 'T7' ? 'Účast potvrzena. Děkujeme.' : 'Příjezd potvrzen. Těšíme se.')}>
              {milnik.typ === 'T7' ? 'Potvrdit účast' : 'Potvrdit příjezd'}
            </button>
          </div>
        ) : null}
      </>
    );
  } else {
    obsah = <Hlaska typ="chyba">Odkaz je neplatný.</Hlaska>;
  }

  return (
    <div className="verejna">
      <VerejnaHlavicka kdo="kapela" />
      <div className="panel">
        {obsah}
        {vysledek && <Hlaska typ={vysledek.ok ? 'ok' : 'chyba'}>{vysledek.text}</Hlaska>}
      </div>
    </div>
  );
}
