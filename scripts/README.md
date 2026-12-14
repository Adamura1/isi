# Scripturi

## `seed-firestore.mjs` (T39)

Importă punctele din CSV-ul geocodat în colecția `puncte` din Firestore.

```powershell
# test, fără să scrie nimic
node scripts/seed-firestore.mjs --fisier data/exemplu_geocodat.csv --uscat

# în emulatorul local (porniți întâi `npm run emulators`)
node scripts/seed-firestore.mjs --fisier data/puncte_sgr_geocodat.csv --emulator

# în proiectul real din cloud
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\cale\spre\serviceAccountKey.json"
node scripts/seed-firestore.mjs --fisier data/puncte_sgr_geocodat.csv --proiect returmap
```

| Opțiune | Implicit | Ce face |
|---------|----------|---------|
| `--fisier <cale>` | `data/puncte_sgr_geocodat.csv` | CSV-ul de import |
| `--emulator` | oprit | scrie în emulatorul local în loc de cloud |
| `--proiect <id>` | `returmap` | ID-ul proiectului Firebase |
| `--uscat` | oprit | afișează ce s-ar scrie, fără să scrie |

**Ce validează scriptul**, înainte să scrie ceva:
- numele și adresa sunt prezente;
- `lat`/`lon` sunt numere (altfel: „rulați întâi geocodarea");
- coordonatele cad în dreptunghiul Bucureștiului — prinde rândurile geocodate greșit în alt oraș.

Rândurile respinse sunt raportate cu motivul, iar scriptul **nu scrie nimic** dacă niciun
rând nu e valid.

**Este idempotent:** ID-ul documentului se derivă din nume + adresă, iar scrierea e `merge`.
Îl puteți rula de câte ori vreți fără să dublați punctele. Starea existentă a unui punct
(`stare`, `scor_incredere`) este însă suprascrisă cu `necunoscut`/0 — rulați-l pe date
curate, nu peste rapoarte adunate.

> Cheia de service account **nu se commitează**. E în `.gitignore`.
