# M1 — Progres (setup)

**ReturMap** · Lotan Roberto-Gabriel (343C5, lider) · Rădulescu Robert-Ștefan (341C3) ·
Popescu Ionuț-Teodor (343C5)

Cerința M1 ([OCW, laboratorul 10](https://ocw.cs.pub.ro/courses/isi/laboratoare/10)) are
patru puncte: spațiu de lucru, schelet de cod, configurarea bazei de date și identificarea
resurselor GIS.

---

## 1. Spațiul de lucru

| Resursă | Stare | Responsabil |
|---------|-------|-------------|
| Repository Git local, cu `README.md` și `.gitignore` | **gata** | Rădulescu (T02) |
| Publicare pe GitHub (`github.com/Adamura1/isi`, branch `main`) | **gata** — invitarea cadrului didactic rămâne de făcut | Rădulescu (T02) |
| Board Trello | **de făcut** | Rădulescu (T02) |
| Înregistrarea echipei în tabelul de alocare | **de făcut** | Lotan (T01) |

> Crearea conturilor și a repo-ului se face din conturile voastre. Local, structura e
> completă și `.gitignore` exclude cheile, `node_modules/` și configurarea locală.

## 2. Scheletul de cod

### Frontend — `web/` (T10)

Aplicație **Angular** cu componente standalone, SCSS și rutare.

| Ce | Unde |
|----|------|
| Configurarea mediului (chei, parametri de business) | `src/environments/environment.example.ts` |
| Inițializarea Firebase (+ comutator pe emulatoare) | `src/app/core/firebase.ts` |
| Configurarea ArcGIS (API key, assets) | `src/app/core/arcgis.ts` |
| Modelul de date | `src/app/core/models.ts` |
| **Codul de culori al stărilor — sursă unică** | `src/app/core/status.ts` |
| Abonamentul realtime la `puncte` | `src/app/core/puncte.service.ts` |
| Autentificare și rol din custom claims | `src/app/core/auth.service.ts` |
| Guard pentru rutele de administrare | `src/app/core/admin.guard.ts` |
| **Harta** — MapView, widget Locate, selecție punct, filtre pe stare | `src/app/features/map-view/` |
| Dashboard de acoperire (statistici de bază) | `src/app/features/coverage-dashboard/` |
| Panou de administrare | `src/app/features/admin-panel/` |
| Login / înregistrare | `src/app/features/auth-pages/` |

Rutele: `/harta`, `/acoperire`, `/administrare` (cu guard), `/cont`. Toate încărcate lazy.

**Verificat:** `npm run build` trece, `npm test` trece. Aplicația pornește în browser și
afișează harta Bucureștiului cu basemap OpenStreetMap.

### Backend — `functions/` (T11)

Cloud Functions v2 în TypeScript, runtime Node 22, regiunea `europe-west1`. **Trei funcții**,
atât cât cere scopul proiectului:

| Funcție | Declanșator | Ce face |
|---------|-------------|---------|
| `laRaportNou` | `onDocumentCreated('rapoarte/{raportId}')` | stabilește `expira_la`, recalculează starea punctului, incrementează contorul utilizatorului |
| `expiraRapoarte` | `onSchedule('every 30 minutes')` | recalculează punctele ale căror rapoarte au ieșit din fereastra de 6 ore |
| `laUtilizatorNou` | `beforeUserCreated` | creează documentul din `utilizatori/{uid}` cu rolul implicit |

**Algoritmul de scor de încredere** (`src/scor.ts`) e scris ca funcții **pure**, fără acces
la Firestore și fără citirea ceasului — momentul de referință se dă ca parametru. De aceea
poate fi testat determinist.

Formula are două semnale, deliberat simple și ușor de explicat:
**greutate = prospețime × proximitate**. Prospețimea se înjumătățește la fiecare 2 ore;
proximitatea e 1 pentru un raport de la fața locului și 0,5 pentru unul de la distanță.
Starea dominantă e cea cu greutatea cumulată maximă, iar scorul combină *consensul*
(cât de mult sunt de acord rapoartele) cu *cantitatea de dovezi* (un singur raport nu poate
declara un punct „sigur funcțional").

**Verificat:** `npm run build` trece, **12 teste unitare trec** — înjumătățirea în timp,
expirarea la 6 ore, rapoartele din viitor (ceas greșit), penalizarea raportului de la
distanță, rapoartele contradictorii, un raport proaspăt care învinge două vechi, și
mărginirea scorului în [0, 1].

### Sincronizarea cu ArcGIS — `functions/src/arcgis.ts` (T23)

Obține token prin `client_credentials` și trimite `applyEdits` către FeatureLayer, editând
după cheia logică `punct_id`. Eșecul **nu** aruncă excepție: Firestore rămâne sursa de adevăr
și harta funcționează mai departe pe abonamentul realtime. Se activează când sunt setate
`ARCGIS_CLIENT_ID`, `ARCGIS_CLIENT_SECRET` și `ARCGIS_FEATURE_LAYER_URL`.

## 3. Configurarea bazei de date (T12)

Cloud Firestore, cu **trei colecții**: `puncte`, `rapoarte`, `utilizatori`. Schema completă
e în secțiunea 4.2 a documentației inițiale.

**`firestore.rules`** — modelul de acces:

| Colecție | Citire | Scriere din browser |
|----------|--------|---------------------|
| `puncte` | publică | numai `rol == "admin"`, și nici atunci pe `stare` / `scor_incredere` |
| `rapoarte` | publică | doar `create`, în nume propriu, cu câmpurile permise; `update`/`delete` interzise |
| `utilizatori` | propriul document + admin | doar `nume_afisat` |

Trei decizii care merită reținute:

1. **Rolul nu se citește din Firestore**, ci din `custom claims` de pe ID token. Un utilizator
   nu și-l poate schimba singur, iar regulile îl verifică cu `request.auth.token.rol`.
2. **Rapoartele sunt imuabile.** Clientul le poate crea, nu le poate modifica sau șterge.
   `expira_la` îl pune Cloud Function-ul, nu browserul.
3. **Administratorul administrează punctele, nu stările.** Poate adăuga, edita și șterge
   puncte direct din client, dar regulile îi interzic să scrie `stare` și `scor_incredere` —
   acelea vin exclusiv din algoritm. Așa nu e nevoie de funcții callable pentru CRUD.

**`firestore.indexes.json`** — doi indecși compuși, pentru interogările pe care le face
efectiv aplicația.

### Ce rămâne de făcut

1. Firebase Console → proiect nou `returmap`;
2. Authentication → activați *Email/Password*;
3. Firestore Database → creare, regiunea `eur3` sau `europe-west1`, în modul producție;
4. Project settings → Your apps → Web app → copiați configurația în `environment.ts`;
5. `copy .firebaserc.example .firebaserc` și puneți ID-ul real al proiectului;
6. `npx firebase deploy --only firestore:rules,firestore:indexes`.

**Primul administrator** se setează manual: luați `uid`-ul din Firebase Console →
Authentication și rulați un script local cu Admin SDK și
`setCustomUserClaims(uid, { rol: 'admin' })`.

## 4. Resursele GIS (T06–T09)

| Resursă | Tip | Folosită pentru |
|---------|-----|-----------------|
| Basemap OpenStreetMap | basemap ArcGIS | fundalul hărții — **nu cere API key** |
| `puncte_sgr` | element **CSV** în ArcGIS Online (folder `ReturMap`, privat), schema de câmpuri validată în Map Viewer; **nu** hosted FeatureLayer, vezi mai jos | resursa GIS de referință; punctele rulează din Firestore |
| World Geocoding Service | serviciu ArcGIS | geocodarea adreselor (T07, F7) |
| Closest Facility | Network Analysis | cel mai apropiat automat funcțional (F8) |
| Service Area | Network Analysis | izocronele de 5 și 10 minute (F17) |

Schema câmpurilor pentru `puncte_sgr` e fixată în secțiunea 4.2 și e reflectată în
`data/README.md` și în scriptul de import.

### Datele de pornire

- `data/puncte_sgr_bucuresti.csv` — schema + rânduri marcate `EXEMPLU`, de înlocuit (T06);
- `data/exemplu_geocodat.csv` — fixtură cu coordonate, pentru testarea locală a importului;
- `scripts/seed-firestore.mjs` — importul în Firestore. **Verificat** pe fixtură: parsează
  CSV-ul, validează coordonatele (inclusiv că sunt în dreptunghiul Bucureștiului), respinge
  rândurile incomplete cu motiv și e idempotent.

### Restricția de publicare a Feature Service-ului

Pagina M1 avertizează că un cont ArcGIS Online public **nu poate publica un Feature Service
accesibil public pe bază de API key**. Am confirmat-o practic în contul echipei: după
încărcarea `puncte_sgr.csv` (folder `ReturMap`), nici „New item", nici meniul elementului,
nici Map Viewer nu oferă publicarea ca hosted feature layer — ultimul pas spune doar
„This file will be used to create a CSV item". Schema câmpurilor a fost totuși verificată în
Map Viewer: `punct_id`, `nume_locatie`, `stare` — String; `sector` — Integer;
`scor_incredere`, `lat`, `lon` — Double; locația din `lat`/`lon`.

Din cele patru soluții din pagina M1 am ales ocolirea arhitecturală, fără free trial (poate
expira înainte de prezentare) și fără GeoServer:

> **Aplicația nu depinde de un Feature Service publicat ca să funcționeze.**

Componenta de hartă are două moduri:

1. **GraphicsLayer alimentat din Firestore** (implicit). Punctele sunt desenate în client,
   din abonamentul realtime. Nu cere API key, nu cere feature layer publicat, nu consumă
   credite. Acesta e modul în care aplicația rulează **acum**.
2. **FeatureLayer din ArcGIS Online**, activat când completați `punctePortalItemId` în
   `environment.ts`. Atunci colorarea și filtrarea trec server-side.

Pentru demonstrație, varianta 2 se poate folosi și cu layer privat, prin autentificare cu
contul ArcGIS — cum sugerează pagina cursului. Serviciile de geocodare și de rutare cer API
key, dar nu cer un layer publicat.

---

## Starea task-urilor din planificarea M0

| Task | Stare |
|------|-------|
| T02 Trello și repository GitHub | gata local, de publicat |
| T10 Init Angular + `@arcgis/core` | **gata** |
| T11 Proiect Firebase: Auth, Firestore, Hosting | cod și configurare gata; crearea proiectului rămâne de făcut |
| T12 Colecții Firestore, reguli, script de import | **gata** |
| T13 Componenta de hartă cu MapView | **gata** |
| T21 Function: scor de încredere și stare | **gata**, cu 12 teste |
| T22 Function: expirare rapoarte | **gata** |
| T23 Sincronizare stare în FeatureLayer | **gata**, inactivă până la configurarea secretelor |
| T08 Feature layer `puncte_sgr` | **blocat de tipul contului** (public); înlocuit cu element CSV în ArcGIS Online + `GraphicsLayer` din Firestore |
| T06, T07, T09 | de făcut — depind de colectarea datelor reale |
| T01 Înregistrarea echipei | de făcut |

Câteva task-uri din M2 și M3 (T13, T21–T23) au ieșit mai devreme decât era planificat, pentru
că sunt pur backend și nu depind de conturi externe. Asta creează rezervă pentru riscul R1.

## Ce nu am putut face și de ce

Crearea de conturi și de proiecte în servicii externe — GitHub, Trello, Firebase, ArcGIS
Online — se face din conturile voastre, cu mailul de student. Pașii exacți sunt mai sus, la
fiecare secțiune. Restul e pregătit și așteaptă doar valorile.
