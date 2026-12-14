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

// Alege un punct care nu a primit inca niciun raport, ca testul sa poata fi rulat de mai multe ori.
const lista = await cerere(`${FS}/puncte?pageSize=300`);
const punctId = lista.json.documents
  ?.find((d) => d.fields?.stare?.stringValue === 'necunoscut')
  ?.name.split('/')
  .pop();
if (!punctId) {
  console.error('Nu exista un punct "necunoscut" in emulator. Rulati intai scriptul de seed (vezi antetul).');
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

// --------------------------------------------------------------------------
// Panoul de administrare (T26): ce poate face rolul `admin`, ce nu
// --------------------------------------------------------------------------

async function adminNou(email) {
  const u = await utilizatorNou(email);
  // Emulatorul Auth accepta "Bearer owner" ca administrator si permite setarea claim-urilor.
  const r = await cerere(`${AUTH.replace('/v1', '/v1/projects/returmap')}/accounts:update`, {
    metoda: 'POST',
    token: 'owner',
    corp: { localId: u.uid, customAttributes: JSON.stringify({ rol: 'admin' }) },
  });
  if (r.status !== 200) throw new Error(`setarea claim-ului a esuat: ${JSON.stringify(r.json)}`);
  // Token-ul trebuie reinnoit ca sa contina claim-ul.
  const nou = await cerere(`${AUTH}/accounts:signInWithPassword?key=fake`, {
    metoda: 'POST',
    corp: { email, password: 'parola-de-test-123', returnSecureToken: true },
  });
  return { uid: u.uid, token: nou.json.idToken };
}

const geo = { geoPointValue: { latitude: 44.43, longitude: 26.1 } };
const mats = { arrayValue: { values: [camp.s('PET'), camp.s('sticla')] } };
function punctNou(extra = {}) {
  return {
    fields: {
      nume_locatie: camp.s('Punct de test admin'),
      adresa: camp.s('Str. Test 1, Sector 1, Bucuresti'),
      sector: { integerValue: '1' },
      geo,
      materiale: mats,
      program: camp.s(''),
      stare: camp.s('necunoscut'),
      scor_incredere: { integerValue: '0' },
      actualizat_la: camp.t(new Date()),
      activ: camp.b(true),
      ...extra,
    },
  };
}

console.log('\nPanoul de administrare (rol admin)');
const admin = await adminNou(`admin-${Date.now()}@test.ro`);
const ID = `test-admin-${Date.now()}`;

r = await cerere(`${FS}/puncte?documentId=${ID}`, { metoda: 'POST', token: ana.token, corp: punctNou() });
verifica('utilizatorul obisnuit NU poate crea puncte', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte?documentId=${ID}`, { metoda: 'POST', corp: punctNou() });
verifica('anonimul NU poate crea puncte', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte?documentId=${ID}-f`, {
  metoda: 'POST', token: admin.token, corp: punctNou({ stare: camp.s('functional') }),
});
verifica('adminul NU poate crea un punct cu stare falsa', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte?documentId=${ID}-s`, {
  metoda: 'POST', token: admin.token, corp: punctNou({ scor_incredere: { integerValue: '1' } }),
});
verifica('adminul NU poate crea un punct cu scor fals', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte?documentId=${ID}`, { metoda: 'POST', token: admin.token, corp: punctNou() });
verifica('adminul poate crea un punct', r.status === 200, `(status ${r.status} ${JSON.stringify(r.json).slice(0, 100)})`);

r = await cerere(`${FS}/puncte/${ID}?updateMask.fieldPaths=nume_locatie&updateMask.fieldPaths=program&updateMask.fieldPaths=activ`, {
  metoda: 'PATCH', token: admin.token,
  corp: { fields: { nume_locatie: camp.s('Punct editat'), program: camp.s('L-D 08:00-22:00'), activ: camp.b(false) } },
});
verifica('adminul poate edita nume, program si activ', r.status === 200, `(status ${r.status})`);

const dupa = (await cerere(`${FS}/puncte/${ID}`)).json;
verifica('editarea s-a salvat', dupa.fields?.nume_locatie?.stringValue === 'Punct editat' && dupa.fields?.activ?.booleanValue === false);

r = await cerere(`${FS}/puncte/${ID}?updateMask.fieldPaths=stare`, {
  metoda: 'PATCH', token: admin.token, corp: { fields: { stare: camp.s('functional') } },
});
verifica('adminul NU poate scrie starea', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte/${ID}?updateMask.fieldPaths=scor_incredere`, {
  metoda: 'PATCH', token: admin.token, corp: { fields: { scor_incredere: { integerValue: '1' } } },
});
verifica('adminul NU poate scrie scorul de incredere', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte/${ID}`, { metoda: 'DELETE', token: ana.token });
verifica('utilizatorul obisnuit NU poate sterge un punct', r.status === 403, `(status ${r.status})`);

r = await cerere(`${FS}/puncte/${ID}`, { metoda: 'DELETE', token: admin.token });
verifica('adminul poate sterge un punct', r.status === 200, `(status ${r.status})`);

r = await cerere(`${FS}/puncte/${ID}`);
verifica('punctul sters nu mai exista', r.status === 404, `(status ${r.status})`);


// --------------------------------------------------------------------------
// Ponderea administratorului: raportul lui suprascrie scorul si actualizeaza starea imediat
// --------------------------------------------------------------------------

console.log('\nPonderea administratorului');

// Un al doilea punct neatins (primul a fost folosit mai sus).
const lista2 = await cerere(`${FS}/puncte?pageSize=300`);
const punct2 = lista2.json.documents
  ?.find((d) => d.fields?.stare?.stringValue === 'necunoscut' && !d.name.endsWith(`/${punctId}`))
  ?.name.split('/')
  .pop();

if (!punct2) {
  verifica('exista un al doilea punct „necunoscut” pentru test', false);
} else {
  r = await cerere(`${FS}/rapoarte`, {
    metoda: 'POST', token: ana.token,
    corp: raport(ana.uid, punct2, 'functional', { de_la_admin: camp.b(true) }),
  });
  verifica('clientul NU poate seta singur `de_la_admin`', r.status === 403, `(status ${r.status})`);

  // Mai multi utilizatori obisnuiti spun „functional”.
  await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(ana.uid, punct2, 'functional') });
  await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: bob.token, corp: raport(bob.uid, punct2, 'functional') });
  let d = await stareaPunctului(punct2, 'functional');
  const scorUtilizatori = Number(d.fields?.scor_incredere?.doubleValue ?? d.fields?.scor_incredere?.integerValue ?? 0);
  verifica('doi utilizatori obisnuiti: functional, scor sub 1', d.fields?.stare?.stringValue === 'functional' && scorUtilizatori < 1,
    `(stare=${d.fields?.stare?.stringValue}, scor=${scorUtilizatori})`);

  // Adminul raporteaza opusul: starea trebuie sa se schimbe, cu scor 1.
  r = await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: admin.token, corp: raport(admin.uid, punct2, 'defect') });
  verifica('adminul poate raporta', r.status === 200, `(status ${r.status})`);
  const raportAdminId = r.json.name?.split('/').pop();

  d = await stareaPunctului(punct2, 'defect', 15_000);
  const scorAdmin = Number(d.fields?.scor_incredere?.doubleValue ?? d.fields?.scor_incredere?.integerValue ?? 0);
  verifica('raportul adminului schimba imediat starea -> defect', d.fields?.stare?.stringValue === 'defect',
    `(stare=${d.fields?.stare?.stringValue})`);
  verifica('scorul devine 1', scorAdmin === 1, `(scor=${scorAdmin})`);

  const ra = (await cerere(`${FS}/rapoarte/${raportAdminId}`)).json;
  verifica('serverul a marcat raportul ca `de_la_admin`', ra.fields?.de_la_admin?.booleanValue === true);

  // Un nou raport al unui utilizator obisnuit nu mai poate schimba starea.
  await cerere(`${FS}/rapoarte`, { metoda: 'POST', token: ana.token, corp: raport(ana.uid, punct2, 'functional') });
  await asteapta(3000);
  d = (await cerere(`${FS}/puncte/${punct2}`)).json;
  verifica('un raport ulterior al utilizatorilor NU suprascrie adminul', d.fields?.stare?.stringValue === 'defect',
    `(stare=${d.fields?.stare?.stringValue})`);

  // Raportul unui utilizator obisnuit nu primeste marcajul de admin.
  const ru = (await cerere(`${FS}/rapoarte?pageSize=300`)).json.documents
    ?.find((x) => x.fields?.uid?.stringValue === ana.uid && x.fields?.punct_id?.stringValue === punct2);
  verifica('raportul utilizatorului obisnuit NU are `de_la_admin`', ru && ru.fields?.de_la_admin?.booleanValue === false);
}


// `de_la_admin` din client: true doar pentru admin, false/lipsa pentru oricine
if (punct2) {
  r = await cerere(`${FS}/rapoarte`, {
    metoda: 'POST', token: admin.token,
    corp: raport(admin.uid, punct2, 'defect', { de_la_admin: camp.b(true) }),
  });
  verifica('adminul poate trimite `de_la_admin: true`', r.status === 200, `(status ${r.status})`);

  r = await cerere(`${FS}/rapoarte`, {
    metoda: 'POST', token: ana.token,
    corp: raport(ana.uid, punct2, 'plin', { de_la_admin: camp.b(false) }),
  });
  verifica('utilizatorul obisnuit poate trimite `de_la_admin: false`', r.status === 200, `(status ${r.status})`);
}

console.log(`\n${reusite} verificari reusite, ${esuate} esuate`);
process.exit(esuate ? 1 : 0);
