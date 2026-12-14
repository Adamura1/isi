# Datele proiectului ReturMap

## Fișiere

| Fișier | Stare | Conținut |
|--------|-------|----------|
| `puncte_sgr_bucuresti.csv` | **de completat (T06)** | adresele punctelor de returnare, colectate manual |
| `puncte_sgr_geocodat.csv` | generat (T07) | același fișier + coloanele `lat`, `lon` |
| `exemplu_geocodat.csv` | fixtură | 3 rânduri cu coordonate, pentru testarea locală a importului |

> Rândurile marcate `EXEMPLU` sunt **marcaje de structură**, nu date reale. Sunt acolo ca să
> se vadă formatul și ca scriptul de import să poată fi testat. Ștergeți-le când puneți
> datele adevărate.

## Schema CSV-ului

| Coloană | Obligatoriu | Format | Observații |
|---------|:-----------:|--------|------------|
| `nume_locatie` | da | text | numele magazinului gazdă, ex. „Kaufland Colentina" |
| `adresa` | da | text | adresa completă, cu sector și oraș — intră în geocodare |
| `sector` | da | 1–6 | |
| `materiale` | da | separate prin `;` | din `PET`, `aluminiu`, `sticla` |
| `program` | nu | text | ex. `L-D 08:00-22:00`; se păstrează ca text, nu se parsează |
| `lat`, `lon` | nu | zecimal, WGS 84 | se completează la geocodare; lăsați gol |

## T06 — Colectarea adreselor

Obiectivul din documentație (§2.3, O1) este **150 de puncte din sectoarele 1–3**. Nu e nevoie
de acoperire exhaustivă — e nevoie de date corecte.

Surse:
- harta oficială RetuRO (`returosgr.ro`) — sursa autoritativă pentru amplasamente;
- lanțurile mari de magazine au listele proprii de locații;
- verificare încrucișată pe hartă pentru adresa exactă.

Împărțiți pe sectoare între membri ca să nu se dubleze munca.

## T07 — Geocodarea

**Din portalul ArcGIS Online** (fără cod):
1. Content → New item → încărcați `puncte_sgr_bucuresti.csv`;
2. alegeți „Locate features by address";
3. mapați coloana `adresa` pe câmpul de adresă, țara România;
4. după publicare, exportați rezultatul ca CSV în `puncte_sgr_geocodat.csv`.

**Din cod**, dacă preferați: modulul `esri/rest/locator`, metoda `addressToLocations`.

În ambele cazuri **verificați scorurile**. Candidații cu `score < 85` se verifică manual —
geocodarea pune uneori punctul pe strada potrivită, dar la numărul greșit, iar într-o
aplicație de rutare asta se vede imediat.

> Geocodarea consumă credite ArcGIS. Rulați-o **o singură dată** și salvați rezultatul în
> CSV — este măsura împotriva riscului R2 din §8.3.

## Încărcarea în Firestore

```powershell
# din radacina proiectului
node scripts/seed-firestore.mjs --fisier data/puncte_sgr_geocodat.csv --emulator
```

Vezi `scripts/README.md` pentru opțiuni.
