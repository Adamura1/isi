import { describe, expect, it } from 'vitest';
import { stareAfisata, type RaportPentruScor } from './scor';

const ACUM = Date.UTC(2026, 11, 14, 12, 0, 0);
const ORA = 3_600_000;
const PRAG = 0.4;

const raport = (
  stare: RaportPentruScor['stare'],
  oreInUrma = 0,
  laFataLocului = true,
  deLaAdmin = false,
): RaportPentruScor => ({
  stare,
  creatLaMs: ACUM - oreInUrma * ORA,
  laFataLocului,
  deLaAdmin,
});

describe('stareAfisata (starea de pe harta)', () => {
  it('fara rapoarte punctul ramane necunoscut', () => {
    const r = stareAfisata([], ACUM, PRAG);
    expect(r).toEqual({
      stare: 'necunoscut',
      scor: 0,
      stareProbabila: 'necunoscut',
      rapoarteValabile: 0,
      ultimulRaportMs: null,
    });
  });

  it('un raport de la distanta e sub prag: ramane necunoscut, dar stiem starea probabila', () => {
    const r = stareAfisata([raport('plin', 0, false)], ACUM, PRAG);
    expect(r.stare).toBe('necunoscut');
    expect(r.stareProbabila).toBe('plin');
    expect(r.rapoarteValabile).toBe(1);
  });

  it('doua rapoarte de la distanta trec de prag si schimba starea', () => {
    const r = stareAfisata([raport('plin', 0, false), raport('plin', 0.1, false)], ACUM, PRAG);
    expect(r.stare).toBe('plin');
    expect(r.scor).toBeGreaterThanOrEqual(PRAG);
  });

  it('un raport de la fata locului trece de prag', () => {
    const r = stareAfisata([raport('functional')], ACUM, PRAG);
    expect(r.stare).toBe('functional');
  });

  it('rapoartele contradictorii pot ramane sub prag', () => {
    const r = stareAfisata([raport('plin', 0, false), raport('functional', 0, false)], ACUM, PRAG);
    expect(r.stare).toBe('necunoscut');
  });

  it('administratorul trece imediat, cu scor 1, indiferent de ceilalti', () => {
    const multi = Array.from({ length: 10 }, () => raport('functional'));
    const r = stareAfisata([...multi, raport('defect', 0, false, true)], ACUM, PRAG);
    expect(r.stare).toBe('defect');
    expect(r.scor).toBe(1);
  });

  it('un raport expirat nu mai conteaza', () => {
    const r = stareAfisata([raport('plin', 7)], ACUM, PRAG);
    expect(r.stare).toBe('necunoscut');
    expect(r.rapoarteValabile).toBe(0);
  });

  it('starea revine la necunoscut cand scorul scade sub prag odata cu timpul', () => {
    expect(stareAfisata([raport('functional', 0.5)], ACUM, PRAG).stare).toBe('functional');
    expect(stareAfisata([raport('functional', 3)], ACUM, PRAG).stare).toBe('necunoscut');
  });

  it('retine momentul ultimului raport valabil', () => {
    const r = stareAfisata([raport('plin', 2), raport('plin', 0.5)], ACUM, PRAG);
    expect(r.ultimulRaportMs).toBe(ACUM - 0.5 * ORA);
  });
});
