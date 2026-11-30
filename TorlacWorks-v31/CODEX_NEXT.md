# Sledeći zadaci (po redosledu)

Pročitaj AGENTS.md i UPGRADE_PROGRESS.md. Radi jedan zadatak po jedan, posle svakog pokreni testove i ne kvari postojeće tokove.

1. **Izmena posla kroz isti vođeni tok** (v17): „Izmeni posao“ otvara isti ekran-po-ekran tok sa popunjenim podacima, čuva isti id, ne dira uplate, troškove, fotografije i ranije izdate ponude. Zameni stari `editAllJob`.
2. ~~**Uplate sa datumom**~~ (urađeno u v20): lista uplata po poslu (avans, delimična, završna, povraćaj) sa datumom i načinom plaćanja; `paid` se računa iz liste. Migracija: postojeći `paid` postaje jedna uplata „Ranije evidentirano“. Tek onda tačno „duguje X dana“.
3. ~~**Mušterija kao profil**~~ (urađeno u v20): lista poslova, ukupno ugovoreno / uplaćeno / za naplatu, dugmad Pozovi / SMS / Novi posao za tu mušteriju.
4. ~~**Rezervna kopija**~~: JSON već sadrži fotografije; datum poslednje kopije i opomena posle 30 dana urađeni u v20.
5. **Ponuda**: istorijski snimak izdate ponude (nepromenljiv), „Nova revizija“, tekstualni PDF (ugraditi font sa č/ć/š/đ/ž) umesto slike.
6. **Cenovnik** (rad, jedinica, cena) sa predlogom cene u koraku Cena, i **šabloni poslova** (samo izričitim izborom).
7. ~~**Donja navigacija**~~ (urađeno u v20): Početna, Poslovi, Mušterije, Finansije + dugme Novi posao; dugme Nazad pregledača.
8. **Faze radova**: dodavanje, redosled, završeno/ponovo otvoreno, napredak.
9. **Kalkulatori**: fasada, izolacija, košuljice (m³ iz debljine u cm/mm).
10. **Čišćenje**: ukloniti mrtav kod iz app.js (stari čarobnjak, duplirane funkcije) tek kad sve gore prolazi.
11. **Ispravna provera**: širine 320/360/430/768/1024/1440, pravi Android i iPhone, instalacija PWA preko HTTPS-a (GitHub Pages).
