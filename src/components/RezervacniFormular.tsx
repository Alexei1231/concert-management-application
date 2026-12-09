import { useState, type FormEvent } from 'react';
import { textZbyvajiciMista } from '../domain/format';
import { duvodNelzeRezervovat, MAX_OSOB, validovatRezervaci, volnaMista, vytvoritRezervaci } from '../domain/rezervace';
import type { Aktor, Rezervace } from '../domain/types';
import { store, useStore } from '../store/store';
import { Hlaska } from './spolecne';

/**
 * FR-09, UC-S3, NFR-08 – rezervační formulář (jméno, telefon, e-mail, počet osob 1–8, souhlas).
 * Stejný formulář používá host online i obsluha pro telefonické rezervace.
 */
export function RezervacniFormular({ koncertId, kdo, onUspech }: { koncertId: string; kdo: Aktor; onUspech: (r: Rezervace) => void }) {
  const { stav } = useStore();
  const koncert = stav.koncerty.find((k) => k.id === koncertId);
  const [jmeno, setJmeno] = useState('');
  const [telefon, setTelefon] = useState('');
  const [email, setEmail] = useState('');
  const [pocet, setPocet] = useState('2');
  const [souhlas, setSouhlas] = useState(false);
  const [chyby, setChyby] = useState<Record<string, string>>({});
  const [chyba, setChyba] = useState('');

  const nelze = duvodNelzeRezervovat(stav, koncert);
  if (nelze || !koncert) return <Hlaska typ="info">{nelze}</Hlaska>;
  const volno = volnaMista(stav, koncert);

  function odeslat(e: FormEvent) {
    e.preventDefault();
    const vstup = { jmeno, telefon, email, pocet_osob: Number(pocet), souhlas_gdpr: souhlas };
    const ch = validovatRezervaci(vstup);
    setChyby(Object.fromEntries(ch.map((c) => [c.pole, c.zprava])));
    const r = store.provest((s) => vytvoritRezervaci(s, kdo, koncertId, vstup));
    if (!r.ok) {
      setChyba(r.chyba);
      if (r.kod === 'KAPACITA') setChyby({ pocet_osob: r.chyba });
      return;
    }
    setChyba('');
    setJmeno('');
    setTelefon('');
    setEmail('');
    setPocet('2');
    setSouhlas(false);
    onUspech(r.data.rezervace);
  }

  return (
    <form onSubmit={odeslat} noValidate>
      <p>
        <strong>{textZbyvajiciMista(volno)}</strong> (kapacita {koncert.kapacita})
      </p>
      <div className="dva-sloupce">
        <div className={chyby.jmeno ? 'chybne' : undefined}>
          <label htmlFor="rez-jmeno">Jméno a příjmení</label>
          <input id="rez-jmeno" type="text" value={jmeno} onChange={(e) => setJmeno(e.target.value)} autoComplete="name" />
          {chyby.jmeno && <div className="pole-chyba">{chyby.jmeno}</div>}
        </div>
        <div className={chyby.telefon ? 'chybne' : undefined}>
          <label htmlFor="rez-telefon">Telefon</label>
          <input id="rez-telefon" type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} autoComplete="tel" />
          {chyby.telefon && <div className="pole-chyba">{chyby.telefon}</div>}
        </div>
        <div className={chyby.email ? 'chybne' : undefined}>
          <label htmlFor="rez-email">E-mail</label>
          <input id="rez-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          {chyby.email && <div className="pole-chyba">{chyby.email}</div>}
        </div>
        <div className={chyby.pocet_osob ? 'chybne' : undefined}>
          <label htmlFor="rez-pocet">Počet osob (1–{MAX_OSOB})</label>
          <input id="rez-pocet" type="number" min={1} max={MAX_OSOB} step={1} value={pocet} onChange={(e) => setPocet(e.target.value)} />
          {chyby.pocet_osob && <div className="pole-chyba">{chyby.pocet_osob}</div>}
        </div>
      </div>
      <div className={chyby.souhlas_gdpr ? 'chybne' : undefined}>
        <label className="radek">
          <input type="checkbox" checked={souhlas} onChange={(e) => setSouhlas(e.target.checked)} />
          <span>Souhlasím se zpracováním osobních údajů pro účely rezervace. Údaje budou 30 dní po koncertu anonymizovány.</span>
        </label>
        {chyby.souhlas_gdpr && <div className="pole-chyba">{chyby.souhlas_gdpr}</div>}
      </div>
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <div className="akce">
        <button type="submit">Rezervovat</button>
      </div>
    </form>
  );
}
