# ReturMap

**Harta interactivă a punctelor de returnare SGR din București, cu starea lor raportată în timp real.**

Proiect la disciplina *Introducere în Sisteme Informatice* (ISI), anul universitar 2026–2027.

| | |
|---|---|
| **Echipa** | Lotan Roberto-Gabriel (343C5, lider) · Rădulescu Robert-Ștefan (341C3) · Popescu Ionuț-Teodor (343C5) |
| **Repository** | [github.com/Adamura1/isi](https://github.com/Adamura1/isi) |
| **Documentație** | [`documentatie/M0-documentatie-initiala.pdf`](documentatie/M0-documentatie-initiala.pdf) |
| **Diagrame** | [`diagrame/`](diagrame/) — surse `.puml` + PNG/SVG |
| **Board Trello** | [trello.com/b/8jR8jfb6](https://trello.com/b/8jR8jfb6) |
| **Demo** | [returmap.web.app](https://returmap.web.app) |

---

## Problema

Mergi cu un sac de PET-uri la magazin și automatul e plin, stricat sau are coadă. Harta
oficială îți arată unde **există** puncte de returnare, dar nu și dacă **funcționează acum**.

ReturMap arată pe hartă toate punctele, colorate după starea raportată de utilizatori
(funcțional / plin / defect / coadă mare), găsește cel mai apropiat automat **care merge
acum** și afișează traseul pe jos până la el.

Element distinctiv: analiza acoperirii cu *Service Area* — izocrone de 5 și 10 minute de
mers pe jos, care scot la iveală zonele din București fără acces rezonabil la un punct de
returnare.

## Arhitectura pe scurt

```
Browser (Angular)  ──►  ArcGIS Online   (hartă, geocodare, Closest Facility, Service Area)
       │
       ├─────────────►  Firebase Auth    (conturi, rol admin prin custom claims)
       ├─────────────►  Cloud Firestore  (puncte, rapoarte, utilizatori — realtime)
       │                       │
       │                       ▼
       └─────────────   Cloud Functions  (scor de încredere, expirare, sync ArcGIS)
```

**Sursa de adevăr pentru starea unui punct este Firestore.** O Cloud Function copiază starea
consolidată în câmpul `stare` al FeatureLayer-ului ArcGIS, ca harta să poată colora și filtra
server-side. Cheia ArcGIS cu drept de scriere stă doar în Cloud Functions, niciodată în browser.

## Structura repository-ului

```
web/            aplicația Angular (frontend)
functions/      Cloud Functions (TypeScript, Node 22)
scripts/        import date în Firestore, generare PDF din Markdown
data/           datele GIS de pornire (CSV)
diagrame/       sursele PlantUML + imaginile generate
documentatie/   documentația pe milestone-uri
firestore.rules, firebase.json, firestore.indexes.json
```

## Pornire rapidă

```powershell
# 1. dependențe (rădăcină + web + functions)
npm run instaleaza

# 2. configurare locală
copy web\src\environments\environment.example.ts web\src\environments\environment.ts
copy .firebaserc.example .firebaserc
#    completați datele proiectului Firebase în environment.ts

# 3. aplicația, pe http://localhost:4200
npm start
```

Harta pornește și fără Firebase configurat — afișează basemap-ul OpenStreetMap, dar fără
puncte și cu un mesaj explicit în interfață.

### Cu emulatoare (recomandat pentru dezvoltare)

```powershell
# terminal 1 — Auth, Firestore, Functions + UI pe http://localhost:4000
npm run emulators

# terminal 2 — date de test
node scripts/seed-firestore.mjs --fisier data/exemplu_geocodat.csv --emulator
```

Setați `useEmulators: true` în `environment.ts`.

## Comenzi

| Comandă | Ce face |
|---------|---------|
| `npm start` | serverul de dezvoltare Angular |
| `npm run build` | build de producție pentru `web/` și `functions/` |
| `npm test` | testele din `web/` și `functions/` |
| `npm run emulators` | Firebase Emulator Suite |
| `npm run e2e` | test cap-coadă pe emulator: reguli + raport → funcție → stare |
| `npm run seed` | importul datelor în Firestore (vezi `scripts/README.md`) |
| `npm run diagrame` | regenerează diagramele PlantUML |
| `npm run pdf` | generează PDF-ul documentației, cu diagramele incluse |
| `npm run deploy` | build + deploy complet pe Firebase |
| `npm run deploy:hosting` | doar frontend-ul |

## Secrete

Nimic sensibil nu intră în repo. `.gitignore` exclude `environment.ts`, `.firebaserc`,
`serviceAccountKey.json` și fișierele `.env`.

Cheile ArcGIS cu drept de scriere se pun în Secret Manager, nu în environment:

```powershell
npx firebase functions:secrets:set ARCGIS_CLIENT_ID
npx firebase functions:secrets:set ARCGIS_CLIENT_SECRET
```

În `environment.ts` se pune doar o cheie ArcGIS **read-only** — tot ce e acolo ajunge în
bundle-ul livrat browserului.

**Primul administrator** se setează manual o singură dată: luați `uid`-ul din Firebase
Console → Authentication și rulați local un script cu Admin SDK și
`setCustomUserClaims(uid, { rol: 'admin' })`.

## Stadiu

| Milestone | Stare |
|-----------|-------|
| **M0** — temă, documentație inițială, diagrame | gata |
| **M1** — setup: schelet de cod, bază de date, resurse GIS | gata, cu limitări — vezi [`documentatie/M1-setup.md`](documentatie/M1-setup.md) |
| **M2** — implementare | în curs — vezi [`documentatie/M2-implementare.md`](documentatie/M2-implementare.md) |
| **M3** — integrare și testare | de început |
| **M4** — prezentare finală | de început |
