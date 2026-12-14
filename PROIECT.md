# Proiect ISI — Hartă puncte de returnare SGR București

Document de lucru. Conține ideea de proiect, cerințele pentru M0 și deciziile de
arhitectură stabilite până acum.

---

## 1. Tema aleasă

**Hartă a punctelor de returnare SGR din București, cu starea lor raportată de
utilizatori în timp real.**

### Problema

Mergi cu un sac de PET-uri la magazin și automatul e plin, stricat sau are coadă.
Aplicația arată pe hartă toate punctele de returnare, iar utilizatorii raportează
rapid cum stau: *funcționează*, *e plin*, *e defect* sau *e coadă mare*. Când cauți
unde să mergi, aplicația găsește cel mai apropiat automat care funcționează acum și
îți arată ruta până la el.

### Ce face fiecare tehnologie

**ArcGIS (Maps SDK for JavaScript)**
- harta și punctele colorate după stare (verde, galben, roșu)
- `Closest Facility` pentru cel mai apropiat automat funcțional + rutarea până la el
- analiză `Service Area` (izocrone de 5 și 10 minute de mers pe jos) care arată ce
  cartiere din București nu au niciun punct de returnare aproape — asta dă greutate
  proiectului

**Firebase**
- `Auth` pentru utilizatori
- `Firestore` pentru puncte și rapoarte; cu listenere realtime starea se schimbă pe
  hartă fără refresh
- `Cloud Functions`: expirarea rapoartelor după câteva ore (un „plin" de ieri nu mai
  contează) și calculul unui scor de încredere când rapoartele se contrazic
- `Hosting` pentru aplicație

**Web**
- frontend-ul
- un mic panou de admin pentru adăugarea de puncte noi

### Date de pornire

Două variante:
1. introducerea manuală a punctelor dintr-un sector sau două;
2. un CSV cu adrese, geocodat cu serviciul de geocoding ArcGIS.

### Extinderi posibile

- puncte de reputație pentru cine raportează corect
- statistici pe sectoare (unde se strică cele mai multe automate)
- alte tipuri de colectare: electronice, baterii, haine

---

## 2. Decizie de arhitectură (de explicat în documentație)

Rapoartele și starea curentă a fiecărui punct stau în **Firestore**. La fiecare raport
nou, o **Cloud Function** recalculează starea și o copiază în câmpul `stare` din
**feature layer-ul ArcGIS**.

Avantaje:
- harta poate colora și filtra punctele direct din ArcGIS;
- cheia ArcGIS pentru scriere rămâne pe server, nu în browser.

Funcții verificate în documentația oficială: `closestFacility.solve` (ArcGIS) și
`onDocumentCreated` (Firebase).

---

## 3. Cerințe M0

La M0 trebuie:
- aleasă tema,
- formată echipa,
- predată o documentație inițială de **minim 5 pagini** (diagramele intră în cele 5
  pagini),
- fiecare membru al echipei scrie câteva dintre secțiunile de mai jos.

### Conținutul documentației

| # | Secțiune | Ce trebuie să conțină |
|---|----------|------------------------|
| 1 | **Structurarea datelor** | Unde și cum stocăm datele: relațional, nerelațional sau fișiere (și ce tip). Dacă există tabele — diagrama bazei de date, cu tot ce conține fiecare tabelă și cheile străine. |
| 2 | **Arhitectura generală** | Diagramă bloc / de componente cu tehnologiile folosite efectiv. Exemplul din pagina cursului e doar orientativ. |
| 3 | **Diagrama cazurilor de utilizare** | Actorii (ex. utilizator, admin) și funcționalitățile concrete. |
| 4 | **Diagrama de activități UML** | Cel puțin una, de preferat pentru un caz de utilizare important. Vezi cerințele detaliate mai jos. |
| 5 | **Tehnologii** | Partea generală: ArcGIS Online, ArcGIS Pro, JS SDK, framework-uri. Partea specifică: ce tehnologie pentru fiecare componentă (ex. „feature layer creat în portalul ArcGIS Online", „popup configurat din JS API, cu modulul X"). |
| 6 | **Organizarea activităților** | Task-uri pe membri, cât mai multe și mai mărunte („creare feature layer pentru automate", nu „fac frontend-ul"), plus diagramă Gantt. |
| 7 | **Riscuri** | În principal riscul de a nu termina la timp și măsurile de prevenire, de preferat cu matrice de risc (probabilitate × impact). |
| 8 | **Presupuneri** | Orice interpretare făcută unde cerința nu e clară. |

### Cerințe pentru diagrama de activități

- start și final;
- pașii în ordine;
- cel puțin o decizie cu ramuri etichetate (Da/Nu);
- un scenariu de eroare sau alternativ (date invalide, niciun rezultat, acces
  neautorizat);
- unde are sens: bucle, activități paralele sau separarea pe coloane între utilizator
  și sistem;
- plus o scurtă explicație a scenariului.

> Atenție: diagrama de activități **nu** e același lucru cu diagrama Gantt.

### Unelte pentru diagrame

Recomandat **PlantUML**, cu sursele păstrate în fișiere `.puml`. Acceptat și draw.io.

### Sfat practic pentru Firebase

Firestore e NoSQL, deci **nu** avem tabele cu chei străine. La „Structurarea datelor":
- descriem **colecțiile și câmpurile**, cu un exemplu de document JSON;
- explicăm cum se leagă documentele **prin ID-uri**;
- spunem clar ce date stau în **ArcGIS Online** (punctele de pe hartă, ca feature
  layer) și ce date stau în **Firestore** (utilizatori, rapoarte).

Profesorii se uită la asta la arhitectură.

---

## 4. Diagrame PlantUML (deja făcute, de recreat aici)

Patru diagrame, câte una pentru fiecare secțiune din M0 care cere diagramă. Toate se
compilează fără erori.

### `01_cazuri_utilizare.puml`

Patru actori: **Vizitator**, **Utilizator autentificat**, **Administrator** și
**Sistem (Cloud Functions)**. Vizitatorul poate vedea harta și căuta automatul cel mai
apropiat fără cont. Pentru raportarea stării unui automat e nevoie de login.

### `02_activitati_cel_mai_apropiat.puml`

Fluxul pentru găsirea celui mai apropiat automat funcțional, pe trei coloane:
*Utilizator*, *Aplicație web*, *ArcGIS*. Bifează tot ce cere cerința:
- start și final;
- decizii cu ramuri Da/Nu;
- erori tratate: localizare refuzată, adresă negăsită, niciun automat în rază, calcul
  de rută eșuat;
- o buclă (reintroducerea adresei);
- activități paralele (harta din ArcGIS și stările din Firestore se încarcă în același
  timp).

### `03_arhitectura.puml`

Browserul, Firebase (Hosting, Auth, Firestore, Cloud Functions) și ArcGIS Online
(feature layer-ul cu puncte, Geocoding, Closest Facility, Service Area).

### `04_structura_date.puml`

Câmpurile feature layer-ului cu puncte, plus colecțiile din Firestore și legăturile
dintre ele prin ID-uri.

---

## 5. Alte idei de temă (respinse / de rezervă)

- **Navigator pentru campusul Politehnicii**: clădiri, intrări și săli pe hartă. Îți
  salvezi orarul în Firebase, iar aplicația îți arată ruta spre următorul curs și cât
  faci pe jos.
- **Animale pierdute și găsite**: postezi cu poză și locație, iar cei care au activat
  alertele primesc notificare prin Firebase Cloud Messaging dacă sunt pe o rază de X
  km (buffer în ArcGIS).
- **Rute cu aer mai curat**: datele de la senzorii de calitate a aerului apar ca
  suprafață interpolată pe hartă, iar traseul pe jos sau cu bicicleta trece prin
  parcuri și ocolește zonele cu PM2.5 mare.
- **Risc seismic București**: clădiri cu risc seismic, puncte de adunare și spitale;
  găsește cel mai apropiat punct sigur și afișează ruta.
- **Ieșiri culturale București**: teatre, muzee, Opera, săli de concert, cu
  spectacolele din seara aleasă.
- **Străzi închise**: utilizatorii marchează străzile închise (lucrări, maratoane,
  evenimente), iar aplicația calculează un traseu care le ocolește.

---

## 6. Pași următri

- [ ] Recreat sursele `.puml` pentru cele 4 diagrame (fișierele din conversația
      originală nu s-au transferat la partajare)
- [ ] A doua diagramă de activități: raportarea stării unui automat (cu login și
      validări)
- [ ] Lista de task-uri mărunte + diagrama Gantt
- [ ] Matricea de risc
- [ ] Scrierea secțiunilor de documentație și împărțirea pe membri
