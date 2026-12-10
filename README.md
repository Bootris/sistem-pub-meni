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

1. **Podeli tabelu**: Share > General access > Anyone with the link > Viewer. Bez ovoga sajt ne može da čita tabelu i prikazuje rezervnu kopiju iz `data/menu.json`.
2. Džoniju daj pristup kao Editor (Share > dodaj njegov mejl).
3. Upiši adresu, radno vreme, telefon i linkove u `js/config.js` (polje `info`). Prazna polja se ne prikazuju.

## Postavljanje na internet

Bilo koji statički hosting. Najlakše:

- **Cloudflare Pages** ili **Netlify**: poveži GitHub repo, bez build komande, izlazni folder je koren projekta.
- **GitHub Pages**: Settings > Pages > Deploy from branch > `main` / root.

Posle toga poveži domen ili poddomen (na primer `meni.sistempub.rs`).

## QR kod

QR kod pravi tek kad je link konačan, i to od tog fiksnog linka. Link se nikad ne menja, pa QR ne mora ponovo da se štampa kad se promene cene. Za štampu koristi `assets/logo-print.svg`.

## Lokalno testiranje

```
python3 -m http.server 8000
```

pa otvori http://localhost:8000. Jezik se bira i preko linka: `?lang=en`. Direktan link na hranu: `#hrana`.

## Osvežavanje rezervne kopije

`data/menu.json` je snimak tabele od 10.12.2026. Ako se meni dosta promeni, osveži ga da bi rezervna kopija bila tačna. Pregledač gosta pamti i poslednji učitan meni, pa se rezervna kopija retko vidi.
