#!/usr/bin/env node
/**
 * Converteste un fisier Markdown in PDF, pregatit pentru predare.
 *
 *   node scripts/md-to-pdf.mjs documentatie/M0-documentatie-initiala.md
 *
 * Ce face in plus fata de o conversie obisnuita:
 *  - inlocuieste liniile de tipul "> Sursa: `...puml` -> `diagrame/img/X.png`"
 *    cu imaginea propriu-zisa, incorporata in document (data URI), plus o legenda;
 *  - scoate blocul de TODO de la inceput si cuprinsul (PDF-ul are deja structura);
 *  - aplica un stil de print A4 care nu rupe tabelele si figurile intre pagini.
 *
 * Randarea in PDF o face Chrome/Edge in mod headless - nu e nevoie de LaTeX.
 */
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { marked } from 'marked';

const fisierMd = process.argv[2] ?? 'documentatie/M0-documentatie-initiala.md';
const radacina = resolve(dirname(new URL(import.meta.url).pathname.slice(1)), '..');

const caleMd = resolve(radacina, fisierMd);
if (!existsSync(caleMd)) {
  console.error(`Nu gasesc ${caleMd}`);
  process.exit(1);
}

const numeBaza = basename(caleMd, '.md');
const caleHtml = join(radacina, 'documentatie', `${numeBaza}.html`);
const calePdf = join(radacina, 'documentatie', `${numeBaza}.pdf`);

// ---------------------------------------------------------------------------
// 1. Pregatirea Markdown-ului
// ---------------------------------------------------------------------------

let md = readFileSync(caleMd, 'utf8');

// Scoate blocul de TODO pentru echipa - nu are ce cauta in documentul predat.
md = md.replace(/^> \*\*TODO înainte de predare[\s\S]*?(?=\n---\n)/m, '');

// Scoate cuprinsul generat manual: PDF-ul are structura proprie.
md = md.replace(/^## Cuprins\n[\s\S]*?(?=\n---\n)/m, '');

/** Legendele figurilor, in ordinea in care apar in document. */
const legende = {
  '01_arhitectura': 'Arhitectura generală a aplicației (diagramă de componente)',
  '02_use_case': 'Diagrama cazurilor de utilizare',
  '03_activitati':
    'Diagrama de activități — UC5: găsirea celui mai apropiat automat funcțional',
  '04_structura_date': 'Structurarea datelor — ArcGIS Online și Cloud Firestore',
  '05_gantt': 'Diagrama Gantt a proiectului',
  '06_matrice_riscuri': 'Matricea de evaluare a riscurilor',
};

let nrFigura = 0;
const figuriLipsa = [];

/** Inlocuieste citatul cu sursa diagramei cu figura efectiva. */
md = md
  .split('\n')
  .map((linie) => {
    // Orice citat care trimite la o imagine din diagrame/img devine figura.
    const potrivire = linie.match(/^>[^\n]*?diagrame\/img\/([\w]+)\.png/);
    if (!potrivire) return linie;

    const nume = potrivire[1];
    const caleImagine = join(radacina, 'diagrame', 'img', `${nume}.png`);

    if (!existsSync(caleImagine)) {
      figuriLipsa.push(nume);
      return `> *Figura lipsă: ${nume}.png — rulați \`npm run diagrame\`.*`;
    }

    nrFigura++;
    const base64 = readFileSync(caleImagine).toString('base64');
    const legenda = legende[nume] ?? nume;

    return (
      `<figure class="figura">` +
      `<img src="data:image/png;base64,${base64}" alt="${legenda}">` +
      `<figcaption>Figura ${nrFigura}. ${legenda} ` +
      `<span class="sursa">(sursă: <code>diagrame/${nume}.puml</code>)</span>` +
      `</figcaption></figure>`
    );
  })
  .join('\n');

// ---------------------------------------------------------------------------
// 2. Markdown -> HTML
// ---------------------------------------------------------------------------

marked.setOptions({ gfm: true, breaks: false });
const corp = marked.parse(md);

const html = `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<title>${numeBaza}</title>
<style>
  @page {
    size: A4;
    margin: 18mm 16mm 18mm 16mm;
  }

  :root {
    --text: #16181d;
    --secundar: #5a6066;
    --linie: #d6dade;
    --accent: #14532d;
    --fundal-cod: #f5f6f7;
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    font-family: "Georgia", "Cambria", serif;
    font-size: 10.5pt;
    line-height: 1.5;
    color: var(--text);
    text-align: justify;
    hyphens: auto;
  }

  h1, h2, h3, h4 {
    font-family: "Segoe UI", "Calibri", sans-serif;
    line-height: 1.25;
    text-align: left;
    break-after: avoid;
    page-break-after: avoid;
  }

  h1 {
    font-size: 19pt;
    margin: 0 0 0.3em;
    color: var(--accent);
  }

  h2 {
    font-size: 14pt;
    margin: 1.6em 0 0.5em;
    padding-bottom: 0.2em;
    border-bottom: 1.5px solid var(--linie);
    break-before: auto;
  }

  h3 { font-size: 11.5pt; margin: 1.2em 0 0.4em; }
  h4 { font-size: 10.5pt; margin: 1em 0 0.3em; color: var(--secundar); }

  p { margin: 0 0 0.6em; }

  /* Subtitlul documentului */
  body > p:first-of-type {
    font-size: 10pt;
    color: var(--secundar);
    text-align: left;
    margin-bottom: 1.5em;
  }

  ul, ol { margin: 0 0 0.7em; padding-left: 1.4em; }
  li { margin-bottom: 0.2em; }

  a { color: var(--accent); text-decoration: none; }

  code {
    font-family: "Consolas", "Courier New", monospace;
    font-size: 0.86em;
    background: var(--fundal-cod);
    padding: 0.08em 0.3em;
    border-radius: 3px;
  }

  pre {
    background: var(--fundal-cod);
    border: 1px solid var(--linie);
    border-radius: 4px;
    padding: 0.7em 0.9em;
    overflow: hidden;
    font-size: 8pt;
    line-height: 1.35;
    text-align: left;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  pre code { background: none; padding: 0; font-size: inherit; }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 0.6em 0 1em;
    font-family: "Segoe UI", "Calibri", sans-serif;
    font-size: 8.8pt;
    text-align: left;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  th, td {
    border: 1px solid var(--linie);
    padding: 0.35em 0.5em;
    vertical-align: top;
    text-align: left;
    hyphens: none;
  }

  th {
    background: #eef1f3;
    font-weight: 600;
  }

  tbody tr:nth-child(even) { background: #fafbfb; }

  blockquote {
    margin: 0.8em 0;
    padding: 0.5em 0.9em;
    border-left: 3px solid var(--accent);
    background: #f4f8f5;
    font-size: 9.6pt;
    break-inside: avoid;
  }

  blockquote p:last-child { margin-bottom: 0; }

  hr {
    border: none;
    border-top: 1px solid var(--linie);
    margin: 1.4em 0;
  }

  /* --- figuri --- */
  .figura {
    margin: 1em 0 1.4em;
    text-align: center;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .figura img {
    max-width: 100%;
    max-height: 215mm;
    height: auto;
    border: 1px solid var(--linie);
    border-radius: 3px;
  }

  .figura figcaption {
    margin-top: 0.45em;
    font-family: "Segoe UI", "Calibri", sans-serif;
    font-size: 8.6pt;
    color: var(--secundar);
    text-align: center;
  }

  .figura .sursa { font-size: 0.92em; }
  .figura code { background: none; padding: 0; }

  strong { font-weight: 600; }
</style>
</head>
<body>
${corp}
</body>
</html>
`;

writeFileSync(caleHtml, html, 'utf8');
console.log(`HTML scris: ${caleHtml}`);
console.log(`Figuri incorporate: ${nrFigura}`);
if (figuriLipsa.length) {
  console.warn(`ATENTIE - figuri lipsa: ${figuriLipsa.join(', ')}`);
}

// ---------------------------------------------------------------------------
// 3. HTML -> PDF, prin Chrome/Edge headless
// ---------------------------------------------------------------------------

const candidati = [
  join(process.env.ProgramFiles ?? '', 'Google/Chrome/Application/chrome.exe'),
  join(process.env['ProgramFiles(x86)'] ?? '', 'Google/Chrome/Application/chrome.exe'),
  join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
  join(process.env['ProgramFiles(x86)'] ?? '', 'Microsoft/Edge/Application/msedge.exe'),
  join(process.env.ProgramFiles ?? '', 'Microsoft/Edge/Application/msedge.exe'),
];

const browser = candidati.find((c) => c && existsSync(c));
if (!browser) {
  console.error('Nu am gasit Chrome sau Edge. HTML-ul este generat; printati-l manual in PDF.');
  process.exit(1);
}

console.log(`Randez cu: ${browser}`);

execFileSync(
  browser,
  [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--no-pdf-header-footer',
    `--print-to-pdf=${calePdf}`,
    `file:///${caleHtml.replace(/\\/g, '/')}`,
  ],
  { stdio: 'pipe' },
);

if (!existsSync(calePdf)) {
  console.error('PDF-ul nu a fost generat.');
  process.exit(1);
}

// Numararea paginilor, ca sa stim daca trecem de minimul de 5.
const continut = readFileSync(calePdf, 'latin1');
const pagini =
  Number(continut.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/)?.[1]) ||
  (continut.match(/\/Type\s*\/Page[^s]/g) ?? []).length;

console.log(`PDF scris: ${calePdf}`);
console.log(`Dimensiune: ${(statSync(calePdf).size / 1024 / 1024).toFixed(2)} MB`);
console.log(`Pagini: ${pagini}${pagini >= 5 ? ' (peste minimul de 5)' : ' - SUB MINIMUL DE 5!'}`);
