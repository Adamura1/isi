import { describe, expect, it } from 'vitest';
import { distantaM, inBucuresti } from './geo';
import { mesajEroareAuth } from './erori-auth';

describe('geo', () => {
  it('distanta dintre Piata Universitatii si Piata Victoriei e ~2 km', () => {
    const d = distantaM(
      { lat: 44.4355, lon: 26.1025 },
      { lat: 44.4527, lon: 26.0858 },
    );
    expect(d).toBeGreaterThan(1900);
    expect(d).toBeLessThan(2400);
  });

  it('distanta unui punct fata de el insusi e 0', () => {
    expect(distantaM({ lat: 44.43, lon: 26.1 }, { lat: 44.43, lon: 26.1 })).toBe(0);
  });

  it('300 m in latitudine sunt ~300 m', () => {
    const d = distantaM({ lat: 44.4, lon: 26.1 }, { lat: 44.4 + 300 / 111_195, lon: 26.1 });
    expect(Math.abs(d - 300)).toBeLessThan(2);
  });

  it('recunoaste Bucurestiul si respinge Clujul', () => {
    expect(inBucuresti({ lat: 44.4268, lon: 26.1025 })).toBe(true);
    expect(inBucuresti({ lat: 46.77, lon: 23.59 })).toBe(false);
  });
});

describe('mesajEroareAuth', () => {
  it('traduce codurile cunoscute', () => {
    expect(mesajEroareAuth({ code: 'auth/invalid-credential' })).toBe('Email sau parolă incorecte.');
    expect(mesajEroareAuth({ code: 'auth/email-already-in-use' })).toContain('Există deja');
  });

  it('nu expune mesajul brut pentru erori necunoscute', () => {
    expect(mesajEroareAuth(new Error('INTERNAL ASSERTION FAILED'))).not.toContain('INTERNAL');
    expect(mesajEroareAuth(null)).toContain('Autentificarea a eșuat');
  });
});

import { liniaDreapta, parseazaRaspunsOsrm } from './rutare.service';

describe('rutare', () => {
  const raspuns = {
    code: 'Ok',
    routes: [
      { distance: 2740.6, duration: 2202.8, geometry: { coordinates: [[26.1, 44.43], [26.09, 44.44]] } },
    ],
  };

  it('traduce un raspuns OSRM valid', () => {
    const r = parseazaRaspunsOsrm(raspuns);
    expect(r).toEqual({
      distantaM: 2741,
      durataMin: 37,
      traseu: [[26.1, 44.43], [26.09, 44.44]],
      aproximativa: false,
    });
  });

  it('respinge raspunsuri fara traseu', () => {
    expect(parseazaRaspunsOsrm(null)).toBeNull();
    expect(parseazaRaspunsOsrm({ code: 'NoRoute', routes: [] })).toBeNull();
    expect(parseazaRaspunsOsrm({ code: 'Ok', routes: [] })).toBeNull();
  });

  it('linia dreapta de rezerva e marcata aproximativa si are timp rezonabil', () => {
    const r = liniaDreapta({ lat: 44.4, lon: 26.1 }, { lat: 44.4 + 1000 / 111_195, lon: 26.1 });
    expect(r.aproximativa).toBe(true);
    expect(r.distantaM).toBeGreaterThan(995);
    expect(r.distantaM).toBeLessThan(1005);
    expect(r.durataMin).toBe(13); // 1000 m la ~4,5 km/h
    expect(r.traseu.length).toBe(2);
  });
});

import { celMaiApropiat } from './geo';

describe('celMaiApropiat', () => {
  const lista = [
    { id: 'a', lat: 44.43, lon: 26.1 },
    { id: 'b', lat: 44.5, lon: 26.2 },
    { id: 'c', lat: 44.44, lon: 26.09 },
  ];

  it('alege elementul cel mai apropiat', () => {
    expect(celMaiApropiat({ lat: 44.4305, lon: 26.1005 }, lista)?.id).toBe('a');
    expect(celMaiApropiat({ lat: 44.499, lon: 26.199 }, lista)?.id).toBe('b');
  });

  it('intoarce null pentru o lista goala', () => {
    expect(celMaiApropiat({ lat: 44.4, lon: 26.1 }, [])).toBeNull();
  });
});
