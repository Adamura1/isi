/**
 * Cloud Functions - ReturMap
 *
 * Actorul "Sistem" din diagrama cazurilor de utilizare (UC10, UC11, UC12).
 * Trei functii, atat cat cere scopul proiectului.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';
import { setGlobalOptions, logger } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { beforeUserCreated } from 'firebase-functions/v2/identity';
import { calculeazaStare, PARAMETRI_IMPLICITI, type RaportPentruScor } from './scor';
import { sincronizeazaStare } from './arcgis';
import type { RaportDoc, UtilizatorDoc } from './models';

initializeApp();
const db = getFirestore();

// Regiunea europeana cea mai apropiata, ca latenta sa fie mica din Romania.
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

// ---------------------------------------------------------------------------
// UC10 - Calculul starii si al scorului de incredere la fiecare raport nou
// ---------------------------------------------------------------------------

export const laRaportNou = onDocumentCreated('rapoarte/{raportId}', async (event) => {
  const snap = event.data;
  if (!snap) return;

  const raport = snap.data() as RaportDoc;
  const acum = Date.now();

  // Campul `expira_la` nu vine de la client: il stabileste serverul.
  await snap.ref.update({
    expira_la: Timestamp.fromMillis(
      acum + PARAMETRI_IMPLICITI.valabilitateOre * 3_600_000,
    ),
  });

  await recalculeazaPunct(raport.punct_id, acum);

  await db
    .doc(`utilizatori/${raport.uid}`)
    .update({ nr_rapoarte: FieldValue.increment(1) })
    .catch((e) => logger.warn('Nu am putut actualiza contorul de rapoarte', e));
});

/**
 * Citeste rapoartele valabile ale unui punct, calculeaza starea dominanta,
 * o scrie in Firestore si o propaga in ArcGIS (UC12).
 */
async function recalculeazaPunct(punctId: string, acumMs: number): Promise<void> {
  const fereastra = Timestamp.fromMillis(
    acumMs - PARAMETRI_IMPLICITI.valabilitateOre * 3_600_000,
  );

  const snap = await db
    .collection('rapoarte')
    .where('punct_id', '==', punctId)
    .where('creat_la', '>=', fereastra)
    .get();

  const rapoarte: RaportPentruScor[] = snap.docs
    .map((d) => d.data() as RaportDoc)
    .map((r) => ({
      stare: r.stare,
      creatLaMs: r.creat_la.toMillis(),
      laFataLocului: r.la_fata_locului,
    }));

  const rezultat = calculeazaStare(rapoarte, acumMs);

  await db.doc(`puncte/${punctId}`).update({
    stare: rezultat.stare,
    scor_incredere: rezultat.scor,
    actualizat_la: Timestamp.fromMillis(acumMs),
  });

  // Esecul sincronizarii nu opreste nimic: Firestore ramane sursa de adevar.
  await sincronizeazaStare(punctId, rezultat.stare, rezultat.scor);
}

// ---------------------------------------------------------------------------
// UC11 - Expirarea rapoartelor vechi
// ---------------------------------------------------------------------------

export const expiraRapoarte = onSchedule('every 30 minutes', async () => {
  const acum = Date.now();

  // Punctele cu o stare afisata, dar nerecalculate de o ora: rapoartele pe care
  // se bazeaza starea lor pot fi intre timp expirate.
  const candidate = await db
    .collection('puncte')
    .where('stare', '!=', 'necunoscut')
    .where('actualizat_la', '<', Timestamp.fromMillis(acum - 3_600_000))
    .limit(200)
    .get();

  logger.info(`Expirare rapoarte: ${candidate.size} puncte de recalculat`);

  for (const doc of candidate.docs) {
    await recalculeazaPunct(doc.id, acum).catch((e) =>
      logger.error(`Recalculare esuata pentru ${doc.id}`, e),
    );
  }
});

// ---------------------------------------------------------------------------
// Profilul utilizatorului la inregistrare
// ---------------------------------------------------------------------------

export const laUtilizatorNou = beforeUserCreated(async (event) => {
  const user = event.data;
  if (!user) return;

  const profil: UtilizatorDoc = {
    email: user.email ?? '',
    nume_afisat: user.displayName ?? user.email?.split('@')[0] ?? 'Anonim',
    // Rolul de administrator se atribuie manual, prin custom claims (vezi README).
    rol: 'utilizator',
    nr_rapoarte: 0,
    creat_la: Timestamp.now(),
  };

  await db.doc(`utilizatori/${user.uid}`).set(profil, { merge: true });
  return;
});
