import { useState } from 'react';
import { prahaDatum, pridatDny } from '../../domain/cas';
import { formatDatum, formatDatumCas } from '../../domain/format';
import { nabidnoutTerminy, obsazeneTerminy } from '../../domain/koncert';
import type { Aktor, Koncert } from '../../domain/types';
import { store, useStore } from '../../store/store';
import { Hlaska } from '../spolecne';

/** FR-03, UC02 kroky 1–2 – Send Task „Nabídnout volné termíny“ / Receive Task „Přijmout vybraný termín“. */
export function Terminy({ koncert, kdo, smiUpravit }: { koncert: Koncert; kdo: Aktor; smiUpravit: boolean }) {
  const { stav } = useStore();
  const [terminy, setTerminy] = useState<string[]>(['', '', '']);
  const [chyba, setChyba] = useState('');
  if (koncert.stav === 'POPTAVKA' || (koncert.stav === 'NESJEDNANO' && !koncert.nabidnute_terminy.length)) return null;

  const obsazene = obsazeneTerminy(stav, koncert.id);
  const zitra = pridatDny(prahaDatum(stav.ted), 1);

  if (koncert.datum || koncert.nabidka_odeslana_kdy || !smiUpravit || koncert.stav !== 'PROVERENO') {
    return (
      <section className="panel">
        <h2>Termín koncertu</h2>
        {koncert.pozadovany_termin_poznamka && <p>Požadovaný termín z poptávky (jen poznámka, R-01): {koncert.pozadovany_termin_poznamka}</p>}
        {koncert.nabidnute_terminy.length > 0 && (
          <p>
            Nabídnuté termíny ({formatDatumCas(koncert.nabidka_odeslana_kdy)}): {koncert.nabidnute_terminy.map(formatDatum).join(', ')}
          </p>
        )}
        {koncert.datum ? (
          <p>
            Vybraný termín: <strong>{formatDatum(koncert.datum)}</strong> (v kalendáři obsazený)
          </p>
        ) : koncert.nabidka_odeslana_kdy ? (
          <Hlaska typ="info">Čeká se, až kapela vybere termín přes odkaz v e-mailu („Přijmout vybraný termín“).</Hlaska>
        ) : null}
      </section>
    );
  }

  function odeslat() {
    const r = store.provest((s) => nabidnoutTerminy(s, kdo, koncert.id, terminy.filter((t) => t)));
    setChyba(r.ok ? '' : r.chyba);
  }

  return (
    <section className="panel zvyrazneny">
      <h2>Nabídnout volné termíny</h2>
      {koncert.pozadovany_termin_poznamka && <p>Požadovaný termín z poptávky: {koncert.pozadovany_termin_poznamka}</p>}
      <p className="napoveda">Vyberte 1–5 volných termínů ze Sdíleného kalendáře akcí. Obsazené termíny nelze nabídnout.</p>
      {terminy.map((t, i) => (
        <div key={i} className={t && obsazene.has(t) ? 'chybne' : undefined} style={{ maxWidth: 320 }}>
          <label htmlFor={`termin-${i}`}>Termín {i + 1}</label>
          <input
            id={`termin-${i}`}
            type="date"
            min={zitra}
            value={t}
            onChange={(e) => setTerminy(terminy.map((x, j) => (j === i ? e.target.value : x)))}
          />
          {t && obsazene.has(t) && <div className="pole-chyba">Termín je obsazený.</div>}
        </div>
      ))}
      <div className="akce">
        {terminy.length < 5 && (
          <button type="button" className="druhotne" onClick={() => setTerminy([...terminy, ''])}>
            Přidat termín
          </button>
        )}
        <button type="button" onClick={odeslat}>
          Nabídnout volné termíny
        </button>
      </div>
      <Hlaska typ="chyba">{chyba}</Hlaska>
    </section>
  );
}
