# Testovací scénáře

Podklad pro protokol ověření (happy path a výjimky). U každého scénáře jsou kroky, očekávaný výsledek, automatické pokrytí a skutečný výsledek.

## Jak a kdy bylo ověřeno

**Datum ověření:** 9. 12. 2026

**Prostředí:**
- produkční build (`npm run build` + `vite preview`),
- prohlížeč Microsoft Edge (Chromium) řízený nástrojem Playwright,
- okno 1280 × 900 a pro NFR-01 360 × 800,
- časové pásmo Europe/Prague, locale cs-CZ.

**Způsob:** scénáře jsou zapsané jako E2E testy v `e2e/` (`ts01-happy-path.e2e.ts`, `vyjimky.e2e.ts`) a spouští se příkazem `npm run test:e2e`. Test kliká v prohlížeči stejně jako uživatel:
- přepíná role,
- posouvá simulovaný čas přes „Přejít na…“,
- otevírá odkazy z „Odeslaných zpráv“,
- nahrává CSV soubor.

Výsledek se kontroluje na tom, co je vidět na stránce.

**Výsledek:** 7/7 scénářů prošlo. Doménová část je navíc pokrytá 80 jednotkovými testy (`npm run test`).

**Snímky obrazovky** z klíčových kroků jsou v [`docs/screenshots/`](screenshots/).

**Upozornění pro protokol:** průchod provedla AI (Claude Code) přes automatizovaný prohlížeč. Tým by měl scénáře projít i ručně a výsledek potvrdit (sloupec „Ověřil tým“).

### Chyby nalezené při průchodu v prohlížeči (opraveny)

| # | Zjištění | Oprava |
|---|---|---|
| E-1 | **NFR-01:** při šířce 360 px přetékal v detailu koncertu štítek „Vyžaduje akci: Rozhodnout o zrušení (T-1 bez potvrzení)“ o 2 px, takže stránka šla posouvat do strany. | `styles.css`: štítek akce se smí zalomit. |
| E-2 | Veřejná stránka koncertu po uzávěrce (nebo po datu koncertu) dál nabízela aktivní tlačítko „Rezervovat“ a počet volných míst. Hláška „Rezervace jsou uzavřeny“ se objevila až po kliknutí. AC-13 tím splněné bylo, ale chování bylo matoucí. | Hláška se zobrazí hned, tlačítko je neaktivní a volná místa se neukazují (`pages/Verejne.tsx`). |

Výchozí demo data (tlačítko „Reset dat“): simulovaný čas po 8. 3. 2027 10:00.
- **Sýrová Pětka**: koncert ve stavu Poptávka.
- **The Pepperonis**: koncert Sjednáno na 18. 3. 2027 (43 osob ve 14 rezervacích).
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

## TS-01 Happy path (od poptávky po vyúčtování) – PROŠEL

Nový koncert kapely „Těsto Band“, termín 9. 4. 2027.

| # | Role / akce | Očekávaný výsledek | Skutečný výsledek (9. 12. 2026) | Ověřil tým |
|---|---|---|---|---|
| 1 | Koordinátor → Nová poptávka | Stav Poptávka (FR-01) | ✔ Stav Poptávka. | |
| 2 | Kritéria Ano, Uložit | Tlačítko neaktivní, dokud nejsou vyplněna všechna kritéria; Prověřeno (FR-02) | ✔ Tlačítko bylo neaktivní, výsledek „Vyhovuje“ se předvyplnil, stav Prověřeno. | |
| 3 | Nabídnout 2. 4., 9. 4., 16. 4. | E-mail kapele s odkazem (FR-03) | ✔ Zobrazilo se „Čeká se, až kapela vybere termín“, e-mail je v Odeslaných zprávách. | |
| 4 | Odkaz kapely → 9. 4. | Termín v kalendáři obsazený (AC-02) | ✔ „Termín 9. 4. 2027 je vybrán a zablokován“; v Kalendáři je řádek 9. 4. 2027 – Těsto Band. | |
| 5 | Dohoda bez storno podmínek → Předat; pak doplnit | Odmítnuto, pole zvýrazněno (AC-03); pak Ke schválení (FR-04) | ✔ Chyba „Vyplňte storno podmínky.“ a zvýrazněné pole; po doplnění Ke schválení. | |
| 6 | Majitel → Ke schválení → Schválit | „Vrátit“ neaktivní bez komentáře; dohoda odeslána (FR-05, FR-06) | ✔ Obojí. | |
| 7 | Odkaz kapely → Potvrdit; znovu otevřít | Sjednáno; „Odkaz již byl použit“ (AC-05) | ✔ Obojí ([snímek](screenshots/ts01-07-odkaz-pouzit.png)). | |
| 8 | Host: veřejná stránka → Rezervovat (2 os.); Obsluha: telefonická rezervace (3 os.) | Kód rezervace a e-mail s kódem a odkazem pro zrušení (AC-12) | ✔ 6místný kód (bez O, I, 0, 1). E-mail s kódem dorazil na zadanou adresu a obsahuje odkaz pro zrušení. Telefonická rezervace uložena. ([snímek](screenshots/ts01-08-rezervace-potvrzena.png)) | |
| 9 | Přejít na 2. 4. 09:00 → odkaz T-7 → Potvrdit účast | Milník T-7 potvrzen (FR-07) | ✔ „Účast potvrzena.“ | |
| 10 | Přejít na 7. 4. 00:00 | „Rezervace jsou uzavřeny“; kuchyně má e-mail s počtem osob (AC-13, AC-14) | ✔ Formulář uzavřen. E-mail „Počet hostů na koncert 9. 4. 2027: 5 osob“ odešel na adresu kuchyně. V roli Kuchyně ukazují Seznamy hostů 5 osob. ([snímek](screenshots/ts01-10-kuchyne-seznamy-hostu.png)) | |
| 11 | Přejít na 8. 4. 09:00 → odkaz T-1 → Potvrdit příjezd | Milník T-1 potvrzen | ✔ „Příjezd potvrzen.“ | |
| 12 | 9. 4. 18:30, Obsluha → Odbavení: hledat „testova“, Označit příchod; hledat kód | Přišlo 0 → 2 (AC-15); vyhledání bez diakritiky i podle kódu | ✔ Obojí ([snímek](screenshots/ts01-12-odbaveni.png)). Ve 22:00 Koordinátor → Ukončit koncert, stav Ukončeno. | |
| 13 | Import CSV (vstupné 5 000, tržba 17 500), suroviny 6 000, jídlo 800; výplata | Honorář 4 000 Kč (AC-16); „Předat ke kontrole“ neaktivní bez dokladu (AC-17) | ✔ Honorář 4 000 Kč, výsledek 11 700 Kč, částka výplaty předvyplněná na 4 000. Tlačítko bylo bez dokladu neaktivní; po zaevidování výplaty s dokladem předáno. | |
| 14 | Majitel → Ke kontrole → Schválit | Vyúčtováno, pole nelze upravit (AC-18) | ✔ „Vyúčtování je uzavřené a nelze ho upravit“, stav Vyúčtováno, v roli Koordinátor nejsou žádná editovatelná pole ([snímek](screenshots/ts01-14-vyuctovano.png)). | |

## TS-02 Výjimka: T-7 bez odpovědi, náhrada se nenajde → zrušení – PROŠEL

| # | Akce | Očekávaný výsledek | Skutečný výsledek | Ověřil tým |
|---|---|---|---|---|
| 1–2 | The Pepperonis, přejít na 11. 3. 09:00 | E-mail T-7 kapele | ✔ E-mail na pepperonis@kapela.example. | |
| 3 | Přejít na 12. 3. 09:00 | Bez odpovědi, upozornění, „Vyžaduje akci: Zajistit náhradní kapelu“ (AC-06) | ✔ Vše; upozornění je i na stránce Upozornění. | |
| 4 | Zrušit koncert bez důvodu | Nelze | ✔ Tlačítko neaktivní; náhled storna 2 000 Kč. | |
| 5 | S důvodem zrušit | Zrušeno; zpráva každému hostovi s platnou rezervací; storno kapele; rezervace Zrušená koncertem; veřejná stránka nepřijímá rezervace (AC-08) | ✔ Počet zpráv „Zpráva o zrušení“ = počet rezervací (14). Storno 2 000 Kč kapele. Žádná rezervace nezůstala Potvrzená. Veřejná stránka: „Koncert je zrušen.“ a neaktivní „Rezervovat“. ([snímek](screenshots/ts02-zruseno.png)) | |

## TS-03 Výjimka: náhradní kapela zajištěna – PROŠEL

Po výpadku v T-7 (jako TS-02) Koordinátor zvolil „Převést na tuto kapelu“ (Mozzarella Jazz Trio).

**Skutečný výsledek:**
- ✔ Koncert přešel do stavu Ke schválení a vznikla dohoda verze 2, předvyplněná z původní (honorář 80 %).
- ✔ Majitel viděl dohodu „verze 2“ a schválil ji.
- ✔ Náhradní kapela potvrdila dohodu přes odkaz.
- ✔ Koncert je znovu Sjednáno s Mozzarella Jazz Trio, T-7 má stav „Vyřešeno náhradou“ a počet obsazených míst se nezměnil.
- ✔ 17. 3. 09:00 odešla žádost T-1 na adresu náhradní kapely.

[Snímek](screenshots/ts03-nahrada-sjednano.png). Ověřil tým: _______

## TS-04 Výjimka: plná kapacita a uzávěrka – PROŠEL

Obsluha doplnila telefonické rezervace na 57 osob a formulář ukázal „Zbývají 3 místa“.

**Skutečný výsledek:**
- ✔ Rezervace 4 osob byla odmítnuta hláškou „Kapacita nestačí. Zbývají 3 místa.“ ([snímek](screenshots/ts04-kapacita.png)).
- ✔ Rezervace 3 osob prošla a pak se zobrazilo „Koncert je vyprodaný“.
- ✔ Po 16. 3. 00:00 veřejná stránka hlásí „Rezervace jsou uzavřeny“ (AC-13).
- ✔ Zrušení rezervace přes odkaz z e-mailu po uzávěrce je odmítnuto („…rezervaci už nelze zrušit online“).

Ověřil tým: _______

## TS-05 Výjimka: majitel vrátí dohodu / vyúčtování – PROŠEL

**Dohoda** (Sýrová Pětka, prověřena → termín 23. 4. → předána ke schválení):
- ✔ „Vrátit k úpravě“ je bez komentáře neaktivní (AC-04).
- ✔ S komentářem se koncert vrátil do stavu Prověřeno a koordinátor vidí „Majitel dohodu vrátil s komentářem: …“, a to v detailu i v Upozorněních ([snímek](screenshots/ts05-dohoda-vracena.png)).

**Vyúčtování** (Mozzarella Jazz Trio):
- ✔ Import ukázkového CSV: vstupné 4 500, tržba 12 500, honorář 3 600 Kč.
- ✔ Druhý import vyvolal potvrzení „Přepsat dříve importovaná data?“.
- ✔ „Vrátit s komentářem“ je bez komentáře neaktivní.
- ✔ Po vrácení koordinátor vidí komentář, doplnil suroviny a znovu předal. Majitel schválil a stav je Vyúčtováno.

Ověřil tým: _______

## TS-06 Výjimka: kapela nepotvrdí příjezd v T-1 – PROŠEL

T-7 potvrzeno 11. 3. 10:00, pak přechod na 17. 3. 12:00.

**Skutečný výsledek:**
- ✔ T-1 má stav „Bez odpovědi“ (AC-07).
- ✔ Zobrazilo se „Náhradní kapelu už nelze zajistit – rozhodněte o zrušení koncertu“ a tlačítko „Převést na tuto kapelu“ chybí.
- ✔ Náhled storna je 2 000 Kč.
- ✔ Odkaz T-1 po lhůtě hlásí „Lhůta pro potvrzení vypršela, kontaktujte koordinátora“.

[Snímek](screenshots/ts06-t1-bez-odpovedi.png). Ověřil tým: _______

## Další kontroly – PROŠLY

| Kontrola | Očekávání | Skutečný výsledek | Ověřil tým |
|---|---|---|---|
| AC-19 | Role Kuchyně → `#/dohoda/<id>` → „Přístup odepřen“ | ✔ | |
| FR-12 Zpožděné | Mozzarella po 8. 3. 22:01 bez uzavření → štítek „Zpožděné“ | ✔ Štítek je v Přehledu koncertů. | |
| AC-20 | 7. 4. 2027 03:00 (31 dní po koncertu 7. 3.) → osobní údaje anonymizovány | ✔ V rezervacích je „anonymizováno“ a původní jména zmizela. | |
| NFR-01 | Šířka 360 px bez vodorovného posunu: Přehled, Detail, Telefonická rezervace, Seznamy hostů, veřejná stránka | ✔ Po opravě E-1 ([snímek veřejné stránky](screenshots/nfr01-360px-verejna-stranka.png)). Tabulky se posouvají uvnitř svého rámečku. | |
