# Trasovatelnost: požadavek → modul / komponenta → test

Testy: `src/domain/__tests__/*.test.ts` (doména), `src/components/__tests__/*.test.tsx` (UI), `src/store/__tests__/seed.test.ts`. Názvy testů začínají ID kritéria.

| Požadavek | Úloha TO-BE | Doménový modul / funkce | UI | Testy |
|---|---|---|---|---|
| FR-01 | Poptávka koncertu přijata | `koncert.ts: zalozitPoptavku` | `pages/NovaPoptavka.tsx` | sjednani: FR-01 (2×) |
| FR-02, UC01 | Prověřit kapelu podle kritérií; Odmítnout kapelu | `koncert.ts: proveritKapelu, navrhnoutVysledek` | `components/koncert/Provereni.tsx` | AC-01 (2×), FR-02; ui: FR-02 |
| FR-03, UC02 | Nabídnout volné termíny; Přijmout vybraný termín | `koncert.ts: nabidnoutTerminy, vybratTermin, obsazeneTerminy` | `Terminy.tsx`, `pages/Kalendar.tsx`, `pages/KapelaOdkaz.tsx` | AC-02, FR-03 (2×), UC02 alt. 2a |
| FR-04 | Připravit dohodu podle šablony | `dohoda.ts: sablonaDohody, validovatDohodu, ulozitDohodu, predatDohoduKeSchvaleni` | `components/koncert/Dohoda.tsx` | AC-03, FR-04 (3×) |
| FR-05, UC-S1 | Schválit dohodu s kapelou | `dohoda.ts: schvalitDohodu, vratitDohodu` | `Dohoda.tsx`, `pages/Majitel.tsx` | AC-04, FR-05 |
| FR-06 | Odeslat dohodu k podpisu; Přijmout podepsanou dohodu | `dohoda.ts: schvalitDohodu, potvrditDohodu, odmitnoutDohodu` | `pages/KapelaOdkaz.tsx` | AC-05, FR-06 (2×), NFR-10 |
| FR-07, UC-S2 | Vyžádat potvrzení účasti (T-7); Ověřit příjezd kapely (T-1); Zajistit náhradní kapelu | `milniky.ts`, `scheduler.ts`, `dohoda.ts: prevestNaNahradniKapelu, nahradniKapely, lzeZajistitNahradu` | `components/koncert/Milniky.tsx`, `pages/Upozorneni.tsx` | AC-06, AC-07, FR-07 (3×), R-04, R-08, TS-03, kap. 9.1 |
| FR-08 | Rozeslat hostům zprávu o zrušení; Uplatnit storno podle dohody | `koncert.ts: zrusitKoncert, vypocitatStorno` | `Milniky.tsx` (Zrušit koncert) | AC-08, FR-08 (4×) |
| FR-09, UC-S3 | Přijímat online rezervace a posílat potvrzení | `rezervace.ts: vytvoritRezervaci, validovatRezervaci, zrusitRezervaci`; `tokeny.ts: novyKodRezervace` | `components/RezervacniFormular.tsx`, `pages/Verejne.tsx`, `pages/Obsluha.tsx` | AC-09 až AC-12, FR-09 (5×); ui: AC-09 |
| FR-10 | Uzávěrka rezervací (T-2); Uzavřít rezervace a vytvořit seznam hostů | `rezervace.ts: uzavritRezervace, seznamHostu`; `scheduler.ts` | `pages/SeznamyHostu.tsx` | AC-13, AC-14, FR-10 (2×) |
| FR-11 | Odbavit hosty a prodat vstupenky | `rezervace.ts: oznacitPrichod, vyhledatRezervace, statistikaPrichodu` | `pages/Obsluha.tsx: Odbaveni` | AC-15, FR-11 |
| FR-12, UC03 | Sestavit vyúčtování koncertu; Vyplatit honorář převodem | `vyuctovani.ts: sestavitVyuctovani, importovatPokladnu, parsovatPokladnu, evidovatVyplatu, predatVyuctovaniKeKontrole, jeVyuctovaniZpozdene` | `components/koncert/Vyuctovani.tsx` | AC-16, AC-17, FR-12 (4×), IF-03 |
| FR-13, UC03 | Zkontrolovat vyúčtování | `vyuctovani.ts: schvalitVyuctovani, vratitVyuctovani` | `Vyuctovani.tsx`, `pages/Majitel.tsx` | AC-18, FR-13 |
| podpůrné | Ukončit koncert do 22:00 | `koncert.ts: ukoncitKoncert` | `Milniky.tsx` | „Ukončit koncert“ |
| NFR-01 | – | – | `styles.css` (od 360 px) | E2E „Další kontroly … NFR-01 (360 px)“ |
| NFR-02 | – | `opravneni.ts: MATICE, overit` | `PristupOdepren`, `pages/DohodaStranka.tsx` | AC-19 (doména i UI), kap. 6.3 |
| NFR-03 | – | `rezervace.ts: anonymizovat` (časovač 03:00) | souhlas v `RezervacniFormular.tsx` | AC-20, AC-09 |
| NFR-04 | – | `audit.ts: zapsatAudit`, `koncert.ts: prechodKoncertu` | `components/Historie.tsx` | NFR-04 (2×) |
| NFR-05 | – | `clock.ts`, `scheduler.ts`, `cas.ts` | `components/Lista.tsx` | NFR-05 (3×), kap. 8.4 |
| NFR-08 | – | – | `pages/Verejne.tsx` (stránka → formulář → potvrzení) | ui: AC-09 |
| NFR-09 | – | `store/store.ts: exportovat, importovat` | Lista: Export / Import dat | – (Z-04) |
| NFR-10 | – | `tokeny.ts: novyToken`; kontroly platnosti v `koncert.ts`, `dohoda.ts`, `milniky.ts`, `rezervace.ts` | – | NFR-10 (2×), FR-03, AC-05 |
| kap. 9.1 | – | `koncert.ts: PRECHODY_KONCERTU, prechodKoncertu` | `DetailKoncertu.tsx` (časová osa) | kap. 9.1 (2×) |
| kap. 8.11 | – | `store/seed.ts` (přehrání procesu přes doménu) | – | seed (3×), smoke test UI |
