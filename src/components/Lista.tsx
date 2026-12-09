import { useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { prahaCas, prahaDatum, prahaNaInstant, pridatHodiny } from '../domain/cas';
import { skutecnyCas } from '../domain/clock';
import { formatDatumCas, nazevDne } from '../domain/format';
import { smi } from '../domain/opravneni';
import { POPISEK_ROLE } from '../domain/popisky';
import { nejblizsiCasovace } from '../domain/scheduler';
import { denVTydnu } from '../domain/cas';
import type { Role } from '../domain/types';
import { store, useStore } from '../store/store';
import { MENU } from './menu';

/** Horní lišta: přepínač rolí (Z-01), simulovaný čas (kap. 8.4), zprávy, export/import/reset (Z-04). */
export function Lista() {
  const { stav, role } = useStore();
  const [chyba, setChyba] = useState('');
  const [cil, setCil] = useState('');
  const souborRef = useRef<HTMLInputElement>(null);
  const casovace = nejblizsiCasovace(stav, 3);

  function posun(iso: string) {
    const r = store.nastavitCas(iso);
    setChyba(r.ok ? '' : r.chyba);
  }

  function prejit() {
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(cil);
    if (!m) return setChyba('Zadejte datum a čas.');
    posun(prahaNaInstant(m[1], m[2]));
  }

  function exportovat() {
    const blob = new Blob([store.exportovat()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `koncerty-v-pizzerii-${prahaDatum(stav.ted)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importovat(soubor: File | undefined) {
    if (!soubor) return;
    const r = store.importovat(await soubor.text());
    setChyba(r.ok ? '' : r.chyba);
    if (souborRef.current) souborRef.current.value = '';
  }

  function reset() {
    if (window.confirm('Opravdu smazat všechna data a obnovit demo data? Simulovaný čas se vrátí na 8. 3. 2027 10:00.')) {
      store.reset();
      setChyba('');
    }
  }

  return (
    <header className="lista">
      <NavLink to="/" className="znacka">
        🍕 Koncerty v pizzerii
      </NavLink>
      <div className="skupina">
        <label htmlFor="role" style={{ margin: 0, color: '#fff' }}>
          Role:
        </label>
        <select id="role" value={role} onChange={(e) => store.nastavitRoli(e.target.value as Role)}>
          {(Object.keys(POPISEK_ROLE) as Role[]).map((r) => (
            <option key={r} value={r}>
              {POPISEK_ROLE[r]}
            </option>
          ))}
        </select>
      </div>
      <div className="skupina cas" aria-label="Simulovat datum">
        <span>
          Simulovat datum: <strong>{nazevDne(denVTydnu(prahaDatum(stav.ted)))} {formatDatumCas(stav.ted)}</strong>
        </span>
        <button type="button" className="druhotne" onClick={() => posun(pridatHodiny(stav.ted, 1))}>
          +1 h
        </button>
        <button type="button" className="druhotne" onClick={() => posun(pridatHodiny(stav.ted, 24))}>
          +1 den
        </button>
        <input
          type="datetime-local"
          aria-label="Přejít na datum a čas"
          value={cil}
          onChange={(e) => setCil(e.target.value)}
          style={{ width: 'auto' }}
          placeholder={`${prahaDatum(stav.ted)}T${prahaCas(stav.ted)}`}
        />
        <button type="button" className="druhotne" onClick={prejit}>
          Přejít na…
        </button>
        <button type="button" className="druhotne" onClick={() => posun(skutecnyCas())}>
          Teď (skutečný čas)
        </button>
        {casovace.length > 0 && (
          <div className="casovace" style={{ width: '100%' }}>
            Nejbližší časovače:{' '}
            {casovace.map((c, i) => (
              <span key={i}>
                {i > 0 && ' · '}
                {formatDatumCas(c.cas)} {c.popis}
                <button type="button" className="druhotne" onClick={() => posun(c.cas)}>
                  přejít
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="skupina">
        {smi(role, 'HISTORIE_ZPRAVY') && <NavLink to="/zpravy">Odeslané zprávy</NavLink>}
        <button type="button" className="druhotne" onClick={exportovat}>
          Export dat
        </button>
        <button type="button" className="druhotne" onClick={() => souborRef.current?.click()}>
          Import dat
        </button>
        <input ref={souborRef} type="file" accept="application/json,.json" hidden onChange={(e) => importovat(e.target.files?.[0])} />
        <button type="button" className="druhotne" onClick={reset}>
          Reset dat
        </button>
      </div>
      {chyba && (
        <div className="hlaska chyba" role="alert" style={{ width: '100%', margin: 0 }}>
          {chyba}
        </div>
      )}
    </header>
  );
}

export function Navigace() {
  const { role } = useStore();
  return (
    <nav className="navigace" aria-label="Hlavní navigace">
      {MENU[role].map(([cesta, nazev]) => (
        <NavLink key={cesta} to={cesta}>
          {nazev}
        </NavLink>
      ))}
    </nav>
  );
}
