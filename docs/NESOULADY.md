# Nesoulady a rozhodnutí

Dokument má tři části: (a) zjednodušení prototypu oproti zadání Ú5, (b) nesoulady mezi TO-BE procesem a aplikací, (c) rozhodnutí při nejasném zadání. Každá položka má ID, na které odkazují kód (komentáře) a testy.

## (a) Zjednodušení prototypu

| ID | Požadavek | Zjednodušení |
|---|---|---|
| Z-01 | NFR-02 | Místo přihlášení a hashovaných hesel je v horní liště přepínač rolí. Oprávnění podle matice (CLAUDE.md kap. 6.3) se kontrolují v doménové vrstvě (`src/domain/opravneni.ts`) i v UI. Atribut `Uzivatel.heslo_hash` z Ú5 se nepoužívá. HTTPS zajišťuje GitHub Pages. |
| Z-02 | IF-01, FR-02/06/07/08/09/10 | E-maily se neposílají. Simulují se jako záznamy v „Odeslaných zprávách“ s časem odeslání rovným aktuálnímu simulovanému času. „Do 1 minuty“ / „do 1 hodiny“ znamená okamžitě. |
| Z-03 | NFR-05 | Časovače neběží na serveru, ale na simulovaném čase (`src/domain/clock.ts`, `scheduler.ts`). Spouští se při každém posunu času. Zmeškaná spuštění se doženou při načtení aplikace a při importu dat. |
| Z-04 | NFR-09 | Denní zálohu databáze nahrazuje ruční „Export dat“ a „Import dat“ (JSON). |
| Z-05 | NFR-06, NFR-07 | Odezvu při 50 souběžných uživatelích ani dostupnost 99 % nelze ověřit, protože jde o klientskou aplikaci na GitHub Pages. **Neověřeno.** |
| Z-06 | FR-06 | IP adresa potvrzení dohody (Ú5, `Dohoda.podepsano_ip`) se neukládá, protože prototyp nemá server. Ukládá se jen čas potvrzení. |
| Z-07 | – | Data jsou jen v `localStorage` prohlížeče a každý prohlížeč má vlastní data. Kapela a host proto v demu otevírají odkazy z „Odeslaných zpráv“ ve stejném prohlížeči. Změny z jiné záložky se synchronizují. |
| Z-08 | FR-09, AC-11 | „Současné“ rezervace dvou hostů se v prototypu nedají vyvolat, protože neexistuje server. Store provádí akce sériově nad aktuálním stavem, takže druhá rezervace vidí stav po první a kapacitu nepřekročí. AC-11 je ověřeno testem doménové funkce. |

## (b) Nesoulady TO-BE ↔ aplikace

| ID | Nesoulad |
|---|---|
| N-01 | Úlohy „Přijmout podklady k plakátu“, „Vytvořit plakát podle šablony“ a „Zveřejnit koncert na firemních účtech“ v aplikaci nejsou, protože FR-10 (plakát) byl v Ú5 vypuštěn. Existuje jen veřejný odkaz na stránku koncertu s tlačítkem „Kopírovat odkaz“. |
| N-02 | Úlohy „Sestavit koncertní menu“, „Nakoupit suroviny podle počtu hostů“, „Připravit jídlo pro kapelu“ a „Připravovat jídla z menu“ v aplikaci nejsou. Kuchyně dostává jen e-mail s počtem hostů a vidí seznam hostů. |
| N-03 | Manuální úlohy („Přestavět sál podle plánu rozložení“, „Uklidit sál“, „Vrátit stoly na místo“) a úlohy dne koncertu („Přivítat kapelu a zkontrolovat zvukovou zkoušku“, časová událost „21:45 – připomenout konec“, „Obsluhovat hosty“) v aplikaci nejsou. „Ukončit koncert do 22:00“ je jen tlačítko, které mění stav na UKONČENO. |
| N-04 | Prodej vstupenek probíhá v pokladním systému mimo aplikaci. Aplikace jen importuje CSV (IF-03) nebo přijme ruční zadání. |
| N-05 | V TO-BE je zrušení koncertu možné jen po výpadku kapely (T-7 bez náhrady, T-1 bez potvrzení). FR-08 povoluje zrušení s libovolným důvodem. Aplikace se řídí FR-08 a storno počítá jen při výpadku kapely. |
| N-06 | Názvy prvků v souboru `docs/bpmn/koncert_pizzerie_TO-BE.bpmn` se místy liší od názvů v Ú5 / CLAUDE.md, např. „Připravit dohodu s kapelou podle šablony“ vs. „Připravit dohodu podle šablony“. Model obsahuje i překlepy: „Sestavit vyučtování koncertu“, „Příjimat online rezervace a posilat potvrzení“, „Uzávěrka rezervací (T-2(“, „Nahradní kapela zajištěna?“, „Přívítat kapely…“. Aplikace používá názvy z Ú5. **Doporučení pro tým:** opravit překlepy v modelu a sjednotit názvy. |
| N-07 | TO-BE nemá pro náhradní kapelu žádnou cestu „náhradní kapela dohodu odmítne“. Aplikace ji řeší podle R-08. |
| N-08 | Událost „Bez potvrzení do 12:00“ (T-1) vede v TO-BE přímo na zrušení. V aplikaci koordinátor dostane upozornění a koncert zruší ručně, protože FR-08 vyžaduje povinný důvod. |

## (c) Rozhodnutí při nejasném zadání

| ID | Rozhodnutí |
|---|---|
| R-01 | Termín z poptávky (FR-01) je jen poznámka. Závazný je až termín, který vybere kapela (FR-03). |
| R-02 | Ú5 má u Dohody stav VRÁCENA, ale FR-05 a AC-04 říkají NÁVRH. Použit stav NÁVRH + `komentar_majitele`. |
| R-03 | „Vypočte storno podle dohody“ (FR-08) vyžaduje číslo. Dohoda proto má kromě textu storno podmínek i povinné pole `storno_castka` (Kč). |
| R-04 | U koncertu sjednaného méně než 7 dní předem (po okamžiku D−7 09:00) se milník T-7 nevytváří. Milník T-1 se vytvoří. |
| R-05 | Výběr termínu stav koncertu nemění (zůstává PROVĚŘENO, mění se `datum`). Do auditu se zapíše přechod PROVERENO → PROVERENO s poznámkou. |
| R-06 | Ú5 neurčuje, kde je uložen token odkazu pro výběr termínu. Do entity Koncert byla přidána pole `nabidka_token`, `nabidka_odeslana_kdy` a `nabidka_token_pouzit`. Token platí nejdéle do posledního nabídnutého data (NFR-10). |
| R-07 | Převod na náhradní kapelu (FR-07): koncert přejde SJEDNANO → KE_SCHVALENI (kap. 9.1) a vznikne nová verze dohody ve stavu NÁVRH, předvyplněná z původní dohody. Koordinátor ji upraví a předá ke schválení. Když majitel náhradní dohodu vrátí, koncert zůstane v KE_SCHVALENI (přechod KE_SCHVALENI → PROVERENO platí jen pro první dohodu). |
| R-08 | Když náhradní kapela dohodu odmítne, koncert se vrátí do SJEDNANO s původní kapelou. Milník T-7 zůstane BEZ_ODPOVĚDI a koordinátor dostane upozornění. Může zkusit jinou náhradu, nebo koncert zrušit. Využívá se přechod ODESLANO_K_PODPISU → SJEDNANO. |
| R-09 | `vite.config.ts` má `base: './'` místo `'/<nazev-repozitare>/'`. S HashRouterem relativní cesty fungují pro libovolný název repozitáře, takže není nutné název znát předem. |
| R-10 | Hláška o kapacitě se skloňuje včetně slovesa: „Zbývá 1 místo“, „Zbývají 3 místa“, „Zbývá 5 míst“, při 0 „Koncert je vyprodaný“. AC-10 („Zbývají 3 místa“) je splněno. |
| R-11 | Když náhradní kapela podepíše dohodu až po D−1 09:00, milník T-1 se nevytvoří (okamžik už minul). Když nepodepíše do D−1 09:00, koordinátor dostane upozornění (kap. 9.1). Uzávěrka rezervací proběhne i během převodu na náhradu. |
| R-12 | Anonymizace (NFR-03) přepíše kromě jména, telefonu a e-mailu v rezervacích i adresu příjemce v simulovaných e-mailech hostům, protože jde o tytéž osobní údaje. Kód rezervace a počet osob zůstávají kvůli statistice. |
| R-13 | Ve „Sdíleném kalendáři akcí“ blokují termín koncerty ve stavech PROVĚŘENO (s vybraným termínem), KE_SCHVÁLENÍ, ODESLÁNO_K_PODPISU, SJEDNÁNO, UKONČENO a VYÚČTOVÁNO. NESJEDNÁNO a ZRUŠENO termín uvolňují. Nabídnout lze jen budoucí termíny. |
| R-14 | Rozšíření entit oproti Ú5 (jen technická nutnost): `Milnik.kapela_id` (kvůli převodu na náhradu), `Koncert.vytvoreno_kdy`, entita `SeznamHostu` (datový objekt TO-BE „Seznam hostů“), `AuditZaznam.koncert_id` (filtr historie). |
| R-15 | Telefon v rezervaci se kontroluje na tvar (9–16 číslic, volitelně „+“ a mezery), aby šlo hosta kontaktovat. Zadání výslovně uvádí jen povinnost pole. |
| R-16 | V liště simulovaného času je pomůcka „Nejbližší časovače“ s tlačítkem „přejít“. Jde jen o ovládání simulovaného času pro demo, ne o funkci procesu. |
| R-17 | Odkaz pro zrušení rezervace platí do uzávěrky (D−2 00:00). V potvrzovacím e-mailu je proto uvedeno „do D−3 23:59“. |
| R-18 | Zrušení koncertu se oznamuje jen hostům a kapele (FR-08). Kuchyni zpráva nechodí, protože to zadání nepožaduje. |
