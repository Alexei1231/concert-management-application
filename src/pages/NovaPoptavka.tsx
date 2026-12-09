import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { zalozitPoptavku, type VstupPoptavky } from '../domain/koncert';
import { smi } from '../domain/opravneni';
import { Hlaska, PristupOdepren } from '../components/spolecne';
import { store, useStore } from '../store/store';

const POLE: [keyof VstupPoptavky, string, string][] = [
  ['nazev', 'Název kapely *', 'text'],
  ['email', 'E-mail *', 'email'],
  ['kontaktni_osoba', 'Kontaktní osoba', 'text'],
  ['telefon', 'Telefon', 'tel'],
  ['zanr', 'Žánr', 'text'],
  ['odkaz_ukazky', 'Odkaz na ukázky', 'text'],
  ['reference', 'Reference', 'text'],
  ['pozadovany_termin_poznamka', 'Požadovaný termín (poznámka)', 'text'],
];

/** FR-01 – zprávová startovní událost „Poptávka koncertu přijata“ (formulář poptávky). */
export function NovaPoptavka() {
  const { role, kdo } = useStore();
  const navigate = useNavigate();
  const [v, setV] = useState<VstupPoptavky>({ nazev: '', email: '' });
  const [chyba, setChyba] = useState('');
  const [chybna, setChybna] = useState<string[]>([]);
  if (!smi(role, 'PROCES_SJEDNANI')) return <PristupOdepren />;

  function odeslat(e: FormEvent) {
    e.preventDefault();
    const r = store.provest((s) => zalozitPoptavku(s, kdo, v));
    if (!r.ok) {
      setChyba(r.chyba);
      setChybna(r.pole ?? []);
      return;
    }
    navigate(`/koncerty/${r.data.koncertId}`);
  }

  return (
    <form className="panel" onSubmit={odeslat} noValidate>
      <h1>Poptávka koncertu přijata</h1>
      <p className="napoveda">Zaevidujte poptávku kapely. Koncert vznikne ve stavu Poptávka. Požadovaný termín je jen informativní (R-01).</p>
      <div className="dva-sloupce">
        {POLE.map(([k, nazev, typ]) => (
          <div key={k} className={chybna.includes(k) ? 'chybne' : undefined}>
            <label htmlFor={`pop-${k}`}>{nazev}</label>
            <input id={`pop-${k}`} type={typ} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <Hlaska typ="chyba">{chyba}</Hlaska>
      <div className="akce">
        <button type="submit">Zaevidovat poptávku</button>
      </div>
    </form>
  );
}
