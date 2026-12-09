import { useState } from 'react';
import { pridatDny } from '../../domain/cas';
import {
  predatDohoduKeSchvaleni,
  sablonaDohody,
  schvalitDohodu,
  ulozitDohodu,
  validovatDohodu,
  vratitDohodu,
  type VstupDohody,
} from '../../domain/dohoda';
import { formatDatum, formatDatumCas, formatKc } from '../../domain/format';
import { smi } from '../../domain/opravneni';
import { aktualniDohoda } from '../../domain/pomocne';
import { POPISEK_STAVU_DOHODY } from '../../domain/popisky';
import type { Aktor, Dohoda, Koncert, Role, Stav } from '../../domain/types';
import { store, useStore } from '../../store/store';
import { cislo } from '../cislo';
import { Hlaska, Pole, Stitek } from '../spolecne';

/** Datový objekt „Dohoda s kapelou“ – zobrazení pro čtení (včetně milníků T-7 a T-1, FR-04). */
export function DohodaDetail({ dohoda, koncert, stav }: { dohoda: Dohoda; koncert: Koncert; stav: Stav }) {
  const kapela = stav.kapely.find((k) => k.id === dohoda.kapela_id);
  return (
    <dl className="udaje">
      <dt>Kapela</dt>
      <dd>{kapela?.nazev}</dd>
      <dt>Datum</dt>
      <dd>{formatDatum(koncert.datum)}</dd>
      <dt>Čas příjezdu</dt>
      <dd>{dohoda.cas_prijezdu || '–'}</dd>
      <dt>Začátek – konec</dt>
      <dd>
        {dohoda.cas_zacatku || '–'} – {dohoda.cas_konce || '–'} (konec max. 22:00)
      </dd>
      <dt>Technické zajištění</dt>
      <dd>{dohoda.technicke_zajisteni}</dd>
      <dt>Honorář</dt>
      <dd>{dohoda.honorar_procento ?? '–'} % z prodaného vstupného</dd>
      <dt>Storno podmínky</dt>
      <dd>
        {dohoda.storno_podminky || '–'}
        {dohoda.storno_castka !== null && ` (storno ${formatKc(dohoda.storno_castka)})`}
      </dd>
      {koncert.datum && (
        <>
          <dt>Milník T-7</dt>
          <dd>{formatDatum(pridatDny(koncert.datum, -7))} 09:00 – potvrzení účasti (odpověď do 24 h)</dd>
          <dt>Milník T-1</dt>
          <dd>{formatDatum(pridatDny(koncert.datum, -1))} 09:00 – ověření příjezdu (odpověď do 12:00)</dd>
        </>
      )}
      <dt>Stav</dt>
      <dd>
        <Stitek stav={dohoda.stav}>{POPISEK_STAVU_DOHODY[dohoda.stav]}</Stitek> verze {dohoda.verze}
        {dohoda.schvaleno_kdy && ` · schváleno ${formatDatumCas(dohoda.schvaleno_kdy)}`}
        {dohoda.podepsano_kdy && ` · podepsáno ${formatDatumCas(dohoda.podepsano_kdy)}`}
      </dd>
    </dl>
  );
}

function lzeUpravovat(koncert: Koncert, d: Dohoda | undefined): boolean {
  if (koncert.stav === 'PROVERENO') return !!koncert.datum && (!d || d.stav === 'NAVRH');
  return koncert.stav === 'KE_SCHVALENI' && !!d && d.verze > 1 && d.stav === 'NAVRH';
}

const POPISKY: Record<keyof VstupDohody, string> = {
  cas_prijezdu: 'Čas příjezdu',
  cas_zacatku: 'Čas začátku',
  cas_konce: 'Čas konce (max. 22:00)',
  technicke_zajisteni: 'Technické zajištění',
  honorar_procento: 'Honorář v % z prodaného vstupného (0–100)',
  storno_podminky: 'Storno podmínky',
  storno_castka: 'Storno částka (Kč)',
};

/** FR-04, UC02 kroky 3–5 – User Task „Připravit dohodu podle šablony“. */
function FormularDohody({ koncert, dohoda, kdo }: { koncert: Koncert; dohoda?: Dohoda; kdo: Aktor }) {
  const [v, setV] = useState<VstupDohody>(() => (dohoda ? { ...dohoda } : sablonaDohody()));
  const [chyba, setChyba] = useState('');
  const [info, setInfo] = useState('');
  const [chybna, setChybna] = useState<string[]>([]);
  const zmenit = <K extends keyof VstupDohody>(k: K, hodnota: VstupDohody[K]) => setV({ ...v, [k]: hodnota });
  const chybyPole = Object.fromEntries(validovatDohodu(v).map((c) => [c.pole, c.zprava]));

  function ulozit() {
    const r = store.provest((s) => ulozitDohodu(s, kdo, koncert.id, v));
    setChyba(r.ok ? '' : r.chyba);
    setInfo(r.ok ? 'Návrh dohody uložen.' : '');
  }
  function predat() {
    const r = store.provest((s) => predatDohoduKeSchvaleni(s, kdo, koncert.id, v));
    setInfo('');
    setChyba(r.ok ? '' : r.chyba);
    setChybna(r.ok ? [] : (r.pole ?? []));
  }

  const vstupCasu = (k: 'cas_prijezdu' | 'cas_zacatku' | 'cas_konce') => (
    <Pole label={POPISKY[k]} chyba={chybna.includes(k)} htmlFor={`doh-${k}`}>
      <input id={`doh-${k}`} type="time" value={v[k]} max={k === 'cas_konce' ? '22:00' : undefined} onChange={(e) => zmenit(k, e.target.value)} />
      {chybna.includes(k) && <div className="pole-chyba">{chybyPole[k]}</div>}
    </Pole>
  );

  return (
    <div>
      {dohoda?.komentar_majitele && (
        <Hlaska typ="varovani">
          Majitel dohodu vrátil s komentářem: „{dohoda.komentar_majitele}“
        </Hlaska>
      )}
      <p className="napoveda">
        Šablona předvyplnila kapelu a termín ({formatDatum(koncert.datum)}). Milníky T-7 a T-1 se dopočítají automaticky.
      </p>
      <div className="dva-sloupce">
        {vstupCasu('cas_prijezdu')}
        {vstupCasu('cas_zacatku')}
        {vstupCasu('cas_konce')}
        <Pole label={POPISKY.honorar_procento} chyba={chybna.includes('honorar_procento')} htmlFor="doh-honorar">
          <input
            id="doh-honorar"
            type="number"
            min={0}
            max={100}
            value={v.honorar_procento ?? ''}
            onChange={(e) => zmenit('honorar_procento', cislo(e.target.value))}
          />
          {chybna.includes('honorar_procento') && <div className="pole-chyba">{chybyPole.honorar_procento}</div>}
        </Pole>
      </div>
      <Pole label={POPISKY.technicke_zajisteni} chyba={chybna.includes('technicke_zajisteni')} htmlFor="doh-technika">
        <input id="doh-technika" type="text" value={v.technicke_zajisteni} onChange={(e) => zmenit('technicke_zajisteni', e.target.value)} />
      </Pole>
      <Pole label={POPISKY.storno_podminky} chyba={chybna.includes('storno_podminky')} htmlFor="doh-storno">
        <textarea id="doh-storno" value={v.storno_podminky} onChange={(e) => zmenit('storno_podminky', e.target.value)} />
        {chybna.includes('storno_podminky') && <div className="pole-chyba">{chybyPole.storno_podminky}</div>}
      </Pole>
      <div style={{ maxWidth: 320 }}>
        <Pole label={POPISKY.storno_castka} chyba={chybna.includes('storno_castka')} htmlFor="doh-storno-castka" napoveda="Uplatní se při zrušení kvůli výpadku kapely (R-03).">
          <input
            id="doh-storno-castka"
            type="number"
            min={0}
            value={v.storno_castka ?? ''}
            onChange={(e) => zmenit('storno_castka', cislo(e.target.value))}
          />
          {chybna.includes('storno_castka') && <div className="pole-chyba">{chybyPole.storno_castka}</div>}
        </Pole>
      </div>
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <Hlaska typ="ok">{info}</Hlaska>
      <div className="akce">
        <button type="button" className="druhotne" onClick={ulozit}>
          Uložit návrh
        </button>
        <button type="button" onClick={predat}>
          Předat ke schválení
        </button>
      </div>
    </div>
  );
}

/** FR-05, UC-S1 – User Task „Schválit dohodu s kapelou“ (Majitel). */
function SchvaleniDohody({ koncert, kdo }: { koncert: Koncert; kdo: Aktor }) {
  const [komentar, setKomentar] = useState('');
  const [chyba, setChyba] = useState('');
  return (
    <div className="panel zvyrazneny" style={{ marginTop: '1rem' }}>
      <h3>Schválit dohodu s kapelou</h3>
      <p className="napoveda">Schválením se dohoda rovnou odešle kapele k podpisu (FR-06).</p>
      <label htmlFor="doh-komentar">Komentář (povinný při vrácení)</label>
      <textarea id="doh-komentar" value={komentar} onChange={(e) => setKomentar(e.target.value)} />
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <div className="akce">
        <button
          type="button"
          onClick={() => {
            const r = store.provest((s) => schvalitDohodu(s, kdo, koncert.id));
            setChyba(r.ok ? '' : r.chyba);
          }}
        >
          Schválit
        </button>
        <button
          type="button"
          className="druhotne"
          disabled={!komentar.trim()}
          title={!komentar.trim() ? 'Vrátit lze jen s komentářem' : undefined}
          onClick={() => {
            const r = store.provest((s) => vratitDohodu(s, kdo, koncert.id, komentar));
            setChyba(r.ok ? '' : r.chyba);
          }}
        >
          Vrátit k úpravě
        </button>
      </div>
    </div>
  );
}

export function DohodaPanel({ koncert, kdo, role }: { koncert: Koncert; kdo: Aktor; role: Role }) {
  const { stav } = useStore();
  if (!smi(role, 'CIST_DOHODU')) return null;
  const d = aktualniDohoda(stav, koncert.id);
  const upravit = smi(role, 'PROCES_SJEDNANI') && lzeUpravovat(koncert, d);
  if (!d && !upravit) {
    if (koncert.stav === 'PROVERENO' && koncert.datum) {
      return (
        <section className="panel">
          <h2>Dohoda s kapelou</h2>
          <p className="napoveda">Dohodu připravuje koordinátor.</p>
        </section>
      );
    }
    return null;
  }
  return (
    <section className={`panel ${upravit || (d?.stav === 'KE_SCHVALENI' && role === 'MAJITEL') ? 'zvyrazneny' : ''}`}>
      <h2>{upravit ? 'Připravit dohodu podle šablony' : 'Dohoda s kapelou'}</h2>
      {upravit ? (
        <FormularDohody key={d?.id ?? 'nova'} koncert={koncert} dohoda={d} kdo={kdo} />
      ) : (
        d && <DohodaDetail dohoda={d} koncert={koncert} stav={stav} />
      )}
      {d?.stav === 'KE_SCHVALENI' && smi(role, 'SCHVALIT_DOHODU') && <SchvaleniDohody koncert={koncert} kdo={kdo} />}
      {d?.stav === 'KE_SCHVALENI' && role === 'KOORDINATOR' && <Hlaska typ="info">Dohoda čeká na schválení majitelem.</Hlaska>}
      {d?.stav === 'ODESLANA' && <Hlaska typ="info">Dohoda je odeslaná kapele k podpisu (jednorázový odkaz v Odeslaných zprávách).</Hlaska>}
    </section>
  );
}
