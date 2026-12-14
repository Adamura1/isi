/**
 * Componenta principala: harta Bucurestiului cu punctele de returnare SGR.
 *
 * Doua moduri de afisare a punctelor:
 *
 *  1. **GraphicsLayer din Firestore** (implicit). Functioneaza fara feature layer
 *     publicat si fara API key. Este si solutia recomandata de pagina M1 pentru
 *     conturile ArcGIS publice, care nu pot publica un Feature Service accesibil
 *     public pe baza de API key.
 *  2. **FeatureLayer din ArcGIS Online**, daca `punctePortalItemId` este completat
 *     in environment.ts. Atunci colorarea si filtrarea se fac server-side
 *     (`UniqueValueRenderer` + `definitionExpression`), conform sectiunii 4.1.
 *
 * Starea punctelor vine in ambele cazuri din Firestore, in timp real.
 */
import {
  Component,
  ElementRef,
  inject,
  viewChild,
  signal,
  effect,
  afterNextRender,
  DestroyRef,
} from '@angular/core';
import ArcGISMap from '@arcgis/core/Map.js';
import MapView from '@arcgis/core/views/MapView.js';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer.js';
import Graphic from '@arcgis/core/Graphic.js';
import Point from '@arcgis/core/geometry/Point.js';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol.js';
import Locate from '@arcgis/core/widgets/Locate.js';
import { PuncteService } from '../../core/puncte.service';
import { configureazaArcgis } from '../../core/arcgis';
import { definitie, ORDINE_STARI, STARI } from '../../core/status';
import type { Punct } from '../../core/models';

/** Centrul Bucurestiului (Piata Universitatii), WGS 84. */
const CENTRU_BUCURESTI: [number, number] = [26.1025, 44.4268];

@Component({
  selector: 'app-map-view',
  templateUrl: './map-view.html',
  styleUrl: './map-view.scss',
})
export class MapViewComponent {
  private readonly containerRef =
    viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly destroyRef = inject(DestroyRef);

  readonly puncte = inject(PuncteService);
  readonly punctSelectat = signal<Punct | null>(null);
  readonly starileVizibile = signal<Set<string>>(new Set(ORDINE_STARI));

  readonly legenda = ORDINE_STARI.map((s) => STARI[s]);

  private view: MapView | null = null;
  private stratPuncte: GraphicsLayer | null = null;

  constructor() {
    configureazaArcgis();
    this.puncte.porneste();

    // Harta se construieste doar in browser, dupa primul randare.
    afterNextRender(() => this.construiesteHarta());

    // Ori de cate ori se schimba punctele sau filtrele, redesenam stratul.
    effect(() => {
      const lista = this.puncte.puncte();
      const vizibile = this.starileVizibile();
      this.deseneazaPuncte(lista.filter((p) => vizibile.has(p.stare)));
    });

    this.destroyRef.onDestroy(() => {
      this.view?.destroy();
      this.view = null;
    });
  }

  private construiesteHarta(): void {
    this.stratPuncte = new GraphicsLayer({ title: 'Puncte de returnare SGR' });

    const map = new ArcGISMap({
      basemap: 'osm',
      layers: [this.stratPuncte],
    });

    this.view = new MapView({
      container: this.containerRef().nativeElement,
      map,
      center: CENTRU_BUCURESTI,
      zoom: 12,
      constraints: { minZoom: 10 },
      popup: { dockEnabled: false },
    });

    // F6 - geolocalizarea utilizatorului.
    //
    // TODO(M3): widgetul Locate este marcat deprecated din 4.32; inlocuitorul este
    // componenta web <arcgis-locate> din pachetul @arcgis/map-components. Migrarea
    // inseamna trecerea intregii harti de la API-ul programatic (new MapView(...)) la
    // componenta <arcgis-map>, deci o facem o singura data, cand nu mai adaugam widgeturi.
    // Pana atunci widgetul functioneaza; in consola apare doar un avertisment.
    this.view.ui.add(new Locate({ view: this.view }), 'top-left');

    this.view.on('click', async (ev) => {
      const rezultat = await this.view!.hitTest(ev);
      const lovit = rezultat.results.find((r) => r.type === 'graphic') as
        | { graphic: Graphic }
        | undefined;
      const id = lovit?.graphic?.attributes?.['id'] as string | undefined;
      this.punctSelectat.set(
        id ? (this.puncte.puncte().find((p) => p.id === id) ?? null) : null,
      );
    });

    this.deseneazaPuncte(this.puncte.puncte());
  }

  private deseneazaPuncte(lista: Punct[]): void {
    if (!this.stratPuncte) return;

    this.stratPuncte.removeAll();
    this.stratPuncte.addMany(
      lista.map((p) => {
        const def = definitie(p.stare);
        return new Graphic({
          geometry: new Point({ longitude: p.lon, latitude: p.lat }),
          symbol: new SimpleMarkerSymbol({
            style: def.forma,
            color: def.culoareArcgis,
            size: 11,
            outline: { color: [255, 255, 255, 230], width: 1.5 },
          }),
          attributes: { id: p.id, nume: p.nume_locatie, stare: p.stare },
        });
      }),
    );
  }

  comutaStare(stare: string): void {
    const set = new Set(this.starileVizibile());
    set.has(stare) ? set.delete(stare) : set.add(stare);
    this.starileVizibile.set(set);
  }

  esteVizibila(stare: string): boolean {
    return this.starileVizibile().has(stare);
  }
}
