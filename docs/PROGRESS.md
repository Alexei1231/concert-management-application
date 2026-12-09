# Progress – prototyp „Koncerty v pizzerii“ (Ú6)

Stav k 9. 12. 2026. Aplikace je hotová a ověřená. Repozitář je zatím jen lokálně, nic není pushnuté ani nasazené.

## Souhrn

| Oblast | Stav |
|---|---|
| Funkční požadavky FR-01 až FR-13 | ✅ všech 13 implementováno |
| Akceptační kritéria AC-01 až AC-20 | ✅ každé má aspoň jeden test |
| Jednotkové testy (`npm run test`) | ✅ 80/80 |
| Průchod scénáři v prohlížeči (`npm run test:e2e`) | ✅ 7/7 (TS-01 až TS-06 + další kontroly) |
| `npm run lint`, `npm run build` | ✅ bez chyb |
| Podklady v `docs/` | ✅ hotové; zbývají doplnit údaje týmu (viz níže) |
| Nasazení na GitHub Pages | ⏳ čeká na vytvoření repozitáře |
| Ruční ověření týmem | ⏳ čeká na tým |
| Protokol ověření (PDF, max. 2 strany) | ⏳ píše tým z podkladů v `docs/` |

## Postup podle CLAUDE.md kap. 15

| # | Krok | Stav | Commit |
|---|---|---|---|
| 1 | Inicializace projektu (Vite + React + TS, Vitest, ESLint, HashRouter, base path), workflow pro Pages | ✅ | `1a4db4c`, `3377257` |
| 2 | `types`, `clock`, `audit`, `opravneni`, `tokeny` + testy | ✅ | `1a4db4c` |
| 3 | Koncert a dohoda (FR-01 až FR-06) + AC-01 až AC-05, přechody kap. 9.1 | ✅ | `1a4db4c` |
| 4 | Rezervace (FR-09, FR-10) + AC-09 až AC-14 | ✅ | `1a4db4c` |
| 5 | Scheduler, milníky, náhrada, zrušení (FR-07, FR-08) + AC-06 až AC-08, AC-20 | ✅ | `1a4db4c` |
| 6 | Odbavení a vyúčtování (FR-11 až FR-13) + AC-15 až AC-18 | ✅ | `1a4db4c` |
| 7 | UI podle rolí, simulovaný čas, Odeslané zprávy, seed data | ✅ | `bdc2ce6` |
| 8 | Průchod TS-01 až TS-06 v buildnuté aplikaci, zápis výsledků | ✅ automatizovaně (Playwright + Edge) | `b952544` |
| 9 | Aktualizace POKRYTI, TRASOVATELNOST, NESOULADY, AI_LOG; nasazení | ✅ dokumenty / ⏳ nasazení | `3377257`, `b952544` |

## Funkční požadavky

| FR | Úloha TO-BE | Stav | Testy |
|---|---|---|---|
| FR-01 | Poptávka koncertu přijata | ✅ | FR-01 |
| FR-02 | Prověřit kapelu podle kritérií; Odmítnout kapelu | ✅ | AC-01 |
| FR-03 | Nabídnout volné termíny; Přijmout vybraný termín | ✅ | AC-02 |
| FR-04 | Připravit dohodu podle šablony | ✅ | AC-03 |
| FR-05 | Schválit dohodu s kapelou | ✅ | AC-04 |
| FR-06 | Odeslat dohodu k podpisu; Přijmout podepsanou dohodu | ✅ | AC-05 |
| FR-07 | T-7, T-1, Zajistit náhradní kapelu | ✅ | AC-06, AC-07, TS-03 |
| FR-08 | Rozeslat hostům zprávu o zrušení; Uplatnit storno | ✅ | AC-08 |
| FR-09 | Přijímat online rezervace a posílat potvrzení | ✅ | AC-09 až AC-12 |
| FR-10 | Uzávěrka rezervací (T-2); seznam hostů | ✅ | AC-13, AC-14 |
| FR-11 | Odbavit hosty a prodat vstupenky (odbavení) | ✅ | AC-15 |
| FR-12 | Sestavit vyúčtování; Vyplatit honorář převodem | ✅ | AC-16, AC-17 |
| FR-13 | Zkontrolovat vyúčtování | ✅ | AC-18 |

Nefunkční požadavky:
- NFR-02, NFR-03, NFR-04, NFR-05, NFR-10 jsou implementované a otestované (AC-19, AC-20 a testy NFR).
- NFR-01 je ověřený v prohlížeči na šířce 360 px.
- NFR-02, NFR-05 a NFR-09 jsou v prototypu zjednodušené (Z-01, Z-03, Z-04).
- NFR-06 a NFR-07 se v prototypu nedají ověřit (Z-05).

## Testovací scénáře (průchod v prohlížeči 9. 12. 2026)

| Scénář | Výsledek |
|---|---|
| TS-01 Happy path | ✅ prošel |
| TS-02 T-7 bez odpovědi → zrušení | ✅ prošel |
| TS-03 Náhradní kapela | ✅ prošel |
| TS-04 Kapacita a uzávěrka | ✅ prošel |
| TS-05 Vrácení dohody a vyúčtování | ✅ prošel |
| TS-06 T-1 bez odpovědi | ✅ prošel |
| Další kontroly (AC-19, AC-20, Zpožděné, NFR-01) | ✅ prošly |

Při průchodu se našly 2 chyby a obě jsou opravené:
- **E-1:** přetékání štítku na šířce 360 px.
- **E-2:** po uzávěrce zůstávalo aktivní tlačítko „Rezervovat“.

Detaily jsou v [TESTOVACI_SCENARE.md](TESTOVACI_SCENARE.md), snímky v [screenshots/](screenshots/).

## Podklady pro protokol

| Soubor | Obsah | Stav |
|---|---|---|
| [README.md](../README.md) | popis, návod k demu, spuštění | ✅ chybí jména autorů a odkaz na nasazení |
| [POKRYTI.md](POKRYTI.md) | které úlohy TO-BE prototyp pokrývá | ✅ |
| [TESTOVACI_SCENARE.md](TESTOVACI_SCENARE.md) | happy path a výjimky s výsledky | ✅ chybí sloupec „Ověřil tým“ |
| [TRASOVATELNOST.md](TRASOVATELNOST.md) | FR → modul → test | ✅ |
| [NESOULADY.md](NESOULADY.md) | zjednodušení Z-01–Z-08, nesoulady N-01–N-08, rozhodnutí R-01–R-18 | ✅ |
| [AI_LOG.md](AI_LOG.md) | nástroje, prompty, co bylo ověřeno, opraveno, odmítnuto | ✅ chybí doplnění týmu |

## Zbývá udělat (tým)

- [ ] Vytvořit repozitář na GitHubu (GitHub Education) a pushnout větev `main`.
- [ ] V nastavení repozitáře zvolit Settings → Pages → Source: **GitHub Actions** a ověřit, že workflow nasadil aplikaci.
- [ ] Doplnit do `README.md` jména autorů a odkaz na nasazenou verzi.
- [ ] Ručně projít TS-01 až TS-06 v nasazené aplikaci a vyplnit sloupec „Ověřil tým“.
- [ ] Rozhodnout o R-07, R-08 a R-11 (převod na náhradní kapelu): přijmout, nebo upravit?
- [ ] Opravit překlepy a názvy v BPMN modelu (N-06).
- [ ] Doplnit do `AI_LOG.md` další použité nástroje a návrhy AI, které tým odmítl.
- [ ] Napsat protokol ověření (PDF, max. 2 strany) podle šablony Ú6.
