# CLAUDE.md – Prototyp „Koncerty v pizzerii“ (úkol Ú6)

Tento soubor je hlavní zdroj kontextu pro Claude Code. Před každou změnou v kódu si ho přečti celý. Když se něco v zadání zdá nejasné nebo v rozporu, **neřeš to odhadem**: zapiš to do `docs/NESOULADY.md` nebo se zeptej uživatele.

Jazyk projektu: **čeština** (UI, dokumentace, commit zprávy). Identifikátory v kódu bez diakritiky (viz kap. 9).

---

## 0. Nejdůležitější pravidla (čti jako první)

1. **Stavíme přesně podle analytického zadání Ú5** (kap. 4–7 tohoto souboru). Nepřidávej funkce, které v zadání nejsou. Pokud je potřeba zjednodušení (prototyp nemá server, e-mail ani skutečný čas), zapiš ho do `docs/NESOULADY.md`.
2. **Trasovatelnost je hodnocená.** Každá funkce v kódu a každý test musí jít dohledat k ID požadavku (`FR-xx`, `NFR-xx`), Use Case (`UC0x`), akceptačnímu kritériu (`AC-xx`) a úloze v TO-BE modelu. Používej komentáře typu `// FR-09, AC-10` a názvy testů začínající ID kritéria.
3. **Názvy úloh z TO-BE modelu používej doslova** (kap. 3), v UI i v dokumentaci. Neparafrázuj je.
4. **Doménová logika je čistá a testovaná.** Stavové přechody, časovače, kapacita, výpočty a tokeny patří do `src/domain/` jako čisté funkce bez Reactu. Každé akceptační kritérium z kap. 7 má aspoň jeden test.
5. **Nikdy nevolej `Date.now()` ani `new Date()` bez argumentu** mimo modul hodin (`src/domain/clock.ts`). Aplikace má simulovaný čas (kap. 8.4), jinak nejdou otestovat T-7, T-1 a T-2.
6. **Aplikace musí běžet na GitHub Pages** (statický hosting, žádný backend). Data jsou v `localStorage`, e-maily jsou simulované (kap. 8).
7. **Veď deník práce s AI** v `docs/AI_LOG.md` (kap. 11). Bez něj nejde napsat protokol ověření, který je součástí hodnocení.
8. Před tím, než prohlásíš úkol za hotový: `npm run lint`, `npm run test` a `npm run build` musí projít bez chyb.
9. Za výsledek odpovídá tým, ne AI. Nedělej tiché „vylepšení“ zadání. Každou odchylku viditelně zdokumentuj.

---

## 1. Kontext kurzu a co se odevzdává

Tým (2 studenti, jména zatím zástupná: **Jméno Příjmení 1, Jméno Příjmení 2**) zpracovává v kurzu jeden proces v řadě navazujících úkolů:

| Úkol | Obsah | Stav |
|---|---|---|
| Ú1–Ú2 | AS-IS model procesu „Pořádání koncertu v pizzerii“ v BPMN 2.0 + průvodní zpráva | hotovo |
| Ú3 | Analýza problémových míst AS-IS (5 problémů, kvantifikace, Ishikawa, 5× Proč, cílové metriky) | hotovo |
| Ú4 | TO-BE model (`koncert_pizzerie_TO-BE.bpmn`) + průvodní zpráva | hotovo |
| Ú5 | Analytické zadání aplikace odvozené z TO-BE (požadavky, Use Case, datové entity) | hotovo |
| **Ú6** | **Spustitelný prototyp podle Ú5 + protokol ověření** | **tento repozitář** |

### Zadání Ú6 (doslova)
- Odevzdat: odkaz na GitHub repozitář (GitHub Education, případně nasazení na GitHub Pages) s jednoduchou spustitelnou aplikací vytvořenou s podporou AI podle zadání z Ú5 a krátký protokol ověření (PDF, max. 2 strany).
- Protokol obsahuje: které kroky TO-BE procesu prototyp pokrývá; testovací scénář happy path a alespoň jedné výjimky; použité AI nástroje a hlavní prompty; co tým po AI ověřoval, opravoval nebo odmítl; zjištěné nesoulady mezi procesem a aplikací.
- Hodnocení: funkčnost a pokrytí procesu, soulad se zadáním, kvalita ověření a kritická práce s AI. AI je pomocný nástroj, za výsledek odpovídá tým.
- Zadání Ú5 je zároveň vstupem pro předmět MEVYS.

Z toho plyne, co musí repozitář obsahovat:
- funkční aplikaci nasazenou na GitHub Pages,
- `README.md` s popisem, jmény autorů, odkazem na nasazenou verzi a návodem ke spuštění,
- `docs/POKRYTI.md`: které úlohy TO-BE prototyp pokrývá (kap. 3.3),
- `docs/TESTOVACI_SCENARE.md`: happy path a výjimky (kap. 10),
- `docs/AI_LOG.md`: použité nástroje, hlavní prompty, co bylo ověřeno, opraveno nebo odmítnuto (kap. 11),
- `docs/NESOULADY.md`: nesoulady mezi procesem a aplikací (kap. 12),
- `docs/TRASOVATELNOST.md`: FR → komponenta/modul → test.

Protokol (PDF, max. 2 strany) píše tým sám z těchto podkladů. Claude Code ho nevytváří, jen udržuje podklady aktuální.

---

## 2. Doména: pizzerie a koncerty (AS-IS a analýza Ú3)

### 2.1 AS-IS stav (výchozí situace)
Malá pizzerie pořádá zhruba 2 koncerty měsíčně (24 ročně). Sál má 60 míst (15 stolů), na koncert bývá kolem 15 rezervací. Průměrná útrata je 350 Kč na hosta, dobrovolné vstupné kolem 100 Kč, honorář kapely 6 500 Kč. Práce obsluhy stojí 250 Kč/h, čas majitele je oceněn na 400 Kč/h.

AS-IS model měl 3 dráhy pizzerie (Majitel, Kuchyně, Obsluha) a 2 externí účastníky (Kapela, Hosté). Většina práce ležela na majiteli (28 ze 48 prvků procesu). Proces byl plný neoficiálních obezliček: dohoda s kapelou jen přes Messenger, rezervace do papírového sešitu ze tří kanálů (telefon, Messenger, soukromý Instagram servírky), dobrovolné vstupné do kasičky bez účtenek, honorář v hotovosti z tržby, plakát dělaný přes soukromé účty, ozvučení půjčované a vracené u každého koncertu.

### 2.2 Problémová místa (Ú3)
| ID | Problém | Typ | Dopad za rok |
|---|---|---|---|
| P1 | Ruční příjem a zápis rezervací (3 kanály, sešit, dvojí a ztracené rezervace, no-show, kuchyně neví počet hostů) | obezlička, úzké hrdlo, duplicita | ~56 000 Kč |
| P2 | Neformální dohoda s kapelou a pozdní zjištění, že nedorazí (zjistí se až v den koncertu po nákupu a přestavbě sálu) | chybějící kontrolní bod, obezlička | ~17 000 Kč (cca 8,7 tis. Kč za incident, 2× ročně) |
| P3 | Hotovostní a nedokladované finance (kasička, nákup hotově z tržby, honorář bez dokladu, jídlo kapely jako skrytý náklad) | obezlička, duplicitní počítání | ~20 000 Kč + 66 000 Kč neevidováno |
| P4 | Opakované vyjednávání a koordinace soustředěná u majitele (kola zpráv kvůli termínu, ozvučení) | úzké hrdlo, zbytečná předávání | ~43 000 Kč |
| P5 | Propagace přes soukromé účty a předávání plakátu tam a zpět | zbytečné předávání, obezlička | ~9 000 Kč |

Celkem zhruba 145 000 Kč ročně. Nejzávažnější je P1.

### 2.3 Kořenové příčiny (5× Proč z Ú3)
- **Kořenová příčina A (k P1):** rezervace na koncerty nejsou řízené jako samostatný proces. Chybí vlastník, pravidla (uzávěrka, potvrzení, záloha), jednotná evidence a měření.
- **Kořenová příčina B (k P2):** chybí formalizovaný rámec spolupráce s kapelou, tedy písemná dohoda se storno podmínkami a potvrzovacími milníky. Riziko nese celé pizzerie a nikdo ho průběžně nehlídá.

### 2.4 Cílové metriky TO-BE (z Ú3, převzaté do Ú4)
| Metrika | AS-IS | Cíl TO-BE | Řeší |
|---|---|---|---|
| Podíl rezervací přijatých jedním kanálem | 0 % | ≥ 90 % | P1, P5 |
| Chybné rezervace (dvojí, ztracené) | 5–10 % | < 1 % | P1, A |
| No-show rezervací | 10–15 % | < 5 % | P1, A |
| Čas obsluhy na rezervace za koncert | 1,5 h | ≤ 0,25 h | P1 |
| Odchylka plánovaného a skutečného počtu hostů | ±30 % | ±10 % | P1 |
| Nevyužité suroviny koncertního menu | 15 % | ≤ 5 % | P1 |
| Koncerty s písemnou dohodou a potvrzením T-7 a T-1 | 0 % | 100 % | P2, B |
| Koncerty zrušené méně než 24 h předem | asi 8 % | < 2 % | P2, B |
| Hosté vyrozumění o zrušení do 1 h | ručně, neúplně | 100 % | P1, P2 |
| Doba sjednání koncertu | 3–7 dní, 1,5 kola | ≤ 2 dny, ≤ 1 kolo | P4 |
| Čas majitele na koncert | 4–5 h | ≤ 2 h | P4 |
| Dokladované vstupné | 0 % | 100 % | P3 |
| Vyhodnocení ziskovosti koncertu do 24 h | ne | 100 % koncertů | P3 |
| Podíl honoráře krytý vstupným | asi 77 % | ≥ 100 % | P3, B |

Metriky slouží jako kontext. Přehled metrik **není** v rozsahu prototypu (v Ú5 byl vypuštěn).

---

## 3. TO-BE proces (Ú4) – podklad pro prototyp

Soubor modelu: `koncert_pizzerie_TO-BE.bpmn` (bpmn.io / Camunda Modeler). Pokud je v repozitáři, ulož ho do `docs/bpmn/`.

### 3.1 Účastníci
- **Bazén Kapela** (externí, černá skříňka)
- **Bazén Hosté** (externí, černá skříňka)
- **Bazén Pizzerie** s pěti drahami:
  - **Majitel**: jen schvaluje dohodu a kontroluje vyúčtování (2 úlohy z 32).
  - **Koordinátor akcí**: nová role, vlastník procesu.
  - **Kuchyně**
  - **Obsluha**
  - **Rezervační systém**: systémová dráha se Service Tasky.

### 3.2 Průběh procesu a přesné názvy prvků

**A. Sjednání koncertu** (dráha Koordinátor akcí, schválení v dráze Majitel)
1. Zprávová startovní událost **„Poptávka koncertu přijata“** (zpráva „Poptávka koncertu“ od Kapely).
2. User Task **„Prověřit kapelu podle kritérií“**.
3. Brána **„Splňuje kapela kritéria?“**:
   - Ne → Send Task **„Odmítnout kapelu“** (zpráva „Odmítnutí“) → konec **„Koncert nesjednán“**.
   - Ano → pokračuje.
4. Send Task **„Nabídnout volné termíny“** (zpráva „Volné termíny“; datové úložiště **„Sdílený kalendář akcí“**).
5. Receive Task **„Přijmout vybraný termín“** (zpráva „Vybraný termín“; zápis do kalendáře).
6. Slučovací brána → User Task **„Připravit dohodu podle šablony“** (datový objekt **„Dohoda s kapelou (šablona)“**).
7. User Task **„Schválit dohodu s kapelou“** (dráha Majitel) → brána **„Dohoda schválena?“**:
   - Ne – upravit → zpět na „Připravit dohodu podle šablony“.
   - Ano → pokračuje.
8. Send Task **„Odeslat dohodu k podpisu“** (zpráva „Dohoda k podpisu“).
9. Receive Task **„Přijmout podepsanou dohodu“** (zpráva „Podepsaná dohoda“; datový objekt **„Podepsaná dohoda“**).
10. Brána **„Kapela dohodu podepsala?“**:
    - Ne → konec **„Koncert nesjednán“**.
    - Ano → paralelní příprava.

**B. Příprava** (paralelní brána, tři větve)
- Koordinátor: Receive Task **„Přijmout podklady k plakátu“** → **„Vytvořit plakát podle šablony“** → Send Task **„Zveřejnit koncert na firemních účtech“** (zpráva hostům „Pozvánka s odkazem na rezervaci“) → časová událost **„T-7 dní před koncertem“** → Send Task **„Vyžádat potvrzení účasti (T-7)“** → událostní brána **„Potvrdí kapela účast?“**:
  - zprávová událost **„Účast potvrzena“** → slučovací brána → pokračuje,
  - časová událost **„24 h bez odpovědi“** → User Task **„Zajistit náhradní kapelu“** → brána **„Náhradní kapela zajištěna?“**: Ano → slučovací brána → pokračuje; Ne → větev zrušení (bod D).
- Kuchyně: **„Sestavit koncertní menu“** (datový objekt **„Koncertní menu“**).
- Rezervační systém: Service Task **„Přijímat online rezervace a posílat potvrzení“** (smyčka; zprávy „Online rezervace“ a „Automatické potvrzení“; úložiště **„Rezervační databáze“**) → časová událost **„Uzávěrka rezervací (T-2)“** → Service Task **„Uzavřít rezervace a vytvořit seznam hostů“** (datový objekt **„Seznam hostů (počet osob, kontakty)“**).
- Paralelní spojení.

**C. Před koncertem a den koncertu**
1. Kuchyně: **„Nakoupit suroviny podle počtu hostů“** (vstup: Seznam hostů).
2. Časová událost **„T-1 den před koncertem“** → Send Task **„Ověřit příjezd kapely (T-1)“** → událostní brána **„Potvrdí kapela příjezd?“**:
   - **„Příjezd potvrzen“** → pokračuje,
   - **„Bez potvrzení do 12:00“** → větev zrušení (bod D).
3. Obsluha: časová událost **„Den koncertu“** → Manual Task **„Přestavět sál podle plánu rozložení“**.
4. Paralelně:
   - Koordinátor: **„Přivítat kapelu a zkontrolovat zvukovou zkoušku“** → časová událost **„21:45 – připomenout konec“** → **„Ukončit koncert do 22:00“**.
   - Kuchyně: **„Připravit jídlo pro kapelu“** → **„Připravovat jídla z menu“** (smyčka).
   - Obsluha: **„Odbavit hosty a prodat vstupenky“** (vstup: Seznam hostů; výstup: úložiště **„Pokladní systém“**) → **„Obsluhovat hosty“** (smyčka).
5. Paralelní spojení.

**D. Zrušení koncertu** (z T-7 bez náhrady nebo z T-1 bez potvrzení)
- Slučovací brána → Service Task **„Rozeslat hostům zprávu o zrušení“** (vstup: Rezervační databáze; zpráva „Zpráva o zrušení“) → Send Task **„Uplatnit storno podle dohody“** (zpráva „Uplatnění storna“) → ukončující koncová událost (terminate) **„Koncert zrušen včas“**.

**E. Po koncertu** (paralelně)
- Koordinátor: **„Sestavit vyúčtování koncertu“** (vstup: Pokladní systém; výstup: **„Vyúčtování koncertu“**) → Send Task **„Vyplatit honorář převodem“** (výstup: **„Doklad o výplatě“**) → Majitel: User Task **„Zkontrolovat vyúčtování“**.
- Obsluha: **„Uklidit sál“** → **„Vrátit stoly na místo“**.
- Paralelní spojení → konec **„Koncert uskutečněn a vyúčtován“**.

### 3.3 Co prototyp z TO-BE pokrývá

| Úloha / prvek TO-BE | Typ | Prototyp | Požadavek |
|---|---|---|---|
| Poptávka koncertu přijata | Start (zpráva) | ANO: formulář poptávky | FR-01 |
| Prověřit kapelu podle kritérií | User Task | ANO | FR-02, UC01 |
| Odmítnout kapelu | Send Task | ANO (simulovaný e-mail) | FR-02 |
| Nabídnout volné termíny | Send Task | ANO | FR-03, UC02 |
| Přijmout vybraný termín | Receive Task | ANO (stránka kapely přes token) | FR-03, UC02 |
| Připravit dohodu podle šablony | User Task | ANO | FR-04, UC02 |
| Schválit dohodu s kapelou | User Task | ANO | FR-05 |
| Odeslat dohodu k podpisu / Přijmout podepsanou dohodu | Send / Receive Task | ANO | FR-06, UC02 |
| Přijmout podklady k plakátu, Vytvořit plakát, Zveřejnit koncert | Task | NE (FR-10 vypuštěn z Ú5); veřejná stránka koncertu s rezervací je ANO jako součást FR-09 | – |
| T-7, Vyžádat potvrzení účasti (T-7), 24 h bez odpovědi | Timer, Send Task | ANO (simulovaný čas) | FR-07 |
| Zajistit náhradní kapelu | User Task | ANO | FR-07 |
| Sestavit koncertní menu | Task | NE (mimo zadání) | – |
| Přijímat online rezervace a posílat potvrzení | Service Task | ANO | FR-09 |
| Uzávěrka rezervací (T-2), Uzavřít rezervace a vytvořit seznam hostů | Timer, Service Task | ANO | FR-10 |
| Nakoupit suroviny podle počtu hostů | Task | ČÁSTEČNĚ: kuchyně vidí počet osob a dostane e-mail; samotný nákup je mimo aplikaci | FR-10 |
| T-1, Ověřit příjezd kapely (T-1), Bez potvrzení do 12:00 | Timer, Send Task | ANO | FR-07 |
| Rozeslat hostům zprávu o zrušení | Service Task | ANO | FR-08 |
| Uplatnit storno podle dohody | Send Task | ANO | FR-08 |
| Den koncertu, Přestavět sál | Timer, Manual Task | NE (manuální práce) | – |
| Přivítat kapelu, 21:45, Ukončit koncert do 22:00 | Task, Timer | ČÁSTEČNĚ: tlačítko „Ukončit koncert“ (stav UKONČENO) | podpůrné pro FR-12 |
| Připravit jídlo pro kapelu, Připravovat jídla z menu, Obsluhovat hosty | Task | NE (mimo aplikaci) | – |
| Odbavit hosty a prodat vstupenky | Task | ANO: odbavení podle seznamu; prodej vstupenek je v pokladním systému (import CSV) | FR-11, FR-12 |
| Sestavit vyúčtování koncertu | Task | ANO | FR-12, UC03 |
| Vyplatit honorář převodem | Send Task | ANO (evidence výplaty s dokladem) | FR-12 |
| Zkontrolovat vyúčtování | User Task | ANO | FR-13, UC03 |
| Uklidit sál, Vrátit stoly na místo | Manual Task | NE (manuální práce) | – |

Tuto tabulku udržuj aktuální v `docs/POKRYTI.md`.

---

## 4. Funkční požadavky (Ú5 – odevzdaná verze, závazná)

Priorita MoSCoW: M = Must, S = Should, C = Could, W = Won't. Všechny níže jsou **Must** a musí být implementované.

| ID | Požadavek | Vazba na TO-BE | Priorita |
|---|---|---|---|
| FR-01 | Koordinátor zaeviduje poptávku: kapela (název, kontakt, e-mail, telefon, žánr, odkaz na ukázky, reference) a požadovaný termín. Koncert vznikne ve stavu POPTÁVKA. | Poptávka koncertu přijata | M |
| FR-02 | Koordinátor vyplní kontrolní seznam kritérií (ukázky odpovídají žánru, min. 1 reference, honorář v limitu). Při „Nevyhovuje“ systém odešle odmítací e-mail a koncert je NESJEDNÁNO. | Prověřit kapelu podle kritérií; Odmítnout kapelu | M |
| FR-03 | Sdílený kalendář termínů: koordinátor nabídne kapele 1–5 volných termínů, kapela vybere jeden přes odkaz a termín se zablokuje. | Nabídnout volné termíny; Přijmout vybraný termín | M |
| FR-04 | Generování dohody ze šablony s povinnými poli: datum, čas příjezdu, konec max. 22:00, technika (vlastní ozvučení kapely), honorář v % z prodaného vstupného, storno podmínky, milníky T-7 a T-1. Neúplnou dohodu nelze předat ke schválení. | Připravit dohodu podle šablony | M |
| FR-05 | Majitel dohodu schválí, nebo vrátí s povinným komentářem (stav NÁVRH). | Schválit dohodu s kapelou | M |
| FR-06 | Po schválení systém odešle dohodu kapele s jednorázovým odkazem; potvrzení uloží s časem (SJEDNÁNO), odmítnutí ukončí koncert (NESJEDNÁNO) a uvolní termín. | Odeslat dohodu k podpisu; Přijmout podepsanou dohodu | M |
| FR-07 | Systém automaticky odešle kapele žádost o potvrzení v T-7 a T-1 (v 09:00). Bez odpovědi do 24 h (T-7), resp. do 12:00 (T-1) upozorní koordinátora; při výpadku v T-7 nabídne seznam náhradních kapel. | Vyžádat potvrzení účasti (T-7); Ověřit příjezd kapely (T-1); Zajistit náhradní kapelu | M |
| FR-08 | Koordinátor zruší koncert s povinným důvodem. Systém vypočte storno podle dohody, odešle ho kapele a do 1 hodiny rozešle zprávu všem hostům s platnou rezervací. | Uplatnit storno podle dohody; Rozeslat hostům zprávu o zrušení | M |
| FR-09 | Online rezervační formulář (jméno, telefon, e-mail, počet osob 1–8, souhlas se zpracováním údajů) s kontrolou kapacity (výchozí 60 míst). Po uložení systém do 1 minuty odešle e-mail s kódem rezervace. Obsluha do stejného formuláře zadává telefonické rezervace. | Přijímat online rezervace a posílat potvrzení | M |
| FR-10 | V T-2 v 00:00 systém automaticky uzavře rezervace a vytvoří seznam hostů se součtem osob; kuchyně dostane e-mail s počtem osob. | Uzavřít rezervace a vytvořit seznam hostů; Nakoupit suroviny podle počtu hostů | M |
| FR-11 | Obsluha v den koncertu vyhledá rezervaci podle jména nebo kódu a označí příchod hosta. | Odbavit hosty a prodat vstupenky | M |
| FR-12 | Koordinátor sestaví vyúčtování (vstupné a tržba z pokladního systému, suroviny, jídlo pro kapelu); systém vypočte honorář podle dohody. Výplatu honoráře převodem eviduje s číslem dokladu. | Sestavit vyúčtování koncertu; Vyplatit honorář převodem | M |
| FR-13 | Majitel vyúčtování schválí (pak je needitovatelné), nebo ho vrátí s komentářem. | Zkontrolovat vyúčtování | M |

### 4.1 Upřesnění požadavků (z podrobné verze zadání; závazné pro implementaci)
Odevzdaná verze Ú5 je stručná. Tato upřesnění pocházejí z podrobné pracovní verze zadání (`analyticke_zadani_aplikace.txt`) a jsou s ní v souladu:

- **FR-01:** povinné: název kapely, e-mail. Ostatní pole volitelná. Požadovaný termín je jen informativní poznámka; závazný termín vzniká až výběrem ve FR-03.
- **FR-02:** kontrolní seznam má 3 kritéria (Ano/Ne + volitelná poznámka): (1) ukázky odpovídají žánru podniku, (2) alespoň 1 reference, (3) honorář v limitu podniku. Výsledek nelze uložit, dokud nejsou všechna kritéria vyplněná. Výsledek „Vyhovuje“/„Nevyhovuje“ volí koordinátor (není automaticky odvozen z kritérií, ale UI může předvyplnit „Nevyhovuje“, pokud je některé kritérium Ne). Výsledek se uloží do `Kapela.vysledek_provereni`.
- **FR-03:** nabídnout lze jen termíny, které nejsou obsazené jiným koncertem ve stavu SJEDNÁNO, ODESLÁNO_K_PODPISU, KE_SCHVÁLENÍ nebo PROVĚŘENO s již vybraným termínem. Termín je obsazený od okamžiku, kdy ho kapela vybere. Kapela nevybere termín do 3 dnů → upozornění koordinátorovi (jen upozornění, nic se neruší).
- **FR-04:** šablona předvyplní kapelu a termín. Povinná pole: datum (z výběru), čas příjezdu, čas začátku, čas konce (≤ 22:00), technické zajištění (výchozí text „Kapela veze vlastní ozvučení“), honorář v % (0–100), storno podmínky (text) a **storno částka v Kč** (viz kap. 12, rozhodnutí R-03). Milníky T-7 a T-1 se dopočítají z data automaticky a v dohodě se zobrazí.
- **FR-05:** „Vrátit“ bez komentáře není povoleno (tlačítko neaktivní nebo validační chyba). Vrácená dohoda je ve stavu NÁVRH a komentář majitele se koordinátorovi zobrazí.
- **FR-06:** schválení majitelem dohodu rovnou odešle (stav ODESLANÁ). Odkaz pro kapelu je jednorázový: po potvrzení nebo odmítnutí zobrazí „Odkaz již byl použit“. Ukládá se čas potvrzení. IP adresu prototyp neukládá (není server, kap. 12).
- **FR-07:** viz časovače v kap. 8.5. Na upozornění koordinátor reaguje: po T-7 „Zajistit náhradní kapelu“ nebo „Zrušit koncert“; po T-1 jen „Zrušit koncert“. Náhradní kapely = kapely s příznakem `nahradni = true` a `vysledek_provereni = VYHOVUJE`. Převedení na náhradní kapelu vytvoří novou verzi dohody pro novou kapelu (termín zůstává) a dohoda projde znovu FR-04 až FR-06; koncert je do podpisu ve stavu KE_SCHVÁLENÍ / ODESLÁNO_K_PODPISU a po podpisu znovu SJEDNÁNO s milníkem T-7 označeným jako vyřešený náhradou.
- **FR-08:** důvod je povinný. Storno: pokud ke zrušení vede výpadek kapely (některý milník BEZ_ODPOVEDI), storno = `Dohoda.storno_castka`; jinak 0 Kč a v e-mailu kapele je jen oznámení o zrušení. Všem rezervacím ve stavu POTVRZENA se pošle e-mail a jejich stav se změní na ZRUSENA_KONCERTEM. Koncert přejde do stavu ZRUŠENO.
- **FR-09:** validace: jméno, telefon a e-mail povinné, e-mail ve správném formátu, počet osob celé číslo 1–8, souhlas musí být zaškrtnutý. Rezervace je možná jen pro koncert ve stavu SJEDNÁNO a před uzávěrkou. Kapacita: součet `pocet_osob` platných rezervací (stav POTVRZENA) + nová ≤ `Koncert.kapacita`. Při překročení zobraz „Zbývají N místa“ (správně skloňuj: 1 místo, 2–4 místa, 5+ míst, 0 → „Koncert je vyprodaný“). Kód rezervace: 6 znaků z abecedy bez zaměnitelných znaků (A–Z bez O, I; 2–9), unikátní. Potvrzovací e-mail obsahuje kód a odkaz pro zrušení rezervace (zrušení hostem možné do uzávěrky, stav ZRUSENA_HOSTEM). Telefonická rezervace: obsluha vyplní tentýž formulář v interní části, `kanal = TELEFON`, platí stejná pravidla.
- **FR-10:** uzávěrka v 00:00 dne D−2 (D = datum koncertu). Po uzávěrce: formulář nepřijímá nové rezervace ani rušení, vznikne seznam hostů (jméno, počet osob, telefon, kód) se součtem osob a kuchyně dostane e-mail „Počet hostů na koncert …: N osob“ s odkazem na seznam. Seznam vidí role Kuchyně, Obsluha, Koordinátor, Majitel a lze ho vytisknout (tisková CSS stránka).
- **FR-11:** dostupné v den koncertu (simulované datum = datum koncertu) pro roli Obsluha. Vyhledání podle části jména (bez ohledu na diakritiku a velikost písmen) nebo podle kódu. Označení příchodu nastaví `prisel = true`, lze ho vrátit. Zobraz počet přišlých a nepřišlých osob.
- **FR-12:** vyúčtování lze sestavit, až je koncert UKONČENO. Vstupné a tržba: import CSV z pokladního systému (formát v kap. 8.7) **nebo** ruční zadání. Dále ruční zadání nákladů na suroviny a jídla pro kapelu. Výpočty v kap. 8.6. Evidence výplaty: datum, částka (předvyplněná vypočteným honorářem), číslo dokladu. Bez čísla dokladu nelze vyúčtování předat ke kontrole. Pokud vyúčtování není UZAVRENO do 24 h od konce koncertu (`datum + cas_konce + 24 h`), zobraz štítek „Zpožděné“.
- **FR-13:** majitel schválí (stav UZAVRENO, koncert VYÚČTOVÁNO, všechna pole needitovatelná) nebo vrátí s povinným komentářem (stav VRACENO, koordinátor opraví a znovu předá).

---

## 5. Nefunkční požadavky (Ú5)

| ID | Požadavek | Priorita | Jak v prototypu |
|---|---|---|---|
| NFR-01 | Webová responzivní aplikace použitelná na mobilu (od 360 px) i tabletu u vstupu. | M | Responzivní layout, testuj šířku 360 px. |
| NFR-02 | Přístup podle rolí; interní část jen po přihlášení; hesla jako hash (bcrypt/argon2); pouze HTTPS. | M | ZJEDNODUŠENO: přepínač rolí místo přihlášení (statický web bez serveru). Kontrola oprávnění v doménové vrstvě i v UI podle matice v kap. 6.2. GitHub Pages běží na HTTPS. Zapsat do NESOULADY. |
| NFR-03 | GDPR: povinný souhlas u rezervace; osobní údaje hostů se 30 dní po koncertu automaticky anonymizují. | M | Souhlas povinný. Anonymizační úloha běží při posunu simulovaného času (kap. 8.5). |
| NFR-04 | Auditní stopa změn stavu koncertu, dohody a vyúčtování (čas, uživatel), záznamy nelze mazat. | M | Entita AuditZaznam, append-only. Každý stavový přechod zapisuje záznam. Stránka „Historie“ u koncertu. |
| NFR-05 | Časovače (T-7, T-1, T-2, 24 h, 12:00) běží v pásmu Europe/Prague; zmeškané spuštění se provede do 15 min po obnovení serveru. | M | ZJEDNODUŠENO: simulované hodiny; časovače se vyhodnocují při každé změně času a při načtení aplikace (zmeškaná spuštění se doženou). Časy se počítají jako místní čas Europe/Prague. |
| NFR-06 | Odezva do 2 s při 50 souběžných uživatelích. | S | Neměřitelné bez serveru; aplikace je klientská. Zapsat do NESOULADY. |
| NFR-07 | Dostupnost veřejného formuláře min. 99 % měsíčně. | S | GitHub Pages. Zapsat do NESOULADY jako neověřeno. |
| NFR-08 | Host dokončí rezervaci max. ve 3 krocích a do 1 minuty; rozhraní v češtině. | S | Formulář na 1 obrazovce: stránka koncertu → formulář → potvrzení. |
| NFR-09 | Denní záloha databáze uchovávaná 30 dní. | S | NAHRAZENO: export/import dat do JSON souboru. Zapsat do NESOULADY. |
| NFR-10 | Jednorázové odkazy pro kapelu a hosty: náhodný token min. 32 znaků, platný nejdéle do data koncertu. | M | `crypto.getRandomValues`, 32+ znaků, URL-safe. Token po použití nebo po datu koncertu neplatí. |

---

## 6. Use Case (Ú5)

### 6.1 Odevzdané Use Case

**UC01: Prověřit kapelu** (User Task „Prověřit kapelu podle kritérií“)
- Aktér: Koordinátor akcí
- Vstupní podmínka: Koordinátor je přihlášen, poptávka je zaevidována ve stavu POPTÁVKA.
- Hlavní scénář:
  1. Koordinátor otevře poptávku.
  2. Systém zobrazí údaje kapely a kontrolní seznam kritérií.
  3. Koordinátor u každého kritéria zvolí Ano/Ne, případně doplní poznámku.
  4. Koordinátor zvolí výsledek „Vyhovuje“.
  5. Systém uloží výsledek, koncert přejde do stavu PROVĚŘENO.
- Alternativy: 4a. Výsledek „Nevyhovuje“ → systém odešle kapele odmítací e-mail, koncert je NESJEDNÁNO.
- Akceptační kritérium: Při „Nevyhovuje“ je koncert NESJEDNÁNO a kapela do 1 minuty dostane odmítací e-mail. Výsledek nelze uložit, dokud nejsou vyplněna všechna kritéria.

**UC02: Připravit dohodu podle šablony** (User Task „Připravit dohodu podle šablony“ + Nabídnout volné termíny, Přijmout vybraný termín, Odeslat dohodu k podpisu, Přijmout podepsanou dohodu)
- Aktér: Koordinátor akcí (sekundárně Kapela)
- Vstupní podmínka: Koncert je ve stavu PROVĚŘENO.
- Hlavní scénář:
  1. Koordinátor vybere v kalendáři 1–5 volných termínů a odešle nabídku.
  2. Kapela přes odkaz vybere termín, systém ho zablokuje.
  3. Koordinátor otevře šablonu dohody, systém předvyplní kapelu a termín.
  4. Koordinátor doplní čas příjezdu, techniku, % honoráře a storno.
  5. Systém zkontroluje povinná pole a předá dohodu majiteli ke schválení.
  6. Po schválení systém odešle dohodu kapele, kapela ji potvrdí.
  7. Systém uloží potvrzení, koncert je SJEDNÁNO a naplánují se milníky T-7 a T-1.
- Alternativy:
  - 2a. Kapela nevybere termín do 3 dnů → upozornění koordinátorovi.
  - 5a. Chybí povinné pole → dohodu nelze předat, pole se zvýrazní.
  - 6a. Kapela dohodu odmítne → NESJEDNÁNO, termín se uvolní.
- Akceptační kritérium: Vybraný termín je v kalendáři obsazený a nelze ho nabídnout jiné kapele. Dohodu bez storno podmínek nelze předat ke schválení. Po potvrzení je dohoda PODEPSANÁ s časem a opětovné otevření odkazu ukáže „Odkaz již byl použit“.

**UC03: Zkontrolovat vyúčtování** (User Task „Zkontrolovat vyúčtování“ + Sestavit vyúčtování koncertu, Vyplatit honorář převodem)
- Aktér: Koordinátor akcí, Majitel
- Vstupní podmínka: Koncert je ve stavu UKONČENO.
- Hlavní scénář:
  1. Koordinátor naimportuje data z pokladního systému (nebo je zadá ručně).
  2. Doplní náklady na suroviny a jídlo pro kapelu.
  3. Systém vypočte honorář podle dohody a výsledek koncertu.
  4. Koordinátor zaeviduje výplatu s číslem dokladu a předá ke kontrole.
  5. Majitel vyúčtování schválí.
  6. Vyúčtování je UZAVŘENO, koncert VYÚČTOVÁNO.
- Alternativy:
  - 4a. Chybí číslo dokladu → předání ke kontrole není možné.
  - 5a. Majitel vrátí s komentářem → VRÁCENO, koordinátor opraví.
- Akceptační kritérium: Při vstupném 5 000 Kč a honoráři 80 % systém vypočte honorář 4 000 Kč. Uzavřené vyúčtování nelze upravit. Vyúčtování lze uzavřít nejpozději 24 h po konci koncertu, jinak se zobrazí jako zpožděné.

### 6.2 Doplňkové scénáře (z podrobné verze zadání, implementovat také – kryjí FR-05, FR-07, FR-08, FR-09)

**UC-S1 Schválit dohodu** (Majitel; User Task „Schválit dohodu s kapelou“): systém upozorní majitele (simulovaný e-mail) → majitel si dohodu prohlédne → „Schválit“ (uloží čas, dohoda se odešle kapele) / „Vrátit“ s povinným komentářem (NÁVRH, upozornění koordinátorovi).

**UC-S2 Řešit výpadek kapely** (Koordinátor; User Task „Zajistit náhradní kapelu“): spouštěč = milník BEZ_ODPOVEDI. Po T-7: seznam náhradních kapel → převod koncertu na náhradu → nová dohoda (UC02 od kroku 3); když náhrada není → zrušení (FR-08). Po T-1: rovnou zrušení.

**UC-S3 Vytvořit online rezervaci** (Host / Obsluha; Service Task „Přijímat online rezervace a posílat potvrzení“): veřejná stránka koncertu → „Rezervovat“ → formulář s počtem volných míst → kontrola kapacity → uložení s kódem → potvrzovací e-mail. Alternativy: kapacita překročena → neuloží se, zobrazí zbývající místa; po uzávěrce → „Rezervace jsou uzavřeny“.

### 6.3 Matice oprávnění (role)
| Akce | Koordinátor | Majitel | Kuchyně | Obsluha | Host | Kapela |
|---|---|---|---|---|---|---|
| Poptávka, prověření, termíny, dohoda (návrh) | ✔ | čtení | – | – | – | – |
| Schválit / vrátit dohodu | – | ✔ | – | – | – | – |
| Výběr termínu, potvrzení dohody a milníků | – | – | – | – | – | ✔ (token) |
| Náhradní kapela, zrušení koncertu | ✔ | čtení | – | – | – | – |
| Online rezervace, zrušení vlastní rezervace | – | – | – | – | ✔ (veřejně / token) | – |
| Telefonická rezervace | ✔ | – | – | ✔ | – | – |
| Seznam hostů | ✔ | ✔ | ✔ (čtení) | ✔ | – | – |
| Odbavení hostů | ✔ | – | – | ✔ | – | – |
| Vyúčtování, výplata | ✔ | čtení | – | – | – | – |
| Schválit / vrátit vyúčtování | – | ✔ | – | – | – | – |
| Historie (audit), odeslané zprávy | ✔ | ✔ | – | – | – | – |

Kuchyně nesmí vidět dohodu (AC-19: „Přístup odepřen“).

---

## 7. Akceptační kritéria (testy)

Každé kritérium má test v `src/domain/__tests__/` nebo `tests/` s názvem začínajícím ID (např. `it('AC-10: ...')`). Mapování na odevzdaná FR (číslování z Ú5):

| ID | FR | Kritérium (Dáno / Když / Pak) |
|---|---|---|
| AC-01 | FR-02 | Když koordinátor zvolí „Nevyhovuje“, pak je koncert NESJEDNÁNO a kapela do 1 min dostane odmítací e-mail (v prototypu: zpráva v odeslaných zprávách okamžitě). |
| AC-02 | FR-03 | Dáno: volný termín 12. 3. Když ho kapela vybere, pak je v kalendáři obsazený a nelze ho nabídnout jiné kapele. |
| AC-03 | FR-04 | Když koordinátor předává dohodu bez storno podmínek, pak systém předání odmítne a pole zvýrazní. |
| AC-04 | FR-05 | Když majitel zvolí „Vrátit“ bez komentáře, pak akce není povolena; s komentářem je dohoda NÁVRH. |
| AC-05 | FR-06 | Když kapela potvrdí dohodu, pak je PODEPSANÁ s časem, koncert SJEDNÁNO a odkaz nelze použít znovu („Odkaz již byl použit“). |
| AC-06 | FR-07 | Dáno: koncert 20. 3. Pak 13. 3. v 09:00 odejde žádost T-7; bez odpovědi do 14. 3. 09:00 je milník BEZ_ODPOVĚDI a koordinátor má upozornění. |
| AC-07 | FR-07 | Dáno: koncert 20. 3. Pak 19. 3. v 09:00 odejde žádost T-1; bez odpovědi do 19. 3. 12:00 je milník BEZ_ODPOVĚDI. |
| AC-08 | FR-08 | Dáno: 25 platných rezervací. Když koordinátor koncert zruší, pak do 1 h odejde 25 zpráv, rezervace jsou ZRUSENA_KONCERTEM a kapela dostala e-mail se stornem. |
| AC-09 | FR-09 | Když host odešle formulář bez souhlasu nebo s počtem osob 9, pak se rezervace neuloží a formulář ukáže chybu. |
| AC-10 | FR-09 | Dáno: kapacita 60, obsazeno 57. Když host rezervuje 4 osoby, pak je odmítnut („Zbývají 3 místa“); 3 osoby projdou. |
| AC-11 | FR-09 | Když dva hosté současně rezervují poslední 2 místa po 2 osobách, pak uspěje právě jeden (test na doménové funkci: dvě volání nad stejným stavem → druhé selže). |
| AC-12 | FR-09 | Když host dokončí rezervaci, pak do 1 min dostane e-mail s 6místným kódem a odkazem pro zrušení. |
| AC-13 | FR-10 | Dáno: koncert 20. 3. Když nastane 18. 3. 00:00, pak formulář hlásí „Rezervace jsou uzavřeny“ a seznam hostů je k dispozici. |
| AC-14 | FR-10 | Po uzávěrce dostane kuchyně e-mail se součtem osob rovným součtu platných rezervací. |
| AC-15 | FR-11 | Když obsluha označí příchod rezervace, pak se počet přišlých zvýší o počet osob rezervace. |
| AC-16 | FR-12 | Dáno: vstupné 5 000 Kč, honorář 80 %. Pak systém vypočte honorář 4 000 Kč. |
| AC-17 | FR-12 | Když chybí číslo dokladu výplaty, pak vyúčtování nelze předat ke kontrole. |
| AC-18 | FR-13 | Když majitel vyúčtování schválí, pak je UZAVRENO, koncert VYÚČTOVÁNO a pole nelze upravit. |
| AC-19 | NFR-02 | Když uživatel s rolí KUCHYNE otevře dohodu, pak systém vrátí „Přístup odepřen“. |
| AC-20 | NFR-03 | Dáno: koncert proběhl před 31 dny. Pak jsou osobní údaje jeho rezervací anonymizovány. |

Doplňující testy, které také napiš: uzávěrka zakazuje i zrušení hostem; token je jednorázový a po datu koncertu neplatný (NFR-10); po T-1 BEZ_ODPOVEDI není nabídnuta náhradní kapela; koncert ZRUŠENO nepřijímá rezervace; zrušení koncertu bez důvodu selže; vyúčtování nejde sestavit před UKONČENO; audit záznam vzniká při každém stavovém přechodu (NFR-04).

---

## 8. Architektura prototypu

### 8.1 Technologie
- **Vite + React + TypeScript** (strict mode), **React Router s `HashRouter`** (GitHub Pages neumí SPA fallback, hash routing zabrání 404 po obnovení stránky).
- **Vitest** pro testy doménové logiky, **@testing-library/react** pro pár klíčových komponent. Volitelně **Playwright** pro happy path E2E.
- Styl: čisté CSS (CSS moduly nebo jeden `styles.css`). Žádná těžká UI knihovna není nutná. Responzivní (NFR-01).
- Žádný backend, žádné externí API, žádné knihovny vyžadující server.
- ESLint + Prettier.
- Node 20+.

### 8.2 Struktura složek (doporučená)
```
/
├─ CLAUDE.md
├─ README.md
├─ docs/
│  ├─ bpmn/koncert_pizzerie_TO-BE.bpmn (+ PNG)
│  ├─ POKRYTI.md  TESTOVACI_SCENARE.md  TRASOVATELNOST.md
│  ├─ AI_LOG.md   NESOULADY.md
├─ public/
│  └─ ukazkovy_import_pokladna.csv
├─ src/
│  ├─ domain/            # čistá logika, žádný React
│  │  ├─ types.ts        # entity a výčty (kap. 9)
│  │  ├─ clock.ts        # simulovaný čas
│  │  ├─ koncert.ts      # stavové přechody koncertu
│  │  ├─ dohoda.ts
│  │  ├─ milniky.ts      # T-7, T-1, lhůty
│  │  ├─ rezervace.ts    # kapacita, kódy, uzávěrka
│  │  ├─ vyuctovani.ts   # výpočty, import CSV
│  │  ├─ scheduler.ts    # vyhodnocení časovačů
│  │  ├─ notifikace.ts   # simulované e-maily
│  │  ├─ audit.ts
│  │  ├─ opravneni.ts    # matice rolí
│  │  ├─ tokeny.ts
│  │  └─ __tests__/
│  ├─ store/             # stav aplikace + persistence localStorage + seed data
│  ├─ pages/             # obrazovky podle rolí
│  ├─ components/
│  └─ main.tsx
├─ .github/workflows/deploy.yml
└─ vite.config.ts        # base: '/<nazev-repozitare>/'
```

### 8.3 Datový tok
Komponenty volají akce ve `store/`, akce volají čisté funkce z `domain/` (vstup: aktuální stav + parametry + čas z hodin; výstup: nový stav nebo chyba s českou hláškou). Store výsledek uloží do `localStorage` (klíč `koncerty-v-pizzerii:v1`). Doménové funkce vracejí výsledek typu `{ ok: true, state } | { ok: false, chyba: string, pole?: string[] }`, nevyhazují výjimky kvůli validaci.

### 8.4 Simulovaný čas (klíčové)
- `clock.ts` drží „aktuální čas aplikace“ (uložený ve stavu), výchozí hodnota ze seed dat.
- V horní liště je ovládání **„Simulovat datum“**: zobrazení aktuálního simulovaného data a času, tlačítka +1 h, +1 den, „Přejít na…“ (datum a čas), „Teď (skutečný čas)“.
- Každá změna času spustí `scheduler.vyhodnot(stav, od, do)`, který provede všechny časovače s okamžikem v intervalu (od, do] **v chronologickém pořadí**. Totéž při načtení aplikace (dohnání zmeškaných spuštění, NFR-05).
- Čas se nikdy nevrací zpět, pokud by to porušilo provedené časovače; posun zpět zakaž, nebo nabídni „Reset dat“.

### 8.5 Časovače (scheduler) – přesná pravidla
D = datum koncertu (místní čas Europe/Prague). Časovače existují jen pro koncerty ve stavu SJEDNÁNO (a pro T-1 i pro koncert po vyřešení náhrady).

| Časovač | Okamžik | Akce | Prvek TO-BE |
|---|---|---|---|
| Uzávěrka rezervací | D−2, 00:00 | uzavřít rezervace, vytvořit seznam hostů, e-mail kuchyni a koordinátorovi | Uzávěrka rezervací (T-2); Uzavřít rezervace a vytvořit seznam hostů |
| Milník T-7 – žádost | D−7, 09:00 | vytvořit Milnik(T7, CEKA, token), e-mail kapele s odkazem | T-7 dní před koncertem; Vyžádat potvrzení účasti (T-7) |
| Milník T-7 – lhůta | D−6, 09:00 (žádost + 24 h) | je-li CEKA → BEZ_ODPOVEDI, upozornění koordinátorovi | 24 h bez odpovědi |
| Milník T-1 – žádost | D−1, 09:00 | Milnik(T1, CEKA, token), e-mail kapele | T-1 den před koncertem; Ověřit příjezd kapely (T-1) |
| Milník T-1 – lhůta | D−1, 12:00 | je-li CEKA → BEZ_ODPOVEDI, upozornění koordinátorovi | Bez potvrzení do 12:00 |
| Anonymizace | denně 03:00 | rezervace koncertů s D < (dnes − 30 dní) → jméno, telefon, e-mail = „anonymizováno“ | NFR-03 |
| Kapela nevybrala termín | nabídka + 3 dny | upozornění koordinátorovi | UC02 alt. 2a |

Pravidla událostní brány: platí první událost. Kapela potvrdí před lhůtou → POTVRZENO a lhůta už nic nedělá. Po lhůtě odkaz zobrazí „Lhůta pro potvrzení vypršela, kontaktujte koordinátora“. Pokud je koncert sjednán méně než 7 dní předem, T-7 se nevytváří (zapsat jako okrajový případ). Seznam hostů se vytváří i pro koncerty s nulou rezervací.

### 8.6 Výpočty vyúčtování (FR-12)
Všechny částky celé koruny (integer).
- `honorar = round(vstupne × honorar_procento / 100)`
- `vysledek = trzba + vstupne − naklady_suroviny − jidlo_kapela − honorar`
- Částka výplaty je předvyplněna `honorar`; pokud ji koordinátor změní, zobraz varování „Částka výplaty se liší od vypočteného honoráře“.
- Storno (FR-08): `Dohoda.storno_castka` při zrušení kvůli výpadku kapely, jinak 0.

### 8.7 Import z pokladního systému (FR-12, rozhraní IF-03)
CSV, oddělovač `;`, kódování UTF-8, hlavička povinná:
```
datum;typ;castka
2027-03-20;VSTUPNE;5000
2027-03-20;TRZBA;17500
```
- `typ` ∈ {VSTUPNE, TRZBA}; řádky se stejným typem se sčítají.
- Validace: datum všech řádků = datum koncertu (jinak chyba „Soubor obsahuje jiné datum než koncert“), částka nezáporné celé číslo.
- Duplicita: druhý import pro stejný koncert vyžaduje potvrzení „Přepsat dříve importovaná data?“.
- Ukázkový soubor dej do `public/ukazkovy_import_pokladna.csv`.

### 8.8 Simulované e-maily (rozhraní IF-01)
- Každý „odeslaný e-mail“ je záznam `Notifikace` (typ, příjemce, předmět, text, odkazy, čas odeslání = aktuální simulovaný čas, stav ODESLANO).
- Stránka **„Odeslané zprávy“** (pro Koordinátora a Majitele) a panel zpráv u každého koncertu. Odkazy v e-mailech (pro kapelu a hosty) jsou klikací a otevřou příslušnou stránku přes token. Tak se v prototypu nahrazuje skutečný e-mail a umožní se testovat celé scénáře.
- Texty e-mailů v češtině, krátké a konkrétní (kapela, datum, co má příjemce udělat).

### 8.9 Externí stránky (bez přihlášení)
- `#/koncert/:id`: veřejná stránka koncertu (kapela, datum, čas, počet volných míst, tlačítko „Rezervovat“). Odkaz může koordinátor zkopírovat pro firemní účty.
- `#/rezervace/zrusit/:token`: zrušení rezervace hostem.
- `#/kapela/:token`: podle typu tokenu výběr termínu, potvrzení/odmítnutí dohody, potvrzení milníku T-7 nebo T-1.

### 8.10 Interní obrazovky (podle role z přepínače)
- **Koordinátor:** Přehled koncertů (filtr podle stavu, štítky „Vyžaduje akci“, „Zpožděné“), Detail koncertu (časová osa stavů, milníky, dohoda, rezervace, vyúčtování, historie, zprávy), Nová poptávka, Kapely (včetně příznaku náhradní), Kalendář termínů, Upozornění.
- **Majitel:** Ke schválení (dohody), Ke kontrole (vyúčtování), Přehled koncertů (čtení).
- **Kuchyně:** Seznamy hostů nadcházejících koncertů (počet osob).
- **Obsluha:** Telefonická rezervace, Odbavení hostů (v den koncertu), Seznam hostů.
- Všude: horní lišta s přepínačem role, simulovaným časem, odkazem „Odeslané zprávy“, „Export dat“, „Import dat“, „Reset dat“.

### 8.11 Seed data (demo)
Při prvním spuštění nebo „Reset dat“ vytvoř data, se kterými jde projít celý proces bez ručního zakládání:
- Uživatelé: Koordinátor (Eva Nováková), Majitel (Petr Svoboda), Kuchyně (kuchař Tomáš), Obsluha (Lucie). Jména jsou fiktivní demo data.
- Kapely: 1 nová v poptávce, 2 prověřené vyhovující (jedna z nich `nahradni = true`), 1 nevyhovující.
- Koncerty: (a) ve stavu POPTÁVKA, (b) SJEDNÁNO s datem za 10 dní od výchozího simulovaného času a s ~40 osobami v rezervacích, (c) UKONČENO včera, připravený na vyúčtování.
- Výchozí simulovaný čas: pevné datum, aby byly scénáře opakovatelné (např. pondělí 2027-03-08 10:00). Data koncertů počítej relativně k němu.

---

## 9. Datový model (Ú5 – entity)

Identifikátory a výčty v kódu bez diakritiky. Pro UI udržuj mapu popisků s diakritikou (`POPTAVKA` → „Poptávka“).

```ts
type Role = 'MAJITEL' | 'KOORDINATOR' | 'KUCHYNE' | 'OBSLUHA';

interface Uzivatel { id: string; jmeno: string; email: string; role: Role; aktivni: boolean; }
// heslo_hash z Ú5 se v prototypu nepoužívá (přepínač rolí) – viz NESOULADY.

type VysledekProvereni = 'NEPROVERENA' | 'VYHOVUJE' | 'NEVYHOVUJE';
interface Kapela {
  id: string; nazev: string; kontaktni_osoba?: string; email: string; telefon?: string;
  zanr?: string; odkaz_ukazky?: string; reference?: string;
  vysledek_provereni: VysledekProvereni; nahradni: boolean;
  kriteria?: { zanr: boolean; reference: boolean; honorar: boolean; poznamka?: string };
}

type StavKoncertu = 'POPTAVKA' | 'PROVERENO' | 'KE_SCHVALENI' | 'ODESLANO_K_PODPISU'
  | 'SJEDNANO' | 'NESJEDNANO' | 'ZRUSENO' | 'UKONCENO' | 'VYUCTOVANO';
interface Koncert {
  id: string; kapela_id: string;
  pozadovany_termin_poznamka?: string;
  nabidnute_terminy: string[];        // ISO datum, 1–5
  datum?: string;                      // ISO datum, po výběru kapelou
  cas_zacatku?: string; cas_konce?: string;   // 'HH:MM', konec ≤ 22:00
  kapacita: number;                    // výchozí 60
  stav: StavKoncertu;
  uzaverka_rezervaci?: string;         // ISO datetime = datum − 2 dny, 00:00
  rezervace_uzavreny: boolean;
  duvod_zruseni?: string; storno_castka?: number;
  verejny_odkaz?: string;
}

type StavDohody = 'NAVRH' | 'KE_SCHVALENI' | 'SCHVALENA' | 'ODESLANA' | 'PODEPSANA' | 'ODMITNUTA';
// Ú5 uvádí i stav VRÁCENA; FR-05 a AC-04 ale říkají, že vrácená dohoda je NÁVRH → používáme NAVRH + komentar_majitele. Viz NESOULADY (R-02).
interface Dohoda {
  id: string; koncert_id: string; kapela_id: string; verze: number;
  cas_prijezdu: string; cas_zacatku: string; cas_konce: string;
  technicke_zajisteni: string; honorar_procento: number;
  storno_podminky: string; storno_castka: number;   // storno_castka: rozhodnutí R-03
  stav: StavDohody; komentar_majitele?: string;
  schvalil_id?: string; schvaleno_kdy?: string; podepsano_kdy?: string;
  token?: string; token_pouzit?: boolean;
}

type TypMilniku = 'T7' | 'T1';
type VysledekMilniku = 'CEKA' | 'POTVRZENO' | 'BEZ_ODPOVEDI' | 'VYRESENO_NAHRADOU';
interface Milnik {
  id: string; koncert_id: string; typ: TypMilniku;
  odeslano_kdy: string; lhuta_odpovedi: string; potvrzeno_kdy?: string;
  vysledek: VysledekMilniku; token: string;
}

type StavRezervace = 'POTVRZENA' | 'ZRUSENA_HOSTEM' | 'ZRUSENA_KONCERTEM';
interface Rezervace {
  id: string; koncert_id: string; kod: string;       // 6 znaků, unikátní
  jmeno: string; telefon: string; email: string; pocet_osob: number; // 1–8
  kanal: 'ONLINE' | 'TELEFON'; stav: StavRezervace; prisel: boolean;
  souhlas_gdpr: true; vytvoreno_kdy: string; token_zruseni: string;
  anonymizovano?: boolean;
}

type StavVyuctovani = 'ROZPRACOVANO' | 'KE_KONTROLE' | 'VRACENO' | 'UZAVRENO';
interface Vyuctovani {
  id: string; koncert_id: string;
  vstupne: number; trzba: number; naklady_suroviny: number; jidlo_kapela: number;
  honorar: number; vysledek: number;   // vypočtené (kap. 8.6)
  zdroj_dat: 'IMPORT' | 'RUCNE';
  doklad_vyplaty?: string; vyplaceno_kdy?: string; castka_vyplaty?: number;
  stav: StavVyuctovani; komentar_majitele?: string;
  zkontroloval_id?: string; uzavreno_kdy?: string;
}

type TypNotifikace = 'POTVRZENI_REZERVACE' | 'ZRUSENI' | 'MILNIK' | 'ODMITNUTI'
  | 'DOHODA' | 'NABIDKA_TERMINU' | 'STORNO' | 'SEZNAM_HOSTU' | 'UPOZORNENI';
interface Notifikace {
  id: string; typ: TypNotifikace; prijemce: string; kanal: 'EMAIL';
  predmet: string; text: string; odkaz?: string;
  koncert_id?: string; rezervace_id?: string;
  odeslano_kdy: string; stav_doruceni: 'ODESLANO';
}

interface AuditZaznam {   // append-only, NFR-04
  id: string; entita: 'KONCERT' | 'DOHODA' | 'VYUCTOVANI' | 'REZERVACE' | 'MILNIK';
  entita_id: string; puvodni_stav?: string; novy_stav: string;
  uzivatel_id?: string;    // prázdné = systém (časovač)
  cas: string; poznamka?: string;
}
```

### 9.1 Povolené stavové přechody koncertu
| Z | Do | Spouštěč | FR |
|---|---|---|---|
| (nový) | POPTAVKA | uložení poptávky | FR-01 |
| POPTAVKA | PROVERENO | prověření „Vyhovuje“ | FR-02 |
| POPTAVKA | NESJEDNANO | prověření „Nevyhovuje“ (+ odmítací e-mail) | FR-02 |
| PROVERENO | PROVERENO | nabídka termínů / výběr termínu (stav se nemění, mění se `datum`) | FR-03 |
| PROVERENO | KE_SCHVALENI | předání úplné dohody ke schválení (vyžaduje vybraný termín) | FR-04 |
| KE_SCHVALENI | PROVERENO | majitel vrátí dohodu (dohoda NAVRH) | FR-05 |
| KE_SCHVALENI | ODESLANO_K_PODPISU | majitel schválí → dohoda odeslána | FR-05, FR-06 |
| ODESLANO_K_PODPISU | SJEDNANO | kapela potvrdí | FR-06 |
| ODESLANO_K_PODPISU | NESJEDNANO | kapela odmítne (termín se uvolní) | FR-06 |
| SJEDNANO | KE_SCHVALENI | převod na náhradní kapelu po T-7 (nová dohoda) | FR-07 |
| SJEDNANO | ZRUSENO | zrušení s důvodem | FR-08 |
| SJEDNANO | UKONCENO | „Ukončit koncert“ v den koncertu (nejdříve v čase začátku) | podpůrné |
| UKONCENO | VYUCTOVANO | majitel schválí vyúčtování | FR-13 |

Jakýkoli jiný přechod musí doménová vrstva odmítnout s chybou. Napiš na to test.
Pozor u převodu na náhradní kapelu: mezi novým schválením a podpisem je koncert v KE_SCHVALENI / ODESLANO_K_PODPISU. Milník T-1 se musí i tak vytvořit, pokud je mezitím koncert znovu SJEDNANO; když kapela nepodepíše do T-1 09:00, koordinátor dostane upozornění a může koncert zrušit (zrušení povol i ze stavů KE_SCHVALENI a ODESLANO_K_PODPISU, pokud jde o náhradní dohodu). Okrajový případ zapiš do NESOULADY.

### 9.2 Přechody dohody
NAVRH → KE_SCHVALENI (úplná) → SCHVALENA → ODESLANA (automaticky hned po schválení) → PODEPSANA | ODMITNUTA. KE_SCHVALENI → NAVRH při vrácení (povinný komentář).

### 9.3 Přechody vyúčtování
ROZPRACOVANO → KE_KONTROLE (vyžaduje doklad výplaty) → UZAVRENO | VRACENO; VRACENO → KE_KONTROLE. UZAVRENO je konečný a needitovatelný.

---

## 10. Testovací scénáře (podklad pro protokol, `docs/TESTOVACI_SCENARE.md`)

Každý scénář musí jít v nasazené aplikaci projít ručně a jeho doménová část je pokrytá automatickými testy. Do dokumentu zapiš kroky, očekávaný výsledek, skutečný výsledek a datum ověření.

### TS-01 Happy path (od poptávky po vyúčtování)
1. Koordinátor založí poptávku kapely (FR-01) → stav Poptávka.
2. Prověří kapelu, všechna kritéria Ano, výsledek „Vyhovuje“ (FR-02) → Prověřeno.
3. Nabídne 3 volné termíny (FR-03) → v Odeslaných zprávách je e-mail kapele s odkazem.
4. Přes odkaz kapela vybere termín → termín je v kalendáři obsazený (AC-02).
5. Koordinátor vyplní dohodu ze šablony a předá ke schválení (FR-04) → Ke schválení.
6. Přepnout roli na Majitel, schválit (FR-05) → dohoda odeslána kapele.
7. Kapela přes odkaz potvrdí (FR-06) → Sjednáno; druhé otevření odkazu: „Odkaz již byl použit“ (AC-05).
8. Host přes veřejnou stránku vytvoří rezervaci (FR-09) → e-mail s kódem (AC-12). Obsluha zadá telefonickou rezervaci.
9. Simulovat čas na T-7 09:00 → e-mail kapele; kapela potvrdí (FR-07).
10. Simulovat čas na T-2 00:00 → rezervace uzavřeny, kuchyně má e-mail s počtem osob (FR-10, AC-13, AC-14).
11. Simulovat T-1 09:00 → kapela potvrdí příjezd.
12. Den koncertu: Obsluha odbaví hosty (FR-11, AC-15); Koordinátor „Ukončit koncert“.
13. Koordinátor importuje CSV z pokladny, doplní náklady, systém vypočte honorář (AC-16), zaeviduje výplatu s dokladem, předá ke kontrole (FR-12).
14. Majitel schválí vyúčtování (FR-13) → Vyúčtováno, pole needitovatelná (AC-18).

### TS-02 Výjimka: kapela nepotvrdí účast v T-7, náhrada se nenajde → zrušení
1. Koncert ve stavu Sjednáno s rezervacemi (seed koncert b).
2. Simulovat T-7 09:00 → e-mail kapele. Kapela nereaguje.
3. Simulovat T-7 + 24 h → milník Bez odpovědi, upozornění koordinátorovi (AC-06).
4. Koordinátor otevře „Zajistit náhradní kapelu“, náhradu nezvolí, zvolí „Zrušit koncert“ s důvodem.
5. Výsledek: koncert Zrušeno; všichni hosté s platnou rezervací mají e-mail o zrušení (AC-08); kapela dostala e-mail se stornem; rezervace Zrušena koncertem; veřejný formulář rezervace nepřijímá.

### TS-03 Výjimka: náhradní kapela zajištěna
Jako TS-02 do kroku 3, pak koordinátor vybere náhradní kapelu → nová dohoda → majitel schválí → náhradní kapela potvrdí → koncert znovu Sjednáno, rezervace zůstaly platné.

### TS-04 Výjimka: plná kapacita a uzávěrka
Kapacita 60, obsazeno 57 → rezervace 4 osob odmítnuta „Zbývají 3 místa“, 3 osoby projdou (AC-10). Po uzávěrce formulář hlásí „Rezervace jsou uzavřeny“ (AC-13).

### TS-05 Výjimka: majitel vrátí dohodu / vyúčtování
Vrácení bez komentáře není možné (AC-04); s komentářem se dohoda vrací do Návrhu a koordinátor komentář vidí. Totéž pro vyúčtování (stav Vráceno).

### TS-06 Výjimka: kapela nepotvrdí příjezd v T-1
Simulovat T-1 12:00 bez potvrzení → Bez odpovědi (AC-07), náhradní kapela se nenabízí, jen zrušení.

---

## 11. Deník práce s AI (`docs/AI_LOG.md`)

Protokol ověření musí obsahovat použité AI nástroje, hlavní prompty a co tým po AI ověřoval, opravoval nebo odmítl. Proto po každém větším kroku přidej záznam:

```
## [datum] Krátký název kroku
- Nástroj: Claude Code (model …)
- Prompt (zkráceně): „…“
- Co AI vytvořila: soubory / funkce
- Jak bylo ověřeno: testy (které AC), ruční průchod scénářem TS-xx, kontrola proti FR-xx
- Co bylo opraveno: … (proč)
- Co bylo odmítnuto: … (proč – např. funkce mimo zadání, chybný výpočet, nesoulad s TO-BE)
```

Pravidla:
- Zapisuj i vlastní chyby, které jsi při ověřování našel a opravil. Kritická práce s AI je hodnocená; „vše fungovalo napoprvé“ je nevěrohodné.
- Pokud uživatel odmítne tvůj návrh, zapiš to jako „odmítnuto týmem“ s důvodem.
- Na začátek souboru dej seznam použitých nástrojů (Claude chat pro analýzu a dokumenty Ú1–Ú5, Claude Code pro prototyp; další doplní tým).

---

## 12. Nesoulady a rozhodnutí (`docs/NESOULADY.md`)

Soubor rozděl na (a) zjednodušení prototypu oproti zadání, (b) nesoulady mezi TO-BE procesem a aplikací, (c) rozhodnutí při nejasném zadání. Předvyplň tímto a doplňuj:

**Zjednodušení prototypu**
- Z-01 (NFR-02): místo přihlášení a hashovaných hesel je přepínač rolí; oprávnění se kontrolují v doménové vrstvě.
- Z-02 (IF-01, FR-02/06/07/08/09/10): e-maily se neposílají, jsou simulované v „Odeslaných zprávách“; „do 1 minuty“ = okamžitě.
- Z-03 (NFR-05): časovače běží na simulovaném čase, ne na serveru; zmeškaná spuštění se dohánějí při načtení.
- Z-04 (NFR-09): denní zálohu nahrazuje ruční export/import JSON.
- Z-05 (NFR-06, NFR-07): výkon a dostupnost nejsou ověřitelné (klientská aplikace, GitHub Pages).
- Z-06 (FR-06): neukládá se IP adresa potvrzení dohody (Ú5, entita Dohoda.podepsano_ip), jen čas.
- Z-07: data jsou jen v prohlížeči (localStorage), každý prohlížeč má vlastní data; kapela a host proto v demu klikají na odkazy ve stejném prohlížeči.

**Nesoulady TO-BE ↔ aplikace**
- N-01: úlohy Přijmout podklady k plakátu, Vytvořit plakát podle šablony, Zveřejnit koncert na firemních účtech nejsou v aplikaci (FR-10 byl v Ú5 vypuštěn); existuje jen veřejný odkaz na stránku koncertu.
- N-02: Sestavit koncertní menu, Nakoupit suroviny, Připravit jídlo pro kapelu, Připravovat jídla z menu nejsou v aplikaci; kuchyně dostává jen počet hostů.
- N-03: manuální úlohy (Přestavět sál, Uklidit sál, Vrátit stoly) a úlohy dne koncertu (Přivítat kapelu, 21:45, Obsluhovat hosty) nejsou v aplikaci; Ukončit koncert je jen tlačítko měnící stav.
- N-04: Prodej vstupenek probíhá v pokladním systému mimo aplikaci; aplikace jen importuje CSV.
- N-05: V TO-BE je zrušení koncertu možné jen po výpadku kapely (T-7 bez náhrady, T-1); FR-08 umožňuje zrušení s libovolným důvodem. Aplikace se řídí FR-08 a storno počítá jen při výpadku kapely.

**Rozhodnutí při nejasném zadání**
- R-01: Termín z poptávky (FR-01) je jen poznámka; závazný je až termín vybraný kapelou (FR-03).
- R-02: Ú5 má u Dohody stav VRÁCENA, FR-05 a AC-04 ale říkají NÁVRH. Použit NÁVRH + komentář majitele.
- R-03: „Vypočte storno podle dohody“ (FR-08) vyžaduje číslo; dohoda proto má kromě textu storno podmínek i pole storno_castka (Kč).
- R-04: T-7 se nevytváří u koncertu sjednaného méně než 7 dní předem.
- R-05: Ú5 definuje u Koncert stav PROVĚŘENO i po výběru termínu; výběr termínu stav nemění.

---

## 13. Konvence kódu
- TypeScript `strict: true`, žádné `any`.
- Doménové funkce pojmenuj podle akcí z procesu: `zalozitPoptavku`, `proveritKapelu`, `nabidnoutTerminy`, `vybratTermin`, `predatDohoduKeSchvaleni`, `schvalitDohodu`, `vratitDohodu`, `potvrditDohodu`, `odmitnoutDohodu`, `potvrditMilnik`, `prevestNaNahradniKapelu`, `zrusitKoncert`, `vytvoritRezervaci`, `zrusitRezervaci`, `uzavritRezervace`, `oznacitPrichod`, `ukoncitKoncert`, `importovatPokladnu`, `sestavitVyuctovani`, `evidovatVyplatu`, `predatVyuctovaniKeKontrole`, `schvalitVyuctovani`, `vratitVyuctovani`, `anonymizovat`.
- Ke každé exportované doménové funkci JSDoc s odkazem: `/** FR-09, AC-10, AC-11 – Service Task „Přijímat online rezervace a posílat potvrzení“ */`.
- Datumy: ISO řetězce. Časové výpočty přes jeden pomocný modul (`date-fns` je v pořádku). Nikdy nepočítej s časovými pásmy ručně v komponentách.
- Peníze: celé Kč, formát v UI „4 000 Kč“ (mezera jako oddělovač tisíců, `Intl.NumberFormat('cs-CZ')`). Datum v UI „20. 3. 2027“, čas „09:00“.
- Chybové hlášky česky, konkrétně („Vyplňte storno podmínky.“, ne „Invalid input“).
- Commity: česky, malé kroky, v textu ID požadavků (`FR-09: kontrola kapacity rezervací`).
- Nepřidávej závislosti bez důvodu; každou novou závislost zapiš do AI_LOG.

---

## 14. Nasazení na GitHub Pages
- `vite.config.ts`: `base: '/<nazev-repozitare>/'` (nastav podle skutečného názvu repozitáře; zeptej se uživatele, pokud ho neznáš).
- Workflow `.github/workflows/deploy.yml`: build na push do `main`, nasazení přes `actions/deploy-pages` (Pages source = GitHub Actions).
- Ve workflow nejdřív `npm ci`, `npm run test`, `npm run build`; při neúspěšném testu se nenasazuje.
- README: odkaz na nasazenou aplikaci, jména autorů, krátký návod „jak projít demo“ (role, simulovaný čas, odkazy v Odeslaných zprávách), příkazy `npm install`, `npm run dev`, `npm run test`, `npm run build`.

---

## 15. Doporučený postup práce (pořadí)
1. Inicializace projektu (Vite + React + TS, Vitest, ESLint, HashRouter, base path), workflow pro Pages, README kostra, docs/ soubory s předvyplněním z kap. 11 a 12.
2. `domain/types.ts`, `clock.ts`, `audit.ts`, `opravneni.ts`, `tokeny.ts` + testy.
3. Koncert a dohoda (FR-01 až FR-06) + testy AC-01 až AC-05, přechody z kap. 9.1.
4. Rezervace (FR-09, FR-10) + testy AC-09 až AC-14.
5. Scheduler a milníky (FR-07), náhrada a zrušení (FR-08) + testy AC-06 až AC-08, AC-20.
6. Odbavení a vyúčtování (FR-11 až FR-13) + testy AC-15 až AC-18.
7. UI obrazovky podle rolí, simulovaný čas, Odeslané zprávy, seed data.
8. Ruční průchod TS-01 až TS-06 v buildnuté aplikaci (`npm run preview`), zápis výsledků do TESTOVACI_SCENARE.md.
9. Aktualizace POKRYTI.md, TRASOVATELNOST.md, NESOULADY.md, AI_LOG.md. Nasazení.

Po každém kroku: testy zelené, krátký záznam do AI_LOG.md, commit.

---

## 16. Co nedělat
- Nepřidávat online platby ani zálohy (v Ú5 výslovně Won't), přehled metrik, připomínky hostům, plakáty, správu menu ani skladu.
- Neměnit názvy úloh TO-BE ani ID požadavků.
- Nepoužívat skutečné e-mailové služby, API klíče ani backend.
- Nepsat protokol ověření za tým; jen připravovat podklady.
- Netvrdit, že je něco otestované, pokud test neexistuje nebo neproběhl.