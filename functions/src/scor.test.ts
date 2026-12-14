/**
 * Teste pentru algoritmul de scor de incredere (T21).
 * Rulare: `npm test` in folderul `functions`.
 */
import { describe, it, expect } from 'vitest';
import {
  calculeazaStare,
  greutate,
  PARAMETRI_IMPLICITI,
  type RaportPentruScor,
} from './scor';

const ACUM = Date.UTC(2026, 11, 7, 12, 0, 0);
const ORA = 3_600_000;

function raport(
  stare: RaportPentruScor['stare'],
  cuCateOreInUrma: number,
  laFataLocului = true,
): RaportPentruScor {
  return { stare, creatLaMs: ACUM - cuCateOreInUrma * ORA, laFataLocului };
}

describe('greutate', () => {
  it('scade la jumatate dupa intervalul de injumatatire', () => {
    const proaspat = greutate(raport('plin', 0), ACUM);
    const vechi = greutate(raport('plin', PARAMETRI_IMPLICITI.injumatatireOre), ACUM);
    expect(vechi).toBeCloseTo(proaspat / 2, 5);
  });

  it('este zero pentru un raport expirat', () => {
    expect(greutate(raport('plin', 6), ACUM)).toBe(0);
    expect(greutate(raport('plin', 99), ACUM)).toBe(0);
  });

  it('este zero pentru un raport din viitor (ceas gresit)', () => {
    expect(greutate(raport('plin', -1), ACUM)).toBe(0);
  });

  it('penalizeaza raportul trimis de la distanta', () => {
    const laFata = greutate(raport('plin', 0, true), ACUM);
    const deLaDistanta = greutate(raport('plin', 0, false), ACUM);
    expect(deLaDistanta).toBeCloseTo(laFata * PARAMETRI_IMPLICITI.ponderDistanta, 5);
  });
});

describe('calculeazaStare', () => {
  it('intoarce "necunoscut" fara rapoarte', () => {
    expect(calculeazaStare([], ACUM)).toEqual({ stare: 'necunoscut', scor: 0 });
  });

  it('intoarce "necunoscut" cand toate rapoartele au expirat', () => {
    const rezultat = calculeazaStare(
      [raport('functional', 7), raport('functional', 10)],
      ACUM,
    );
    expect(rezultat.stare).toBe('necunoscut');
    expect(rezultat.scor).toBe(0);
  });

  it('un singur raport nu declara punctul sigur functional', () => {
    const rezultat = calculeazaStare([raport('functional', 0)], ACUM);
    expect(rezultat.stare).toBe('functional');
    expect(rezultat.scor).toBeLessThan(0.6);
  });

  it('mai multe rapoarte concordante cresc scorul', () => {
    const unul = calculeazaStare([raport('plin', 0)], ACUM).scor;
    const trei = calculeazaStare(
      [raport('plin', 0), raport('plin', 0.1), raport('plin', 0.2)],
      ACUM,
    ).scor;
    expect(trei).toBeGreaterThan(unul);
    expect(trei).toBeLessThanOrEqual(1);
  });

  it('rapoartele contradictorii scad scorul', () => {
    const concordante = calculeazaStare([raport('plin', 0), raport('plin', 0)], ACUM);
    const contradictorii = calculeazaStare(
      [raport('plin', 0), raport('functional', 0)],
      ACUM,
    );
    expect(contradictorii.scor).toBeLessThan(concordante.scor);
  });

  it('raportul mai proaspat castiga in fata unuia vechi, contradictoriu', () => {
    const rezultat = calculeazaStare([raport('plin', 5), raport('functional', 0)], ACUM);
    expect(rezultat.stare).toBe('functional');
  });

  it('un raport la fata locului bate doua mai vechi, de la distanta', () => {
    const rezultat = calculeazaStare(
      [
        raport('functional', 0, true),
        raport('plin', 4, false),
        raport('plin', 4.5, false),
      ],
      ACUM,
    );
    expect(rezultat.stare).toBe('functional');
  });

  it('scorul ramane in intervalul 0-1 oricat de multe rapoarte ar fi', () => {
    const multe = Array.from({ length: 200 }, () => raport('coada', 0));
    const rezultat = calculeazaStare(multe, ACUM);
    expect(rezultat.scor).toBeGreaterThan(0.9);
    expect(rezultat.scor).toBeLessThanOrEqual(1);
  });
});

describe('raportul administratorului (suprascrie calculul)', () => {
  const admin = (
    stare: RaportPentruScor['stare'],
    cuCateOreInUrma = 0,
  ): RaportPentruScor => ({ ...raport(stare, cuCateOreInUrma), deLaAdmin: true });

  it('un singur raport de admin decide starea, cu scor 1', () => {
    expect(calculeazaStare([admin('defect')], ACUM)).toEqual({ stare: 'defect', scor: 1 });
  });

  it('bate orice numar de rapoarte contrare ale utilizatorilor', () => {
    const multi = Array.from({ length: 50 }, () => raport('functional', 0));
    expect(calculeazaStare([...multi, admin('plin')], ACUM)).toEqual({ stare: 'plin', scor: 1 });
  });

  it('un raport mai nou al utilizatorilor nu il schimba', () => {
    const r = [admin('defect', 3), raport('functional', 0), raport('functional', 0.1)];
    expect(calculeazaStare(r, ACUM).stare).toBe('defect');
  });

  it('intre doua rapoarte de admin il alege pe cel mai recent', () => {
    const r = [admin('defect', 4), admin('functional', 1)];
    expect(calculeazaStare(r, ACUM)).toEqual({ stare: 'functional', scor: 1 });
  });

  it('expira dupa fereastra de valabilitate, ca orice raport', () => {
    const r = [admin('defect', PARAMETRI_IMPLICITI.valabilitateOre), raport('functional', 0)];
    expect(calculeazaStare(r, ACUM).stare).toBe('functional');
  });

  it('un raport de admin din viitor (ceas gresit) este ignorat', () => {
    expect(calculeazaStare([admin('defect', -2)], ACUM)).toEqual({ stare: 'necunoscut', scor: 0 });
  });

  it('fara admin, comportamentul ramane neschimbat', () => {
    const r = calculeazaStare([raport('functional', 0)], ACUM);
    expect(r.stare).toBe('functional');
    expect(r.scor).toBeLessThan(1);
  });
});
