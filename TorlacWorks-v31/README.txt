TORLACWORKS — početna PWA verzija
Raspakujte ZIP i otvorite index.html u Chrome/Edge za lokalni rad.
Za instaliranje na telefon postavite ceo folder na HTTPS hosting (npr. GitHub Pages). Android: Chrome > Install app; iOS: Safari > Share > Add to Home Screen. Offline keš radi nakon prvog uspešnog učitavanja preko HTTPS.
Podaci su lokalni za konkretan pregledač i adresu sajta. Nema sinhronizacije, servera ni korisničkih naloga. Redovno izvozite JSON kopiju u Podešavanjima. Fotografije su kompresovane i ograničene prostorom localStorage. Ponuda se čuva kao PDF preko dijaloga za štampu. Kalkulator je opšti geometrijski obračun, ne specijalizovani normativ. Kalendar je lista rokova. Promena valute ne konvertuje iznose. Aplikacija nije fiskalni sistem. Ikona je privremeni originalni znak, ne postojeći zvanični logo.

VERZIJA 3.0 — grafitno-bakarni dizajn, SVG navigacija, pretraga i filtriranje poslova, oduzimanje otvora u kalkulatoru, zaštita od promene valute postojećih zapisa. Pre prelaska izvezite backup iz v2 i uvezite ga u v3 ako se promeni adresa ili putanja aplikacije. Nove kategorije kalkulatora koriste isti opšti geometrijski obračun, ne posebne normative.

V5: Merenja, čuvanje uz objekat, zbir po jedinicama. L/U: izrezi se ne smeju preklapati. Krov: jedna ravan. Fotografije sa oznakama i automatski prenos u ponudu nisu implementirani.

V6: Merenja korak po korak, objekat opciono na kraju. Privremena grupa merenja se cuva tek na kraju.

V7: Novi posao vodi kroz šest koraka; klijent, objekat i merenja čuvaju se zajedno na kraju.

V10 Simple Edition: četiri glavne opcije; podešavanja ispod njih. U poslu su direktne akcije za merenje, uplatu, trošak, materijal i ponudu. Pre nadogradnje izvezite rezervnu kopiju.

V12: Podeli PDF koristi sistemsko deljenje fajlova na podrzanim mobilnim pregledačima (HTTPS). Ako nije dostupno, PDF se preuzima za rucno slanje. PDF je ponuda, ne fiskalni racun.

V13.3: (Od v20 font je lokalni Inter.) Uvod samo pri prvom pokretanju. Za test na telefonu objavite sadržaj foldera na HTTPS hosting.

V14 (temelj): Podaci se čuvaju u IndexedDB umesto u localStorage (nema ograničenja od 5 MB; stara kopija se prenosi automatski pri prvom pokretanju). Aplikacija radi bez interneta (servisni radnik, prvo mreža pa keš). Uvoz rezervne kopije se proverava (ID-evi, valute, iznosi). Uvod se prikazuje samo pri prvom pokretanju. Testovi: npm test (Node 20+).

V15 (izgled): Nova tema (grafit i narandžasta, theme.css), nova početna sa slikom, iznosom za naplatu i poslovima na redu, ekran Cena posla (tlocrt sa kotama, obračun po m², đuture ili po danu, upozorenje za nisku dnevnicu, datum završetka bez vikenda, slanje rezimea) i ekran Raspored (dve nedelje, preklapanja, Slobodan od). U izmeni posla dodata su polja Početak radova i Radnih dana. Cene materijala i rada pamte se. Testovi: npm test.

V16
- Novi posao je uvek prazan; nacrti se čuvaju izričito i otvaraju iz Moji poslovi > Nacrti.
- Nema native alert/confirm; mušterije se ne dupliraju (isti telefon).
- Status celog spiska zahteva: UPGRADE_PROGRESS.md

V20
- Profil firme (ime, firma, telefon/Viber, email, adresa, PIB) u Podešavanjima; ide na ponudu. Ime se više ne upisuje u kod i ne prepisuje pri pokretanju.
- Uplate sa datumom, vrstom i načinom plaćanja; stari iznos "uplaćeno" prenet je kao jedna uplata "Ranije evidentirano".
- Novi ekran posla, donja navigacija, Mušterije kao profil, Novac (poslednjih 6 meseci), Troškovi, brzi izbor datuma, dugme Nazad telefona.
- Font Inter je u aplikaciji (fonts/, licenca SIL OFL 1.1) — nema više Google Fonts; sve radi bez interneta.
- Pre nadogradnje izvezite rezervnu kopiju. Testovi: npm test i tests/e2e-v20.py.

V21
- Uvod (Torlac Solutions → Founded by Milos Pantic) pri svakom pokretanju, pre aplikacije; dodir preskače.
- Mere po vrsti radova (plafon i 4 zida, pod i zidovi u visini pločica, lajsne, fasada, krov, komadi za elektro/vodo/stolariju).
- profile.js: podrazumevani profil (Vecko Sokolović, Veluks gradnja, 0637173781) i mesto za TorlacWorks logo.

V27 — POSTAVLJANJE NA TELEFON (PWA)
1. Za internet se postavlja SAMO sadržaj ZIP-a „TorlacWorks-v27-web.zip“ (index.html je u korenu). Testovi, dokumentacija i serverske skripte nisu u njemu.
2. Najlakše: Netlify (besplatan nalog) → „Add new site / Deploy manually“ → prevuci raspakovan folder (ili ZIP). Dobija se adresa https://ime.netlify.app. Bez naloga Netlify Drop briše sajt posle sat vremena.
3. Android (Chrome): otvori adresu → meni ⋮ → „Instaliraj aplikaciju“ / „Dodaj na početni ekran“.
   iPhone (Safari): otvori adresu → Podeli → „Dodaj na početni ekran“.
4. Nova verzija: prevuci novi folder na isti sajt (Deploys). Telefon povlači novu verziju pri sledećem otvaranju sa internetom; podaci ostaju.
5. Podaci su SAMO na telefonu (u memoriji pregledača te adrese). Dva telefona = dve potpuno odvojene aplikacije; niko ne vidi tuđe poslove. Nema sinhronizacije — redovno praviti rezervnu kopiju (Podešavanja).
6. Posebna instalacija za drugu firmu: kopija foldera sa izmenjenim profile.js (ime, firma, telefon, logo, foto) postavljena na drugu adresu.


LICENCA (v28)
- Pri prvom otvaranju aplikacija prikaže ID uređaja i dugme „Pošalji zahtev“. Kupac ti pošalje poruku.
- Na svom računaru otvori licenca-generator.html (dvoklik, Chrome/Edge), nalepi poruku, izaberi trajanje, upiši adresu sajta → „Napravi aktivacioni link“ → pošalji poruku kupcu.
- Kupac dodirne link i aplikacija se otključa. Novi telefon ili obrisani podaci = novi ID = novi kod (podaci se vraćaju iz rezervne kopije).
- licenca-generator.html NE stavljaj na sajt i ne šalji nikome. Čuvaj rezervnu kopiju tog fajla.
