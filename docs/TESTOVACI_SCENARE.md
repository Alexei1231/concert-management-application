# Testovací scénáře

Podklad pro protokol ověření (happy path a výjimky). U každého scénáře jsou kroky, očekávaný výsledek, automatické pokrytí a skutečný výsledek.

**Stav ověření (9. 12. 2026):** doménová část všech scénářů je pokrytá automatickými testy (`npm run test`, 80 testů, všechny prošly). Smoke test UI vykreslí všechny obrazovky pro všechny role. **Ruční průchod v prohlížeči zatím neproběhl.** Sloupec „Skutečný výsledek (ručně)“ doplní tým po ověření v nasazené aplikaci (`npm run preview` nebo GitHub Pages).

Výchozí demo data (tlačítko „Reset dat“): simulovaný čas po 8. 3. 2027 10:00.
- **Sýrová Pětka**: koncert ve stavu Poptávka.
- **The Pepperonis**: koncert Sjednáno na 18. 3. 2027 (cca 40 osob v rezervacích).
- **Mozzarella Jazz Trio**: koncert Ukončeno 7. 3. 2027 (náhradní kapela).
- **Hlučná Garáž**: koncert Nesjednáno.

Okamžiky časovačů pro koncert 18. 3.:

| Událost | Okamžik |
|---|---|
| T-7 | 11. 3. 09:00 |
| Lhůta T-7 | 12. 3. 09:00 |
| Uzávěrka | 16. 3. 00:00 |
| T-1 | 17. 3. 09:00 |
| Lhůta T-1 | 17. 3. 12:00 |
| Začátek koncertu | 18. 3. 19:00 |

Odkazy pro kapelu a hosty se otevírají z „Odeslaných zpráv“ (odkaz „otevřít“).

## TS-01 Happy path (od poptávky po vyúčtování)

| # | Role / akce | Očekávaný výsledek | Automaticky | Skutečný výsledek (ručně) |
|---|---|---|---|---|
| 1 | Koordinátor → Nová poptávka, vyplnit název a e-mail | Koncert ve stavu Poptávka (FR-01) | sjednani: FR-01 | |
| 2 | Detail → všechna kritéria Ano, Vyhovuje → Uložit | Prověřeno (FR-02) | ui: FR-02, sjednani | |
| 3 | Nabídnout 3 volné termíny | V Odeslaných zprávách je e-mail kapele s odkazem (FR-03) | FR-03 | |
| 4 | Otevřít odkaz kapely, vybrat termín | Termín je v Kalendáři obsazený (AC-02) | AC-02 | |
| 5 | Vyplnit dohodu, Předat ke schválení | Ke schválení (FR-04), majitel dostal e-mail | FR-04, UC-S1 | |
| 6 | Role Majitel → Ke schválení → Schválit | Dohoda odeslána kapele (FR-05, FR-06) | FR-06 | |
| 7 | Odkaz kapely → Potvrdit dohodu; otevřít odkaz znovu | Sjednáno; „Odkaz již byl použit“ (AC-05) | AC-05 | |
| 8 | Veřejná stránka koncertu → Rezervovat; Obsluha → Telefonická rezervace | E-mail s 6místným kódem a odkazem pro zrušení (AC-12); kanál TELEFON | AC-12, FR-09 | |
| 9 | Přejít na T-7 09:00 → odkaz kapely → Potvrdit účast | Milník T-7 Potvrzeno (FR-07) | FR-07 | |
| 10 | Přejít na T-2 00:00 | „Rezervace jsou uzavřeny“, kuchyně má e-mail s počtem osob (AC-13, AC-14) | AC-13, AC-14 | |
| 11 | Přejít na T-1 09:00 → kapela potvrdí příjezd | Milník T-1 Potvrzeno | AC-07 (opačná větev) | |
| 12 | Den koncertu: Obsluha → Odbavení, označit příchod; Koordinátor → Ukončit koncert | Počet přišlých se zvýší o počet osob (AC-15); Ukončeno | AC-15, „Ukončit koncert“ | |
| 13 | Vyúčtování: import CSV (ukázkový soubor), náklady, Uložit; výplata s dokladem; Předat ke kontrole | Honorář = 80 % vstupného (AC-16); bez dokladu nelze předat (AC-17) | AC-16, AC-17, IF-03 | |
| 14 | Majitel → Ke kontrole → Schválit | Vyúčtováno, pole needitovatelná (AC-18) | AC-18 | |

Zkrácená varianta s demo daty: kroky 9–12 na koncertu The Pepperonis, kroky 13–14 na koncertu Mozzarella Jazz Trio. Ukázkový CSV soubor má datum 7. 3. 2027 a vstupné 4 500 Kč, takže honorář vyjde 3 600 Kč.

## TS-02 Výjimka: kapela nepotvrdí účast v T-7, náhrada se nenajde → zrušení

| # | Akce | Očekávaný výsledek | Automaticky | Skutečný výsledek (ručně) |
|---|---|---|---|---|
| 1 | Koncert The Pepperonis (Sjednáno, ~40 osob) | – | seed | |
| 2 | Přejít na 11. 3. 09:00 | E-mail kapele s žádostí T-7; kapela nereaguje | AC-06 | |
| 3 | Přejít na 12. 3. 09:00 | Milník Bez odpovědi, upozornění koordinátorovi, štítek „Vyžaduje akci: Zajistit náhradní kapelu“ (AC-06) | AC-06 | |
| 4 | Detail → Zrušit koncert, vyplnit důvod | Bez důvodu tlačítko neaktivní / chyba | FR-08 bez důvodu | |
| 5 | Potvrdit zrušení | Zrušeno; hosté s platnou rezervací mají e-mail o zrušení; kapela dostala e-mail se stornem 2 000 Kč; rezervace Zrušená koncertem; veřejná stránka nepřijímá rezervace (AC-08) | AC-08, FR-08 TS-02 | |

## TS-03 Výjimka: náhradní kapela zajištěna

Kroky 1–3 jako v TS-02. Pak: Detail → „Převést na tuto kapelu“ (Mozzarella Jazz Trio). Koncert je Ke schválení a vznikne dohoda verze 2. Následuje Předat ke schválení, Majitel → Schválit a z odkazu náhradní kapely Potvrdit dohodu. **Očekáváno:** koncert znovu Sjednáno, T-7 „Vyřešeno náhradou“, rezervace zůstaly platné a T-1 se pošle náhradní kapele. **Automaticky:** milniky „TS-03“, „R-08“. **Ručně:** _doplní tým_

## TS-04 Výjimka: plná kapacita a uzávěrka

Kapacita 60, obsazeno 57: rezervace 4 osob je odmítnuta hláškou „Zbývají 3 místa“, rezervace 3 osob projde (AC-10). Po uzávěrce formulář hlásí „Rezervace jsou uzavřeny“ (AC-13) a host už nemůže rezervaci zrušit. **Automaticky:** AC-10, AC-11, AC-13, FR-10. **Ručně:** s demo daty je potřeba nejdřív doplnit rezervace na 57 osob (Telefonická rezervace, max. 8 osob na rezervaci). _doplní tým_

## TS-05 Výjimka: majitel vrátí dohodu / vyúčtování

Tlačítko „Vrátit“ je bez komentáře neaktivní (AC-04). S komentářem se dohoda vrátí do Návrhu a koordinátor vidí komentář v detailu i v Upozorněních. Totéž platí pro vyúčtování (stav Vráceno, koordinátor opraví a znovu předá). **Automaticky:** AC-04, FR-13 UC03 alt. 5a. **Ručně:** _doplní tým_

## TS-06 Výjimka: kapela nepotvrdí příjezd v T-1

Koncert The Pepperonis: přejít na 11. 3. 10:00, potvrdit T-7 z odkazu, pak přejít na 17. 3. 12:00 bez potvrzení. **Očekáváno:** T-1 Bez odpovědi (AC-07), náhradní kapela se nenabízí, jen zrušení (storno 2 000 Kč). **Automaticky:** AC-07, „po T-1 BEZ_ODPOVEDI není nabídnuta náhradní kapela“. **Ručně:** _doplní tým_

## Další kontroly

| Kontrola | Očekávání | Automaticky | Ručně |
|---|---|---|---|
| NFR-01 šířka 360 px | Všechny obrazovky použitelné bez vodorovného posunu stránky (tabulky se posouvají uvnitř) | – | _doplní tým_ |
| AC-19 | Role Kuchyně → `#/dohoda/<id>` zobrazí „Přístup odepřen“ | AC-19 (doména + UI) | |
| AC-20 | Přejít na datum ≥ 31 dní po koncertu, 03:00 → údaje hostů „anonymizováno“ | AC-20 | |
| FR-12 Zpožděné | Koncert Mozzarella: po 8. 3. 22:00 bez uzavření se zobrazí štítek „Zpožděné“ | FR-12 test | |
