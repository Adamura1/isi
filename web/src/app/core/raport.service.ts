/**
 * Trimiterea rapoartelor de stare (F11, T20).
 *
 * Clientul scrie doar documentul din `rapoarte`; starea punctului o recalculeaza
 * Cloud Function-ul `laRaportNou`, iar harta o primeste prin abonamentul realtime.
 * Regulile Firestore permit doar campurile de mai jos si doar in numele utilizatorului.
 */
import { Injectable, inject } from '@angular/core';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { AuthService } from './auth.service';
import { distantaM, pozitieCurenta } from './geo';
import type { Punct, StareRaportata } from './models';
import { environment } from '../../environments/environment';

export const LUNGIME_MAXIMA_OBSERVATIE = 240;

export interface RezultatRaport {
  /** `true` daca utilizatorul era, la momentul raportului, in raza punctului. */
  laFataLocului: boolean;
}

@Injectable({ providedIn: 'root' })
export class RaportService {
  private readonly auth = inject(AuthService);

  async trimite(
    punct: Punct,
    stare: StareRaportata,
    observatie: string,
  ): Promise<RezultatRaport> {
    const utilizator = this.auth.utilizator();
    if (!utilizator) {
      throw new Error('Trebuie să fii autentificat ca să raportezi.');
    }

    const obs = observatie.trim();
    if (obs.length > LUNGIME_MAXIMA_OBSERVATIE) {
      throw new Error(
        `Observația poate avea cel mult ${LUNGIME_MAXIMA_OBSERVATIE} de caractere.`,
      );
    }

    // "La fata locului" se stabileste din pozitia dispozitivului (presupunerea 6);
    // daca localizarea e refuzata, raportul se trimite oricum, dar cu pondere mai mica.
    const pozitie = await pozitieCurenta();
    const laFataLocului =
      pozitie !== null &&
      distantaM(pozitie, { lat: punct.lat, lon: punct.lon }) <=
        environment.reguli.razaLaFataLoculuiM;

    await addDoc(collection(db(), 'rapoarte'), {
      punct_id: punct.id,
      uid: utilizator.uid,
      stare,
      ...(obs ? { observatie: obs } : {}),
      la_fata_locului: laFataLocului,
      // Regulile accepta valoarea doar daca se potriveste cu rolul din token; serverul
      // (Cloud Function-ul, cand e publicat) o pune oricum din Firebase Auth.
      de_la_admin: this.auth.esteAdmin(),
      creat_la: serverTimestamp(),
    });

    return { laFataLocului };
  }
}
