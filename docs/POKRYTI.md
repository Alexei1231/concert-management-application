# Pokrytí TO-BE procesu prototypem

Zdroj: `docs/bpmn/koncert_pizzerie_TO-BE.bpmn`. Názvy úloh jsou převzaté doslova z Ú5 (k rozdílům v souboru modelu viz NESOULADY N-06).

Souhrn: prototyp pokrývá celou „systémovou“ páteř procesu, tedy sjednání koncertu, milníky, rezervace, zrušení a vyúčtování. Nepokrývá manuální úlohy a úlohy kuchyně.

| Úloha / prvek TO-BE | Typ | Prototyp | Požadavek | Kde v aplikaci | Modul / test |
|---|---|---|---|---|---|
| Poptávka koncertu přijata | Start (zpráva) | ANO: formulář poptávky | FR-01 | Koordinátor → Nová poptávka | `koncert.ts: zalozitPoptavku` |
| Prověřit kapelu podle kritérií | User Task | ANO | FR-02, UC01 | Detail koncertu | `proveritKapelu`, AC-01 |
| Odmítnout kapelu | Send Task | ANO (simulovaný e-mail) | FR-02 | automaticky při „Nevyhovuje“ | AC-01 |
| Koncert nesjednán | Konec | ANO (stav NESJEDNÁNO) | FR-02, FR-06 | – | AC-01, FR-06 alt. 6a |
| Nabídnout volné termíny | Send Task | ANO | FR-03, UC02 | Detail koncertu; Kalendář termínů | `nabidnoutTerminy`, AC-02 |
| Přijmout vybraný termín | Receive Task | ANO (stránka kapely přes token) | FR-03, UC02 | `#/kapela/:token` | `vybratTermin`, AC-02 |
| Připravit dohodu podle šablony | User Task | ANO | FR-04, UC02 | Detail koncertu | `dohoda.ts`, AC-03 |
| Schválit dohodu s kapelou | User Task | ANO | FR-05, UC-S1 | Majitel → Ke schválení | `schvalitDohodu`, `vratitDohodu`, AC-04 |
| Odeslat dohodu k podpisu | Send Task | ANO (automaticky po schválení) | FR-06 | – | FR-06 test |
| Přijmout podepsanou dohodu | Receive Task | ANO | FR-06, UC02 | `#/kapela/:token` | `potvrditDohodu`, AC-05 |
| Přijmout podklady k plakátu, Vytvořit plakát podle šablony, Zveřejnit koncert na firemních účtech | Task | NE (FR-10 vypuštěn z Ú5). Veřejná stránka koncertu s rezervací ANO jako součást FR-09 | – | `#/koncert/:id` | N-01 |
| T-7 dní před koncertem, Vyžádat potvrzení účasti (T-7) | Timer, Send Task | ANO (simulovaný čas) | FR-07 | automaticky; odkaz v Odeslaných zprávách | `milniky.ts`, `scheduler.ts`, AC-06 |
| Účast potvrzena / 24 h bez odpovědi | Události | ANO | FR-07 | `#/kapela/:token`; upozornění koordinátorovi | AC-06 |
| Zajistit náhradní kapelu | User Task | ANO | FR-07, UC-S2 | Detail koncertu → Milníky | `prevestNaNahradniKapelu`, TS-03 |
| Sestavit koncertní menu | Task | NE (mimo zadání) | – | – | N-02 |
| Přijímat online rezervace a posílat potvrzení | Service Task | ANO | FR-09, UC-S3 | `#/koncert/:id`; Obsluha → Telefonická rezervace | `rezervace.ts`, AC-09 až AC-12 |
| Uzávěrka rezervací (T-2), Uzavřít rezervace a vytvořit seznam hostů | Timer, Service Task | ANO | FR-10 | automaticky; Seznamy hostů | `uzavritRezervace`, AC-13, AC-14 |
| Nakoupit suroviny podle počtu hostů | Task | ČÁSTEČNĚ: kuchyně vidí počet osob a dostane e-mail, samotný nákup je mimo aplikaci | FR-10 | Kuchyně → Seznamy hostů | AC-14, N-02 |
| T-1 den před koncertem, Ověřit příjezd kapely (T-1) | Timer, Send Task | ANO | FR-07 | automaticky | AC-07 |
| Příjezd potvrzen / Bez potvrzení do 12:00 | Události | ANO | FR-07 | `#/kapela/:token`; upozornění | AC-07 |
| Rozeslat hostům zprávu o zrušení | Service Task | ANO | FR-08 | Detail koncertu → Zrušit koncert | `zrusitKoncert`, AC-08 |
| Uplatnit storno podle dohody | Send Task | ANO | FR-08 | totéž | AC-08 |
| Koncert zrušen včas | Konec (terminate) | ANO (stav ZRUŠENO) | FR-08 | – | AC-08 |
| Den koncertu, Přestavět sál podle plánu rozložení | Timer, Manual Task | NE (manuální práce) | – | – | N-03 |
| Přivítat kapelu a zkontrolovat zvukovou zkoušku, 21:45 – připomenout konec, Ukončit koncert do 22:00 | Task, Timer | ČÁSTEČNĚ: tlačítko „Ukončit koncert“ (stav UKONČENO) | podpůrné pro FR-12 | Detail koncertu v den koncertu | `ukoncitKoncert`, N-03 |
| Připravit jídlo pro kapelu, Připravovat jídla z menu, Obsluhovat hosty | Task | NE (mimo aplikaci) | – | – | N-02, N-03 |
| Odbavit hosty a prodat vstupenky | Task | ANO: odbavení podle seznamu; prodej vstupenek je v pokladním systému (import CSV) | FR-11, FR-12 | Obsluha → Odbavení hostů | `oznacitPrichod`, AC-15, N-04 |
| Sestavit vyúčtování koncertu | Task | ANO | FR-12, UC03 | Detail koncertu → Vyúčtování | `vyuctovani.ts`, AC-16 |
| Vyplatit honorář převodem | Send Task | ANO (evidence výplaty s dokladem) | FR-12 | totéž | `evidovatVyplatu`, AC-17 |
| Zkontrolovat vyúčtování | User Task | ANO | FR-13, UC03 | Majitel → Ke kontrole | `schvalitVyuctovani`, AC-18 |
| Uklidit sál, Vrátit stoly na místo | Manual Task | NE (manuální práce) | – | – | N-03 |
| Koncert uskutečněn a vyúčtován | Konec | ANO (stav VYÚČTOVÁNO) | FR-13 | – | AC-18 |

Datová úložiště a objekty TO-BE: „Sdílený kalendář akcí“ (Kalendář termínů), „Rezervační databáze“ (entita Rezervace), „Dohoda s kapelou (šablona)“, „Podepsaná dohoda“ (entita Dohoda), „Seznam hostů (počet osob, kontakty)“ (entita SeznamHostu + tisková stránka), „Pokladní systém“ (import CSV), „Vyúčtování koncertu“ a „Doklad o výplatě“ (entita Vyuctovani). „Koncertní menu“ v aplikaci není.
