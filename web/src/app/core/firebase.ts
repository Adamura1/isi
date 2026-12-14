/**
 * Initializarea Firebase (SDK modular v12).
 *
 * Un singur punct de initializare pentru toata aplicatia. Daca `useEmulators` este
 * activ in environment, se conecteaza la Firebase Emulator Suite in loc de proiectul
 * din cloud - asa se lucreaza local fara sa atingeti datele reale.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureApp(): FirebaseApp {
  if (!app) {
    app = initializeApp(environment.firebase);
  }
  return app;
}

export function auth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(ensureApp());
    if (environment.useEmulators) {
      connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', {
        disableWarnings: true,
      });
    }
  }
  return authInstance;
}

export function db(): Firestore {
  if (!dbInstance) {
    dbInstance = getFirestore(ensureApp());
    if (environment.useEmulators) {
      connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080);
    }
  }
  return dbInstance;
}

/** `true` daca proiectul Firebase a fost configurat in environment.ts. */
export function firebaseConfigurat(): boolean {
  return (
    !!environment.firebase.projectId &&
    !environment.firebase.apiKey.startsWith('AIza...')
  );
}
