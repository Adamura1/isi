/**
 * Panoul de administrare (F16, T26): adaugare, editare, activare/dezactivare si stergere
 * de puncte. Accesul e filtrat de `adminGuard`; securitatea reala o dau regulile Firestore
 * (`request.auth.token.rol == 'admin'`), care interzic oricui scrierea lui `stare` si
 * `scor_incredere`.
 */
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { AdminPuncteService } from '../../core/admin-puncte.service';
import { PuncteService } from '../../core/puncte.service';
import { GeocodareService } from '../../core/geocodare.service';
import { definitie } from '../../core/status';
import {
  LUNGIME_ADRESA,
  LUNGIME_NUME,
  LUNGIME_PROGRAM,
  MATERIALE,
  formularGol,
  normalizeaza,
  valideaza,
  type PunctFormular,
} from '../../core/punct-form';
import type { Material, Punct } from '../../core/models';

const PE_PAGINA = 20;

@Component({
  selector: 'app-admin-panel',
  imports: [FormsModule],
  templateUrl: './admin-panel.html',
  styleUrl: './admin-panel.scss',
})
export class AdminPanelComponent {
  readonly auth = inject(AuthService);
  readonly admin = inject(AdminPuncteService);
  private readonly stari = inject(PuncteService);
  private readonly geocodare = inject(GeocodareService);

  readonly materiale = MATERIALE;
  readonly lim = { nume: LUNGIME_NUME, adresa: LUNGIME_ADRESA, program: LUNGIME_PROGRAM };
  readonly definitie = definitie;

  // --- lista ---
  readonly cautare = signal('');
  readonly sector = signal<number | null>(null);
  readonly arataInactive = signal(true);
  readonly pagina = signal(0);

  readonly filtrate = computed(() => {
    const q = this.cautare().trim().toLowerCase();
    const sector = this.sector();
    const inactive = this.arataInactive();
    return [...this.admin.toate()]
      .filter((p) => (inactive || p.activ) && (sector === null || p.sector === sector))
      .filter(
        (p) =>
          !q || p.nume_locatie.toLowerCase().includes(q) || p.adresa.toLowerCase().includes(q),
      )
      .sort((a, b) => a.nume_locatie.localeCompare(b.nume_locatie, 'ro'));
  });

  readonly numarPagini = computed(() => Math.max(1, Math.ceil(this.filtrate().length / PE_PAGINA)));
  readonly paginaCurenta = computed(() => {
    const p = Math.min(this.pagina(), this.numarPagini() - 1);
    return this.filtrate().slice(p * PE_PAGINA, (p + 1) * PE_PAGINA);
  });

  // --- formular ---
  readonly formular = signal<PunctFormular | null>(null);
  /** `null` = punct nou; altfel ID-ul punctului editat. */
  readonly idEditat = signal<string | null>(null);
  /** Dupa prima incercare de salvare, erorile se recalculeaza la fiecare modificare. */
  readonly incercat = signal(false);
  readonly eroareServer = signal<string | null>(null);
  readonly valideaza = valideaza;
  readonly seSalveaza = signal(false);
  readonly seCautaCoord = signal(false);
  readonly mesajCoord = signal<string | null>(null);

  // --- confirmari si mesaje ---
  readonly deSters = signal<string | null>(null);
  readonly mesaj = signal<{ tip: 'ok' | 'eroare'; text: string } | null>(null);

  constructor() {
    this.admin.porneste();
    this.stari.porneste();
    inject(DestroyRef).onDestroy(() => this.admin.opreste());
  }

  /** Starea afisata pe harta (derivata din rapoarte), nu campul brut din Firestore. */
  stareAfisata(p: Punct): string {
    return definitie(this.stari.detalii(p.id)?.stare ?? p.stare).eticheta;
  }

  seteazaCautare(v: string): void {
    this.cautare.set(v);
    this.pagina.set(0);
  }

  seteazaSector(v: string): void {
    this.sector.set(v === '' ? null : Number(v));
    this.pagina.set(0);
  }

  schimbaPagina(delta: number): void {
    this.pagina.update((p) => Math.min(this.numarPagini() - 1, Math.max(0, p + delta)));
  }

  // ---------------------------------------------------------------- formular

  adauga(): void {
    this.idEditat.set(null);
    this.deschide(formularGol());
  }

  editeaza(p: Punct): void {
    this.idEditat.set(p.id);
    this.deschide({
      nume_locatie: p.nume_locatie,
      adresa: p.adresa,
      sector: p.sector,
      lat: p.lat,
      lon: p.lon,
      materiale: [...p.materiale],
      program: p.program,
      activ: p.activ,
    });
  }

  private deschide(f: PunctFormular): void {
    this.formular.set(f);
    this.incercat.set(false);
    this.eroareServer.set(null);
    this.mesajCoord.set(null);
    this.mesaj.set(null);
    this.deSters.set(null);
  }

  anuleaza(): void {
    this.formular.set(null);
    this.idEditat.set(null);
    this.incercat.set(false);
    this.eroareServer.set(null);
  }

  comutaMaterial(m: Material): void {
    const f = this.formular();
    if (!f) return;
    const are = f.materiale.includes(m);
    this.formular.set({
      ...f,
      materiale: are ? f.materiale.filter((x) => x !== m) : [...f.materiale, m],
    });
  }

  /** Completeaza latitudinea si longitudinea pornind de la adresa. */
  async coordonateDinAdresa(): Promise<void> {
    const f = this.formular();
    if (!f) return;
    this.seCautaCoord.set(true);
    this.mesajCoord.set(null);
    try {
      const r = await this.geocodare.cauta(f.adresa);
      if (!r) {
        this.mesajCoord.set('Adresa nu a fost găsită în București. Completează coordonatele manual.');
        return;
      }
      this.formular.set({ ...f, lat: round(r.lat), lon: round(r.lon) });
      this.mesajCoord.set(`Găsit: ${r.eticheta}`);
    } catch {
      this.mesajCoord.set('Căutarea nu a reușit acum. Completează coordonatele manual.');
    } finally {
      this.seCautaCoord.set(false);
    }
  }

  async salveaza(): Promise<void> {
    const f = this.formular();
    if (!f) return;

    this.incercat.set(true);
    this.eroareServer.set(null);
    if (valideaza(f).length) return;

    this.seSalveaza.set(true);
    try {
      const campuri = normalizeaza(f);
      const id = this.idEditat();
      if (id) {
        await this.admin.actualizeaza(id, campuri);
        this.mesaj.set({ tip: 'ok', text: `Punctul „${campuri.nume_locatie}” a fost actualizat.` });
      } else {
        await this.admin.creeaza(campuri);
        this.mesaj.set({ tip: 'ok', text: `Punctul „${campuri.nume_locatie}” a fost adăugat.` });
      }
      this.anuleaza();
    } catch (e) {
      this.eroareServer.set(mesajEroare(e));
    } finally {
      this.seSalveaza.set(false);
    }
  }

  // ----------------------------------------------------- activare / stergere

  async comutaActiv(p: Punct): Promise<void> {
    try {
      await this.admin.seteazaActiv(p.id, !p.activ);
      this.mesaj.set({
        tip: 'ok',
        text: `„${p.nume_locatie}” a fost ${p.activ ? 'dezactivat (nu mai apare pe hartă)' : 'activat'}.`,
      });
    } catch (e) {
      this.mesaj.set({ tip: 'eroare', text: mesajEroare(e) });
    }
  }

  cereStergere(p: Punct): void {
    this.deSters.set(p.id);
  }

  renuntaLaStergere(): void {
    this.deSters.set(null);
  }

  async confirmaStergerea(p: Punct): Promise<void> {
    try {
      await this.admin.sterge(p.id);
      this.mesaj.set({ tip: 'ok', text: `„${p.nume_locatie}” a fost șters.` });
    } catch (e) {
      this.mesaj.set({ tip: 'eroare', text: mesajEroare(e) });
    } finally {
      this.deSters.set(null);
    }
  }
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

function mesajEroare(e: unknown): string {
  const cod = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  if (cod === 'permission-denied') {
    return 'Operația a fost refuzată de regulile de securitate. Reautentifică-te și încearcă din nou.';
  }
  return e instanceof Error && e.message ? e.message : 'Operația nu a reușit. Încearcă din nou.';
}
