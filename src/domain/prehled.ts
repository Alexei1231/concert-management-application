/** Odvozené informace pro přehledy (štítek „Vyžaduje akci“, CLAUDE.md kap. 8.10). */
import { aktualniDohoda } from './pomocne';
import { jeDenKoncertu } from './rezervace';
import type { Koncert, Role, Stav } from './types';
import { vyuctovaniKoncertu } from './vyuctovani';

/** Co má daná role s koncertem udělat (název úlohy TO-BE), nebo null. */
export function vyzadujeAkci(stav: Stav, k: Koncert, role: Role): string | null {
  const d = aktualniDohoda(stav, k.id);
  const v = vyuctovaniKoncertu(stav, k.id);
  if (role === 'MAJITEL') {
    if (d?.stav === 'KE_SCHVALENI') return 'Schválit dohodu s kapelou';
    if (v?.stav === 'KE_KONTROLE') return 'Zkontrolovat vyúčtování';
    return null;
  }
  if (role !== 'KOORDINATOR') return null;
  switch (k.stav) {
    case 'POPTAVKA':
      return 'Prověřit kapelu podle kritérií';
    case 'PROVERENO':
      if (!k.nabidka_odeslana_kdy) return 'Nabídnout volné termíny';
      if (!k.datum) return null; // čeká na kapelu
      return 'Připravit dohodu podle šablony';
    case 'KE_SCHVALENI':
      return d?.stav === 'NAVRH' ? 'Připravit dohodu podle šablony' : null;
    case 'SJEDNANO': {
      const vypadek = stav.milniky.some((m) => m.koncert_id === k.id && m.vysledek === 'BEZ_ODPOVEDI');
      if (vypadek) {
        const t1 = stav.milniky.some((m) => m.koncert_id === k.id && m.typ === 'T1');
        return t1 ? 'Rozhodnout o zrušení (T-1 bez potvrzení)' : 'Zajistit náhradní kapelu';
      }
      if (jeDenKoncertu(stav, k)) return 'Ukončit koncert do 22:00';
      return null;
    }
    case 'UKONCENO':
      if (!v || v.stav === 'ROZPRACOVANO') return 'Sestavit vyúčtování koncertu';
      if (v.stav === 'VRACENO') return 'Opravit vrácené vyúčtování';
      return null;
    default:
      return null;
  }
}
