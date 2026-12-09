# Koncerty v pizzerii – prototyp (úkol Ú6)

Spustitelný prototyp aplikace pro proces „Pořádání koncertu v pizzerii“, postavený podle analytického zadání Ú5 a TO-BE modelu (`docs/bpmn/koncert_pizzerie_TO-BE.bpmn`). Prototyp pokrývá:
- sjednání koncertu s kapelou (poptávka, prověření, termíny, dohoda, schválení, podpis),
- milníky T-7 a T-1 včetně náhradní kapely a zrušení,
- online a telefonické rezervace s uzávěrkou a seznamem hostů,
- odbavení hostů,
- vyúčtování s kontrolou majitelem.

**Autoři:** Jméno Příjmení 1, Jméno Příjmení 2
**Nasazená verze:** https://&lt;uzivatel&gt;.github.io/&lt;nazev-repozitare&gt;/ _(doplnit po nasazení)_

Aplikace je čistě statická (GitHub Pages), nemá backend. Data jsou v `localStorage` prohlížeče, e-maily jsou simulované a čas je simulovaný. Podrobnosti viz [docs/NESOULADY.md](docs/NESOULADY.md).

## Jak projít demo
1. Otevřete aplikaci. Při prvním spuštění se vytvoří demo data a simulovaný čas je **po 8. 3. 2027 10:00**.
2. V horní liště přepínejte **roli**: Koordinátor akcí, Majitel, Kuchyně, Obsluha. Přihlášení se v prototypu nahrazuje přepínačem.
3. **Simulovat datum:** tlačítka +1 h, +1 den, „Přejít na…“ a „Teď (skutečný čas)“. „Nejbližší časovače“ ukazují, co se stane dál (T-7, lhůty, uzávěrka, T-1), a tlačítkem „přejít“ k nim čas posunete. Čas nejde vrátit zpět, pro nový začátek je „Reset dat“.
4. **Odeslané zprávy** (Koordinátor, Majitel) obsahují všechny simulované e-maily. Odkazy v nich otevírají stránky kapely (výběr termínu, podpis dohody, potvrzení T-7/T-1) a hostů (zrušení rezervace).
5. Demo koncerty:
   - **Sýrová Pětka**: poptávka, začněte prověřením,
   - **The Pepperonis**: sjednáno na 18. 3., zkuste T-7 / T-1 / zrušení,
   - **Mozzarella Jazz Trio**: ukončeno 7. 3., připraveno na vyúčtování; použijte ukázkový soubor [`public/ukazkovy_import_pokladna.csv`](public/ukazkovy_import_pokladna.csv).
6. Testovací scénáře krok za krokem: [docs/TESTOVACI_SCENARE.md](docs/TESTOVACI_SCENARE.md).

## Spuštění lokálně
Vyžaduje Node.js 20+.
```bash
npm install
npm run dev       # vývojový server
npm run test      # testy (Vitest)
npm run lint      # ESLint
npm run build     # produkční build do dist/
npm run preview   # náhled buildu
npm run test:e2e  # průchod scénáři TS-01–TS-06 v prohlížeči (Playwright, lokálně Microsoft Edge;
                  # jiný prohlížeč: PW_CHANNEL=chrome npm run test:e2e)
```

## Nasazení
Workflow `.github/workflows/deploy.yml` při push do `main` spustí lint, testy a build. Pokud vše projde, nasadí aplikaci na GitHub Pages. V nastavení repozitáře je potřeba zvolit **Settings → Pages → Source: GitHub Actions**. Díky `base: './'` a HashRouteru funguje aplikace pod libovolným názvem repozitáře.

## Struktura
- `src/domain/`: čistá doménová logika bez Reactu (stavové přechody, časovače, kapacita, výpočty, tokeny, oprávnění) a testy v `__tests__/`
- `src/store/`: stav aplikace, persistence, demo data
- `src/pages/`, `src/components/`: obrazovky podle rolí
- `docs/`: podklady pro protokol:
  - [POKRYTI](docs/POKRYTI.md): co prototyp z TO-BE pokrývá,
  - [TESTOVACI_SCENARE](docs/TESTOVACI_SCENARE.md): happy path a výjimky,
  - [TRASOVATELNOST](docs/TRASOVATELNOST.md): FR → modul → test,
  - [NESOULADY](docs/NESOULADY.md): zjednodušení, nesoulady a rozhodnutí,
  - [AI_LOG](docs/AI_LOG.md): deník práce s AI.
