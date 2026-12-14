import { describe, expect, it } from 'vitest';
import { construiesteId, formularGol, normalizeaza, valideaza, type PunctFormular } from './punct-form';

const valid = (): PunctFormular => ({
  ...formularGol(),
  nume_locatie: ' Kaufland Colentina ',
  adresa: 'Șos. Colentina 6, Sector 2, București',
  sector: 2,
  lat: 44.4521,
  lon: 26.1398,
  materiale: ['sticla', 'PET'],
  program: ' L-D 08:00-22:00 ',
});

describe('valideaza', () => {
  it('accepta un formular complet', () => {
    expect(valideaza(valid())).toEqual([]);
  });

  it('formularul gol are erori pentru toate campurile obligatorii', () => {
    const erori = valideaza(formularGol());
    expect(erori.length).toBe(4); // nume, adresa, sector, coordonate (materialele sunt bifate implicit)
  });

  it('respinge coordonate in afara Bucurestiului', () => {
    expect(valideaza({ ...valid(), lat: 46.77, lon: 23.59 })).toContain(
      'Coordonatele sunt în afara Bucureștiului.',
    );
  });

  it('respinge sector in afara intervalului 1-6', () => {
    expect(valideaza({ ...valid(), sector: 7 }).length).toBe(1);
    expect(valideaza({ ...valid(), sector: 0 }).length).toBe(1);
    expect(valideaza({ ...valid(), sector: 2.5 }).length).toBe(1);
  });

  it('cere cel putin un material', () => {
    expect(valideaza({ ...valid(), materiale: [] })).toContain('Alege cel puțin un material.');
  });

  it('respinge nume si adresa prea lungi, sau doar din spatii', () => {
    expect(valideaza({ ...valid(), nume_locatie: '   ' }).length).toBe(1);
    expect(valideaza({ ...valid(), nume_locatie: 'x'.repeat(121) }).length).toBe(1);
    expect(valideaza({ ...valid(), adresa: 'x'.repeat(201) }).length).toBe(1);
  });
});

describe('normalizeaza', () => {
  it('taie spatiile si pastreaza materialele in ordinea canonica', () => {
    const n = normalizeaza(valid());
    expect(n.nume_locatie).toBe('Kaufland Colentina');
    expect(n.program).toBe('L-D 08:00-22:00');
    expect(n.materiale).toEqual(['PET', 'sticla']);
  });
});

describe('construiesteId', () => {
  it('scoate diacriticele si caracterele speciale', () => {
    expect(construiesteId('Mega Image Șoseaua', 'Str. Țării 5, Sector 1')).toBe(
      'mega-image-soseaua-str-tarii-5-sector-1',
    );
  });

  it('se potriveste cu ID-urile deja incarcate in Firestore', () => {
    expect(
      construiesteId('Carrefour Baneasa', 'Șoseaua București-Ploiești 44A, Sector 1, București'),
    ).toBe('carrefour-baneasa-soseaua-bucuresti-ploiesti-44a-sector-1-bucuresti');
  });

  it('trunchiaza la 80 de caractere', () => {
    expect(construiesteId('a'.repeat(100), 'b').length).toBe(80);
  });
});
