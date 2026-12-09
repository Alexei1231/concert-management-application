import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Lista, Navigace } from './components/Lista';
import { vychoziCesta } from './components/menu';
import { DetailKoncertu } from './pages/DetailKoncertu';
import { DohodaStranka } from './pages/DohodaStranka';
import { Kalendar } from './pages/Kalendar';
import { KapelaOdkaz } from './pages/KapelaOdkaz';
import { Kapely } from './pages/Kapely';
import { KeKontrole, KeSchvaleni } from './pages/Majitel';
import { NovaPoptavka } from './pages/NovaPoptavka';
import { Odbaveni, TelefonickaRezervace } from './pages/Obsluha';
import { Prehled } from './pages/Prehled';
import { SeznamHostu, SeznamyHostu } from './pages/SeznamyHostu';
import { Upozorneni } from './pages/Upozorneni';
import { VerejnyKoncert, ZrusitRezervaci } from './pages/Verejne';
import { Zpravy } from './pages/Zpravy';
import { useStore } from './store/store';

function Interni() {
  return (
    <>
      <Navigace />
      <main>
        <Outlet />
      </main>
    </>
  );
}

function Verejne() {
  return (
    <main>
      <Outlet />
    </main>
  );
}

function Uvod() {
  const { role } = useStore();
  return <Navigate to={vychoziCesta(role)} replace />;
}

export function Routy() {
  return (
    <>
      <Lista />
      <Routes>
        <Route element={<Interni />}>
          <Route index element={<Uvod />} />
          <Route path="koncerty" element={<Prehled />} />
          <Route path="koncerty/:id" element={<DetailKoncertu />} />
          <Route path="dohoda/:id" element={<DohodaStranka />} />
          <Route path="poptavka" element={<NovaPoptavka />} />
          <Route path="kapely" element={<Kapely />} />
          <Route path="kalendar" element={<Kalendar />} />
          <Route path="upozorneni" element={<Upozorneni />} />
          <Route path="ke-schvaleni" element={<KeSchvaleni />} />
          <Route path="ke-kontrole" element={<KeKontrole />} />
          <Route path="seznamy-hostu" element={<SeznamyHostu />} />
          <Route path="seznam-hostu/:id" element={<SeznamHostu />} />
          <Route path="telefonicka-rezervace" element={<TelefonickaRezervace />} />
          <Route path="odbaveni" element={<Odbaveni />} />
          <Route path="zpravy" element={<Zpravy />} />
          <Route path="*" element={<Uvod />} />
        </Route>
        {/* Kap. 8.9 – externí stránky bez přihlášení */}
        <Route element={<Verejne />}>
          <Route path="koncert/:id" element={<VerejnyKoncert />} />
          <Route path="rezervace/zrusit/:token" element={<ZrusitRezervaci />} />
          <Route path="kapela/:token" element={<KapelaOdkaz />} />
        </Route>
      </Routes>
    </>
  );
}

export function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routy />
    </HashRouter>
  );
}
