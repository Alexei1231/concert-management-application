import { emailRole } from '../domain/notifikace';
import { smi } from '../domain/opravneni';
import { PristupOdepren } from '../components/spolecne';
import { SeznamZprav } from '../components/Zpravy';
import { useStore } from '../store/store';

/** FR-07, UC02 alt. 2a, FR-05 – upozornění koordinátorovi (simulované e-maily typu Upozornění). */
export function Upozorneni() {
  const { stav, role } = useStore();
  if (!smi(role, 'PROCES_SJEDNANI')) return <PristupOdepren />;
  const email = emailRole(stav, 'KOORDINATOR');
  const zpravy = stav.notifikace.filter((n) => n.prijemce === email);
  return (
    <div className="panel">
      <h1>Upozornění</h1>
      <SeznamZprav zpravy={zpravy} prazdne="Žádná upozornění." />
    </div>
  );
}
