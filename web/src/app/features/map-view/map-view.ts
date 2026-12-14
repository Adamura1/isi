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
  computed,
  effect,
  afterNextRender,
  DestroyRef,
} from '@angular/core';
import ArcGISMap from '@arcgis/core/Map.js';
import MapView from '@arcgis/core/views/MapView.js';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer.js';
import Graphic from '@arcgis/core/Graphic.js';
import Point from '@arcgis/core/geometry/Point.js';
import Polyline from '@arcgis/core/geometry/Polyline.js';
import SimpleLineSymbol from '@arcgis/core/symbols/SimpleLineSymbol.js';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol.js';
import Locate from '@arcgis/core/widgets/Locate.js';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PuncteService } from '../../core/puncte.service';
import { AuthService } from '../../core/auth.service';
import { GeocodareService } from '../../core/geocodare.service';
import { pozitieCurenta, type Coordonate } from '../../core/geo';
import { RutareService, type Ruta } from '../../core/rutare.service';
import { LUNGIME_MAXIMA_OBSERVATIE, RaportService } from '../../core/raport.service';
import { configureazaArcgis } from '../../core/arcgis';
import { environment } from '../../../environments/environment';
import { definitie, ORDINE_STARI, STARI, STARI_RAPORTABILE } from '../../core/status';
import type { Punct, StareRaportata } from '../../core/models';

/** Centrul Bucurestiului (Piata Universitatii), WGS 84. */
const CENTRU_BUCURESTI: [number, number] = [26.1025, 44.4268];

@Component({
  selector: 'app-map-view',
  imports: [FormsModule, RouterLink],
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
  readonly stariRaportabile = STARI_RAPORTABILE.map((s) => STARI[s]);
  readonly lungimeMaxObservatie = LUNGIME_MAXIMA_OBSERVATIE;

  readonly auth = inject(AuthService);
  private readonly raport = inject(RaportService);
  private readonly geocodare = inject(GeocodareService);

  // --- F7: cautarea unei adrese ---
  adresaCautata = '';
  readonly seCauta = signal(false);
  readonly mesajCautare = signal<string | null>(null);

  // --- F9: ruta pe jos catre punctul selectat ---
  readonly ruta = signal<Ruta | null>(null);
  readonly seCalculeazaRuta = signal(false);
  readonly mesajRuta = signal<string | null>(null);
  /** De unde porneste ruta: locatia utilizatorului sau ultima adresa cautata. */
  readonly origineRuta = signal<{ eticheta: string } | null>(null);
  private origine: (Coordonate & { eticheta: string }) | null = null;
  private pozitieUtilizator: { coord: Coordonate; la: number } | null = null;
  private localizareRefuzata = false;
  private cerereRuta = 0;
  private controlRuta: AbortController | null = null;
  private readonly rutare = inject(RutareService);

  // --- F11: raportarea starii ---
  readonly stareAleasa = signal<StareRaportata | null>(null);
  observatie = '';
  readonly seTrimiteRaport = signal(false);
  readonly mesajRaport = signal<{ tip: 'ok' | 'eroare'; text: string } | null>(null);

  private view: MapView | null = null;
  private stratPuncte: GraphicsLayer | null = null;
  private stratCautare: GraphicsLayer | null = null;
  private stratRuta: GraphicsLayer | null = null;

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
    this.stratCautare = new GraphicsLayer({ title: 'Adresa cautata' });
    this.stratRuta = new GraphicsLayer({ title: 'Ruta pe jos' });

    const map = new ArcGISMap({
      basemap: 'osm',
      layers: [this.stratRuta, this.stratPuncte, this.stratCautare],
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
      const rezultat = await this.view!.hitTest(ev, { include: [this.stratPuncte!] });
      const lovit = rezultat.results.find((r) => r.type === 'graphic') as
        | { graphic: Graphic }
        | undefined;
      const id = lovit?.graphic?.attributes?.['id'] as string | undefined;
      this.selecteaza(id ? (this.puncte.puncte().find((p) => p.id === id) ?? null) : null);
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

  /** Selecteaza un punct si reseteaza formularul de raportare. */
  private selecteaza(punct: Punct | null): void {
    this.punctSelectat.set(punct);
    this.stareAleasa.set(null);
    this.observatie = '';
    this.mesajRaport.set(null);
    // Selectarea unui punct creeaza automat ruta pe jos pana la el.
    if (punct) void this.calculeazaRuta(punct);
    else this.stergeRuta();
  }

  /**
   * Originea rutei: adresa cautata explicit, daca exista; altfel locatia utilizatorului
   * (cu cache de 60 s). Daca localizarea e refuzata, nu o mai cerem la fiecare selectie.
   */
  private async stabilesteOrigine(reincearca: boolean): Promise<(Coordonate & { eticheta: string }) | null> {
    if (this.origine) return this.origine;
    const cache = this.pozitieUtilizator;
    if (cache && Date.now() - cache.la < 60_000) return { ...cache.coord, eticheta: 'locația ta' };

    if (!this.localizareRefuzata || reincearca) {
      const poz = await pozitieCurenta(4000);
      if (poz) {
        this.localizareRefuzata = false;
        this.pozitieUtilizator = { coord: poz, la: Date.now() };
        return { ...poz, eticheta: 'locația ta' };
      }
      this.localizareRefuzata = true;
    }
    return null;
  }

  /** Butonul „Din locația mea”: renunta la adresa cautata si cere din nou localizarea. */
  dinLocatiaMea(): void {
    const punct = this.punctCurent();
    this.origine = null;
    this.pozitieUtilizator = null;
    this.localizareRefuzata = false;
    if (punct) void this.calculeazaRuta(punct, true);
  }

  async calculeazaRuta(punct: Punct, reincearcaLocalizarea = false): Promise<void> {
    const nr = ++this.cerereRuta;
    this.controlRuta?.abort();
    this.controlRuta = new AbortController();
    const semnal = this.controlRuta.signal;

    this.seCalculeazaRuta.set(true);
    this.mesajRuta.set(null);
    try {
      const de = await this.stabilesteOrigine(reincearcaLocalizarea);
      if (nr !== this.cerereRuta) return;
      if (!de) {
        this.stratRuta?.removeAll();
        this.ruta.set(null);
        this.origineRuta.set(null);
        this.mesajRuta.set(
          'Ca să calculez ruta, permite localizarea sau caută o adresă de plecare în panoul din stânga.',
        );
        return;
      }
      const ruta = await this.rutare.calculeaza(de, { lat: punct.lat, lon: punct.lon }, semnal);
      if (nr !== this.cerereRuta) return;
      this.ruta.set(ruta);
      this.origineRuta.set({ eticheta: de.eticheta });
      this.mesajRuta.set(
        ruta.aproximativa
          ? 'Serviciul de rutare nu a răspuns: afișez linia dreaptă, cu timp estimat.'
          : null,
      );
      await this.deseneazaRuta(ruta, de);
    } catch {
      // cerere anulata de o selectie mai noua - nimic de afisat
    } finally {
      if (nr === this.cerereRuta) this.seCalculeazaRuta.set(false);
    }
  }

  stergeRuta(): void {
    this.cerereRuta++;
    this.controlRuta?.abort();
    this.stratRuta?.removeAll();
    this.ruta.set(null);
    this.origineRuta.set(null);
    this.mesajRuta.set(null);
    this.seCalculeazaRuta.set(false);
  }

  private async deseneazaRuta(ruta: Ruta, de: Coordonate): Promise<void> {
    if (!this.stratRuta || !this.view) return;
    this.stratRuta.removeAll();

    const linie = new Polyline({ paths: [ruta.traseu], spatialReference: { wkid: 4326 } });
    this.stratRuta.addMany([
      new Graphic({
        geometry: linie,
        symbol: new SimpleLineSymbol({
          color: [25, 118, 210, 230],
          width: 5,
          style: ruta.aproximativa ? 'dash' : 'solid',
        }),
      }),
      new Graphic({
        geometry: new Point({ longitude: de.lon, latitude: de.lat }),
        symbol: new SimpleMarkerSymbol({
          style: 'circle',
          color: [25, 118, 210, 255],
          size: 12,
          outline: { color: [255, 255, 255, 255], width: 2.5 },
        }),
      }),
    ]);

    // Marja in jurul traseului, ca punctul de plecare si cel de sosire sa nu fie taiate.
    const extent = linie.extent?.clone().expand(1.6);
    await this.view
      .goTo(extent ?? this.stratRuta.graphics.toArray(), { duration: 600 })
      .catch(() => undefined);
  }

  /** "2,7 km" sau "350 m". */
  formateazaDistanta(m: number): string {
    return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`;
  }

  /** Punctul ramane selectat chiar daca starea lui se schimba in timp real. */
  readonly punctCurent = computed(() => {
    const ales = this.punctSelectat();
    return ales ? (this.puncte.puncte().find((p) => p.id === ales.id) ?? ales) : null;
  });

  /** Cum s-a ajuns la starea punctului selectat (rapoarte valabile, prag). */
  readonly detaliiStare = computed(() => {
    const p = this.punctCurent();
    return p ? this.puncte.detalii(p.id) : null;
  });
  readonly pragAfisare = environment.reguli.scorMinimAfisare;

  alegeStare(stare: StareRaportata): void {
    this.stareAleasa.set(stare);
    this.mesajRaport.set(null);
  }

  async trimiteRaport(): Promise<void> {
    const punct = this.punctCurent();
    const stare = this.stareAleasa();
    if (!punct || !stare) return;

    this.seTrimiteRaport.set(true);
    this.mesajRaport.set(null);
    try {
      const { laFataLocului } = await this.raport.trimite(punct, stare, this.observatie);
      this.mesajRaport.set({
        tip: 'ok',
        text: this.auth.esteAdmin()
          ? 'Raport de administrator trimis. Starea se actualizează imediat.'
          : laFataLocului
          ? 'Raport trimis. Mulțumim!'
          : 'Raport trimis. Fiind departe de punct sau fără localizare, are pondere mai mică.',
      });
      this.stareAleasa.set(null);
      this.observatie = '';
    } catch (e) {
      this.mesajRaport.set({
        tip: 'eroare',
        text:
          e instanceof Error && e.message
            ? e.message
            : 'Raportul nu a putut fi trimis. Încearcă din nou.',
      });
    } finally {
      this.seTrimiteRaport.set(false);
    }
  }

  async cautaAdresa(): Promise<void> {
    if (!this.view || !this.stratCautare) return;
    this.seCauta.set(true);
    this.mesajCautare.set(null);
    try {
      const gasit = await this.geocodare.cauta(this.adresaCautata);
      this.stratCautare.removeAll();
      if (!gasit) {
        this.mesajCautare.set('Adresa nu a fost găsită în București. Încearcă altă formulare.');
        return;
      }
      this.stratCautare.add(
        new Graphic({
          geometry: new Point({ longitude: gasit.lon, latitude: gasit.lat }),
          symbol: new SimpleMarkerSymbol({
            style: 'cross',
            color: [25, 118, 210, 255],
            size: 16,
            outline: { color: [25, 118, 210, 255], width: 3 },
          }),
        }),
      );
      this.mesajCautare.set(gasit.eticheta);
      this.origine = { lat: gasit.lat, lon: gasit.lon, eticheta: 'adresa căutată' };
      const selectat = this.punctCurent();
      if (selectat) {
        // Daca un punct e deja selectat, ruta se recalculeaza din adresa gasita.
        await this.calculeazaRuta(selectat);
      } else {
        await this.view.goTo({ center: [gasit.lon, gasit.lat], zoom: 16 });
      }
    } catch {
      this.mesajCautare.set('Căutarea nu a reușit acum. Încearcă din nou.');
    } finally {
      this.seCauta.set(false);
    }
  }

  readonly definitie = definitie;

  /** Varianta pentru milisecunde (momentul ultimului raport). */
  acumMs(ms: number | null): string {
    return this.acum(ms === null ? null : new Date(ms));
  }

  /** "acum 12 min" - pentru campul `actualizat_la`. */
  acum(data: Date | null): string {
    if (!data) return 'niciun raport încă';
    const min = Math.max(0, Math.round((Date.now() - data.getTime()) / 60_000));
    if (min < 1) return 'acum câteva secunde';
    if (min < 60) return `acum ${min} min`;
    const ore = Math.round(min / 60);
    return ore < 24 ? `acum ${ore} h` : data.toLocaleDateString('ro-RO');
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
