/**
 * Autentificare si inregistrare (F10, cerinta 5 din barem).
 *
 * Schelet functional pentru M1: formularul apeleaza AuthService, dar fluxul complet
 * (validari detaliate, resetare parola, redirect dupa login) se finalizeaza la M2 (T28).
 */
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <section class="pagina">
      <h1>{{ modInregistrare() ? 'Cont nou' : 'Autentificare' }}</h1>

      @if (auth.esteAutentificat()) {
        <p>Ești autentificat ca <strong>{{ auth.utilizator()?.email }}</strong>.</p>
        <p class="rol">Rol: {{ auth.rol() }}</p>
        <button type="button" (click)="deconectare()">Deconectare</button>
      } @else {
        <form (ngSubmit)="trimite()">
          <label>
            Email
            <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" />
          </label>
          <label>
            Parolă
            <input
              type="password"
              name="parola"
              [(ngModel)]="parola"
              required
              minlength="6"
              [autocomplete]="modInregistrare() ? 'new-password' : 'current-password'"
            />
          </label>

          @if (eroare(); as mesaj) {
            <p class="eroare">{{ mesaj }}</p>
          }

          <button type="submit" [disabled]="seTrimite()">
            {{ modInregistrare() ? 'Creează cont' : 'Intră în cont' }}
          </button>
        </form>

        <button type="button" class="link" (click)="modInregistrare.set(!modInregistrare())">
          {{ modInregistrare() ? 'Am deja cont' : 'Nu am cont' }}
        </button>
      }
    </section>
  `,
  styles: `
    .pagina { padding: 1.5rem; max-width: 22rem; }
    h1 { font-size: 1.25rem; margin: 0 0 1rem; }
    form { display: grid; gap: 0.75rem; }
    label { display: grid; gap: 0.25rem; font-size: 0.85rem; color: var(--text-secundar); }
    input { padding: 0.5rem; border: 1px solid var(--linie); border-radius: 4px; font: inherit; }
    button { padding: 0.55rem 0.9rem; border: 1px solid var(--linie); border-radius: 4px; background: #fff; font: inherit; cursor: pointer; }
    .link { border: none; background: none; padding: 0.5rem 0; text-decoration: underline; }
    .eroare { color: #8c1d18; font-size: 0.85rem; margin: 0; }
    .rol { color: var(--text-secundar); font-size: 0.85rem; }
  `,
})
export class LoginComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  parola = '';
  readonly modInregistrare = signal(false);
  readonly eroare = signal<string | null>(null);
  readonly seTrimite = signal(false);

  async trimite(): Promise<void> {
    this.eroare.set(null);
    this.seTrimite.set(true);
    try {
      if (this.modInregistrare()) {
        await this.auth.inregistrare(this.email, this.parola);
      } else {
        await this.auth.autentificare(this.email, this.parola);
      }
      await this.router.navigate(['/harta']);
    } catch (e) {
      this.eroare.set(
        e instanceof Error ? e.message : 'Autentificare eșuată.',
      );
    } finally {
      this.seTrimite.set(false);
    }
  }

  async deconectare(): Promise<void> {
    await this.auth.deconectare();
  }
}
