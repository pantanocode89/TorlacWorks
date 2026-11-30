# AGENTS.md – TorlacWorks (uputstvo za AI asistente, npr. Codex)

Aplikacija: PWA za majstore (Veluks Gradnja / Torlac Solutions, autor Miloš Pantić). Sav tekst korisniku je na **srpskom latiničnom pismu** (č, ć, š, đ, ž). Bez eksternih servisa, bez novih zavisnosti, bez praćenja korisnika.

## Pravila koja se ne krše
1. Podaci korisnika se nikad ne brišu i ne menjaju bez izričite akcije. Migracije su neporušavajuće.
2. „Novi posao“ uvek otvara prazan posao. Nacrti su samo u Moji poslovi → Nacrti.
3. Nema `alert()`/`confirm()`/`prompt()`. Koristi `twToast(poruka, 'err'?)` i `twAsk({title,text,buttons})` (v16.js).
4. Nikad ne prikazuj „sačuvano“ ako upis nije uspeo (`await TorlacStore.save(db)`).
5. Tekst iz podataka umeće se samo preko `esc()` ili `textContent`. Id-jevi su `[A-Za-z0-9_-]{1,64}` (validateBackup).
6. Novac: ne mešati valute u jednom zbiru.
7. Ne postojati lažni podaci ni dugmad bez funkcije.

## Struktura (učitava se redom iz boot.js)
storage.js (IndexedDB, `TorlacStore`) → logic.js (čista logika, testira se) → app.js (stari sloj, ima više `render=function` slojeva) → v15.js (početna, Cena, Raspored) → v16.js (dijalozi, nacrti, commitJob) → v17.js (vođeni tok Novi posao, procena materijala) → v18.js (kartice, naplata, ponuda A4, album) → profile.js (podrazumevani profil/brend instalacije — za drugog kupca menja se samo on) → v20.js (profil firme, ekran posla, uplate, navigacija, Novac, Mušterije, Troškovi, Podešavanja, istorija/Nazad). CSS: style.css (stari) → theme.css (boje `--v-*`) → v20.css (font, navigacija, novi ekrani) → v21.css (uvod, neon, korak Mere) → v22.css → v24.css → v25.css → v26.css. v26.js (poslednji): `db.settings.workProfiles[vrsta]` = način merenja (L.measureProfile je proširen), skica → `mx.surf` + `mx.shape` (`TorlacLogic.sketchWalls`), `db.settings.matPrices` = zapamćene cene materijala. v25.js: € / din izbor (`twCurSeg`) u koraku Cena, uplatama (`p.orig`), troškovima; foto zaglavlje `TW_BRAND.header` (početna + PDF, `window.twHeaderImg`). Ponuda (v18 `offerData/offerCanvases`): foto traka, centrirano ime/firma/telefon, MUŠTERIJA/ADRESA/DATUM, odvojene tabele RADOVI i MATERIJAL sa zbirovima, tamni zbir (Radovi / Materijal / Ukupno ili Za uplatu izvođaču), protivvrednost po kursu, napomena i potpisi na istoj strani; prikaz u € ili din (`j.offerCur`). v24.js: korak Materijal (jw.step 3 + jw.sub 'mat'; tok ima 6 tačaka), stavke `j.materials[{mat:true,name,qty,unit,price,cur,own,amount,byClient}]`, kurs `db.settings.eurRate/eurRateDate` (kurs.resenje.org = srednji kurs NBS, ili ručno) i `j.eurRate` na poslu, „mere na terenu“ (`j.pending='obracun'`, `twSaveMeasures`, `twFinish(id, 'mere'|undefined)` = izmena postojećeg posla kroz vođeni tok). Radni dani se NE preskaču automatski (majstor sam upisuje). v22.js: kalendar (`TorlacLogic.holidayInfo/holidaysOf/orthodoxEaster`, radni dani pon–sub, `db.settings.skipHolidays`), podsetnik 3 dana pre `j.start` (`j.remindedFor`), skica (`twSketch`, fotografije grupe 'skica'), tamna tema podrazumevana (intro.js; svetla samo ako `localStorage.twtheme==='light'`). v21.js: korak Mere po vrsti radova (`TorlacLogic.measureProfile/roomCalc`), Danas radiš, preporuka. intro.js se učitava odmah posle #intro (pre aplikacije), pri svakom pokretanju; preskače se dodirom i u automatskim testovima.
Podaci posla: `j.payments` [{id, amount, date, type, method}] je izvor istine; `j.paid` se uvek računa iz liste (`TorlacLogic.paidTotal`). Profil firme: `db.settings.person/name/phone/email/address/pib`; podrazumevani naziv 'TorlacWorks' se ne smatra imenom firme.
Globalne: `db`, `jw` (posao u izradi), `render`, `go(strana)`, `openJob(id)`, `money`, `esc`, `save`.
Nova funkcionalnost = nov fajl v19.js koji nadjačava, a ne dopisivanje u app.js. Kad se menja fajl: povećaj `?v=` u boot.js i `CACHE` u sw.js, i dodaj fajl u SHELL u sw.js.

## Provera
- `node --test tests/*.test.js` (čista logika; mora da prolazi).
- e2e (Playwright, Chromium): `python3 -m http.server 4180` u korenu, pa `python3 tests/e2e-guided.py`, `e2e-drafts.py`, `e2e-v18.py`, `e2e-v20.py`, `e2e-v21.py`, `e2e-v22.py`, `e2e-v24.py`, `e2e-v25.py`, `e2e-v26.py`.
- Ne tvrdi da je nešto testirano ako nije pokrenuto. Razlikuj simulirani mobilni test od pravog telefona.

## Dizajn
Grafit #1F2125, kamen #E9EAE8, akcenat narandžasta #F28A1E, font Inter (lokalno u fonts/, bez spoljnih servisa). Narandžasta samo za JEDNU glavnu akciju po ekranu; sporedne akcije su bele kartice. Nema imena kupca u kodu. Mnogo praznog prostora, jedan akcenat, dugmad min. 48 px, animacije samo transform/opacity i poštuju `prefers-reduced-motion`.

## Status i sledeći koraci
Vidi UPGRADE_PROGRESS.md i CODEX_NEXT.md.


## Licenca (v28)
- licenca.js se učitava u index.html pre boot.js; boot.js čeka `TorlacLicense.gate()` i tek tada učitava podatke i slojeve. v28.js je poslednji sloj (samo pregled po isteku, Podešavanja → Licenca).
- U aplikaciji je SAMO javni ključ. Tajni ključ je u licenca-generator.html van projekta — nikad ga ne dodavati u projekat, zip za sajt ni u git.
- Novi kupac = isti javni ključ, nova adresa sajta i profile.js; kod se pravi u generatoru za ID njegovog telefona.
- e2e testovi dobijaju licencu preko tests/e2e_lic.py (traži ../licenca-generator.html ili TW_LICENSE_KEY).
