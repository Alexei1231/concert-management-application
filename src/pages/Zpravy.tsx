import { useState } from 'react';
import { smi } from '../domain/opravneni';
import { POPISEK_TYPU_NOTIFIKACE } from '../domain/popisky';
import type { TypNotifikace } from '../domain/types';
import { PristupOdepren } from '../components/spolecne';
import { SeznamZprav } from '../components/Zpravy';
import { useStore } from '../store/store';

/** IF-01, Z-02 – „Odeslané zprávy“ (Koordinátor, Majitel). */
export function Zpravy() {
  const { stav, role } = useStore();
  const [typ, setTyp] = useState<TypNotifikace | ''>('');
  if (!smi(role, 'HISTORIE_ZPRAVY')) return <PristupOdepren />;
  const zpravy = stav.notifikace.filter((n) => !typ || n.typ === typ);
  return (
    <div className="panel">
      <h1>Odeslané zprávy</h1>
      <p className="napoveda">
        E-maily se v prototypu neposílají – jsou simulované (Z-02). Odkazy pro kapelu a hosty otevřete přímo odsud (data jsou v tomto prohlížeči, Z-07).
      </p>
      <label htmlFor="typ-zpravy">Typ</label>
      <select id="typ-zpravy" value={typ} onChange={(e) => setTyp(e.target.value as TypNotifikace | '')} style={{ maxWidth: 300 }}>
        <option value="">Všechny ({stav.notifikace.length})</option>
        {(Object.keys(POPISEK_TYPU_NOTIFIKACE) as TypNotifikace[]).map((t) => (
          <option key={t} value={t}>
            {POPISEK_TYPU_NOTIFIKACE[t]}
          </option>
        ))}
      </select>
      <SeznamZprav zpravy={zpravy} />
    </div>
  );
}
