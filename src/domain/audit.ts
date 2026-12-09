/** NFR-04 – auditní stopa změn stavu (append-only, záznamy nelze mazat ani měnit). */
import { noveId } from './tokeny';
import type { Aktor, AuditZaznam, EntitaAuditu, Stav } from './types';

export function idAktora(kdo: Aktor): string | undefined {
  switch (kdo.typ) {
    case 'UZIVATEL':
      return kdo.uzivatel_id;
    case 'KAPELA':
      return 'KAPELA';
    case 'HOST':
      return 'HOST';
    case 'SYSTEM':
      return undefined;
  }
}

export interface NovyAudit {
  entita: EntitaAuditu;
  entita_id: string;
  puvodni_stav?: string;
  novy_stav: string;
  koncert_id?: string;
  poznamka?: string;
}

/** NFR-04: přidá záznam na konec auditní stopy. Jiná operace nad `stav.audit` neexistuje. */
export function zapsatAudit(stav: Stav, kdo: Aktor, z: NovyAudit): Stav {
  const zaznam: AuditZaznam = {
    id: noveId('aud'),
    ...z,
    uzivatel_id: idAktora(kdo),
    cas: stav.ted,
  };
  return { ...stav, audit: [...stav.audit, zaznam] };
}

/** Historie pro stránku „Historie“ u koncertu (chronologicky). */
export function historieKoncertu(stav: Stav, koncertId: string): AuditZaznam[] {
  return stav.audit.filter((a) => a.koncert_id === koncertId);
}
