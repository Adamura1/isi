# M2 — Progres (implementare)

**ReturMap** · starea la 14.12.2026 · cerința M2 ([OCW, laboratorul 11](https://ocw.cs.pub.ro/courses/isi/laboratoare/11))
are patru puncte: front end, back end, bază de date, resurse GIS. Planul din documentația
inițială (§8.1) pune la S12 task-urile T13–T16, T19 și T20.

## 1. Cerințele M2 și starea lor

| Cerință M2 | Stare | Dovadă |
|------------|-------|--------|
| **Front end** — autentificare, vizualizare hartă, navigare interactivă | **gata** | harta cu 766 de puncte în timp real, filtre cu legendă, căutare de adresă, geolocare, autentificare, raportare |
| **Back end** — logică de business, autentificare | **gata în cod, verificat în emulator; nepublicat** | Cloud Functions cer planul Blaze; `npm run e2e` rulează 14 verificări pe Emulator Suite |
| **Bază de date** | **gata, publicată** | Firestore în `europe-west1`, reguli și indecși publicați, 766 de documente în `puncte` |
| **Resurse GIS** | **parțial** | elementul CSV `puncte_sgr` în ArcGIS Online; Feature Layer hosted imposibil cu contul public (vezi `M1-setup.md`) |

## 2. Task-urile S12

| Task | Stare | Cum |
|------|-------|-----|
| T13 Hartă cu `MapView` | gata | `map-view` (`@arcgis/core`, basemap `osm`) |
| T14 Puncte colorate după stare și legendă | gata | `GraphicsLayer` din Firestore; culoarea **și forma** vin din `core/status.ts` (cerc, triunghi, pătrat, X, romb) |
| T15 Filtrare după stare | gata | filtru în client, pe același semnal care desenează stratul |
| T16 Geolocare și căutare de adresă | gata | widget `Locate`; căutare cu `esri/rest/locator` dacă există API key, altfel Nominatim (OSM), limitat la București |
| T19 Autentificare | gata | email/parolă, mesaje de eroare în română, redirect după login, guard pe `/administrare` |
| T20 Formular de raportare | gata | 4 stări, observație de maximum 240 de caractere; „la fața locului" din poziția dispozitivului (≤ 300 m) |

**Raportare, pas cu pas:** utilizatorul autentificat alege un punct, apasă o stare și
„Trimite raportul" (3 atingeri). Clientul scrie doar în `rapoarte`; `laRaportNou` recalculează
starea și scorul, iar harta se actualizează prin `onSnapshot`, fără refresh. Vizitatorul
neautentificat vede în loc de formular linkul către `/cont`.

## 3. Cum s-a verificat

- `npm run build` și `npm test` — web 8 teste, functions 12 teste.
- **Emulator Suite** (`npm run emulators`, apoi seed și `npm run e2e`): 14 verificări trec.
  - Reguli: anonimul nu poate raporta; nu se raportează în numele altuia; stare invalidă, `expira_la`
    scris de client și punct inexistent sunt respinse; utilizatorul obișnuit nu scrie `stare`.
  - Flux: raport → funcția recalculează starea (necunoscut → functional), scorul e în (0, 1],
    serverul pune `expira_la`, rapoartele sunt imuabile, două rapoarte contradictorii scad încrederea.
- **Interfață pe emulatoare** (browser): cont nou, selectarea unui punct, raportare „coadă mare" →
  starea, încrederea (0,33) și „actualizat" s-au schimbat în panou și pe hartă, fără refresh;
  căutarea „Calea Victoriei 10" a centrat harta și a afișat adresa.

## 4. Defecte găsite în M1 și corectate în această etapă

1. `scripts/seed-firestore.mjs --emulator` (comanda din README) se oprea cu `credential must be an
   object`: `firebase-admin` respinge `credential: undefined`. Corectat.
2. **Indecșii Firestore nu acopereau interogările din Cloud Functions.** Emulatorul nu verifică
   indecșii, deci defectul ar fi apărut abia în producție, ca `FAILED_PRECONDITION`.
   `rapoarte` cerea `creat_la` crescător (era descrescător), iar `puncte` cerea `actualizat_la`
   înaintea lui `stare` (erau inversate). `firestore.indexes.json` e corectat și republicat.
   Indecșii vechi, neutilizați, rămân în proiect (ștergerea cere `--force`).

## 5. Conformitatea cu documentația inițială (M0) și cu M1

| Cerință / afirmație din M0 | Situația reală |
|----------------------------|----------------|
| Documentație de minimum 5 pagini, cu cele 8 secțiuni cerute | **da** — PDF de 16 pagini; structură, arhitectură, cazuri de utilizare, activități, tehnologii, organizare, riscuri, presupuneri |
| Diagrame PlantUML cu surse `.puml` | **da** — 6 diagrame în `diagrame/`; activitățile au start, final, decizii Da/Nu, buclă, fork și coloane |
| ≥ 150 de puncte pe hartă (O1) | **da** — 766, toate cele 6 sectoare |
| §4.2: colecții `puncte`, `rapoarte`, `utilizatori` și reguli de securitate | **da** — publicate; verificate cu cereri anonime și pe emulator |
| §4.3: citiri în timp real prin `onSnapshot` | **da** |
| §5.1: vizitatorul vede harta și caută fără cont | **da** — raportarea cere cont |
| F1, F3, F4, F5, F6, F10, F11, F12 | **da** |
| F7 căutare adresă (`esri/widgets/Search`) | **da, altă implementare** — câmp propriu; ArcGIS locator cu API key, altfel Nominatim |
| F2 puncte ca **FeatureLayer** colorat cu `UniqueValueRenderer`; F5 `definitionExpression`; popup `PopupTemplate` | **nu** — `GraphicsLayer` din Firestore, filtrare în client, panou lateral. Cauza: contul ArcGIS public nu poate publica Feature Layer |
| Cerința 2 din barem: CSV publicat ca hosted FeatureLayer | **nu** — doar elementul CSV în ArcGIS Online |
| F8, F9 `closestFacility`, F17 `serviceArea` | **nu încă** — planificate la S13 (M3); butoanele sunt dezactivate. Cer API key ArcGIS |
| F13–F15 funcții cloud (expirare, scor, `applyEdits`) | **cod gata și testat; nepublicat** — cer planul Blaze; `applyEdits` cere și secretele ArcGIS |
| F16 panou de administrare (adăugare, editare, ștergere) | **parțial** — lista și guard-ul funcționează, butoanele „Editează" sunt dezactivate (T26, S14) |
| F18 dashboard de acoperire | **parțial** — statistici pe stări și sectoare; izocronele vin la M3 |
| Rol `admin` prin custom claims **setate din Cloud Functions** | **setat manual** prin Identity Toolkit API; funcția nu e publicată |
| Mobil: panouri glisante sub 768 px | **parțial** — sub 900 px panourile se stivuiesc; nu sunt glisante |
| Fiecare milestone publicat pe Hosting (R1) | **da** — `https://returmap.web.app`, publicat la 14.12.2026 (harta cu 766 de puncte verificată în producție) |
| Link-uri din §1: `robsterad/SGR-Map`, board Trello | **depășite** — repository-ul e `Adamura1/isi`; Trello nu se folosește |
| Date din „sectoarele 1–3", colectate manual (R5) | **depășit în bine** — 766 de puncte din OpenStreetMap, toate sectoarele; neverificate la fața locului |
| M1: schelet de cod, bază de date, resurse GIS | **da**, cu defectele din §4 corectate acum |

## 6. Ce urmează și ce blochează

**Blocate de decizii ale echipei (nu de cod):**
- **Planul Blaze** (card, cu nivel gratuit generos): fără el nu se publică funcțiile, deci în
  producție rapoartele se salvează, dar starea punctelor **nu se recalculează**. Alternativă:
  demonstrație pe Emulator Suite.
- **API key ArcGIS** (cont cu credite): necesar pentru `closestFacility` și `serviceArea` (M3) și
  pentru geocodarea ArcGIS din F7.

**Hosting:** aplicația e publică la `https://returmap.web.app`. Fără funcții publicate, un raport
trimis în producție se salvează, dar nu schimbă starea punctului.

**De făcut în codul S13–S14:** T17–T18 (cel mai apropiat punct funcțional și ruta), T24 (izocrone),
T25 (finalizarea dashboardului), T26 (editarea punctelor), T27 (teste pe scenariile din diagrama de
activități), T28 (deploy).

## 7. Rulare locală

```powershell
npm run instaleaza
npm start                                   # http://localhost:4200
# cu emulatoare (setați useEmulators: true în web/src/environments/environment.ts):
npm run emulators
node scripts/seed-firestore.mjs --fisier data/puncte_sgr_bucuresti.csv --emulator
npm run e2e                                 # 14 verificări pe emulator
```
