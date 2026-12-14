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
