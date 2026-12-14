#!/usr/bin/env node
/**
 * T39 - Popularea colectiei `puncte` din Firestore pornind de la CSV-ul geocodat.
 *
 * Utilizare:
 *   node scripts/seed-firestore.mjs --fisier data/puncte_sgr_geocodat.csv --emulator
 *   node scripts/seed-firestore.mjs --fisier data/puncte_sgr_geocodat.csv --proiect returmap
 *
 * Optiuni:
 *   --fisier <cale>    CSV-ul de import (implicit: data/puncte_sgr_geocodat.csv)
 *   --emulator         scrie in emulatorul local (127.0.0.1:8080), nu in cloud
 *   --proiect <id>     ID-ul proiectului Firebase
 *   --uscat            afiseaza ce s-ar scrie, fara sa scrie nimic
 *
 * Pentru scrierea in cloud e nevoie de un service account:
 *   Firebase Console > Project settings > Service accounts > Generate new private key
 *   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\cale\spre\serviceAccountKey.json"
 *
 * Fisierul cu cheia NU se commiteaza (vezi .gitignore).
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, GeoPoint, Timestamp } from 'firebase-admin/firestore';

const { values } = parseArgs({
  options: {
    fisier: { type: 'string', default: 'data/puncte_sgr_geocodat.csv' },
    emulator: { type: 'boolean', default: false },
    proiect: { type: 'string' },
    uscat: { type: 'boolean', default: false },
  },
});

// --------------------------------------------------------------------------
// Parsare CSV (suficienta pentru formatul nostru: virgule + ghilimele duble)
// --------------------------------------------------------------------------

function parseazaCsv(text) {
  const randuri = [];
  let camp = '';
  let rand = [];
  let inGhilimele = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inGhilimele) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          camp += '"';
          i++;
        } else {
          inGhilimele = false;
        }
      } else {
        camp += c;
      }
      continue;
    }

    if (c === '"') inGhilimele = true;
    else if (c === ',') {
      rand.push(camp);
      camp = '';
    } else if (c === '\n') {
      rand.push(camp);
      randuri.push(rand);
      rand = [];
      camp = '';
    } else if (c !== '\r') {
      camp += c;
    }
  }

  if (camp.length || rand.length) {
    rand.push(camp);
    randuri.push(rand);
  }

  const [antet, ...corp] = randuri.filter((r) => r.some((c) => c.trim()));
  return corp.map((r) =>
    Object.fromEntries(antet.map((h, i) => [h.trim(), (r[i] ?? '').trim()])),
  );
}

/** Transforma `nume_locatie` + adresa intr-un ID stabil si lizibil. */
function construiesteId(nume, adresa) {
  const baza = `${nume} ${adresa}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return baza.slice(0, 80);
}

// Nota: `program` se pastreaza ca text simplu ("L-D 08:00-22:00"). Nu il parsam
// in structura pe zile - aplicatia doar il afiseaza.

// --------------------------------------------------------------------------

const randuri = parseazaCsv(readFileSync(values.fisier, 'utf8'));
console.log(`Am citit ${randuri.length} randuri din ${values.fisier}`);

const documente = [];
const respinse = [];

for (const r of randuri) {
  const lat = Number.parseFloat(r.lat);
  const lon = Number.parseFloat(r.lon);

  if (!r.nume_locatie || !r.adresa) {
    respinse.push({ rand: r, motiv: 'lipseste numele sau adresa' });
    continue;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    respinse.push({ rand: r, motiv: 'coordonate lipsa - rulati intai geocodarea' });
    continue;
  }
  // Bucuresti, aproximativ: lat 44.3-44.6, lon 25.9-26.3
  if (lat < 44.2 || lat > 44.7 || lon < 25.8 || lon > 26.4) {
    respinse.push({ rand: r, motiv: `coordonate in afara Bucurestiului (${lat}, ${lon})` });
    continue;
  }

  documente.push({
    id: construiesteId(r.nume_locatie, r.adresa),
    date: {
      nume_locatie: r.nume_locatie,
      adresa: r.adresa,
      sector: Number.parseInt(r.sector, 10) || 0,
      geo: new GeoPoint(lat, lon),
      materiale: (r.materiale || '')
        .split(';')
        .map((m) => m.trim())
        .filter(Boolean),
      program: r.program || '',
      // Punctele pornesc fara stare: nimeni nu a raportat inca.
      stare: 'necunoscut',
      scor_incredere: 0,
      actualizat_la: Timestamp.now(),
      activ: true,
    },
  });
}

console.log(`${documente.length} puncte valide, ${respinse.length} respinse`);
for (const { rand, motiv } of respinse.slice(0, 10)) {
  console.warn(`  - ${rand.nume_locatie || '(fara nume)'}: ${motiv}`);
}
if (respinse.length > 10) console.warn(`  ... si inca ${respinse.length - 10}`);

if (!documente.length) {
  console.error('\nNiciun punct valid. Verificati CSV-ul (cel mai des: lipsesc lat/lon).');
  process.exit(1);
}

if (values.uscat) {
  console.log('\n--uscat: nu scriu nimic. Primul document ar fi:');
  console.log(JSON.stringify(documente[0], null, 2));
  process.exit(0);
}

if (values.emulator) {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  console.log('Scriu in emulatorul local (127.0.0.1:8080)');
}

// `credential: undefined` este respins de firebase-admin: cheia se adauga doar cand exista.
const optiuni = {
  projectId: values.proiect ?? process.env.GCLOUD_PROJECT ?? 'returmap',
};
if (!values.emulator && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  optiuni.credential = cert(
    JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8')),
  );
}
initializeApp(optiuni);

const db = getFirestore();

// Firestore accepta maximum 500 de operatii intr-un batch.
let scrise = 0;
for (let i = 0; i < documente.length; i += 400) {
  const lot = db.batch();
  for (const d of documente.slice(i, i + 400)) {
    lot.set(db.doc(`puncte/${d.id}`), d.date, { merge: true });
  }
  await lot.commit();
  scrise += Math.min(400, documente.length - i);
  console.log(`  ... ${scrise}/${documente.length}`);
}

console.log(`Gata. ${scrise} puncte scrise in colectia "puncte".`);
process.exit(0);
