/** Calcule geografice simple, fara dependente de ArcGIS (testabile separat). */

export interface Coordonate {
  lat: number;
  lon: number;
}

const RAZA_PAMANTULUI_M = 6_371_000;

/** Distanta geodezica (haversine) in metri intre doua puncte WGS 84. */
export function distantaM(a: Coordonate, b: Coordonate): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAZA_PAMANTULUI_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Elementul cel mai apropiat de `c` dintr-o lista (sau `null` daca lista e goala). */
export function celMaiApropiat<T extends Coordonate>(c: Coordonate, lista: readonly T[]): T | null {
  let ales: T | null = null;
  let minim = Infinity;
  for (const x of lista) {
    const d = distantaM(c, x);
    if (d < minim) {
      minim = d;
      ales = x;
    }
  }
  return ales;
}

/** Pozitia curenta a dispozitivului, sau `null` daca e refuzata / indisponibila. */
export function pozitieCurenta(timeoutMs = 4000): Promise<Coordonate | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((rezolva) => {
    navigator.geolocation.getCurrentPosition(
      (p) => rezolva({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => rezolva(null),
      { timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/** Dreptunghiul aproximativ al Bucurestiului (aceleasi limite ca scriptul de import). */
export const LIMITE_BUCURESTI = { sud: 44.2, nord: 44.7, vest: 25.8, est: 26.4 } as const;

export function inBucuresti(c: Coordonate): boolean {
  return (
    c.lat >= LIMITE_BUCURESTI.sud &&
    c.lat <= LIMITE_BUCURESTI.nord &&
    c.lon >= LIMITE_BUCURESTI.vest &&
    c.lon <= LIMITE_BUCURESTI.est
  );
}
