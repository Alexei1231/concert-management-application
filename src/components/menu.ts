import type { Role } from '../domain/types';

/** Kap. 8.10 – interní obrazovky podle role. */
export const MENU: Record<Role, [string, string][]> = {
  KOORDINATOR: [
    ['/koncerty', 'Přehled koncertů'],
    ['/poptavka', 'Nová poptávka'],
    ['/kapely', 'Kapely'],
    ['/kalendar', 'Kalendář termínů'],
    ['/upozorneni', 'Upozornění'],
    ['/telefonicka-rezervace', 'Telefonická rezervace'],
    ['/seznamy-hostu', 'Seznamy hostů'],
    ['/odbaveni', 'Odbavení hostů'],
  ],
  MAJITEL: [
    ['/ke-schvaleni', 'Ke schválení'],
    ['/ke-kontrole', 'Ke kontrole'],
    ['/koncerty', 'Přehled koncertů'],
    ['/seznamy-hostu', 'Seznamy hostů'],
  ],
  KUCHYNE: [['/seznamy-hostu', 'Seznamy hostů']],
  OBSLUHA: [
    ['/telefonicka-rezervace', 'Telefonická rezervace'],
    ['/odbaveni', 'Odbavení hostů'],
    ['/seznamy-hostu', 'Seznamy hostů'],
  ],
};

export function vychoziCesta(role: Role): string {
  return MENU[role][0][0];
}
