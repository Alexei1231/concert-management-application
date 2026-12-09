/** Smoke test: každá obrazovka se vykreslí pro každou roli bez chyby (ochrana proti pádům UI). */
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Routy } from '../../App';
import { prahaNaInstant } from '../../domain/cas';
import type { Role } from '../../domain/types';
import { store } from '../../store/store';

const ROLE: Role[] = ['KOORDINATOR', 'MAJITEL', 'KUCHYNE', 'OBSLUHA'];

function cesty(): string[] {
  const s = store.get().stav;
  const c = ['/', '/koncerty', '/poptavka', '/kapely', '/kalendar', '/upozorneni', '/ke-schvaleni', '/ke-kontrole', '/seznamy-hostu', '/telefonicka-rezervace', '/odbaveni', '/zpravy'];
  for (const k of s.koncerty) c.push(`/koncerty/${k.id}`, `/dohoda/${k.id}`, `/seznam-hostu/${k.id}`, `/koncert/${k.id}`);
  for (const n of s.notifikace) if (n.odkaz) c.push(n.odkaz);
  return c;
}

function projit() {
  for (const role of ROLE) {
    act(() => store.nastavitRoli(role));
    for (const cesta of cesty()) {
      const { container, unmount } = render(
        <MemoryRouter initialEntries={[cesta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routy />
        </MemoryRouter>,
      );
      expect(container.textContent, `${role} ${cesta}`).toContain('Koncerty v pizzerii');
      unmount();
    }
  }
}

describe('smoke', () => {
  it('všechny obrazovky – výchozí demo data', () => {
    store.reset();
    projit();
  });

  it('všechny obrazovky – po T-7 bez odpovědi, uzávěrce a v den koncertu', () => {
    store.reset();
    act(() => void store.nastavitCas(prahaNaInstant('2027-03-12', '10:00')));
    projit();
    act(() => void store.nastavitCas(prahaNaInstant('2027-03-18', '19:30')));
    projit();
  });
});
