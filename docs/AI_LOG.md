# Deník práce s AI

## Použité nástroje
- **Claude (chat)**: analýza a dokumenty Ú1–Ú5 (AS-IS, analýza problémů, TO-BE, analytické zadání).
- **Claude Code (model Claude Opus 5.5)**: prototyp Ú6 (kód, testy, podklady v `docs/`). Kontext dostal z `CLAUDE.md`.
- _další nástroje doplní tým_

Závislosti přidané AI (všechny standardní, bez serveru):
- react, react-dom, react-router-dom (HashRouter kvůli GitHub Pages),
- vite, @vitejs/plugin-react, typescript,
- vitest, jsdom, @testing-library/react / dom / jest-dom,
- eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, prettier.

Knihovna `date-fns` (kterou CLAUDE.md povoluje) přidána nebyla. Výpočty v pásmu Europe/Prague dělá vlastní malý modul `src/domain/cas.ts` nad `Intl`, pokrytý testem na zimní i letní čas.

---

## [9. 12. 2026] Inicializace a doménová vrstva (FR-01 až FR-13)
- **Nástroj:** Claude Code (Claude Opus 5.5)
- **Prompt (zkráceně):** „work according to claude.md“ (postup podle kap. 15 CLAUDE.md).
- **Co AI vytvořila:**
  - konfiguraci Vite + React + TS (strict), Vitest, ESLint (včetně pravidla, které mimo `clock.ts` zakazuje `Date.now()` a `new Date()` bez argumentu),
  - moduly `src/domain/*` (types, cas, clock, scheduler, koncert, dohoda, milniky, rezervace, vyuctovani, audit, opravneni, tokeny, notifikace),
  - testy AC-01 až AC-20 a doplňující testy z kap. 7.
- **Jak bylo ověřeno:**
  - 71 doménových testů,
  - test tabulky přechodů porovnává všech 81 kombinací stavů s kap. 9.1,
  - test chronologického pořadí časovačů při velkém skoku času.
- **Co bylo opraveno:**
  - Dva testy padaly kvůli chybě v testu, ne v aplikaci. `Intl.NumberFormat('cs-CZ')` odděluje tisíce nezlomitelnou mezerou, test čekal obyčejnou. Testovací e-mail kapely „Testovací kapela“ obsahoval diakritiku. Testy upraveny, chování aplikace se neměnilo.
  - V `scheduler.ts` AI nejdřív napsala zbytečně složitý a nečitelný výpočet okamžiku „kapela nevybrala termín do 3 dnů“. Nahrazen prostým „nabídka + 72 h“ (UC02 alt. 2a) a pokryt testem.
- **Co bylo odmítnuto:**
  - AI původně přidala e-mail kuchyni při zrušení koncertu. Odstraněno, protože FR-08 to nepožaduje (pravidlo „nepřidávat funkce mimo zadání“, R-18).
- **Rozhodnutí při nejasnostech:** zapsáno v NESOULADY.md jako R-06 až R-08 (token výběru termínu, převod na náhradní kapelu, odmítnutí náhradní kapelou) a N-06 (rozdílné názvy a překlepy v souboru BPMN modelu).

## [9. 12. 2026] Seed data, store, UI podle rolí
- **Nástroj:** Claude Code (Claude Opus 5.5)
- **Prompt:** pokračování podle CLAUDE.md kap. 15, kroky 7–8.
- **Co AI vytvořila:**
  - `store/seed.ts`: demo data nevznikají ručním zápisem objektů, ale přehráním procesu přes doménové funkce a simulovaný čas. Seed je tak zároveň integrační test happy path až po ukončení koncertu.
  - `store/store.ts`: persistence v localStorage, export, import, reset.
  - obrazovky v `pages/` a `components/`,
  - test komponent (AC-09, AC-19, FR-02) a smoke test všech obrazovek pro všechny role a tři časové situace.
- **Jak bylo ověřeno:**
  - `npm run lint`, `npm run test` (80 testů), `npm run build`,
  - smoke test vykreslí každou cestu včetně všech odkazů z odeslaných e-mailů.
  - **Ruční průchod scénáři v prohlížeči zatím neproběhl** (viz TESTOVACI_SCENARE.md).
- **Co bylo opraveno:**
  - Při úpravách kódu přes nástroje se escape sekvence `﻿` (BOM v importu CSV) dvakrát zapsala jako skutečný neviditelný znak a jednou úplně přišla o zpětné lomítko (regex `/^FEFF/`, který by BOM vůbec neodstranil). Chybu zachytil ESLint (`no-irregular-whitespace`). Přidán test na CSV s BOM a CRLF a kód přepsán na `charCodeAt(0) === 0xfeff`. Poučení: i drobnou „mechanickou“ úpravu od AI je potřeba ověřit testem.
  - Node 26 má vlastní globální `localStorage`, který v testech zastínil implementaci z jsdom (`localStorage.clear` padal). Do `src/setupTests.ts` doplněno úložiště v paměti.
  - Varování ESLint `react-refresh` vyřešeno přesunem nekomponentových exportů (`menu.ts`, `cislo.ts`).
- **Co bylo odmítnuto:** _doplní tým (např. návrhy UI, které tým nepřijal)_

## [9. 12. 2026] Průchod scénáři TS-01 až TS-06 v prohlížeči
- **Nástroj:** Claude Code (Claude Opus 5.5) + Playwright 1.49 ovládající Microsoft Edge.
- **Prompt:** „projdi scénáře v prohlížeči a zapiš výsledky“.
- **Co AI vytvořila:**
  - E2E testy `e2e/ts01-happy-path.e2e.ts` a `e2e/vyjimky.e2e.ts`, které klikají v buildnuté aplikaci podle TESTOVACI_SCENARE.md,
  - skript `npm run test:e2e`,
  - snímky obrazovky v `docs/screenshots/`.
- **Nové závislosti:** `@playwright/test`, `@types/node`. Používá se nainstalovaný Edge, prohlížeč se nestahuje.
- **Jak bylo ověřeno:** 7/7 scénářů prošlo. AI navíc prohlédla snímky obrazovky, protože testy nekontrolují vzhled.
- **Chyby aplikace nalezené v prohlížeči (unit testy je neodhalily):**
  - **E-1 (NFR-01):** na šířce 360 px přetékal v detailu koncertu dlouhý štítek „Vyžaduje akci: …“ (CSS `white-space: nowrap`). Opraveno v `styles.css`.
  - **E-2:** veřejná stránka po uzávěrce dál nabízela aktivní „Rezervovat“ a volná místa; „Rezervace jsou uzavřeny“ se ukázalo až po kliknutí. Nalezeno při prohlížení snímku. Teď se důvod zobrazí hned a tlačítko je neaktivní.
- **Chyby v testech (opraveny, nejde o chyby aplikace):**
  - nejednoznačné selektory, například řádek „T-7“ se našel i v historii,
  - regulární výraz pro částku: Intl odděluje tisíce nezlomitelnou mezerou.
  - Při ladění E-1 AI nejdřív třikrát neúspěšně zkoušela chybu izolovat. Příčinou bylo, že k přetečení dochází jen ve stavu po T-1 bez odpovědi, kdy štítek obsahuje nejdelší text. Pomohlo, že test při selhání vypisuje přetékající prvky.
- **Omezení:** průchod je automatizovaný, nejde o ruční klikání člověkem. Tým by měl scénáře projít i sám (sloupec „Ověřil tým“ v TESTOVACI_SCENARE.md).

## Co má tým ještě ověřit (kontrolní seznam pro protokol)
- [x] Průchod TS-01 až TS-06 v prohlížeči (automatizovaně, 9. 12. 2026). Výsledky jsou v TESTOVACI_SCENARE.md.
- [ ] Ruční průchod týmem v nasazené aplikaci a potvrzení ve sloupci „Ověřil tým“.
- [ ] Kontrola výpočtů vyúčtování ručně proti AC-16 (5 000 Kč × 80 % = 4 000 Kč).
- [ ] Kontrola, že texty e-mailů odpovídají TO-BE zprávám.
- [ ] Rozhodnutí R-07, R-08, R-11: přijmout, nebo upravit?
- [ ] NFR-01: ověřit na telefonu / v režimu 360 px.
- [ ] Opravit překlepy v BPMN modelu (N-06).
