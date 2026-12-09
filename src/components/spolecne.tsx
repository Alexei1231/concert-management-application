import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PRISTUP_ODEPREN } from '../domain/opravneni';

export function Stitek({ stav, children }: { stav?: string; children: ReactNode }) {
  return <span className={`stitek ${stav ?? ''}`}>{children}</span>;
}

export function Hlaska({ typ, children }: { typ: 'chyba' | 'ok' | 'info' | 'varovani'; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={`hlaska ${typ}`} role={typ === 'chyba' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** Formulářové pole se zvýrazněním chyby (např. AC-03: chybějící storno podmínky). */
export function Pole({
  label,
  chyba,
  napoveda,
  children,
  htmlFor,
}: {
  label: string;
  chyba?: boolean;
  napoveda?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className={chyba ? 'chybne' : undefined}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {napoveda && <div className="napoveda">{napoveda}</div>}
    </div>
  );
}

/** NFR-02, AC-19 */
export function PristupOdepren() {
  return (
    <div className="panel">
      <h1>{PRISTUP_ODEPREN}</h1>
      <p>Vaše role nemá k této části aplikace přístup (matice oprávnění, NFR-02).</p>
      <Link to="/">Zpět na úvod</Link>
    </div>
  );
}
