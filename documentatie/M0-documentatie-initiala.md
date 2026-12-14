# ReturMap — hartă interactivă a punctelor de returnare SGR din București

**Documentație inițială (M0)** · Introducere în Sisteme Informatice (ISI) · anul universitar 2026–2027

> **TODO înainte de predare:** completați link-ul aplicației după primul deploy (§1);
> verificați link-urile din studiul de piață (§3).

---

## 1. Introducere

### Echipa proiectului

| Nume | Grupa | Rol |
|------|-------|-----|
| **Lotan Roberto-Gabriel** | 343C5 | Lider de echipă — frontend Angular, hartă, rutare |
| **Rădulescu Robert-Ștefan** | 341C3 | Membru — Firestore, Cloud Functions, date GIS |
| **Popescu Ionuț-Teodor** | 343C5 | Membru — autentificare, raportare, analiza acoperirii |

### Link-uri proiect

| Resursă | Link | Observații |
|---------|------|------------|
| Board Trello | `https://trello.com/b/8jR8jfb6` | Coloane: Backlog, To Do, In Progress, Review, Done. |
| Repository GitHub | `https://github.com/robsterad/SGR-Map` | `web/` (Angular), `functions/` (Cloud Functions), `data/`, `diagrame/`, `README.md`. |
| Aplicația (demo final) | `https://returmap.web.app` | Firebase Hosting; se completează după primul deploy. |

### Sumar

**ReturMap** arată pe harta Bucureștiului punctele de returnare a ambalajelor din Sistemul
de Garanție-Returnare (SGR) și **starea lor, raportată de utilizatori**: funcțional, plin,
defect sau coadă mare. Pe baza acestor stări, aplicația găsește cel mai apropiat automat
care *funcționează acum* și afișează traseul pe jos până la el.

Elementul distinctiv este analiza acoperirii: folosind *Service Area* din ArcGIS, aplicația
generează izocrone de 5 și 10 minute de mers pe jos și arată zonele din București rămase în
afara lor — „deșerturile SGR".

### Repartizarea secțiunilor

| Membru | Secțiuni redactate |
|--------|--------------------|
| Lotan | 1. Introducere · 2. Tema și obiectivele · 8. Organizare |
| Rădulescu | 4. Arhitectura și structurarea datelor · 7. Tehnologii |
| Popescu | 3. Studiu de piață · 5. Cazuri de utilizare · 6. Modelarea procesului |

---

## 2. Tema generală și obiectivele propuse

### 2.1 Contextul și problema

Sistemul de Garanție-Returnare a intrat în vigoare în România la **30 noiembrie 2023**. La
cumpărarea unei băuturi în ambalaj de PET, sticlă sau metal (0,1–3 l), consumatorul plătește
o **garanție de 0,50 lei**, pe care o recuperează returnând ambalajul gol la un punct de
returnare — de regulă un automat (RVM) amplasat la un magazin.

Infrastructura fizică există, dar **informația despre disponibilitatea ei nu există**:

- automatul este **plin** și refuză ambalajele — frecvent seara și în weekend;
- automatul este **defect** sau acceptă doar un anumit material;
- **coada** este de 15–20 de minute;
- harta oficială arată **doar amplasamentul**, nu și starea.

Consecința: drumuri făcute degeaba, garanții nerecuperate și ambalaje aruncate la gunoiul
menajer — exact ce sistemul vrea să evite.

### 2.2 Soluția propusă

O aplicație web care combină trei surse de informație:

- **date spațiale** — amplasamentele, ca *FeatureLayer* în ArcGIS Online;
- **date de la comunitate** — rapoarte de stare de la utilizatori autentificați, stocate în
  Cloud Firestore și propagate în timp real;
- **analiză spațială** — rutare pe jos către cel mai apropiat punct *funcțional* și analiza
  acoperirii pe sectoare.

Modelul de contribuție este cel validat de aplicațiile pentru stații de încărcare electrică:
un raport costă utilizatorului câteva secunde, iar valoarea pentru ceilalți este imediată.

### 2.3 Obiective

**Obiectiv general:** reducerea drumurilor inutile către punctele de returnare SGR din
București, prin afișarea disponibilității lor în timp real.

| ID | Obiectiv specific | Criteriu de acceptanță | Cerință din barem |
|----|-------------------|------------------------|-------------------|
| O1 | Vizualizarea pe hartă a punctelor, colorate după stare | minim 150 de puncte încărcate, legendă funcțională | 1, 2 |
| O2 | Raportarea stării și actualizarea hărții fără refresh | raport trimis în cel mult 3 interacțiuni | 3, 5 |
| O3 | Determinarea celui mai apropiat punct **funcțional** și a traseului pe jos | rezultat în sub 3 s; tratarea cazului „niciun punct în rază" | 4 (logică) |
| O4 | Analiza acoperirii: izocrone 5/10 min și zonele neacoperite | izocrone pentru toate punctele active; statistici pe cele 6 sectoare | 4 (interfață), 6 |

**Delimitare.** Aplicația acoperă municipiul București, nu procesează plăți și nu
înlocuiește harta oficială ca sursă de autoritate asupra amplasamentelor.

---

## 3. Studiu de piață — aplicații și abordări similare

| # | Soluție | Ce face bine | Ce lipsește |
|---|---------|--------------|-------------|
| 1 | **Harta oficială RetuRO** (`returosgr.ro`) | sursă autoritativă pentru amplasamente, acoperire națională, filtrare după tip de ambalaj | fără stare în timp real, fără raportare din partea utilizatorilor, fără rutare |
| 2 | **Harta Reciclării** (Asociația Viitor Plus, `hartareciclarii.ro`) | hartă colaborativă a punctelor de colectare din România, pe mai multe fluxuri de deșeuri | se referă la colectare separată, nu la SGR; datele sunt statice (adresă, program) |
| 3 | **PlugShare / Chargemap** (stații de încărcare electrică) | **cel mai apropiat analog funcțional**: puncte pe hartă, rapoarte de la utilizatori, rating de fiabilitate, filtrare după disponibilitate | domeniu complet diferit; nu există echivalent pentru automatele de returnare |

### Concluzii

**Ce preluăm:** modelul de contribuție rapidă și de scor de fiabilitate din PlugShare;
structura datelor despre amplasamente din harta oficială RetuRO.

**Ce ne diferențiază:**

1. **Starea în timp real** a fiecărui punct SGR — nicio soluție de pe piața românească nu o oferă.
2. **Rutare condiționată de stare** — traseul se calculează către cel mai apropiat punct
   *funcțional*, nu către cel mai apropiat punct în general.
3. **Agregarea rapoartelor contradictorii** printr-un scor de încredere care ține cont de
   vechimea raportului și de prezența raportorului la fața locului.
4. **Analiza acoperirii** — identificarea zonelor fără acces pietonal rezonabil la un punct
   de returnare.

---

## 4. Arhitectura generală a aplicației

### 4.1 Diagrama de arhitectură

> Sursa: `diagrame/01_arhitectura.puml` → `diagrame/img/01_arhitectura.png`

Aplicația are trei straturi, fără server propriu administrat de echipă (*serverless*):

**1. Client — aplicație web Angular.** Rulează în browser, livrată de Firebase Hosting.
Trei module funcționale: hartă, raportare și dashboard de acoperire. Comunică direct cu
ArcGIS Online (date și analize spațiale) și cu Firebase (autentificare și date de aplicație).

**2. Firebase.** *Hosting* servește aplicația pe HTTPS; *Authentication* gestionează
conturile și rolul de administrator; *Cloud Firestore* este baza de date NoSQL cu abonamente
în timp real; *Cloud Functions* conține logica ce nu are ce căuta în browser — recalcularea
stării, scorul de încredere, expirarea rapoartelor și sincronizarea cu ArcGIS.

**3. ArcGIS Online.** *FeatureLayer* `puncte_sgr` cu simbolizare pe câmpul `stare`;
*Geocoding* pentru adresa scrisă de utilizator; *Closest Facility* pentru cel mai apropiat
punct funcțional și traseul pe jos; *Service Area* pentru izocrone.

**Decizia de arhitectură principală.** Sursa de adevăr pentru starea unui punct este
**Firestore** (scriere ieftină, latență mică, abonamente realtime). Starea consolidată este
apoi **copiată** de o Cloud Function în câmpul `stare` al FeatureLayer-ului (`applyEdits`).
Astfel harta poate colora și filtra punctele direct din ArcGIS, iar **cheia ArcGIS cu drept
de scriere rămâne pe server**, niciodată în bundle-ul livrat browserului.

### 4.2 Structurarea datelor

Firestore este o bază **non-relațională** (documente JSON), deci **nu există tabele și nici
chei străine**; legăturile dintre documente se fac prin ID-uri, întreținute de aplicație.

> Sursa: `diagrame/04_structura_date.puml` → `diagrame/img/04_structura_date.png`

**a) Date spațiale — ArcGIS Online.** FeatureLayer `puncte_sgr`, geometrie `Point`, WGS 84:

| Câmp | Tip | Descriere |
|------|-----|-----------|
| `OBJECTID` | OID | identificator intern ArcGIS |
| `punct_id` | string(36) | **cheia logică** — identic cu ID-ul documentului din Firestore |
| `nume_locatie` | string(120) | ex. „Kaufland Colentina" |
| `sector` | smallInteger | 1–6 |
| `stare` | string(15) | `functional` / `plin` / `defect` / `coada` / `necunoscut` — **sincronizat din Firestore** |
| `scor_incredere` | double | 0–1 — **sincronizat din Firestore** |

**b) Date de aplicație — Cloud Firestore.** Trei colecții.

`puncte/{punctId}` — punctul și starea lui curentă:

```json
{
  "nume_locatie": "Kaufland Colentina",
  "adresa": "Șos. Colentina 6, Sector 2, București",
  "sector": 2,
  "geo": { "_latitude": 44.4521, "_longitude": 26.1398 },
  "materiale": ["PET", "aluminiu", "sticla"],
  "program": "L-D 08:00-22:00",
  "stare": "functional",
  "scor_incredere": 0.86,
  "actualizat_la": "2026-12-07T18:42:11Z",
  "activ": true
}
```

`rapoarte/{raportId}` — fiecare raport trimis de un utilizator:

```json
{
  "punct_id": "k-colentina-6",
  "uid": "aQ91xTbE2fZkLm0p",
  "stare": "plin",
  "observatie": "Acceptă doar PET",
  "la_fata_locului": true,
  "creat_la": "2026-12-07T18:30:02Z",
  "expira_la": "2026-12-08T00:30:02Z"
}
```

`utilizatori/{uid}` — profilul și rolul: `email`, `nume_afisat`, `rol`
(`utilizator` | `admin`), `nr_rapoarte`, `creat_la`.

**Legăturile:** `rapoarte.punct_id → puncte/{punctId}`, `rapoarte.uid → utilizatori/{uid}`,
`puncte/{punctId}` ↔ `puncte_sgr.punct_id` (sincronizat de Cloud Functions).

**Reguli de securitate:**

| Colecție | Citire | Scriere din browser |
|----------|--------|---------------------|
| `puncte` | publică | numai `rol == "admin"` și Cloud Functions |
| `rapoarte` | publică | doar `create`, în nume propriu, cu câmpuri restrânse; rapoartele sunt imuabile |
| `utilizatori` | propriul document + admin | doar `nume_afisat`; `rol` se scrie numai din Cloud Functions |

**c) Fișiere.** `data/puncte_sgr_bucuresti.csv` — adresele colectate manual;
`data/puncte_sgr_geocodat.csv` — același fișier cu `lat`/`lon` adăugate de serviciul de
geocodare, folosit de scriptul de import în Firestore.

### 4.3 Structurarea interfețelor aplicației

| Interfață | Protocol | Format | Autentificare | Folosită pentru |
|-----------|----------|--------|---------------|-----------------|
| ArcGIS Feature Service | REST / HTTPS (`/query`, `/applyEdits`) | JSON | API key read-only în client; cheie de scriere doar în Cloud Functions | citirea și afișarea punctelor |
| ArcGIS Geocoding | REST (`findAddressCandidates`) | JSON | API key | adresă → coordonate |
| ArcGIS Closest Facility / Service Area | REST (`/solve`) | JSON | API key | rutare și izocrone |
| Firebase Authentication | SDK Web | JWT | credențiale utilizator | login, rol prin custom claims |
| Cloud Firestore | SDK Web, abonamente `onSnapshot` | documente JSON | ID token + reguli de securitate | citire/scriere **în timp real** |
| Cloud Functions | triggere interne (`onDocumentCreated`, `onSchedule`) | — | context de serviciu | recalcularea stării, expirarea rapoartelor |

Clientul **nu** are un API REST propriu scris de echipă: citirile și scrierile uzuale merg
prin SDK-urile Firebase și ArcGIS, iar autorizarea o asigură regulile Firestore. Comunicarea
în timp real este **push de la server către client**, prin `onSnapshot` — nu există polling.

### 4.4 Interfața cu utilizatorul

```
┌──────────────────────────────────────────────────────────────────┐
│  ReturMap   [ Hartă ]  Acoperire   Administrare         👤 Cont  │
├────────────────┬──────────────────────────┬──────────────────────┤
│  FILTRE        │                          │  DETALII PUNCT       │
│  ☑ Funcțional  │                          │  Kaufland Colentina  │
│  ☑ Coadă mare  │      HARTĂ (MapView)     │  Șos. Colentina 6    │
│  ☐ Plin        │                          │  ──────────────      │
│  ☐ Defect      │   ● verde   ● galben     │  Stare: FUNCȚIONAL   │
│                │   ● roșu    ● gri        │  Încredere: 0.86     │
│ [Cel mai apro- │                          │  Actualizat: 12 min  │
│  piat care     │   ━━━ traseu pe jos ━━━  │  ──────────────      │
│  merge]        │                          │ [ Raportează starea ]│
│ [Afișează      │   ⊕ zoom   ⌖ locația mea │ [ Vezi ruta ]        │
│  izocrone]     │                          │                      │
├────────────────┴──────────────────────────┴──────────────────────┤
│  412 puncte încărcate · ultima sincronizare: acum 12 min         │
└──────────────────────────────────────────────────────────────────┘
```

Pe mobil (sub 768 px) harta ocupă tot ecranul, filtrele și detaliile devin panouri glisante,
iar butonul „Cel mai apropiat care merge" devine buton flotant — acesta este scenariul
principal de utilizare: utilizatorul este pe stradă, cu ambalajele în mână.

Principii: **codul de culori este consecvent** în toată aplicația (verde = funcțional,
galben = coadă, roșu = plin sau defect, gri = necunoscut) și este dublat de forma simbolului,
pentru utilizatorii cu deficiențe de percepție a culorii; **raportarea costă două atingeri**;
**niciun refresh manual**; **fiecare eroare are un mesaj și o alternativă**.

---

## 5. Cazuri de utilizare și funcționalități

### 5.1 Categorii de utilizatori

| Categorie | Descriere | Drepturi principale |
|-----------|-----------|---------------------|
| **Vizitator** | neautentificat | hartă, filtrare, detalii punct, căutare adresă, cel mai apropiat punct funcțional, rută, acoperire, înregistrare |
| **Utilizator autentificat** | cetățean cu cont | tot ce poate vizitatorul + raportarea stării |
| **Administrator** | membru al echipei | tot ce poate utilizatorul + adăugarea, editarea și ștergerea punctelor |
| **Sistem** (Cloud Functions) | actor nonuman | calculul stării și al scorului, expirarea rapoartelor, sincronizarea cu FeatureLayer |

**Decizie de proiectare:** consultarea hărții și găsirea celui mai apropiat automat **nu
necesită cont**. Bariera de intrare trebuie să fie zero pentru cineva aflat în fața
magazinului. Contul e necesar doar pentru *a contribui*, ca rapoartele să poată fi atribuite.

### 5.2 Diagrama cazurilor de utilizare

> Sursa: `diagrame/02_use_case.puml` → `diagrame/img/02_use_case.png`

### 5.3 Lista funcționalităților propuse

| ID | Funcționalitate | Actor |
|----|-----------------|-------|
| F1 | Hartă interactivă a Bucureștiului | Vizitator |
| F2 | Afișarea punctelor ca FeatureLayer, colorate după stare | Vizitator |
| F3 | Legendă | Vizitator |
| F4 | Detaliile punctului: adresă, program, materiale, stare, încredere | Vizitator |
| F5 | Filtrare după stare | Vizitator |
| F6 | Geolocalizarea utilizatorului | Vizitator |
| F7 | Căutarea unei adrese prin geocodare | Vizitator |
| F8 | **Găsirea celui mai apropiat punct funcțional** (Closest Facility) | Vizitator |
| F9 | Afișarea traseului pe jos, cu distanță și timp estimat | Vizitator |
| F10 | Creare cont și autentificare | Vizitator |
| F11 | **Raportarea stării** unui punct (funcțional / plin / defect / coadă) | Utilizator |
| F12 | **Actualizarea stării pe hartă în timp real**, fără refresh | toți |
| F13 | Expirarea automată a rapoartelor mai vechi de 6 ore | Sistem |
| F14 | **Scor de încredere** calculat din rapoarte contradictorii | Sistem |
| F15 | Sincronizarea stării în FeatureLayer (`applyEdits`) | Sistem |
| F16 | Panou de administrare: adăugare, editare, ștergere puncte | Administrator |
| F17 | **Izocrone de 5 și 10 minute de mers pe jos** (Service Area) | Vizitator |
| F18 | **Dashboard de acoperire** pe sectoare | Vizitator |

### 5.4 Acoperirea baremului

| Cerință | Punctaj | Cum o îndeplinim |
|---------|---------|------------------|
| 1. Integrarea SDK-ului ArcGIS | 3p | ArcGIS Maps SDK for JavaScript (`@arcgis/core`) în aplicație Angular (F1, F2) |
| 2. Set de date GIS în format standard | 1p | CSV geocodat publicat ca *hosted FeatureLayer* `puncte_sgr` |
| 3. Backend + bază de date | 2p | Cloud Firestore (NoSQL) + Cloud Functions (Node.js) |
| 4. Funcționalități GIS avansate (min. 2) | 2p | **interfață:** izocrone Service Area (F17); **logică:** rutare Closest Facility filtrată după stare (F8) |
| 5. Autentificare + roluri | 1p | Firebase Auth, rolurile vizitator / utilizator / administrator (F10, F16) |
| 6. Element distinctiv | 1p | dashboard-ul de acoperire (F18) + algoritmul propriu de scor de încredere (F14) |

---

## 6. Modelarea procesului

> Sursa: `diagrame/03_activitati.puml` → `diagrame/img/03_activitati.png`

**Explicația scenariului (UC5 — găsirea celui mai apropiat automat funcțional).**

Utilizatorul deschide aplicația. Aplicația execută **în paralel** două inițializări
independente: încarcă punctele din ArcGIS Online și se abonează la stările din Firestore.
Când ambele s-au terminat, harta afișează punctele colorate după stare.

Utilizatorul apasă „Cel mai apropiat automat care merge". Aplicația cere permisiunea de
geolocalizare — **prima decizie**:

- **Da** — se preiau coordonatele GPS;
- **Nu** — se intră într-o **buclă**: utilizatorul scrie o adresă, ArcGIS o geocodează, iar
  dacă nu e găsită se reia introducerea. Bucla se termină la prima adresă validă.

Cu punctul de plecare stabilit, aplicația selectează **doar punctele cu starea
`functional`**. Aici este nucleul proiectului: rutarea nu se face către cel mai apropiat
punct, ci către cel mai apropiat punct despre care comunitatea confirmă *acum* că
funcționează.

**A doua decizie:** există automate funcționale în raza de 3 km?

- **Da** — `Closest Facility` întoarce automatul și traseul pe jos, care se desenează pe
  hartă împreună cu distanța și timpul estimat;
- **Nu** — se afișează „Niciun automat funcțional în apropiere". Zona este, probabil, un
  „deșert SGR" — exact ce măsoară dashboard-ul de acoperire.

Diagrama este organizată pe **trei coloane de responsabilitate** — Utilizator, Aplicație web
și ArcGIS Online — ca să se vadă ce se execută în browser și ce pe serverele ArcGIS.
Conține start, două finaluri, trei decizii cu ramuri `Da`/`Nu`, o buclă, activități paralele
și **trei scenarii alternative tratate**: permisiune refuzată, adresă negăsită și lipsa
rezultatelor.

---

## 7. Tehnologii

### 7.1 Generale

| Strat | Tehnologie | Motivație |
|-------|------------|-----------|
| Platformă GIS | **ArcGIS Online** | hosted feature layers, geocodare și analiză de rețea, fără infrastructură proprie |
| SDK GIS | **ArcGIS Maps SDK for JavaScript** (`@arcgis/core`) | acoperă cerința 1 din barem; integrare naturală cu Angular |
| Frontend | **Angular** (componente standalone, TypeScript, SCSS) | framework-ul din Laboratorul 04 |
| Backend | **Firebase** — Auth, Firestore, Cloud Functions, Hosting | permis explicit de barem (cerința 3); fără server de administrat |
| Runtime funcții | **Node.js**, Cloud Functions v2 | triggere pe evenimente Firestore și funcții programate |
| Diagrame | **PlantUML** (surse `.puml`) | diagramele sunt text, deci pot fi versionate și modificate ușor |
| Control versiuni / management | **Git + GitHub**, **Trello** | branch per funcționalitate, pull request cu review |

### 7.2 Specifice, pe componentă

| Componentă | Tehnologie și modul concret |
|------------|------------------------------|
| Crearea stratului de puncte | **portalul ArcGIS Online** — *Content → New item → Feature layer* |
| Geocodarea CSV-ului | **ArcGIS Online** — *Geocode addresses*, sau modulul `esri/rest/locator` |
| Harta | `esri/Map` + `esri/views/MapView`, basemap `osm` |
| Afișarea punctelor | `esri/layers/FeatureLayer`, încărcat prin `portalItem.id` |
| Colorarea după stare | `esri/renderers/UniqueValueRenderer` pe câmpul `stare` |
| Detaliile punctului | `esri/PopupTemplate` |
| Legenda | `esri/widgets/Legend` |
| Filtrarea | `FeatureLayer.definitionExpression` — filtrare **server-side** |
| Geolocalizare | `esri/widgets/Locate` |
| Căutarea adresei | `esri/widgets/Search` cu sursa `esri/rest/locator` |
| **Cel mai apropiat automat funcțional** | `esri/rest/closestFacility.solve`, cu `travelMode` pietonal și `facilities` filtrate după `stare = 'functional'` |
| Afișarea traseului | `esri/layers/GraphicsLayer` + `SimpleLineSymbol` |
| **Izocronele** | `esri/rest/serviceArea.solve`, cu `defaultBreaks: [5, 10]` |
| Autentificare | **Firebase Authentication** (email/parolă); parolele sunt gestionate integral de Firebase, echipa nu le stochează |
| Roluri | **custom claims** setate din Cloud Functions, verificate în regulile Firestore cu `request.auth.token.rol` |
| Stocarea datelor | **Cloud Firestore**; citiri în timp real cu `onSnapshot` |
| Autorizarea accesului | **Firestore Security Rules** (tabelul din §4.2) |
| Recalcularea stării | **Cloud Functions v2** — `onDocumentCreated("rapoarte/{raportId}")` |
| Expirarea rapoartelor | **Cloud Functions v2** — `onSchedule("every 30 minutes")` |
| Sincronizarea cu ArcGIS | apel REST `applyEdits` din Cloud Function; cheia în **Secret Manager** |
| Testare | **Vitest** pentru algoritmul de scor; **Firebase Emulator Suite** pentru dezvoltare locală |
| Publicare | **Firebase Hosting** |

---

## 8. Organizare

### 8.1 Planificarea activităților

Săptămânile sunt cele ale semestrului: **S10** (30 nov – 4 dec) documentația inițială (M0),
**S11** (7 – 11 dec) setup (M1), **S12** (14 – 18 dec) implementare (M2), **S13**
(11 – 15 ian) integrare (M3), **S14** (18 – 22 ian) prezentarea finală (M4).

| ID | Task | Resp. | Est. | Săpt. |
|----|------|-------|------|-------|
| T01 | Definirea temei și înregistrarea echipei | Lotan | 2 z | S10 |
| T02 | Board Trello și repository GitHub cu README | Rădulescu | 1 z | S10 |
| T03 | Documentație: tema, obiectivele, organizarea | Lotan | 3 z | S10 |
| T04 | Documentație: studiul de piață și cazurile de utilizare | Popescu | 3 z | S10 |
| T05 | Documentație: arhitectura, tehnologiile, diagramele PlantUML | Rădulescu | 3 z | S10 |
| T06 | Colectarea adreselor punctelor SGR (sectoarele 1–3) într-un CSV | Popescu | 4 z | S11 |
| T07 | Geocodarea CSV-ului cu serviciul ArcGIS și verificarea scorurilor | Popescu | 2 z | S11 |
| T08 | Crearea FeatureLayer-ului `puncte_sgr` în portalul ArcGIS Online | Rădulescu | 2 z | S11 |
| T09 | Configurarea `UniqueValueRenderer` pe câmpul `stare` și a popup-ului | Rădulescu | 2 z | S11 |
| T10 | Inițializarea proiectului Angular și instalarea `@arcgis/core` | Lotan | 2 z | S11 |
| T11 | Proiect Firebase: Authentication, Firestore, Hosting | Lotan | 2 z | S11 |
| T12 | Colecțiile Firestore, regulile de securitate, scriptul de import | Rădulescu | 3 z | S11 |
| T13 | Componenta de hartă cu `MapView` și basemap | Lotan | 3 z | S12 |
| T14 | Afișarea punctelor colorate după stare și legenda | Lotan | 2 z | S12 |
| T15 | Filtrarea după stare (`definitionExpression`) | Rădulescu | 2 z | S12 |
| T16 | Geolocalizarea și căutarea unei adrese | Lotan | 3 z | S12 |
| T19 | Autentificare: login, cont nou, guard de rute | Popescu | 3 z | S12 |
| T20 | Formularul de raportare a stării | Popescu | 3 z | S12 |
| T17 | `closestFacility.solve` — cel mai apropiat automat funcțional | Lotan | 4 z | S13 |
| T18 | Afișarea traseului, a distanței și a timpului estimat | Lotan | 2 z | S13 |
| T21 | Cloud Function: scorul de încredere și actualizarea stării | Rădulescu | 4 z | S13 |
| T22 | Cloud Function programată: expirarea rapoartelor | Rădulescu | 1 z | S13 |
| T23 | Sincronizarea stării în FeatureLayer (`applyEdits`) | Rădulescu | 2 z | S13 |
| T24 | `serviceArea.solve` — izocrone de 5 și 10 minute | Popescu | 4 z | S13 |
| T25 | Dashboard-ul de acoperire pe sectoare | Popescu | 3 z | S13 |
| T26 | Panoul de administrare: adăugare, editare, ștergere puncte | Rădulescu | 3 z | S14 |
| T27 | Testarea pe scenariile din diagrama de activități | Popescu | 2 z | S14 |
| T28 | Deploy final pe Firebase Hosting | Lotan | 1 z | S14 |
| T29 | Documentația finală și prezentarea | Lotan | 2 z | S14 |

**Distribuția:** Lotan 11 task-uri, Rădulescu 10, Popescu 8. Fiecare membru atinge atât
partea GIS, cât și partea de aplicație, astfel încât nimeni să nu fie singurul care înțelege
o componentă.

### 8.2 Diagrama Gantt

> Sursa: `diagrame/05_gantt.puml` → `diagrame/img/05_gantt.png`

Fiecare milestone corespunde unei săptămâni de semestru, iar prezentările au loc în fiecare
luni. Între S12 și S13 este pauza de iarnă (21 decembrie – 8 ianuarie), în care nu se
planifică muncă. S14 are cea mai mică încărcare (2–3 zile-om pe membru) și servește drept
rezervă pentru riscul R1.

### 8.3 Identificarea riscurilor

> Sursa: `diagrame/06_matrice_riscuri.puml` → `diagrame/img/06_matrice_riscuri.png`

| ID | Risc | P | I | Scor | Măsuri de prevenire și plan de rezervă |
|----|------|:-:|:-:|:----:|----------------------------------------|
| **R1** | **Proiectul nu este gata la timp** | 3 | 3 | **9** | Scopul a fost redus deliberat la 18 funcționalități, exact cât acoperă cele 6 cerințe din barem. Fiecare milestone are o versiune publicată pe Hosting — nu se demonstrează niciodată de pe `localhost`. Board Trello actualizat săptămânal, ședință scurtă la fiecare laborator. Dacă apare întârziere, se taie în ordine: F18 (dashboard), F3 (legendă), F16 (panou admin). |
| **R2** | **Depășirea creditelor ArcGIS Online** — geocodarea și analizele de rețea consumă credite | 2 | 3 | **6** | Geocodarea se rulează **o singură dată** și rezultatul se salvează în CSV. Izocronele se calculează o dată și se salvează, nu la fiecare afișare. Consumul se verifică săptămânal în portal. **Plan B:** distanță geodezică și linie dreaptă — funcționalitatea se degradează, nu dispare. |
| **R3** | **Curba de învățare** Angular + ArcGIS + Firebase | 3 | 2 | **6** | Fiecare membru parcurge laboratoarele 02, 04 și 05 înainte de M1. În prima săptămână se construiește un prototip minimal (hartă + un punct + o citire din Firestore) care validează integrarea completă înainte de a scrie cod de producție. |
| **R4** | **Indisponibilitatea prelungită a unui membru** | 1 | 3 | **3** | Niciun task critic nu are un singur proprietar: pentru fiecare componentă există un al doilea membru care a făcut code review. Tot codul stă pe GitHub. Task-urile sunt mărunte (1–4 zile), deci preluarea costă puțin. |
| **R5** | **Date de pornire insuficiente** — adresele punctelor nu sunt ușor de obținut | 2 | 2 | **4** | Se acceptă explicit o acoperire parțială: **150 de puncte din sectoarele 1–3** sunt suficiente pentru toate funcționalitățile și pentru demonstrație. Colectarea se împarte pe sectoare între membri. Datele trebuie să fie corecte, nu exhaustive. |
| **R6** | **Stil de interfață inconsistent** între componente scrise de membri diferiți | 2 | 1 | **2** | Codul de culori al stărilor este fixat într-un singur fișier de constante, folosit atât de rendererul ArcGIS, cât și de CSS. Review încrucișat pe fiecare pull request. |

**Riscul principal rămâne R1.** Măsura cea mai eficientă împotriva lui nu este o planificare
mai detaliată, ci **menținerea scopului redus**: lista din §5.3 conține strict ce e necesar
pentru cele 10 puncte din barem, fără extensii opționale.

---

## 9. Presupuneri

1. **Acoperire geografică.** Aplicația acoperă municipiul București. Extinderea la alte orașe
   este o decizie de date, nu de arhitectură.
2. **Volumul datelor.** Presupunem că este acceptabilă o acoperire parțială (150 de puncte,
   sectoarele 1–3), colectată manual. Cerința nu impune un set de date exhaustiv.
3. **Firestore ca bază non-relațională.** Cerința 3 acceptă explicit Firebase, deci la
   „Structurarea datelor" am descris **colecții, câmpuri și documente JSON**, nu tabele și
   chei străine — Firestore nu are nici tabele, nici integritate referențială.
4. **Două depozite de date.** Împărțirea între ArcGIS Online (date spațiale) și Firestore
   (date de aplicație) permite folosirea analizelor ArcGIS direct pe câmpul `stare` și ține
   cheia de scriere pe server. Costul acceptat este o sincronizare explicită.
5. **Parametrii de business.** Raza de 300 m pentru „la fața locului", fereastra de 6 ore de
   valabilitate a unui raport și raza de căutare de 3 km sunt valori configurabile, alese ca
   puncte de pornire rezonabile, nu constante din cod.
6. **Calendarul.** Săptămânile S10–S14 din diagrama Gantt încep luni, iar prezentarea
   fiecărui milestone are loc luni, în săptămâna lui.
