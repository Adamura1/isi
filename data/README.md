# Datele proiectului ReturMap

## Fișiere

| Fișier | Stare | Conținut |
|--------|-------|----------|
| `puncte_sgr_bucuresti.csv` | **766 de puncte (T06)**, toate cele 6 sectoare, **cu coordonate** | magazinele din lanțuri alimentare participante la SGR; sursa OpenStreetMap |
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

### Sursa celor 766 de rânduri

Datele vin din **OpenStreetMap** (© contribuitorii OpenStreetMap, licență ODbL), prin Overpass
API: toate magazinele alimentare din București ale lanțurilor Shop&Go, Mega Image, Profi,
La Doi Pași, Lidl, Kaufland, Penny, Carrefour / Carrefour Market, Auchan, Metro și Selgros.
Sectorul s-a calculat geometric, din limitele administrative OSM ale Sectoarelor 1–6.
IKEA Băneasa și IKEA Pallady vin din pagina oficială IKEA despre SGR (adresa), cu
coordonatele din OSM. Lista de lanțuri a fost aleasă cu ajutorul paginilor publice EcoAtlas
(`ecoatlas.ro/harta/bucuresti/sector-N`), care folosesc aceleași ID-uri OSM.

Pentru că rândurile au deja `lat`/`lon`, **nu mai e nevoie de geocodare** (T07); scriptul de
import le acceptă direct. Validate cu `node scripts/seed-firestore.mjs --fisier
data/puncte_sgr_bucuresti.csv --uscat`: 766 valide, 0 respinse, ID-uri unice.

Ce am exclus: formatele mici sau incerte (Carrefour Express, My Auchan, Auchan Go, Annabella,
Froo, Coral Market, Cora Urban), magazinele marcate „desființat" și ce nu e SGR — containere
textile și colectări de deșeuri electronice (Altex, Dedeman, Flanco, Digi, Leroy Merlin, Brico),
pe care EcoAtlas le listează la „reciclare", nu la returnarea ambalajelor.

Limite, de verificat înainte de prezentare:
- sunt **magazine din lanțuri care vând băuturi în ambalaje SGR**, nu puncte confirmate unul câte
  unul; magazinele mici pot participa opțional, iar automat vs. colectare manuală nu e știut;
- `materiale` e uniform `PET;aluminiu;sticla` (confirmat doar pentru Carrefour Colentina și IKEA);
- `program` e textul OSM (`Mo-Su 08:00-22:00`), gol unde OSM nu îl are;
- 202 rânduri nu aveau adresa stradală în OSM. Le-am completat prin reverse geocoding
  Nominatim (OSM) din coordonate: strada cea mai apropiată, iar numărul doar la 55 dintre ele.
  Aceste rânduri au `adresa` terminată cu „(aprox., din coordonate)"; adresa e orientativă,
  coordonatele sunt cele corecte;
- OSM se actualizează: magazine noi sau închise pot lipsi sau mai apărea;
- copia brută a interogărilor nu e în repo (datele sunt regenerabile cu Overpass).

Alte surse încercate și nefolosite: lista PDF `upromania.ro/fisiere/SPR-BUCURESTI.pdf`
(serverul blochează accesul automat) și aplicația RetuRO (nu are API public).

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
