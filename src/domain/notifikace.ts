/**
 * Simulované e-maily (rozhraní IF-01, Z-02). Každý „odeslaný e-mail“ je záznam Notifikace
 * s časem odeslání = aktuální simulovaný čas. „Do 1 minuty“ = okamžitě.
 */
import { noveId } from './tokeny';
import type { Notifikace, Role, Stav, TypNotifikace } from './types';

export interface NovaNotifikace {
  typ: TypNotifikace;
  prijemce: string;
  predmet: string;
  text: string;
  odkaz?: string;
  koncert_id?: string;
  rezervace_id?: string;
}

export function odeslat(stav: Stav, n: NovaNotifikace): Stav {
  const zaznam: Notifikace = {
    id: noveId('msg'),
    kanal: 'EMAIL',
    stav_doruceni: 'ODESLANO',
    odeslano_kdy: stav.ted,
    ...n,
  };
  return { ...stav, notifikace: [...stav.notifikace, zaznam] };
}

/** E-mailová adresa interní role (první aktivní uživatel s rolí). */
export function emailRole(stav: Stav, role: Role): string {
  return stav.uzivatele.find((u) => u.role === role && u.aktivni)?.email ?? role.toLowerCase();
}

export function zpravyKoncertu(stav: Stav, koncertId: string): Notifikace[] {
  return stav.notifikace.filter((n) => n.koncert_id === koncertId);
}
