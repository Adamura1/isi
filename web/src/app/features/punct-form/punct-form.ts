/**
 * Formularul "Adauga / editeaza punct" (F16, T26), folosit de panoul de administrare si de
 * harta (click pe harta -> "Adauga punct SGR aici"). Validarea o face `punct-form.ts` din core;
 * scrierea merge direct in Firestore si e permisa doar rolului `admin` (reguli Firestore).
 */
import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminPuncteService } from '../../core/admin-puncte.service';
import { GeocodareService } from '../../core/geocodare.service';
import {
  LUNGIME_ADRESA,
  LUNGIME_NUME,
  LUNGIME_PROGRAM,
  MATERIALE,
  normalizeaza,
  valideaza,
  type PunctFormular,
} from '../../core/punct-form';
import type { Material } from '../../core/models';

export interface PunctSalvat {
  id: string;
  nume: string;
  editat: boolean;
}

@Component({
  selector: 'app-punct-form',
  imports: [FormsModule],
  templateUrl: './punct-form.html',
  styleUrl: './punct-form.scss',
})
export class PunctFormComponent {
  /** Valorile cu care porneste formularul. */
  readonly initial = input.required<PunctFormular>();
  /** `null` = punct nou; altfel ID-ul punctului editat. */
  readonly idEditat = input<string | null>(null);

  readonly salvat = output<PunctSalvat>();
  readonly anulat = output<void>();

  private readonly admin = inject(AdminPuncteService);
  private readonly geocodare = inject(GeocodareService);

  readonly materiale = MATERIALE;
  readonly lim = { nume: LUNGIME_NUME, adresa: LUNGIME_ADRESA, program: LUNGIME_PROGRAM };
  readonly valideaza = valideaza;

  /** Copie de lucru; se reinitializeaza cand se schimba `initial`. */
  readonly formular = linkedSignal<PunctFormular>(() => ({
    ...this.initial(),
    materiale: [...this.initial().materiale],
  }));

  /** Dupa prima incercare de salvare, erorile se recalculeaza la fiecare modificare. */
  readonly incercat = signal(false);
  readonly eroareServer = signal<string | null>(null);
  readonly seSalveaza = signal(false);
  readonly seCautaCoord = signal(false);
  readonly mesajCoord = signal<string | null>(null);

  comutaMaterial(m: Material): void {
    const f = this.formular();
    const are = f.materiale.includes(m);
    this.formular.set({
      ...f,
      materiale: are ? f.materiale.filter((x) => x !== m) : [...f.materiale, m],
    });
  }

  /** Completeaza latitudinea si longitudinea pornind de la adresa. */
  async coordonateDinAdresa(): Promise<void> {
    const f = this.formular();
    this.seCautaCoord.set(true);
    this.mesajCoord.set(null);
    try {
      const r = await this.geocodare.cauta(f.adresa);
      if (!r) {
        this.mesajCoord.set('Adresa nu a fost găsită în București. Completează coordonatele manual.');
        return;
      }
      this.formular.set({ ...f, lat: rotunjeste(r.lat), lon: rotunjeste(r.lon) });
      this.mesajCoord.set(`Găsit: ${r.eticheta}`);
    } catch {
      this.mesajCoord.set('Căutarea nu a reușit acum. Completează coordonatele manual.');
    } finally {
      this.seCautaCoord.set(false);
    }
  }

  async salveaza(): Promise<void> {
    const f = this.formular();
    this.incercat.set(true);
    this.eroareServer.set(null);
    if (valideaza(f).length) return;

    this.seSalveaza.set(true);
    try {
      const campuri = normalizeaza(f);
      const idVechi = this.idEditat();
      let id: string;
      if (idVechi) {
        await this.admin.actualizeaza(idVechi, campuri);
        id = idVechi;
      } else {
        id = await this.admin.creeaza(campuri);
      }
      this.salvat.emit({ id, nume: campuri.nume_locatie, editat: !!idVechi });
    } catch (e) {
      this.eroareServer.set(mesajEroare(e));
    } finally {
      this.seSalveaza.set(false);
    }
  }
}

function rotunjeste(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export function mesajEroare(e: unknown): string {
  const cod = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  if (cod === 'permission-denied') {
    return 'Operația a fost refuzată de regulile de securitate. Reautentifică-te și încearcă din nou.';
  }
  return e instanceof Error && e.message ? e.message : 'Operația nu a reușit. Încearcă din nou.';
}
