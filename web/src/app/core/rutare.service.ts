/**
 * Ruta pe jos pana la un punct (F9).
 *
 * Folosim serviciul OSRM cu profil pedestru al FOSSGIS (routing.openstreetmap.de): nu cere
 * API key, spre deosebire de serviciile de rutare ArcGIS, pe care contul nostru public nu le
 * poate folosi. Daca serviciul nu raspunde, ruta se degradeaza la linie dreapta (planul B din
 * riscul R2: functionalitatea se degradeaza, nu dispare).
 */
import { Injectable } from '@angular/core';
import { distantaM, type Coordonate } from './geo';

export interface Ruta {
  distantaM: number;
  durataMin: number;
  /** Geometria traseului, ca lista de coordonate [lon, lat]. */
  traseu: [number, number][];
  /** `true` pentru linia dreapta de rezerva (serviciul de rutare nu a raspuns). */
  aproximativa: boolean;
}

const URL_RUTARE = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';
const VITEZA_MERS_M_PE_S = 1.25; // ~4,5 km/h

/** Traduce raspunsul OSRM; `null` daca nu contine un traseu utilizabil. */
export function parseazaRaspunsOsrm(json: unknown): Ruta | null {
  const j = json as {
    code?: string;
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  };
  const r = j?.routes?.[0];
  if (j?.code !== 'Ok' || !r?.geometry?.coordinates?.length) return null;
  return {
    distantaM: Math.round(r.distance),
    durataMin: Math.max(1, Math.round(r.duration / 60)),
    traseu: r.geometry.coordinates,
    aproximativa: false,
  };
}

/** Linie dreapta intre doua puncte, cu timp estimat la viteza medie de mers. */
export function liniaDreapta(de: Coordonate, spre: Coordonate): Ruta {
  const d = distantaM(de, spre);
  return {
    distantaM: Math.round(d),
    durataMin: Math.max(1, Math.round(d / VITEZA_MERS_M_PE_S / 60)),
    traseu: [
      [de.lon, de.lat],
      [spre.lon, spre.lat],
    ],
    aproximativa: true,
  };
}

@Injectable({ providedIn: 'root' })
export class RutareService {
  async calculeaza(de: Coordonate, spre: Coordonate, semnal?: AbortSignal): Promise<Ruta> {
    try {
      const url =
        `${URL_RUTARE}/${de.lon},${de.lat};${spre.lon},${spre.lat}` +
        '?overview=full&geometries=geojson';
      const raspuns = await fetch(url, { signal: semnal });
      if (raspuns.ok) {
        const ruta = parseazaRaspunsOsrm(await raspuns.json());
        if (ruta) {
          // Serviciul opreste traseul pe strada cea mai apropiata; il legam si de punctul real.
          const ultim = ruta.traseu[ruta.traseu.length - 1];
          if (distantaM({ lat: ultim[1], lon: ultim[0] }, spre) > 3) ruta.traseu.push([spre.lon, spre.lat]);
          return ruta;
        }
      }
    } catch (e) {
      if (semnal?.aborted) throw e;
    }
    return liniaDreapta(de, spre);
  }
}
