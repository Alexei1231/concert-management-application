/** Testy klíčových komponent: AC-09 (formulář rezervace), AC-19 (dohoda pro Kuchyni), AC-04 (vrácení bez komentáře). */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { DetailKoncertu } from '../../pages/DetailKoncertu';
import { DohodaStranka } from '../../pages/DohodaStranka';
import { VerejnyKoncert } from '../../pages/Verejne';
import { store } from '../../store/store';

function koncertPodleKapely(nazev: string) {
  const s = store.get().stav;
  const kapela = s.kapely.find((k) => k.nazev === nazev)!;
  return s.koncerty.find((k) => k.kapela_id === kapela.id)!;
}

function zobrazit(cesta: string, vzor: string, prvek: React.ReactElement) {
  return render(
    <MemoryRouter initialEntries={[cesta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path={vzor} element={prvek} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  store.reset();
});

describe('UI', () => {
  it('AC-09: formulář bez souhlasu rezervaci neuloží a ukáže chybu', () => {
    const k = koncertPodleKapely('The Pepperonis');
    const pred = store.get().stav.rezervace.length;
    zobrazit(`/koncert/${k.id}`, '/koncert/:id', <VerejnyKoncert />);
    fireEvent.click(screen.getByRole('button', { name: 'Rezervovat' }));
    fireEvent.change(screen.getByLabelText('Jméno a příjmení'), { target: { value: 'Jan Novák' } });
    fireEvent.change(screen.getByLabelText('Telefon'), { target: { value: '777000111' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'jan@example.com' } });
    fireEvent.change(screen.getByLabelText('Počet osob (1–8)'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rezervovat' }));
    expect(screen.getAllByText(/Počet osob musí být celé číslo 1–8/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/nutný souhlas/).length).toBeGreaterThan(0);
    expect(store.get().stav.rezervace.length).toBe(pred);
    // oprava → uloží se a zobrazí kód
    fireEvent.change(screen.getByLabelText('Počet osob (1–8)'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Rezervovat' }));
    expect(store.get().stav.rezervace.length).toBe(pred + 1);
    expect(screen.getByText(/Kód rezervace:/)).toBeInTheDocument();
  });

  it('AC-19: role Kuchyně otevře dohodu → „Přístup odepřen“', () => {
    const k = koncertPodleKapely('The Pepperonis');
    store.nastavitRoli('KUCHYNE');
    zobrazit(`/dohoda/${k.id}`, '/dohoda/:id', <DohodaStranka />);
    expect(screen.getByRole('heading', { name: 'Přístup odepřen' })).toBeInTheDocument();
  });

  it('AC-19: majitel dohodu vidí', () => {
    const k = koncertPodleKapely('The Pepperonis');
    store.nastavitRoli('MAJITEL');
    zobrazit(`/dohoda/${k.id}`, '/dohoda/:id', <DohodaStranka />);
    expect(screen.getByRole('heading', { name: 'Dohoda s kapelou' })).toBeInTheDocument();
    expect(screen.getByText(/80 % z prodaného vstupného/)).toBeInTheDocument();
  });

  it('AC-02/UC02: koordinátor u prověřené kapely nabídne termíny; FR-02 bez kritérií nelze uložit', () => {
    store.nastavitRoli('KOORDINATOR');
    const k = koncertPodleKapely('Sýrová Pětka');
    zobrazit(`/koncerty/${k.id}`, '/koncerty/:id', <DetailKoncertu />);
    const ulozit = screen.getByRole('button', { name: 'Uložit výsledek prověření' });
    expect(ulozit).toBeDisabled();
    for (const name of ['krit-zanr', 'krit-reference', 'krit-honorar']) {
      fireEvent.click(document.querySelector(`input[name="${name}"]`)!);
    }
    expect(ulozit).toBeEnabled();
    fireEvent.click(ulozit);
    expect(koncertPodleKapely('Sýrová Pětka').stav).toBe('PROVERENO');
    expect(screen.getByRole('heading', { name: 'Nabídnout volné termíny' })).toBeInTheDocument();
  });
});
