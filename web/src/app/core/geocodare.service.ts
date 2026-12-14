/**
 * Cautarea unei adrese (F7, T16).
 *
 * Cu `environment.arcgis.apiKey` completat se foloseste serviciul de geocodare ArcGIS
 * (`esri/rest/locator`), conform documentatiei. Fara cheie - cazul contului public, vezi
 * M1-setup.md - se foloseste Nominatim (OpenStreetMap), care nu cere cheie. In ambele
 * cazuri cautarea e limitata la Bucuresti.
 */
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { inBucuresti, LIMITE_BUCURESTI, type Coordonate } from './geo';

export interface RezultatGeocodare extends Coordonate {
  eticheta: string;
}

@Injectable({ providedIn: 'root' })
export class GeocodareService {
  /** `null` daca adresa nu a fost gasita in Bucuresti. */
  async cauta(adresa: string): Promise<RezultatGeocodare | null> {
    const q = adresa.trim();
    if (q.length < 3) return null;

    const rezultat = environment.arcgis.apiKey
      ? await this.cautaArcGis(q)
      : await this.cautaNominatim(q);

    return rezultat && inBucuresti(rezultat) ? rezultat : null;
  }

  /**
   * Strada si numarul cele mai apropiate de o coordonata (Nominatim), de ex. "Strada X 12";
   * `null` daca serviciul nu raspunde sau nu gaseste o strada.
   */
  async adresaDinCoordonate(c: Coordonate): Promise<string | null> {
    try {
      const url =
        'https://nominatim.openstreetmap.org/reverse?' +
        new URLSearchParams({
          lat: String(c.lat),
          lon: String(c.lon),
          format: 'jsonv2',
          zoom: '18',
          addressdetails: '1',
          'accept-language': 'ro',
        });
      const raspuns = await fetch(url);
      if (!raspuns.ok) return null;
      const a = ((await raspuns.json()) as { address?: Record<string, string> }).address ?? {};
      const strada = a['road'] ?? a['pedestrian'];
      return strada ? `${strada}${a['house_number'] ? ' ' + a['house_number'] : ''}` : null;
    } catch {
      return null;
    }
  }

  private async cautaArcGis(q: string): Promise<RezultatGeocodare | null> {
    const locator = await import('@arcgis/core/rest/locator.js');
    const candidati = await locator.addressToLocations(environment.arcgis.geocodeUrl, {
      address: { SingleLine: `${q}, București` },
      countryCode: 'ROU',
      maxLocations: 1,
      outFields: ['*'],
    });
    const c = candidati[0];
    const lat = c?.location?.latitude;
    const lon = c?.location?.longitude;
    if (lat == null || lon == null) return null;
    return { lat, lon, eticheta: c.address ?? q };
  }

  private async cautaNominatim(q: string): Promise<RezultatGeocodare | null> {
    const { vest, nord, est, sud } = LIMITE_BUCURESTI;
    const url =
      'https://nominatim.openstreetmap.org/search?' +
      new URLSearchParams({
        q: `${q}, București`,
        format: 'jsonv2',
        limit: '1',
        countrycodes: 'ro',
        viewbox: `${vest},${nord},${est},${sud}`,
        bounded: '1',
        'accept-language': 'ro',
      });
    const raspuns = await fetch(url);
    if (!raspuns.ok) throw new Error('Serviciul de căutare nu răspunde.');
    const rezultate = (await raspuns.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    const r = rezultate[0];
    return r
      ? { lat: Number(r.lat), lon: Number(r.lon), eticheta: r.display_name }
      : null;
  }
}
