/**
 * Panoul de administrare (F16). Schelet pentru M1; CRUD-ul real se face la M4 (T26).
 */
import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { PuncteService } from '../../core/puncte.service';

@Component({
  selector: 'app-admin-panel',
  template: `
    <section class="pagina">
      <h1>Administrare</h1>

      @if (!auth.esteAdmin()) {
        <p class="eroare">
          Acces neautorizat. Această pagină cere rolul <code>admin</code>.
        </p>
      } @else {
        <p class="intro">
          Adăugarea, editarea și ștergerea punctelor (T26) se fac direct în Firestore:
          regulile de securitate permit scrierea pe <code>puncte</code> doar rolului
          <code>admin</code>, și nici atunci pe câmpurile <code>stare</code> și
          <code>scor_incredere</code> — acelea le scrie numai Cloud Function-ul.
        </p>
        <table>
          <thead>
            <tr><th>Punct</th><th>Sector</th><th>Stare</th><th>Acțiuni</th></tr>
          </thead>
          <tbody>
            @for (p of puncte.puncte(); track p.id) {
              <tr>
                <td>{{ p.nume_locatie }}</td>
                <td>{{ p.sector }}</td>
                <td>{{ p.stare }}</td>
                <td><button type="button" disabled>Editează</button></td>
              </tr>
            } @empty {
              <tr><td colspan="4">Nu sunt puncte încărcate.</td></tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
  styles: `
    .pagina { padding: 1.5rem; max-width: 52rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
    .intro { color: var(--text-secundar); font-size: 0.9rem; }
    .eroare { color: #8c1d18; }
    table { border-collapse: collapse; width: 100%; font-size: 0.9rem; margin-top: 1rem; }
    th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--linie); }
    th { color: var(--text-secundar); }
  `,
})
export class AdminPanelComponent {
  readonly auth = inject(AuthService);
  readonly puncte = inject(PuncteService);

  constructor() {
    this.puncte.porneste();
  }
}
