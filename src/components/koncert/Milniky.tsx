import { useState } from 'react';
import { lzeZajistitNahradu, milnikyZData, nahradniKapely, prevestNaNahradniKapelu } from '../../domain/dohoda';
import { formatDatumCas, formatKc } from '../../domain/format';
import { ukoncitKoncert, vypocitatStorno, zrusitKoncert } from '../../domain/koncert';
import { smi } from '../../domain/opravneni';
import { probihaNahrada } from '../../domain/pomocne';
import { POPISEK_MILNIKU, POPISEK_VYSLEDKU_MILNIKU } from '../../domain/popisky';
import { jeDenKoncertu, platneRezervace } from '../../domain/rezervace';
import type { Aktor, Koncert, Role } from '../../domain/types';
import { store, useStore } from '../../store/store';
import { Hlaska, Stitek } from '../spolecne';

const AKTIVNI = ['SJEDNANO', 'KE_SCHVALENI', 'ODESLANO_K_PODPISU', 'ZRUSENO', 'UKONCENO', 'VYUCTOVANO'];

/** FR-07 – milníky T-7 / T-1; UC-S2 „Zajistit náhradní kapelu“; FR-08 zrušení; „Ukončit koncert“. */
export function MilnikyPanel({ koncert, kdo, role }: { koncert: Koncert; kdo: Aktor; role: Role }) {
  const { stav } = useStore();
  const [duvod, setDuvod] = useState('');
  const [chyba, setChyba] = useState('');
  const [info, setInfo] = useState('');
  if (!koncert.datum || !AKTIVNI.includes(koncert.stav)) return null;
  if (koncert.stav !== 'SJEDNANO' && !stav.milniky.some((m) => m.koncert_id === koncert.id) && !probihaNahrada(stav, koncert.id)) {
    return null;
  }

  const milniky = stav.milniky.filter((m) => m.koncert_id === koncert.id);
  const plan = milnikyZData(koncert.datum);
  const smiRidit = smi(role, 'NAHRADA_ZRUSENI');
  const nahrada = lzeZajistitNahradu(stav, koncert.id) && !probihaNahrada(stav, koncert.id);
  const lzeZrusit = koncert.stav === 'SJEDNANO' || probihaNahrada(stav, koncert.id);
  const storno = vypocitatStorno(stav, koncert.id);
  const t1Vypadek = milniky.some((m) => m.typ === 'T1' && m.vysledek === 'BEZ_ODPOVEDI');

  function provest(fn: Parameters<typeof store.provest>[0], ok: string) {
    const r = store.provest(fn);
    setChyba(r.ok ? '' : r.chyba);
    setInfo(r.ok ? ok : '');
  }

  return (
    <section className={`panel ${nahrada || t1Vypadek ? 'zvyrazneny' : ''}`}>
      <h2>Milníky T-7 a T-1</h2>
      <div className="tabulka">
        <table>
          <thead>
            <tr>
              <th>Milník</th>
              <th>Žádost</th>
              <th>Lhůta</th>
              <th>Výsledek</th>
            </tr>
          </thead>
          <tbody>
            {(['T7', 'T1'] as const).map((typ) => {
              const m = milniky.find((x) => x.typ === typ);
              return (
                <tr key={typ}>
                  <td>{POPISEK_MILNIKU[typ]}</td>
                  <td>{m ? formatDatumCas(m.odeslano_kdy) : `plán ${formatDatumCas(typ === 'T7' ? plan.t7 : plan.t1)}`}</td>
                  <td>{m ? formatDatumCas(m.lhuta_odpovedi) : '–'}</td>
                  <td>
                    {m ? (
                      <Stitek stav={m.vysledek}>
                        {POPISEK_VYSLEDKU_MILNIKU[m.vysledek]}
                        {m.potvrzeno_kdy && ` ${formatDatumCas(m.potvrzeno_kdy)}`}
                      </Stitek>
                    ) : (
                      <span className="napoveda">zatím neodesláno</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {smiRidit && nahrada && (
        <div className="panel zvyrazneny" style={{ marginTop: '1rem' }}>
          <h3>Zajistit náhradní kapelu</h3>
          <p>Kapela nepotvrdila účast v T-7. Vyberte náhradní kapelu (vznikne nová verze dohody), nebo koncert zrušte.</p>
          {nahradniKapely(stav, koncert.id).length === 0 && <p className="napoveda">Žádná prověřená náhradní kapela není k dispozici.</p>}
          <ul>
            {nahradniKapely(stav, koncert.id).map((k) => (
              <li key={k.id} style={{ marginBottom: '0.4rem' }}>
                <strong>{k.nazev}</strong> ({k.zanr ?? 'žánr neuveden'}, {k.email}){' '}
                <button type="button" onClick={() => provest((s) => prevestNaNahradniKapelu(s, kdo, koncert.id, k.id), 'Koncert převeden na náhradní kapelu – doplňte dohodu.')}>
                  Převést na tuto kapelu
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {smiRidit && t1Vypadek && koncert.stav === 'SJEDNANO' && (
        <Hlaska typ="varovani">Kapela nepotvrdila příjezd v T-1. Náhradní kapelu už nelze zajistit – rozhodněte o zrušení koncertu.</Hlaska>
      )}

      {smiRidit && lzeZrusit && (
        <details style={{ marginTop: '1rem' }} open={nahrada || t1Vypadek}>
          <summary>
            <strong>Zrušit koncert</strong>
          </summary>
          <p>
            Hostům s platnou rezervací ({platneRezervace(stav, koncert.id).length}) se rozešle zpráva o zrušení. Storno podle dohody:{' '}
            <strong>{formatKc(storno)}</strong> {storno === 0 && '(zrušení není způsobené výpadkem kapely)'}.
          </p>
          <label htmlFor="duvod">Důvod zrušení (povinný)</label>
          <textarea id="duvod" value={duvod} onChange={(e) => setDuvod(e.target.value)} />
          <div className="akce">
            <button
              type="button"
              className="nebezpecne"
              disabled={!duvod.trim()}
              onClick={() => {
                if (window.confirm('Opravdu zrušit koncert? Akci nelze vrátit.')) {
                  provest((s) => zrusitKoncert(s, kdo, koncert.id, duvod), 'Koncert zrušen včas.');
                }
              }}
            >
              Zrušit koncert
            </button>
          </div>
        </details>
      )}

      {smi(role, 'UKONCIT_KONCERT') && koncert.stav === 'SJEDNANO' && jeDenKoncertu(stav, koncert) && (
        <div className="akce">
          <button type="button" onClick={() => provest((s) => ukoncitKoncert(s, kdo, koncert.id), 'Koncert ukončen.')}>
            Ukončit koncert
          </button>
        </div>
      )}
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <Hlaska typ="ok">{info}</Hlaska>
    </section>
  );
}
