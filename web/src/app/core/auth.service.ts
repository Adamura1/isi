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

  /**
   * Se rezolva dupa prima notificare de la Firebase (sesiunea salvata a fost restabilita sau
   * nu exista). Guardurile de rute o asteapta, altfel un administrator care reincarca pagina
   * ar fi trimis la /cont inainte ca rolul sa fie citit din token.
   */
  readonly pregatit: Promise<void>;
  private marcheazaPregatit!: () => void;

  readonly esteAutentificat = computed(() => this.utilizator() !== null);
  readonly esteAdmin = computed(() => this.rol() === 'admin');

  constructor() {
    this.pregatit = new Promise<void>((r) => (this.marcheazaPregatit = r));
    onIdTokenChanged(auth(), async (u) => {
      this.utilizator.set(u);
      try {
        if (u) {
          const token = await u.getIdTokenResult();
          this.rol.set((token.claims['rol'] as Rol) ?? 'utilizator');
        } else {
          this.rol.set('utilizator');
        }
      } catch {
        this.rol.set('utilizator');
      } finally {
        this.initializat.set(true);
        this.marcheazaPregatit();
      }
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
