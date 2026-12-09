import { useState } from 'react';
import { prahaDatum } from '../../domain/cas';
import { formatDatumCas, formatKc } from '../../domain/format';
import { smi } from '../../domain/opravneni';
import { podepsanaDohoda } from '../../domain/pomocne';
import { POPISEK_STAVU_VYUCTOVANI } from '../../domain/popisky';
import type { Aktor, Koncert, Role, Vyuctovani } from '../../domain/types';
import {
  evidovatVyplatu,
  importovatPokladnu,
  jeVyuctovaniZpozdene,
  lhutaVyuctovani,
  predatVyuctovaniKeKontrole,
  schvalitVyuctovani,
  sestavitVyuctovani,
  varovaniVyplaty,
  vratitVyuctovani,
  vypocitatHonorar,
  vypocitatVysledek,
  vyuctovaniKoncertu,
} from '../../domain/vyuctovani';
import { store, useStore } from '../../store/store';
import { Hlaska, Stitek } from '../spolecne';

type Castky = { vstupne: string; trzba: string; naklady_suroviny: string; jidlo_kapela: string };

function naCislo(s: string): number {
  return s.trim() === '' ? 0 : Number(s);
}

function Prehled({ v, procento }: { v: Vyuctovani; procento: number }) {
  return (
    <dl className="udaje">
      <dt>Vstupné</dt>
      <dd>{formatKc(v.vstupne)}</dd>
      <dt>Tržba</dt>
      <dd>{formatKc(v.trzba)}</dd>
      <dt>Suroviny</dt>
      <dd>{formatKc(v.naklady_suroviny)}</dd>
      <dt>Jídlo pro kapelu</dt>
      <dd>{formatKc(v.jidlo_kapela)}</dd>
      <dt>Honorář ({procento} %)</dt>
      <dd>{formatKc(v.honorar)}</dd>
      <dt>Výsledek koncertu</dt>
      <dd>
        <strong>{formatKc(v.vysledek)}</strong>
      </dd>
      <dt>Zdroj dat</dt>
      <dd>{v.zdroj_dat === 'IMPORT' ? 'import z pokladního systému' : 'ruční zadání'}</dd>
      <dt>Výplata honoráře</dt>
      <dd>
        {v.doklad_vyplaty
          ? `${formatKc(v.castka_vyplaty ?? 0)} převodem ${v.vyplaceno_kdy ?? ''}, doklad ${v.doklad_vyplaty}`
          : 'nezaevidována'}
      </dd>
    </dl>
  );
}

/** FR-12, FR-13, UC03 – „Sestavit vyúčtování koncertu“, „Vyplatit honorář převodem“, „Zkontrolovat vyúčtování“. */
export function VyuctovaniPanel({ koncert, kdo, role }: { koncert: Koncert; kdo: Aktor; role: Role }) {
  const { stav } = useStore();
  const v = vyuctovaniKoncertu(stav, koncert.id);
  const procento = podepsanaDohoda(stav, koncert.id)?.honorar_procento ?? 0;
  const [castky, setCastky] = useState<Castky>(() => ({
    vstupne: v ? String(v.vstupne) : '',
    trzba: v ? String(v.trzba) : '',
    naklady_suroviny: v ? String(v.naklady_suroviny) : '',
    jidlo_kapela: v ? String(v.jidlo_kapela) : '',
  }));
  const [vyplata, setVyplata] = useState(() => ({
    vyplaceno_kdy: v?.vyplaceno_kdy ?? prahaDatum(stav.ted),
    castka: v?.castka_vyplaty !== undefined ? String(v.castka_vyplaty) : '',
    doklad: v?.doklad_vyplaty ?? '',
  }));
  const [komentar, setKomentar] = useState('');
  const [chyba, setChyba] = useState('');
  const [info, setInfo] = useState('');
  const [chybna, setChybna] = useState<string[]>([]);

  if (koncert.stav !== 'UKONCENO' && koncert.stav !== 'VYUCTOVANO') return null;
  if (!smi(role, 'CIST_VYUCTOVANI')) return null;

  const zpozdene = jeVyuctovaniZpozdene(stav, koncert);
  const editovat = smi(role, 'VYUCTOVANI') && koncert.stav === 'UKONCENO' && (!v || v.stav === 'ROZPRACOVANO' || v.stav === 'VRACENO');
  const vstup = {
    vstupne: naCislo(castky.vstupne),
    trzba: naCislo(castky.trzba),
    naklady_suroviny: naCislo(castky.naklady_suroviny),
    jidlo_kapela: naCislo(castky.jidlo_kapela),
  };
  const nahledHonorare = vypocitatHonorar(vstup.vstupne, procento);
  const castkaVyplaty = vyplata.castka === '' ? (v?.honorar ?? nahledHonorare) : Number(vyplata.castka);

  function vysledek(r: { ok: true } | { ok: false; chyba: string; pole?: string[] }, ok: string) {
    setChyba(r.ok ? '' : r.chyba);
    setChybna(r.ok ? [] : (r.pole ?? []));
    setInfo(r.ok ? ok : '');
  }

  async function importovat(soubor: File | undefined, prepsat = false, text?: string) {
    const obsah = text ?? (soubor ? await soubor.text() : '');
    if (!obsah) return;
    const r = store.provest((s) => importovatPokladnu(s, kdo, koncert.id, obsah, prepsat));
    if (!r.ok && r.kod === 'POTVRDIT_PREPIS') {
      if (window.confirm('Přepsat dříve importovaná data?')) return importovat(undefined, true, obsah);
      return;
    }
    if (r.ok) {
      const nv = r.data.vyuctovani;
      setCastky({ ...castky, vstupne: String(nv.vstupne), trzba: String(nv.trzba) });
      if (vyplata.castka === '') setVyplata({ ...vyplata, castka: String(nv.honorar) });
    }
    vysledek(r, 'Data z pokladního systému naimportována.');
  }

  const pole = (k: keyof Castky, nazev: string, zakazano = false) => (
    <div className={chybna.includes(k) ? 'chybne' : undefined}>
      <label htmlFor={`vyu-${k}`}>{nazev} (Kč)</label>
      <input
        id={`vyu-${k}`}
        type="number"
        min={0}
        step={1}
        value={castky[k]}
        disabled={zakazano}
        onChange={(e) => setCastky({ ...castky, [k]: e.target.value })}
      />
    </div>
  );

  return (
    <section className={`panel ${editovat || (v?.stav === 'KE_KONTROLE' && role === 'MAJITEL') ? 'zvyrazneny' : ''}`}>
      <h2>
        {role === 'MAJITEL' ? 'Zkontrolovat vyúčtování' : 'Sestavit vyúčtování koncertu'}{' '}
        {v && <Stitek stav={v.stav}>{POPISEK_STAVU_VYUCTOVANI[v.stav]}</Stitek>} {zpozdene && <Stitek stav="zpozdene">Zpožděné</Stitek>}
      </h2>
      <p className="napoveda">
        Lhůta pro uzavření: {formatDatumCas(lhutaVyuctovani(koncert))} (24 h od konce koncertu).
        {v?.uzavreno_kdy && ` Uzavřeno ${formatDatumCas(v.uzavreno_kdy)}.`}
      </p>
      {v?.komentar_majitele && v.stav === 'VRACENO' && <Hlaska typ="varovani">Majitel vrátil vyúčtování: „{v.komentar_majitele}“</Hlaska>}

      {editovat ? (
        <>
          <h3>1. Data z pokladního systému</h3>
          <p>
            Import CSV (oddělovač „;“, hlavička <code>datum;typ;castka</code>) – <a href="./ukazkovy_import_pokladna.csv" download>ukázkový soubor</a>, nebo
            vyplňte ručně.
          </p>
          <input type="file" accept=".csv,text/csv" aria-label="Soubor CSV z pokladního systému" onChange={(e) => importovat(e.target.files?.[0])} />
          <div className="dva-sloupce">
            {pole('vstupne', 'Vstupné')}
            {pole('trzba', 'Tržba')}
          </div>
          <h3>2. Náklady</h3>
          <div className="dva-sloupce">
            {pole('naklady_suroviny', 'Suroviny')}
            {pole('jidlo_kapela', 'Jídlo pro kapelu')}
          </div>
          <p>
            Honorář podle dohody ({procento} % ze vstupného): <strong>{formatKc(nahledHonorare)}</strong> · výsledek koncertu:{' '}
            <strong>{formatKc(vypocitatVysledek({ ...vstup, honorar: nahledHonorare }))}</strong>
          </p>
          <div className="akce">
            <button
              type="button"
              className="druhotne"
              onClick={() => vysledek(store.provest((s) => sestavitVyuctovani(s, kdo, koncert.id, vstup, v?.zdroj_dat ?? 'RUCNE')), 'Vyúčtování uloženo.')}
            >
              Uložit vyúčtování
            </button>
          </div>
          {v && (
            <>
              <h3>3. Vyplatit honorář převodem</h3>
              <div className="dva-sloupce">
                <div>
                  <label htmlFor="vyu-datum">Datum výplaty</label>
                  <input id="vyu-datum" type="date" value={vyplata.vyplaceno_kdy} onChange={(e) => setVyplata({ ...vyplata, vyplaceno_kdy: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="vyu-castka">Částka výplaty (Kč)</label>
                  <input
                    id="vyu-castka"
                    type="number"
                    min={0}
                    value={vyplata.castka === '' ? String(v.honorar) : vyplata.castka}
                    onChange={(e) => setVyplata({ ...vyplata, castka: e.target.value })}
                  />
                </div>
                <div className={chybna.includes('doklad_vyplaty') ? 'chybne' : undefined}>
                  <label htmlFor="vyu-doklad">Číslo dokladu o výplatě</label>
                  <input id="vyu-doklad" type="text" value={vyplata.doklad} onChange={(e) => setVyplata({ ...vyplata, doklad: e.target.value })} />
                </div>
              </div>
              <Hlaska typ="varovani">{varovaniVyplaty({ castka_vyplaty: castkaVyplaty, honorar: v.honorar })}</Hlaska>
              <div className="akce">
                <button
                  type="button"
                  className="druhotne"
                  onClick={() =>
                    vysledek(
                      store.provest((s) =>
                        evidovatVyplatu(s, kdo, koncert.id, { vyplaceno_kdy: vyplata.vyplaceno_kdy, castka_vyplaty: castkaVyplaty, doklad_vyplaty: vyplata.doklad }),
                      ),
                      'Výplata zaevidována.',
                    )
                  }
                >
                  Zaevidovat výplatu
                </button>
                <button
                  type="button"
                  disabled={!v.doklad_vyplaty}
                  title={!v.doklad_vyplaty ? 'Nejdřív zaevidujte výplatu s číslem dokladu' : undefined}
                  onClick={() => vysledek(store.provest((s) => predatVyuctovaniKeKontrole(s, kdo, koncert.id)), 'Vyúčtování předáno majiteli ke kontrole.')}
                >
                  Předat ke kontrole
                </button>
              </div>
              {!v.doklad_vyplaty && <p className="napoveda">Bez čísla dokladu nelze vyúčtování předat ke kontrole.</p>}
            </>
          )}
        </>
      ) : v ? (
        <Prehled v={v} procento={procento} />
      ) : (
        <p className="napoveda">Vyúčtování zatím nebylo sestaveno.</p>
      )}

      {v?.stav === 'KE_KONTROLE' && smi(role, 'SCHVALIT_VYUCTOVANI') && (
        <div className="panel zvyrazneny" style={{ marginTop: '1rem' }}>
          <h3>Zkontrolovat vyúčtování</h3>
          <label htmlFor="vyu-komentar">Komentář (povinný při vrácení)</label>
          <textarea id="vyu-komentar" value={komentar} onChange={(e) => setKomentar(e.target.value)} />
          <div className="akce">
            <button type="button" onClick={() => vysledek(store.provest((s) => schvalitVyuctovani(s, kdo, koncert.id)), 'Vyúčtování schváleno a uzavřeno.')}>
              Schválit
            </button>
            <button
              type="button"
              className="druhotne"
              disabled={!komentar.trim()}
              onClick={() => vysledek(store.provest((s) => vratitVyuctovani(s, kdo, koncert.id, komentar)), 'Vyúčtování vráceno koordinátorovi.')}
            >
              Vrátit s komentářem
            </button>
          </div>
        </div>
      )}
      {v?.stav === 'KE_KONTROLE' && role === 'KOORDINATOR' && <Hlaska typ="info">Vyúčtování čeká na kontrolu majitelem.</Hlaska>}
      {v?.stav === 'UZAVRENO' && <Hlaska typ="ok">Vyúčtování je uzavřené a nelze ho upravit.</Hlaska>}
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <Hlaska typ="ok">{info}</Hlaska>
    </section>
  );
}
