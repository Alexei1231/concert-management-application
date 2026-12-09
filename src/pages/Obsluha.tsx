import { useState } from 'react';
import { prahaDatum } from '../domain/cas';
import { formatDatum } from '../domain/format';
import { smi } from '../domain/opravneni';
import { jeDenKoncertu, oznacitPrichod, platneRezervace, statistikaPrichodu, vyhledatRezervace } from '../domain/rezervace';
import type { Rezervace } from '../domain/types';
import { RezervacniFormular } from '../components/RezervacniFormular';
import { Hlaska, PristupOdepren } from '../components/spolecne';
import { store, useStore } from '../store/store';

/** FR-09 – telefonická rezervace: obsluha vyplní tentýž formulář (kanál TELEFON). */
export function TelefonickaRezervace() {
  const { stav, role, kdo } = useStore();
  const dnes = prahaDatum(stav.ted);
  const nadchazejici = stav.koncerty.filter((k) => k.stav === 'SJEDNANO' && k.datum && k.datum >= dnes).sort((a, b) => a.datum!.localeCompare(b.datum!));
  const [koncertId, setKoncertId] = useState(nadchazejici[0]?.id ?? '');
  const [hotovo, setHotovo] = useState<Rezervace | null>(null);
  if (!smi(role, 'TELEFONICKA_REZERVACE')) return <PristupOdepren />;
  return (
    <div className="panel">
      <h1>Telefonická rezervace</h1>
      {!nadchazejici.length ? (
        <p className="napoveda">Není žádný sjednaný koncert, na který lze rezervovat.</p>
      ) : (
        <>
          <label htmlFor="tel-koncert">Koncert</label>
          <select id="tel-koncert" value={koncertId} onChange={(e) => setKoncertId(e.target.value)} style={{ maxWidth: 420 }}>
            {nadchazejici.map((k) => (
              <option key={k.id} value={k.id}>
                {formatDatum(k.datum)} – {stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}
              </option>
            ))}
          </select>
          {hotovo && (
            <Hlaska typ="ok">
              Rezervace uložena, kód <strong>{hotovo.kod}</strong> ({hotovo.pocet_osob} os.). Host dostal potvrzovací e-mail.
            </Hlaska>
          )}
          {koncertId && <RezervacniFormular key={koncertId} koncertId={koncertId} kdo={kdo} onUspech={setHotovo} />}
        </>
      )}
    </div>
  );
}

/** FR-11, AC-15 – „Odbavit hosty a prodat vstupenky“: vyhledání a označení příchodu v den koncertu. */
export function Odbaveni() {
  const { stav, role, kdo } = useStore();
  const [dotaz, setDotaz] = useState('');
  const [chyba, setChyba] = useState('');
  if (!smi(role, 'ODBAVENI')) return <PristupOdepren />;
  const dnesni = stav.koncerty.filter((k) => k.stav === 'SJEDNANO' && jeDenKoncertu(stav, k));
  if (!dnesni.length) {
    return (
      <div className="panel">
        <h1>Odbavení hostů</h1>
        <Hlaska typ="info">Dnes ({formatDatum(prahaDatum(stav.ted))}) se nekoná žádný koncert. Odbavení je dostupné v den koncertu – posuňte simulované datum.</Hlaska>
      </div>
    );
  }
  return (
    <>
      {dnesni.map((k) => {
        const stat = statistikaPrichodu(stav, k.id);
        const nalezene = vyhledatRezervace(platneRezervace(stav, k.id), dotaz).sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs'));
        return (
          <div className="panel" key={k.id}>
            <h1>
              Odbavení hostů – {stav.kapely.find((x) => x.id === k.kapela_id)?.nazev}, {formatDatum(k.datum)}
            </h1>
            <div className="mrizka">
              <div>
                <div className="napoveda">Přišlo osob</div>
                <div className="velke-cislo" data-testid="prislo">{stat.prislo}</div>
              </div>
              <div>
                <div className="napoveda">Nepřišlo osob</div>
                <div className="velke-cislo">{stat.neprislo}</div>
              </div>
            </div>
            <label htmlFor={`hledat-${k.id}`}>Hledat podle jména nebo kódu</label>
            <input id={`hledat-${k.id}`} type="text" value={dotaz} onChange={(e) => setDotaz(e.target.value)} placeholder="např. novak nebo K7M2QP" />
            <Hlaska typ="chyba">{chyba}</Hlaska>
            <div className="tabulka">
              <table>
                <thead>
                  <tr>
                    <th>Jméno</th>
                    <th>Kód</th>
                    <th className="cislo">Osob</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {nalezene.map((r) => (
                    <tr key={r.id}>
                      <td>{r.jmeno}</td>
                      <td>{r.kod}</td>
                      <td className="cislo">{r.pocet_osob}</td>
                      <td>
                        <button
                          type="button"
                          className={r.prisel ? 'druhotne' : undefined}
                          onClick={() => {
                            const v = store.provest((s) => oznacitPrichod(s, kdo, r.id, !r.prisel));
                            setChyba(v.ok ? '' : v.chyba);
                          }}
                        >
                          {r.prisel ? 'Vrátit příchod' : 'Označit příchod'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="napoveda">Prodej vstupenek probíhá v pokladním systému (mimo aplikaci, N-04).</p>
          </div>
        );
      })}
    </>
  );
}
