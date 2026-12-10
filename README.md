# Sistem Pub digitalni meni

Statičan sajt menija koji čita cene direktno iz Google tabele. Džoni promeni tabelu, a meni na sajtu se osveži za oko 1 minut. Nema servera, baze ni build koraka.

## Struktura

```
index.html          stranica
css/style.css       izgled (tamna pozadina, zlatni detalji)
js/config.js        ID tabele, nazivi listova, podaci o lokalu
js/app.js           čitanje tabele i prikaz menija
data/menu.json      rezervna kopija menija, prikazuje se ako tabela nije dostupna
assets/             logo za sajt (WebP), favicon i logo-print.svg za štampu
```

## Kako radi tabela

Tabela: https://docs.google.com/spreadsheets/d/1sgKn4rEo0OHGfU-H4gb8jQy9xkC-2UYiCdfZdzj1-lQ/edit

Listovi `Piće` i `Hrana` imaju iste kolone:

| Kolona | Šta je |
|---|---|
| Kategorija / Kategorija (EN) | naslov sekcije na srpskom i engleskom |
| Naziv / Naziv (EN) | naziv stavke |
| Opis / Opis (EN) | sastojci ili napomena, može prazno |
| Količina | 0,5 l, 300 g, 3 kom. ili prazno |
| Cena (RSD) | samo broj |
| Ima na stanju | DA ili NE. NE sakriva stavku sa menija |

Pravila:
- Redosled redova u tabeli je redosled na meniju. Kategorije idu redom kojim se prvi put pojave.
- Ista stavka u više količina: svaka količina u svoj red, jedan ispod drugog, sa istim nazivom. Sajt ih spaja u jednu stavku.
- Ako je kolona (EN) prazna, na engleskom se prikazuje srpski tekst.
- Ne menjati nazive kolona ni nazive listova. Ako se list preimenuje, treba promeniti i `js/config.js`.

## Prvo podešavanje

1. **Deljenje tabele**: urađeno 10.12.2026 (Anyone with the link: Viewer). Ako se ikad vrati na Restricted, sajt prestaje da čita tabelu i prikazuje rezervnu kopiju iz `data/menu.json`.
2. Džoniju daj pristup kao Editor (Share > dodaj njegov mejl).
3. Upiši adresu, radno vreme, telefon i linkove u `js/config.js` (polje `info`). Prazna polja se ne prikazuju.

## Postavljanje na internet

Bilo koji statički hosting. Najlakše:

- **Cloudflare Pages** ili **Netlify**: poveži GitHub repo, bez build komande, izlazni folder je koren projekta.
- **GitHub Pages**: Settings > Pages > Deploy from branch > `main` / root.

Posle toga poveži domen ili poddomen (na primer `meni.sistempub.rs`).

## Cloudflare Pages

1. Cloudflare > Workers & Pages > Create > Pages > Connect to Git, izaberi ovaj repo.
2. Project name: `sistempub-meni` (od toga zavisi link i QR kod).
3. Framework preset: None. Build command: prazno. Build output directory: `/`.
4. Save and Deploy. Sajt je na https://sistempub-meni.pages.dev/

Svaki push na `main` automatski objavljuje novu verziju sajta. Za promenu cena push nije potreban, dovoljna je izmena u tabeli.

## QR kod

Folder `qr/` sadrži QR kod za https://sistempub-meni.pages.dev/

- `qr-sistem-pub.pdf`: za štamparije, ceo vektor (QR i logo), 60 x 60 mm, može da se uveća bez gubitka kvaliteta
- `qr-sistem-pub.svg`: isto kao PDF, za dizajnere
- `qr-sistem-pub.png`: 2460 px, za brzu štampu ili slanje

Logo je obavezan na svim verzijama. Kod ima najjaču korekciju grešaka (H), pa se čita i sa logom preko sredine.

Za novi link: `python3 qr/napravi_qr.py https://novi-link/ qr/` (treba `pip install segno cairosvg opencv-python-headless pillow`). Skripta na kraju proveri da se kod čita. Preporučena veličina na štampi je najmanje 3 x 3 cm. Link se nikad ne menja, pa QR ne mora ponovo da se štampa kad se promene cene.

Ako Cloudflare da drugi link (zato što je ime zauzeto), QR mora ponovo da se napravi za taj link. Pre štampe skeniraj QR telefonom i proveri da otvara meni.

## Lokalno testiranje

```
python3 -m http.server 8000
```

pa otvori http://localhost:8000. Jezik se bira i preko linka: `?lang=en`. Direktan link na hranu: `#hrana`.

## Osvežavanje rezervne kopije

`data/menu.json` je snimak tabele od 10.12.2026. Ako se meni dosta promeni, osveži ga da bi rezervna kopija bila tačna. Pregledač gosta pamti i poslednji učitan meni, pa se rezervna kopija retko vidi.
