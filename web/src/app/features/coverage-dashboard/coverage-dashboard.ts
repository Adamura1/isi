/**
 * Dashboard-ul de acoperire - elementul distinctiv al proiectului (F18).
 *
 * Schelet pentru M1. Continutul real se implementeaza la M3:
 *   T24 - izocrone Service Area (5 / 10 min pe jos)
 *   T25 - statisticile de acoperire pe sectoare
 *
 * Statisticile se calculeaza direct din punctele incarcate in client: la volumul
 * acestui proiect (sub 1000 de puncte) nu e nevoie de agregare pe server.
 */
import { Component, computed, inject } from '@angular/core';
import { PuncteService } from '../../core/puncte.service';
import { ORDINE_STARI, STARI } from '../../core/status';

@Component({
  selector: 'app-coverage-dashboard',
  template: `
    <section class="pagina">
      <h1>Acoperirea cu puncte de returnare</h1>
      <p class="intro">
        Distribuția punctelor pe stări și pe sectoare. Analiza izocronelor și
        identificarea zonelor neacoperite („deșerturi SGR”) se adaugă la M3.
      </p>

      <h2>Pe stări</h2>
      <table>
        <thead>
          <tr><th>Stare</th><th>Număr puncte</th></tr>
        </thead>
        <tbody>
          @for (rand of peStari(); track rand.stare) {
            <tr>
              <td>
                <span class="bulina" [style.background]="rand.culoare"></span>
                {{ rand.eticheta }}
              </td>
              <td>{{ rand.numar }}</td>
            </tr>
          }
        </tbody>
      </table>

      <h2>Pe sectoare</h2>
      <table>
        <thead>
          <tr><th>Sector</th><th>Puncte</th><th>Funcționale</th></tr>
        </thead>
        <tbody>
          @for (rand of peSectoare(); track rand.sector) {
            <tr>
              <td>Sectorul {{ rand.sector }}</td>
              <td>{{ rand.total }}</td>
              <td>{{ rand.functionale }}</td>
            </tr>
          } @empty {
            <tr><td colspan="3">Nu sunt date încărcate încă.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: `
    .pagina { padding: 1.5rem; max-width: 52rem; }
    h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
    h2 { font-size: 0.95rem; margin: 1.5rem 0 0.5rem; }
    .intro { color: var(--text-secundar); font-size: 0.9rem; }
    table { border-collapse: collapse; width: 100%; font-size: 0.9rem; }
    th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--linie); }
    th { color: var(--text-secundar); font-weight: 600; }
    .bulina { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 50%; margin-right: 0.4rem; }
  `,
})
export class CoverageDashboardComponent {
  private readonly puncte = inject(PuncteService);

  constructor() {
    this.puncte.porneste();
  }

  readonly peStari = computed(() =>
    ORDINE_STARI.map((stare) => ({
      stare,
      eticheta: STARI[stare].eticheta,
      culoare: STARI[stare].culoare,
      numar: this.puncte.puncte().filter((p) => p.stare === stare).length,
    })),
  );

  readonly peSectoare = computed(() => {
    const lista = this.puncte.puncte();
    const sectoare = [...new Set(lista.map((p) => p.sector))].sort();
    return sectoare.map((sector) => {
      const ale = lista.filter((p) => p.sector === sector);
      return {
        sector,
        total: ale.length,
        functionale: ale.filter((p) => p.stare === 'functional').length,
      };
    });
  });
}
