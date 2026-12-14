/**
 * COPIE a `functions/src/scor.ts` (pachete npm separate, ca la `models.ts`): daca modificati
 * algoritmul, modificati-l in ambele locuri. Browserul il foloseste ca sa arate starea
 * punctelor chiar si cand Cloud Functions nu sunt publicate; cu functiile publicate,
 * serverul ajunge la acelasi rezultat.
 *
 * Algoritmul propriu de agregare a rapoartelor contradictorii (F14).
 *
 * Este una dintre componentele care sustin "elementul distinctiv" din barem si
 * singura bucata de logica din proiect care merita teste unitare dedicate.
 *
 * Functiile de aici sunt PURE: nu ating Firestore, nu citesc ceasul sistemului
 * (momentul de referinta se da ca parametru). Asa pot fi testate determinist.
 *
 * Greutatea unui raport = prospetime x proximitate. Deliberat simplu: doua
 * semnale usor de explicat si de testat, nu un model complicat.
 *
 * Exceptie: raportul unui administrator are greutate nelimitata. Cel mai recent raport de
 * administrator, inca valabil, decide singur starea (scor 1), deci harta se actualizeaza
 * imediat si nu poate fi contrazisa de raportele utilizatorilor obisnuiti.
 */
import type { Stare, StareRaportata } from './models';

/** Un raport, redus la ce conteaza pentru calcul. */
export interface RaportPentruScor {
  stare: StareRaportata;
  /** Momentul crearii, in milisecunde. */
  creatLaMs: number;
  /** Raportorul era langa punct cand a trimis raportul? */
  laFataLocului: boolean;
  /**
   * Raportorul este administrator. Valoarea o pune serverul (Cloud Function-ul), dupa ce
   * citeste rolul din Firebase Auth; clientul nu poate trimite acest camp (reguli Firestore).
   */
  deLaAdmin?: boolean;
}

export interface ParametriScor {
  /** Dupa cate ore un raport isi pierde jumatate din greutate. */
  injumatatireOre: number;
  /** Cate ore este valabil un raport (dupa, nu mai conteaza deloc). */
  valabilitateOre: number;
  /** Greutatea unui raport trimis de la distanta, fata de unul la fata locului. */
  ponderDistanta: number;
  /**
   * Constanta de temperare. Cu cat e mai mare, cu atat e nevoie de mai multe
   * rapoarte ca scorul sa se apropie de 1. Cu valoarea 1, un singur raport
   * proaspat, de la fata locului, da ~0.5.
   */
  temperare: number;
}

export const PARAMETRI_IMPLICITI: ParametriScor = {
  injumatatireOre: 2,
  valabilitateOre: 6,
  ponderDistanta: 0.5,
  temperare: 1,
};

export interface RezultatScor {
  stare: Stare;
  /** Intre 0 si 1. */
  scor: number;
}

/**
 * Greutatea unui singur raport = prospetime x proximitate.
 * Returneaza 0 daca raportul a expirat sau vine din viitor (ceas gresit).
 */
export function greutate(
  raport: RaportPentruScor,
  acumMs: number,
  p: ParametriScor = PARAMETRI_IMPLICITI,
): number {
  const varstaOre = (acumMs - raport.creatLaMs) / 3_600_000;
  if (varstaOre < 0 || varstaOre >= p.valabilitateOre) return 0;

  // Prospetime: injumatatire exponentiala. Un raport de acum 2 ore cantareste
  // jumatate fata de unul de acum 5 minute.
  const prospetime = Math.pow(0.5, varstaOre / p.injumatatireOre);

  // Proximitate: "am vazut acum" conteaza mai mult decat "am auzit ca".
  const proximitate = raport.laFataLocului ? 1 : p.ponderDistanta;

  return prospetime * proximitate;
}

/**
 * Determina starea dominanta si scorul de incredere dintr-o multime de rapoarte,
 * care se pot contrazice.
 *
 * Fara rapoarte valabile, starea este `necunoscut` si scorul 0 - exact cazul in
 * care harta coloreaza punctul cu gri.
 */
export function calculeazaStare(
  rapoarte: readonly RaportPentruScor[],
  acumMs: number,
  p: ParametriScor = PARAMETRI_IMPLICITI,
): RezultatScor {
  // Raportul administratorului suprascrie calculul: ultimul raport de admin inca valabil.
  const deAdmin = rapoarte
    .filter((r) => r.deLaAdmin && greutate(r, acumMs, p) > 0)
    .sort((a, b) => b.creatLaMs - a.creatLaMs)[0];
  if (deAdmin) return { stare: deAdmin.stare, scor: 1 };

  const greutatiPeStare = new Map<StareRaportata, number>();
  let total = 0;

  for (const r of rapoarte) {
    const g = greutate(r, acumMs, p);
    if (g <= 0) continue;
    greutatiPeStare.set(r.stare, (greutatiPeStare.get(r.stare) ?? 0) + g);
    total += g;
  }

  if (total === 0) return { stare: 'necunoscut', scor: 0 };

  let stareDominanta: StareRaportata = 'functional';
  let maxim = -1;
  for (const [stare, g] of greutatiPeStare) {
    if (g > maxim) {
      maxim = g;
      stareDominanta = stare;
    }
  }

  // Consensul spune CAT de mult sunt de acord rapoartele intre ele (0.5 - 1).
  // Temperarea spune CAT de multe dovezi avem, ca un singur raport sa nu poata
  // declara un punct "sigur functional".
  const consens = maxim / total;
  const dovezi = total / (total + p.temperare);

  return {
    stare: stareDominanta,
    scor: Math.round(consens * dovezi * 100) / 100,
  };
}

export interface StareAfisata {
  /** Starea desenata pe harta: `necunoscut` pana cand scorul trece de prag. */
  stare: Stare;
  scor: number;
  /** Starea rezultata din rapoarte, chiar daca scorul e inca sub prag. */
  stareProbabila: Stare;
  /** Cate rapoarte valabile exista. */
  rapoarteValabile: number;
  /** Momentul ultimului raport valabil, in milisecunde (null daca nu exista). */
  ultimulRaportMs: number | null;
}

/**
 * Starea care se arata pe harta: cea calculata din rapoarte, dar numai dupa ce scorul de
 * incredere atinge `prag`. Un raport de administrator are scor 1, deci trece imediat.
 */
export function stareAfisata(
  rapoarte: readonly RaportPentruScor[],
  acumMs: number,
  prag: number,
  p: ParametriScor = PARAMETRI_IMPLICITI,
): StareAfisata {
  const valabile = rapoarte.filter((r) => greutate(r, acumMs, p) > 0);
  const r = calculeazaStare(rapoarte, acumMs, p);
  const trece = r.stare !== 'necunoscut' && r.scor >= prag;
  return {
    stare: trece ? r.stare : 'necunoscut',
    scor: trece ? r.scor : 0,
    stareProbabila: r.stare,
    rapoarteValabile: valabile.length,
    ultimulRaportMs: valabile.length ? Math.max(...valabile.map((r) => r.creatLaMs)) : null,
  };
}
