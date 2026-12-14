# Diagrame PlantUML — ReturMap

Sursele `.puml` se păstrează versionate (cerința de pe pagina cursului). Imaginile generate
sunt în `img/` (PNG + SVG). **Toate cele 6 diagrame se compilează fără erori** și au fost
verificate vizual.

| Fișier | Tip de diagramă | Secțiunea |
|--------|-----------------|-----------|
| `01_arhitectura.puml` | componente (`@startuml`) | §4.1 |
| `02_use_case.puml` | cazuri de utilizare (`@startuml`) | §5.2 |
| `03_activitati.puml` | activități cu swimlanes (`@startuml`) | §6 |
| `04_structura_date.puml` | clase / structura datelor (`@startuml`) | §4.2 |
| `05_gantt.puml` | Gantt (`@startgantt`) | §8.2 |
| `06_matrice_riscuri.puml` | matrice de riscuri, tabel creole (`@startuml`) | §8.3 |

## Regenerarea diagramelor

```powershell
powershell -ExecutionPolicy Bypass -File diagrame\render.ps1
```

Scriptul verifică sintaxa (`-checkonly -failfast2`), apoi generează PNG și SVG în `img/`.
Dacă `plantuml.jar` lipsește, îl descarcă automat.

### Ce trebuie instalat

```powershell
winget install --id EclipseAdoptium.Temurin.21.JRE   # PlantUML rulează pe Java
winget install --id Graphviz.Graphviz                # layout mult mai bun
```

**Graphviz contează.** Fără el PlantUML folosește layout-ul intern (Smetana), iar diagrama
de arhitectură iese de câteva ori mai lată decât trebuie. Scriptul detectează singur dacă
Graphviz există și alege layout-ul potrivit.

### Alternative

- **VS Code:** extensia `jebbs.plantuml`, `Alt+D` pentru previzualizare. Are nevoie tot de
  Java și Graphviz.
- **Fără instalare:** <https://www.plantuml.com/plantuml/> — copiezi sursa în editorul
  online. Atenție: sursa diagramei ajunge pe un server public.

## Note

- Fișierele `.puml` sunt scrise **fără diacritice**, ca în exemplele de pe pagina cursului,
  ca să evităm problemele de encoding la randare. Documentația în Markdown folosește
  diacritice normal.
- `01_arhitectura.puml` folosește `left to right direction`. Fără el, diagrama se întinde pe
  orizontală și devine ilizibilă — nu scoateți linia.
- `05_gantt.puml` este o diagramă simplă: o bară pe săptămână de semestru (S10–S14) și un
  milestone în fiecare luni. Datele sunt scrise explicit (`starts 2026-11-30 and ends
  2026-12-04`), nu prin dependențe. Scara este zilnică, pentru că scara săptămânală a
  PlantUML afișează numerele săptămânilor din an, nu pe cele ale semestrului. Pauza de iarnă
  (21 dec – 8 ian) este marcată cu `are closed`. Dacă se mută calendarul, modificați datele
  din fișier.
- `plantuml.jar` (~28 MB) **nu se commitează** — vezi `.gitignore`. Scriptul îl redescarcă.
