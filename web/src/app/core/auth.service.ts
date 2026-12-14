/**
 * Autentificare si roluri (F10, cerinta 5 din barem).
 *
 * Doar email/parola: un singur furnizor, ca sa nu adaugam complexitate inutila.
 *
 * Rolul NU se citeste din Firestore in client: vine din `custom claims` puse pe
 * ID token de o Cloud Function. Asa, un utilizator nu si-l poate schimba singur,
 * iar regulile Firestore il pot verifica server-side cu `request.auth.token.rol`.
 */
import { Injectable, signal, computed } from '@angular/core';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onIdTokenChanged,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';
import type { Rol } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly utilizator = signal<User | null>(null);
  readonly rol = signal<Rol>('utilizator');
  readonly initializat = signal(false);

  readonly esteAutentificat = computed(() => this.utilizator() !== null);
  readonly esteAdmin = computed(() => this.rol() === 'admin');

  constructor() {
    onIdTokenChanged(auth(), async (u) => {
      this.utilizator.set(u);
      if (u) {
        const token = await u.getIdTokenResult();
        this.rol.set((token.claims['rol'] as Rol) ?? 'utilizator');
      } else {
        this.rol.set('utilizator');
      }
      this.initializat.set(true);
    });
  }

  async autentificare(email: string, parola: string): Promise<void> {
    await signInWithEmailAndPassword(auth(), email, parola);
  }

  async inregistrare(email: string, parola: string): Promise<void> {
    await createUserWithEmailAndPassword(auth(), email, parola);
    // Documentul din `utilizatori/{uid}` este creat de Cloud Function-ul
    // `onUserCreated`, nu din client - clientul nu are voie sa scrie `rol`.
  }

  async deconectare(): Promise<void> {
    await signOut(auth());
  }
}
