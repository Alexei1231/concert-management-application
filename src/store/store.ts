/**
 * Stav aplikace + persistence v localStorage (CLAUDE.md kap. 8.3). Akce se provádějí sériově nad
 * aktuálním stavem (AC-11: dvě rezervace posledních míst – druhá vidí stav po první a selže).
 */
import { useSyncExternalStore } from 'react';
import { dohnatCasovace, nastavitCas as nastavitCasDomena } from '../domain/clock';
import { aktorRole } from '../domain/stav';
import type { Aktor, Role, Stav, Vysledek } from '../domain/types';
import { vytvoritDemoData } from './seed';

export const KLIC = 'koncerty-v-pizzerii:v1';
export const KLIC_ROLE = 'koncerty-v-pizzerii:role';

function jePlatnyStav(x: unknown): x is Stav {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<Stav>;
  return (
    s.verze === 1 &&
    typeof s.ted === 'string' &&
    typeof s.vyhodnoceno_do === 'string' &&
    ['uzivatele', 'kapely', 'koncerty', 'dohody', 'milniky', 'rezervace', 'seznamy_hostu', 'vyuctovani', 'notifikace', 'audit'].every(
      (k) => Array.isArray((s as Record<string, unknown>)[k]),
    )
  );
}

function nacist(): Stav {
  try {
    const raw = localStorage.getItem(KLIC);
    if (raw) {
      const s: unknown = JSON.parse(raw);
      if (jePlatnyStav(s)) return dohnatCasovace(s); // NFR-05: dohnání zmeškaných spuštění
    }
  } catch {
    /* poškozená nebo nedostupná data → demo data */
  }
  return vytvoritDemoData();
}

function nacistRoli(): Role {
  try {
    const r = localStorage.getItem(KLIC_ROLE);
    if (r === 'KOORDINATOR' || r === 'MAJITEL' || r === 'KUCHYNE' || r === 'OBSLUHA') return r;
  } catch {
    /* ignorovat */
  }
  return 'KOORDINATOR';
}

function ulozit(s: Stav): void {
  try {
    localStorage.setItem(KLIC, JSON.stringify(s));
  } catch {
    /* localStorage nedostupné (soukromé okno) – aplikace běží dál jen v paměti */
  }
}

interface StavStore {
  stav: Stav;
  role: Role;
}

let aktualni: StavStore = { stav: nacist(), role: nacistRoli() };
ulozit(aktualni.stav);
const posluchaci = new Set<() => void>();

function nastavit(novy: StavStore): void {
  aktualni = novy;
  posluchaci.forEach((p) => p());
}

if (typeof window !== 'undefined') {
  // změna dat v jiné záložce (např. odkaz kapely otevřený v nové záložce)
  window.addEventListener('storage', (e) => {
    if (e.key === KLIC && e.newValue) {
      try {
        const s: unknown = JSON.parse(e.newValue);
        if (jePlatnyStav(s)) nastavit({ ...aktualni, stav: s });
      } catch {
        /* ignorovat */
      }
    }
  });
}

export const store = {
  get: () => aktualni,
  subscribe(p: () => void) {
    posluchaci.add(p);
    return () => posluchaci.delete(p);
  },
  /** Provede doménovou akci nad aktuálním stavem; při úspěchu stav uloží. */
  provest<D>(akce: (s: Stav) => Vysledek<D>): Vysledek<D> {
    const r = akce(aktualni.stav);
    if (r.ok) {
      ulozit(r.state);
      nastavit({ ...aktualni, stav: r.state });
    }
    return r;
  },
  nastavitCas(iso: string): Vysledek {
    return store.provest((s) => nastavitCasDomena(s, iso));
  },
  nastavitRoli(role: Role) {
    try {
      localStorage.setItem(KLIC_ROLE, role);
    } catch {
      /* ignorovat */
    }
    nastavit({ ...aktualni, role });
  },
  reset() {
    const s = vytvoritDemoData();
    ulozit(s);
    nastavit({ ...aktualni, stav: s });
  },
  /** NFR-09 (Z-04): export dat do JSON */
  exportovat(): string {
    return JSON.stringify(aktualni.stav, null, 2);
  },
  /** NFR-09 (Z-04): import dat z JSON */
  importovat(text: string): Vysledek {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, chyba: 'Soubor není platný JSON.' };
    }
    if (!jePlatnyStav(data)) return { ok: false, chyba: 'Soubor neobsahuje data této aplikace (verze 1).' };
    const s = dohnatCasovace(data);
    ulozit(s);
    nastavit({ ...aktualni, stav: s });
    return { ok: true, state: s, data: undefined };
  },
};

export function useStore(): { stav: Stav; role: Role; kdo: Aktor } {
  const a = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { stav: a.stav, role: a.role, kdo: aktorRole(a.stav, a.role) };
}
