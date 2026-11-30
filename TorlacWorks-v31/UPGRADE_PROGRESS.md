# TorlacWorks – UPGRADE_PROGRESS

Spisak zahteva ima 38 tačaka; ovo je iskren status posle verzije v16.

## Urađeno i testirano
- **Novi posao uvek prazan** (tač. 2): bez pitanja „Nastaviti nacrt?“, ne briše nacrte. (e2e: proveren)
- **Nacrti**: dugme „Sačuvaj kao nacrt“ u svakom koraku; dijalog pri izlasku sa nesačuvanim izmenama (Sačuvaj nacrt / Odbaci / Nastavi); lista „Nacrti“ u Moji poslovi; otvaranje samo na izričit izbor; brisanje uz potvrdu. Stari `db.jobDraft` se migrira u nacrte (ne gubi se).
- **Bez native alert/confirm** (tač. 29): aplikacioni dijalozi (fokus, Escape, vraćanje fokusa, zaključan scroll) i toast. Preostali `alert()` pozivi idu kroz toast.
- **Mušterije bez duplikata** (tač. 7/15): izbor postojeće mušterije u koraku 1; telefon se normalizuje (+381/00381/0…); pri istom broju pita „ista osoba?“; isti objekat se ne duplira.
- **Čuvanje posla** čeka stvarni upis; pri grešci prikazuje grešku i NE javlja uspeh; zaštita od dvostrukog klika.
- **Greška otklonjena**: polja merenja u koraku 4 su bila `required` i blokirala „Dalje“ iako su merenja opciona.
- Validacija rezervne kopije obuhvata nacrte; pre zamene podataka automatski se preuzima kopija trenutnih.
- Iz v14/v15: IndexedDB + migracija, offline (service worker), validacija uvoza, cena posla, raspored.

## Testovi (stvarno pokrenuti)
- `node --test tests/*.test.js` → 30/30 prolazi.
- `tests/e2e-v16.py` (Playwright, Chromium 390×844): nacrt, prazan novi posao, nacrti u listi, kompletan posao kroz 6 koraka, dijalog duplikata, reload. Prolazi. Jedine greške u konzoli su blokirani Google Fonts u sandboksu.
- NIJE testirano: pravi Android/iOS uređaji, instalacija PWA preko HTTPS-a, širine 320/768/1024/1440/1920.

## Nije urađeno (ništa nije lažirano)
Faze 3–10 iz spiska u celini ili delimično:
- „Izmeni posao“ kroz isti 6-koraka čarobnjak (postoji stariji `editAllJob` obrazac).
- Cenovnik, šabloni poslova, centar obaveštenja, poslovni profil sa PIB/logo/žiro račun, jedinice m³/kom/kg…
- Specijalizovani kalkulatori (keramika, gips, laminat, fasada, košuljice), upravljanje materijalom sa statusima nabavke.
- Foto-album sa kategorijama, pregled preko celog ekrana, pre/posle; fotografije su i dalje kao u v15.
- Finansije: tipovi uplata (avans/povraćaj), grafikoni, periodi; PDF ponuda je i dalje postojeći generator (nije višestranični tekstualni PDF).
- Navigacija: 4 stavke u donjoj traci, dugme Nazad pregledača.
- ZIP rezervna kopija sa fotografijama (sada JSON), ažuriranje bez prekida unosa.
- Refaktor: app.js i dalje ima 8 slojeva `render=function` i mrtav kod (stari čarobnjak).

## v17
- Novi posao je vođeni tok: 5 ekrana, jedno pitanje po ekranu, živa cena, crtež prostorije, paušal ili po m², bez obaveznih mera.

## v18
- Kartice poslova (status tačka, prsten napretka, fotografija kao pozadina, pomeranje: desno = uplata, levo = poziv).
- Početna: brojač „Za naplatu“, „Podseti na naplatu“ (poziv i SMS sa pripremljenim tekstom).
- Ponuda A4 (broj ponude, važenje 14 dana, tabela, ukupno, plan radova, potpisi, više strana), PDF i „Pošalji na Viber“. PDF je i dalje slika stranice (ne tekstualni).
- Procena materijala (moleraj, keramika, gips, podovi) u koraku Cena; označena kao procena.
- Početak i radni dani u novom poslu, upozorenje na preklapanje i „slobodan od“.
- Foto-album: pregled preko celog ekrana, strelice/prevlačenje, klizač pre/posle.
- Toast sa iscrtanom kvačicom i laganom vibracijom.

## v19
- Ostale stranice (Moji poslovi, Mušterije, Troškovi, Podešavanja) u istom stilu.
- AGENTS.md i CODEX_NEXT.md za nastavak rada sa Codex-om.

## v20 (dizajn i praktičnost)
- **Profil firme** umesto upisanog imena: app.js više ne prepisuje `db.settings` pri pokretanju, Veckov telefon nije u kodu ponude. Postojeći profil (Vecko) je sačuvan, telefon prenet u profil jednokratnom migracijom. Novi korisnik vidi „Upiši svoje ime i telefon“ na početnoj; ponuda bez profila pita.
- **Uplate sa datumom** (CODEX_NEXT tač. 2): avans/delimična/završna/povraćaj, datum, način; brisanje uz potvrdu. `paid` se računa iz liste. Migracija: stari `paid` → „Ranije evidentirano“. Izmena kroz stari obrazac postaje uplata „Ispravka“ (ništa se ne gubi).
- **Ekran posla**: zaglavlje (mušterija, status, rok, za naplatu, traka uplaćenog), Pozovi/SMS/Viber/Navigacija, jedna glavna akcija po statusu (Pošalji ponudu → Počni → Dodaj uplatu/Završi → Naplati ostatak), brze akcije (Slikaj kamerom, Ponuda, Trošak, Materijal, Merenje), odeljci, beleške koje se čuvaju, Obriši u meniju „…“.
- **Donja navigacija** (Početna, Poslovi, +, Mušterije, Novac) i **dugme Nazad** telefona/pregledača (zatvara prozor, pa vraća ekran).
- **Mušterije kao profil** (tač. 3): ukupno ugovoreno/uplaćeno/za naplatu, poslovi, Pozovi/SMS/Viber, „Novi posao za ovu mušteriju“.
- **Novac**: za naplatu, ovaj mesec (naplaćeno, troškovi, ostaje), grafikon poslednjih 6 meseci zaključno sa tekućim, „Ko duguje“ sa SMS podsetnikom.
- **Troškovi**: po mesecima, brze vrste (Materijal, Prevoz, Alat, Radnik), datum, veza sa poslom, izmena/brisanje. Prazna stanja na svim listama.
- **Vođeni tok**: brzi izbor datuma (Danas/Sutra/Ponedeljak/Za 2 nedelje), valuta skrivena iza „promeni“, živa cena gore, upozorenje i potvrda za cenu 0.
- **Početna**: „Na redu“ prikazuje i poslove u toku bez roka, istekao rok crveno; Alati (merenje, cena, raspored); podsetnik za rezervnu kopiju (posle 30 dana); zupčanik za Podešavanja.
- **Font Inter lokalno** (bez Google Fonts), jedna paleta (ugašeni braon tonovi i narandžasti sjaj iz style.css), footer sklonjen u Podešavanja → O aplikaciji, iste širine na desktopu.

### Testovi v20 (stvarno pokrenuti)
- `node --test tests/*.test.js` → 41/41 (novo: tests/v20.test.js – uplate, migracija, mesečni pregled, datumi, Viber broj, provera kopije).
- e2e (Chromium 390×844): e2e-guided, e2e-drafts (dopunjen potvrdom za cenu 0), e2e-v18, novi e2e-v20 (migracija Veckovih podataka, profil posle reload-a, uplata/brisanje/ispravka, Nazad, status, mušterija, Novac, troškovi, ponuda bez profila, bez spoljnih fontova, bez horizontalnog skrola na 320/768/1440). Sve prolazi, bez grešaka u konzoli.
- NIJE testirano: pravi Android/iPhone, Viber/SMS/kamera na pravom telefonu, instalacija PWA preko HTTPS-a.

## Sledeći korak
CODEX_NEXT tač. 1: „Izmeni posao“ kroz isti vođeni tok (zameniti stari `editAllJob`).

## v21 (uvod, brend, mere, neon)
- **Uvod pre aplikacije, pri svakom pokretanju**: neonski Torlac Solutions znak se iscrtava → „Torlac Solutions“ → „Founded by Milos Pantic“ → aplikacija (~3,3 s, dodir preskače, kraće uz smanjeno kretanje). Ranije se uvod učitavao posle aplikacije i samo prvi put.
- **Brend**: na početnoj samo TorlacWorks (bez Torlac Solutions znaka). Zvanični TorlacWorks logo se ubacuje preko `profile.js` → `TW_BRAND.logo` (fajl još nije dostavljen; do tada tekstualni znak). Torlac Solutions znak + „Founded by Milos Pantic“: podnožje svake strane ponude (PDF), dno početne, Podešavanja.
- **Personalizacija**: `profile.js` = Vecko Sokolović · Veluks gradnja · 0637173781. Upisuje se jednom, samo u prazna polja. PDF zaglavlje: ime, firma, telefon.
- **Početna**: uklonjeni Alati; Raspored kao link uz „Na redu“ i dugme na Poslovima; kartica „Danas radiš“ (navigacija i poziv jednim dodirom).
- **Korak Mere po vrsti radova**: moleraj/gips (plafon + zidovi A–D, prekidači i dodir na tlocrtu, otvori: vrata/prozor/balkonska/garažna/drugo, ili direktan unos m² plafona i zidova), keramika (pod + zidovi do visine pločica, posebna cena za zidove), podovi (m² + lajsne bez vrata), fasada/izolacija (obim × visina − otvori), krov (streha × rog × broj ravni), elektro/vodo/stolarija (komadi sa +/−, svaka stavka svoja cena), ostalo (količina + jedinica). Zbir je uvek vidljiv dole. Promena vrste radova sama čuva unetu prostoriju.
- **Posle naplaćenog posla**: „Zamoli za preporuku“ (SMS / Viber sa gotovom porukom).
- **Neon**: glavna dugmad „dišu“ sa sjajem i odsjajem, + u navigaciji svetli, iznosi svetle, tamne kartice imaju svetlosnu ivicu koja kruži, traka uplaćenog ima svetleći vrh, zidovi na tlocrtu svetle kad su uključeni. Sve isključeno uz „smanji kretanje“.

### Testovi v21 (stvarno pokrenuti)
- `node --test` → 45/45 (nove: profili mera, moleraj/keramika/pod/krov/fasada).
- e2e: guided (prilagođen novom koraku Mere, i dalje 59,84 m²), drafts, v18, v20 (telefon 0637173781), novi v21 (uvod pre aplikacije, Vecko profil, početna, mere za moleraj/fasadu/krov sa cenom, Danas, preporuka, ponuda). Sve prolazi bez grešaka.
- NIJE testirano na pravom telefonu.
- **TorlacWorks logo** (dostavljen 30. 11.): `torlacworks-logo.png` (original, providna pozadina, za svetle površine), `torlacworks-logo-light.png` (tamni delovi beli, za fotografiju na početnoj i tamnu temu), `torlacworks-mark-light.png` (samo TW znak). Ikone aplikacije `icon-192/512.png` su sada TW znak na grafitnoj pozadini. Logo stoji na početnoj (gore levo) i u Podešavanjima iznad Torlac Solutions potpisa.

## v22 (kalendar, podsetnik, detaljne mere, skica, tamna tema)
- **Početna**: TW logo centriran gore; umesto „Dobar dan, Vecko“ stoji naziv firme i stanje („1 posao u toku · 1 ponuda na čekanju“); „ništa nije dugovano“ → „Sva potraživanja su naplaćena“; Torlac Solutions potpis uklonjen sa početne (ostaje u uvodu, PDF-u i Podešavanjima). „Na redu“ pokazuje datum početka („počinje sre, 2. dec · do 9. dec“), a za radove u toku datum kraja.
- **Tamna tema je podrazumevana**; svetla se bira u Podešavanjima → Izgled.
- **Uvod**: znak u originalnoj svetloj boji sa belim neonom (umesto narandžastog).
- **Kalendar (Raspored)**: mesečni pregled; subota je radni dan; nedelja i praznici crveni; tačka označava crveno slovo; dodir na dan pokazuje naziv praznika, „ne radi se“ i poslove tog dana („počinje / u toku · dan 2 od 5 / završava se“). Trake poslova sa početkom ▶ i krajem ■, prigušene u neradne dane. Plan za mesec i spisak crvenih slova. Planiranje preskače nedelju, državne praznike (sa pomeranjem kad padnu u nedelju) i crvena slova SPC; prekidač „Ne radim praznicima“ u Podešavanjima. Vaskrs se računa (2025: 20. apr, 2026: 12. apr, 2027: 2. maj).
- **Podsetnik 3 dana pre početka**: pri otvaranju aplikacije poruka „Za 2 dana počinješ posao“ sa mušterijom, datumom, adresom, brojem nekupljenih stavki materijala i dugmadima Pozovi / Otvori posao. Jednom po datumu početka (ponovo ako se termin pomeri). Kartica na početnoj dok posao ne počne.
- **Detaljne mere**: gips ima posebno spušten plafon i oblogu zidova; „Dodatni radovi“ sa sopstvenom cenom za svaku vrstu (moleraj: gletovanje, struganje, podloga, zaštita, ugaone lajsne; gips: pregradni zid, vuna, bandaž, lajsne, revizioni otvori; keramika: sokla, hidroizolacija, skidanje stare, lajsne, silikon; podovi: izravnavanje, skidanje, podloga, prelazne lajsne; fasada: špalete, ugaone lajsne, sokla, skela, okapnice; krov: oluci, slemenjaci, skidanje, folija, letve; ostalo: odvoz šuta, kontejner). Količine se računaju same iz mera.
- **Skica**: crtanje prstom (olovka, prave linije sa poravnanjem, upis mera), na mreži; čuva se uz posao (iz koraka Mere i sa ekrana posla).
- Ispravka: stari ekran posla iz app.js se više ne generiše (pravio je zahtev za sliku „[object Object]“).

### Testovi v22 (stvarno pokrenuti)
- `node --test` → 48/48 (nove: Vaskrs, crvena slova, pomeranje praznika iz nedelje, planiranje preko praznika, radna subota, gips i dodatne stavke).
- e2e: guided, drafts, v18, v20, v21, novi v22 (podsetnik, kalendar 19. dec Sveti Nikola, gips sa pregradnim zidom, skica uz posao, tamna tema). Sve prolazi bez grešaka u konzoli i bez neuspelih zahteva.
- NIJE testirano na pravom telefonu.

## v23 (ispravke posle probe)
- Fokus na polju: narandžasti okvir se više ne seče levo i desno (okvir je sada unutar polja).
- Moleraj, gips, keramika, fasada: **svaka površina ima svoje mere**. Plafon/pod: dužina × širina; svaki zid: širina × visina (kosine, niži zid iznad stepenica…). Dodir na površinu otvara njena polja; kvačica je uključuje/isključuje; „+ Dodaj zid“ za nepravilne prostorije. Gore je „Brzo popuni sve površine“ (dužina sobe, širina sobe, visina zida) koja popuni sve odjednom, a ručno menjane površine ne dira. „Širina“ je sada jasno „Širina sobe“ — treba za plafon i za dva zida.
- Podsetnik za rezervnu kopiju više nije na početnoj, samo u Podešavanjima → Rezervna kopija.
- Testovi: `node --test` 49/49 (nova: površine različitih mera, isključeni zid/plafon, gips, keramika do visine pločica, geometrija za dodatne stavke); svi e2e prolaze (v21 proverava zid C kao kosinu).

## v24 (materijal, kurs, teren/kuća)
- **Otvori se menjaju**: svaki otvor ima polja širina × visina i broj komada (− / +); „Drugo“ je isti red sa praznim merama.
- **Sačuvana prostorija se menja**: kartica prostorije ima „Izmeni“ — sve mere (površine, otvori, dodatni radovi) se vraćaju u formu. Mere se čuvaju po grupi (`grp`, `src`).
- **Novi korak Materijal** između Mera i Cene (tok ima 6 koraka): predlozi iz mera (keramika, moleraj, gips, podovi, glet, fasada, krov — procena), stavke sa količinom, jedinicom, cenom i valutom (€ / din), „Materijal kupuje mušterija“ (ide u ponudu, ne u cenu). Stari „Materijal (ukupan iznos)“ i procena su uklonjeni iz koraka Cena; tamo je red „Materijal: X € · Izmeni“.
- **Kurs**: srednji kurs NBS se preuzima sam (kurs.resenje.org) kad ima interneta; može i ručno (Podešavanja → Kurs evra, ili u koraku Materijal). Dinari se preračunavaju u valutu ponude. Kurs se pamti na poslu.
- **PDF**: odeljak MATERIJAL sa količinom, jediničnom cenom u svojoj valuti i iznosom (za dinarske stavke i „po kursu … = X €“); ispod UKUPNO protivvrednost u drugoj valuti i kurs sa datumom.
- **Mere na terenu, obračun kod kuće**: u koraku Mere dugme „Sačuvaj mere — obračun kod kuće“ pravi posao sa merama (bez cene). Na početnoj „Za obračun“, na ekranu posla „Završi obračun“ → otvara isti posao od koraka Materijal → Cena → Sačuvaj izmene (isti posao, ne novi). U meniju posla „Izmeni mere i obračun“ otvara vođeni tok od Mera.
- **Radni dani kako se upišu**: aplikacija više sama ne preskače nedelje i praznike (1.1. + 9 dana = 9.1.); crvena slova ostaju samo oznaka u kalendaru. Prekidač „Ne radim praznicima“ uklonjen.
- **Beleška**: dugme „Sačuvaj belešku“. **Fotografije**: „Obriši“ u odeljku Fotografije, ✕ na svakoj slici uz potvrdu.
- Ispravka: stara procena materijala u koraku Cena rušila je korak za fasadu/krov (nepoznata vrsta) — popravljeno.

### Testovi v24 (stvarno pokrenuti)
- `node --test` 50/50 (novo: preračun EUR/RSD, procene fasada/glet, dani bez preskakanja).
- e2e: guided, drafts, v18, v20, v21, v22 (prilagođeni koraku Materijal) i novi v24 (otvori, izmena prostorije, mere → Za obračun → materijal din/€ → cena → isti posao, PDF, beleška, brisanje fotografije). Kurs je u testovima simuliran. Sve prolazi.
- NIJE provereno: da li kurs.resenje.org dozvoljava poziv iz pregledača na telefonu (CORS) — ako ne, kurs se upisuje ručno.

## v25 (ponuda, € / din, foto firme)
- **€ / din svuda**: korak Cena (vidljiv izbor „Valuta ponude“), uplata (iznos u dinarima se preračuna u valutu posla, original se pamti), trošak (čuva se u izabranoj valuti), ponuda (dugme € / din preračunava ceo PDF po kursu sa posla).
- **Nova ponuda (PDF)**: bez „PONUDA / broj“ gore (broj je u podnožju); foto traka firme gore; ime, firma i telefon centrirano; MUŠTERIJA / ADRESA (umesto „Objekat“) / DATUM sa početkom i krajem; tabela RADOVI sa „Radovi ukupno“; tabela MATERIJAL sa „Materijal ukupno“ (u din i ≈ €); tamni zbir: Radovi (plaća se izvođaču), Materijal, UKUPNO — ili „ZA UPLATU IZVOĐAČU“ kad materijal kupuje naručilac; protivvrednost po srednjem kursu; topla papirna pozadina; uklonjeno „Cena važi do…“; napomena i potpisi staju na prvu stranu.
- **Početna**: fotografija firme (šlem Veluks gradnja) kao pozadina; umesto teksta — datum u „staklenoj“ oznaci i tri pločice: u toku / ponude / za obračun.
- Testovi: `node --test` 50/50; svi e2e prolaze; novi e2e-v25 (ponuda na jednoj strani u € i din, uplata 117.646,40 din → 1.000 €, trošak u din).

## v26 (prepoznavanje radova, skica u merama, cene materijala, grafikon)
- **Način merenja za svaku vrstu radova**: aplikacija prepoznaje više naziva (npr. „Lepak i mrežica“, armiranje, stiropor → fasada; bojenje, malter → zidovi i plafon; estrih, hidroizolacija → pod; kamen → pločice; lim, oluk → krov). Za vrstu koju ne prepozna pita jednom: Zidovi i plafon / Fasada / Pod / Pod i zidovi / Krov / Količina — i pamti. Uz svaku sopstvenu vrstu stoji „Način merenja … · promeni“. Za „Lepak i mrežica“ postoji i procena materijala (lepak ~4,5 kg/m², mrežica +10%).
- **Skica → mere**: linije nacrtane alatom „Linija“ postaju zidovi (Zid A, B, C… redom crtanja), upisane mere pored linija postaju širine zidova, ostale se procenjuju iz razmere (označeno „procena iz skice“). Zatvoren oblik (npr. L-soba) daje površinu plafona/poda. Oblik se crta iznad polja, svaki zid se uključuje dodirom; „Visina zida“ iz brzog unosa ide na sve zidove iz skice.
- **Zapamćene cene materijala**: cena se pamti po nazivu; sledeći put se sama upiše uz napomenu „zapamćena cena: 1.100 din (30. 11. 2026.) — promeni ako je poskupelo“; nazivi se nude dok kucaš.
- **Grafikon u Novcu**: naplaćeno (narandžasto) i troškovi (plavo) jedno pored drugog, sa legendom.
- Testovi: `node --test` 51/51 (novo: prepoznavanje radova, L-oblik iz skice → 6 zidova i 10 m²); svi e2e prolaze, novi e2e-v26.

## v27 (faze i dani, provera pre testa na telefonu)
- **Faze radova u koraku Cena**: predlozi po vrsti radova (npr. moleraj: zaštita, gletovanje, brušenje, krečenje), svaka faza ima broj dana; zbir se sam upisuje u „Radnih dana“ i računa kraj radova. Faze se čuvaju kao faze posla (vide se na ekranu posla i u PDF-u „Plan radova“).
- **Ponuda**: proveren ceo tok (Pošalji ponudu → pregled → Sačuvaj PDF / Pošalji na Viber) — radi. Dodato: ako nešto pukne, pokaže se poruka sa razlogom (ranije se „ništa ne desi“); na računaru „Pošalji na Viber“ samo preuzme PDF i kaže šta dalje (Viber link se otvara samo na telefonu); zamena za `roundRect` na starijim telefonima (Android Chrome < 99, iOS < 16) koji bi inače srušili crtanje ponude.
- **PWA**: manifest (id, scope, jezik, tamna boja, maskable ikona), iOS meta oznake, viewport-fit. Proveren rad bez interneta (servisni radnik) i da web ZIP radi samostalno bez ijednog 404.
- **Za internet**: TorlacWorks-v27-web.zip sadrži samo fajlove aplikacije.
- Testovi: `node --test` 51/51; e2e guided, drafts, v18, v20–v27 — sve prolazi. Safari/Firefox nisu dostupni u test okruženju — iPhone proveriti ručno.

## v28 — licenca vezana za uređaj (bez servera, besplatno)
- **licenca.js** (pre boot.js): pri prvom pokretanju pravi ID uređaja (8 znakova, npr. K7Q2-M9XA, u localStorage `twDevice`). Bez važeće licence prikazuje se samo ekran „Aktivacija aplikacije“ (ID + dugme „Pošalji zahtev“ preko share/Vibera + polje za nalepljivanje koda); aplikacija i podaci se ne učitavaju.
- **Kod** = JSON {v, d: ID, f: firma, e: istek ili prazno = trajna, i: izdato} + ECDSA P-256 potpis (base64url). Aplikacija ima samo javni ključ i proverava kod preko WebCrypto, bez interneta. Izmenjen ili tuđ kod ne prolazi.
- **Aktivacija linkom**: `https://adresa/#aktiviraj=KOD` — kupac samo dodirne link; heš se briše iz adrese. Kod za drugi uređaj → poruka + „Kopiraj kod“ (iPhone: Safari i ikonica na početnom ekranu imaju odvojeno skladište, pa se kod nalepi u aplikaciji).
- **Istek** (v28.js): aplikacija radi u režimu samo pregleda — poslovi, novac, uplate, rezervna kopija rade; novi posao, obračun i ponuda/PDF traže produženje. Traka na početnoj 14 dana pre isteka i posle isteka. Vraćanje sata unazad ne pomaže (`twLicSeen` pamti najkasniji dan).
- **Podešavanja → Licenca**: trajna / važi do, ID uređaja, „Zatraži produženje“, „Unesi novi kod“.
- Licenca se ne prenosi rezervnom kopijom (nije u bazi).
- **licenca-generator.html** — TAJNI alat za Miloša, NIJE u projektu ni na sajtu (sadrži tajni ključ). Nalepi se poruka kupca → ID i firma se sami popune → trajna / 1 / 6 / 12 meseci / do datuma → poruka sa linkom za Viber; spisak izdatih licenci (CSV).
- Uklonjen stari neiskorišćeni Firebase pristup (license.js, index.js, firebase.json, firestore.rules); package.json bez firebase zavisnosti.
- Testovi: `node --test` 57/57 (tests/licenca.test.js); e2e v28 (ekran, nalepljen kod, link, drugi uređaj, istek, upozorenje, sat unazad, generator) + svi stari e2e sa licencom (tests/e2e_lic.py). Za testove je potreban generator pored projekta (../licenca-generator.html) ili TW_LICENSE_KEY.
- v28.2: „Ponuda nije napravljena: The operation is insecure“ — kad se aplikacija otvori kao fajl (file://), pregledač zabranjuje izvoz platna na kom je fotografija. Sada se fotografija proveri pre crtanja; ako nije dozvoljena, ide tamna traka i PDF se napravi. Na sajtu (https) fotografija je i dalje na ponudi.
- v28.3: ekran za aktivaciju nudi instalaciju pre aktivacije — Android/Chrome: dugme „Instaliraj aplikaciju“ (beforeinstallprompt); iPhone: uputstvo Podeli → Dodaj na početni ekran, a „Pošalji zahtev“ je sakriven dok se ne otvori sa ikonice (Safari i ikonica imaju odvojen ID). Kad je otvorena sa ikonice (standalone), ekran je kao ranije. Servisni radnik se registruje već na ekranu za aktivaciju (radi i bez interneta posle instalacije).
- v28.4: Android APK (PWABuilder, Trusted Web Activity, paket com.torlacsolutions.veluks): Digital Asset Links u /.well-known/assetlinks.json (+ kopija assetlinks.json u korenu i _redirects pravilo, za slučaj da se skriveni folder izgubi pri prevlačenju). Ključ za potpisivanje APK-a čuva Miloš, van projekta.
- v28.5: isključeno osvežavanje povlačenjem nadole (overscroll-behavior-y:none na html/body) — u instaliranoj aplikaciji povlačenje više ne pokreće uvod ponovo.

## v29 — mobilni unos i nova ponuda
- **Dodir na karticu posla** otvarao je posao već na pointerup, pa je „klik“ koji telefon šalje odmah posle pogađao Navigaciju/SMS/Viber na novom ekranu. Otvaranje sada ide na `click` (v18.js).
- **Tastatura se ne otvara sama** na ekranu na dodir: `twFocus()` (v16.js) i `showModal()` više ne fokusira prvo polje (fokus ide na prozor). Polje dobija fokus tek kad se dodirne.
- **Enter = „Dalje“** (v29.js): polja dobijaju `enterkeyhint="next"`; Enter prelazi na sledeće polje, na poslednjem pritiska glavno dugme koraka.
- **Glavne vrste radova** (profile.js `TW_MAIN_WORKS`): Keramika, Moleraj, Lepak i mrežica, Gletovanje, Fasada, Izolacija, Laminat, Vodoinstalacije, Betoniranje, Zidanje, Rušenje i demontaža, Ugradnja prozora i vrata, Gipsani radovi — prve, ispod „Ostali radovi“. Mere po postojećim profilima.
- **Korak Mere** (v21.js + v29.css): zbir više ne lebdi preko kartica (u toku sadržaja, prazan se ne prikazuje; ukupno je i na dugmetu „Dalje: materijal · 54,74 m²“); dole ostaje samo „Dalje“, ostale akcije kompaktno na kraju koraka; crtež prostorije ispod brzog unosa i tek kad ima mera, ceo i centriran; brzi unos: tri polja u istoj liniji (kraći natpisi, poravnanje po dnu); decimalni zarez i tačka; tačkice napretka se skupljaju na 320 px (nema horizontalnog skrola); `interactive-widget=resizes-content` — tastatura smanjuje prozor umesto da prekrije polja. Provereno na 320/360/375/390/412/430 i niskoj visini.
- **Ponuda** (v18.js): tabele „CENA RADOVA“ i „CENA MATERIJALA“ (zbir u € i din), okvir „UKUPNA CENA POSLA“ (radovi / materijal / ukupno, € i din), „OBRAZLOŽENJE“, potpisi. Fotografija zaglavlja i kad se aplikacija otvori kao fajl (veluks-header-print.js, data-URL, učitava se samo za ponudu). „Nazad“ na sredini.
- Testovi: `node --test` 57/57; e2e guided, drafts, v18, v20–v29 prolaze (ažurirani selektori za premeštena dugmad i nova imena radova).

## v30 — izmena posla, dodavanje radova, brisanje
- **Ekran posla**: dugmad „Izmeni posao“ i „+ Dodaj radove“ (i u meniju ⋯). „Izmeni posao“ otvara vođeni tok od početka (mušterija, telefon, adresa, radovi, mere, materijal, cena, datumi) popunjen podacima posla i čuva u isti posao. „+ Dodaj radove“ otvara izbor radova sa postojećim radovima uključenim; novi radovi dobijaju svoje mere i cenu, postojeće mere i uplate ostaju.
- Zatvaranje izmene sa promenama nudi „Sačuvaj izmene / Odbaci / Nastavi“ (ranije „Sačuvaj nacrt“, što bi napravilo novi posao).
- **Brisanje mušterije** uvek dostupno na ekranu mušterije; ako ima poslove, upozorava koliko i briše i njih (uplate, troškovi, mere, fotografije, adrese).
- **Brisanje posla** sa troškovima više ne odbija („Zapis je povezan…“): uz potvrdu briše posao, njegove troškove i mere.
- Testovi: e2e-v30 (izmena, dodavanje radova, odbacivanje, brisanje posla i mušterije, posle ponovnog otvaranja).

## v31 — pred predaju kupcu
- **Font**: Inter je bio CFF (OTF), pa je na Windowsu tačka malog „i“ srastala sa crtom („Lepak I mrežica“). Fontovi su ponovo napravljeni kao TrueType (glyf) iz Inter OTF-a, isti skup znakova.
- **Izolacija**: u koraku Mere odmah uključeni Lepljenje stiropora, Tiplovanje, Lepak i mrežica (armiranje) — svaka stavka dobija svoju cenu; materijal: stiropor, lepak, mrežica, tiplovi, završni malter.
- **Mere po površinama**: uklonjen „Brzo popuni“; svaka površina ima svoja dva polja, uvek vidljiva (Plafon/Pod: dužina × širina, bez visine; Zid: dužina zida × visina; keramika: „Pločice do“). Prazna polja se sama popune (ista visina, naspramni zid, plafon = A × B) i prikazana su sivo dok ih korisnik ne promeni.
- **Unos**: dodir na polje u kom već nešto piše označi ceo sadržaj; materijal: Količina / Jed. / Cena po jed. sa natpisima, valuta u svom redu; najmanji tekst 12 px.
- **Ponuda**: Plan radova (sa danima, početak–kraj) posle ukupne cene; Obrazloženje i potpisi na dnu poslednje strane.
- **Materijal kupuje mušterija**: nema „Liste za kupovinu“ ni podsetnika „nije kupljeno“.
- **Merenja**: kartica prostorije se otvara — površine sa merama, isključene površine, oduzeti otvori, stavke za obračun. **Završen posao**: „Šta je urađeno“ (radovi sa m² i prostorijama, trajanje, materijal, ugovoreno/naplaćeno).
- **Grafikon novca**: „‹ ranije / kasnije ›“ po 6 meseci. **Raspored**: prevlačenje levo/desno menja mesec.
- Provera: sve stranice na 320/360/390/430 bez preliva i grešaka u konzoli; `node --test` 57/57; e2e guided, drafts, v18, v20–v31 prolaze.
