/**
 * Test cap-coada pe Firebase Emulator Suite (Auth + Firestore + Functions).
 *
 * Verifica fluxul din documentatie (UC10) si regulile de securitate din sectiunea 4.2:
 *   raport trimis de un utilizator -> Cloud Function -> starea punctului se recalculeaza.
 *
 * Rulare (din radacina proiectului):
 *   terminal 1:  npm run emulators
 *   terminal 2:  node scripts/seed-firestore.mjs --fisier data/exemplu_geocodat.csv --emulator
 *                node scripts/e2e-emulator.mjs
 */
const PROIECT = 'returmap';
const FS = `http://127.0.0.1:8080/v1/projects/${PROIECT}/databases/(default)/documents`;
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';

let reusite = 0;
let esuate = 0;
function verifica(nume, conditie, detalii = '') {
  if (conditie) {
    reusite++;
    console.log(`  ok   ${nume}`);
  } else {
    esuate++;
    console.log(`  FAIL ${nume} ${detalii}`);
  }
}

async function cerere(url, { metoda = 'GET', token, corp } = {}) {
  const r = await fetch(url, {
    method: metoda,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corp ? JSON.stringify(corp) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

async function utilizatorNou(email) {
  const r = await cerere(`${AUTH}/accounts:signUp?key=fake`, {
    metoda: 'POST',
    corp: { email, password: 'parola-de-test-123', returnSecureToken: true },
  });
  if (r.status !== 200) throw new Error(`signUp a esuat: ${JSON.stringify(r.json)}`);
  return { uid: r.json.localId, token: r.json.idToken };
}

const camp = {
  s: (v) => ({ stringValue: v }),
  b: (v) => ({ booleanValue: v }),
  t: (d) => ({ timestampValue: d.toISOString() }),
};

function raport(uid, punctId, stare, extra = {}) {
  return {
    fields: {
      punct_id: camp.s(punctId),
      uid: camp.s(uid),
      stare: camp.s(stare),
      la_fata_locului: camp.b(true),
      creat_la: camp.t(new Date()),
      ...extra,
    },
  };
}

const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

async function stareaPunctului(id, asteptata, ms = 20_000) {
  const limita = Date.now() + ms;
  let doc;
  while (Date.now() < limita) {
    doc = (await cerere(`${FS}/puncte/${id}`)).json;
    if (doc.fields?.stare?.stringValue === asteptata) return doc;
    await asteapta(500);
  }
  return doc;
}

// --------------------------------------------------------------------------

const lista = await cerere(`${FS}/puncte?pageSize=1`);
const punctId = lista.json.documents?.[0]?.name.split('/').pop();
if (!punctId) {
  console.error('Nu exista puncte in emulator. Rulati intai scriptul de seed (vezi antetul).');
  process.exit(2);
}
console.log(`Punct de test: ${punctId}`);

const ana = await utilizatorNou(`ana-${Date.now()}@test.ro`);
const bob = await utilizatorNou(`bob-${Date.now()}@test.ro`);

console.log('\nReguli de securitate');
let r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', corp: raport(ana.uid, punctId, 'functional') });
verifica('anonim NU poate trimite raport', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(bob.uid, punctId, 'functional') });
verifica('nu se poate raporta in numele altcuiva', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(ana.uid, punctId, 'inexistent') });
verifica('stare invalida respinsa', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/rapoarte`, {
  metoda: 'POST', token: ana.token,
  corp: raport(ana.uid, punctId, 'functional', { expira_la: camp.t(new Date()) }),
});
verifica('clientul NU poate seta expira_la', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(ana.uid, 'punct-care-nu-exista', 'functional') });
verifica('raport pentru un punct inexistent respins', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte/${punctId}?updateMask.fieldPaths=stare`, {
  metoda: 'PATCH', token: ana.token, corp: { fields: { stare: camp.s('functional') } },
});
verifica('utilizatorul obisnuit NU poate scrie starea unui punct', r.status === 403, `(status ${r.status})`);

console.log('\nFluxul UC10 (raport -> functie -> stare)');
const initial = (await cerere(`${FS}/puncte/${punctId}`)).json;
verifica('punctul porneste „necunoscut"', initial.fields?.stare?.stringValue === 'necunoscut');

r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(ana.uid, punctId, 'functional') });
verifica('utilizatorul autentificat poate raporta', r.status === 200, `(status ${r.status} ${JSON.stringify(r.json).slice(0, 120)})`);
const raportId = r.json.name?.split('/').pop();

let doc = await stareaPunctului(punctId, 'functional');
verifica('Cloud Function a recalculat starea -> functional', doc.fields?.stare?.stringValue === 'functional',
  `(stare=${doc.fields?.stare?.stringValue})`);
const scor1 = Number(doc.fields?.scor_incredere?.doubleValue ?? doc.fields?.scor_incredere?.integerValue ?? 0);
verifica('scorul de incredere e in (0, 1]', scor1 > 0 && scor1 <= 1, `(scor=${scor1})`);

const rap = (await cerere(`${FS}/rapoarte/${raportId}`)).json;
verifica('serverul a pus expira_la pe raport', !!rap.fields?.expira_la?.timestampValue);

r = await cerere(`${FS}/rapoarte/${raportId}?updateMask.fieldPaths=stare`, {
  metoda: 'PATCH', token: ana.token, corp: { fields: { stare: camp.s('defect') } },
});
verifica('rapoartele sunt imuabile (update refuzat)', r.status === 403, `(status ${r.status})`);

console.log('\nRapoarte contradictorii');
await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: bob.token, corp: raport(bob.uid, punctId, 'plin') });
await asteapta(3000);
doc = (await cerere(`${FS}/puncte/${punctId}`)).json;
const scor2 = Number(doc.fields?.scor_incredere?.doubleValue ?? doc.fields?.scor_incredere?.integerValue ?? 0);
verifica('doua rapoarte contradictorii scad increderea', scor2 < scor1, `(${scor1} -> ${scor2})`);
verifica('starea ramane una dintre cele raportate',
  ['functional', 'plin'].includes(doc.fields?.stare?.stringValue), `(stare=${doc.fields?.stare?.stringValue})`);

console.log(`\n${reusite} verificari reusite, ${esuate} esuate`);
process.exit(esuate ? 1 : 0);
