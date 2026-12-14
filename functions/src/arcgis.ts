/**
 * Sincronizarea starii din Firestore in FeatureLayer-ul ArcGIS Online (T35).
 *
 * De ce aici si nu in browser: `applyEdits` cere o cheie cu drept de SCRIERE.
 * Daca ar sta in bundle-ul Angular, oricine ar putea edita stratul. Cheia se tine
 * in Secret Manager si se citeste doar din acest proces.
 *
 * Configurare (o singura data, din radacina proiectului):
 *   firebase functions:secrets:set ARCGIS_CLIENT_ID
 *   firebase functions:secrets:set ARCGIS_CLIENT_SECRET
 *   firebase functions:config  # sau variabile in .env pentru FEATURE_LAYER_URL
 */
import { logger } from 'firebase-functions/v2';
import type { Stare } from './models';

const TOKEN_URL = 'https://www.arcgis.com/sharing/rest/oauth2/token';

let tokenCache: { token: string; expiraLaMs: number } | null = null;

/**
 * Obtine un token de aplicatie prin `client_credentials`.
 * Tokenul se tine in memorie cat timp instanta functiei traieste.
 */
async function obtineToken(): Promise<string | null> {
  const clientId = process.env['ARCGIS_CLIENT_ID'];
  const clientSecret = process.env['ARCGIS_CLIENT_SECRET'];

  if (!clientId || !clientSecret) return null;

  if (tokenCache && Date.now() < tokenCache.expiraLaMs - 60_000) {
    return tokenCache.token;
  }

  const raspuns = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
      expiration: '1440',
      f: 'json',
    }),
  });

  const date = (await raspuns.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: unknown;
  };

  if (!date.access_token) {
    logger.error('ArcGIS: nu am putut obtine token', date.error);
    return null;
  }

  tokenCache = {
    token: date.access_token,
    expiraLaMs: Date.now() + (date.expires_in ?? 1440) * 1000,
  };
  return tokenCache.token;
}

/**
 * Copiaza starea consolidata a unui punct in FeatureLayer.
 *
 * Esecul NU propaga o exceptie: Firestore ramane sursa de adevar, iar harta
 * continua sa functioneze pe abonamentul realtime chiar daca ArcGIS e indisponibil.
 * Doar logam, ca sa se vada in `firebase functions:log`.
 */
export async function sincronizeazaStare(
  punctId: string,
  stare: Stare,
  scorIncredere: number,
): Promise<boolean> {
  const layerUrl = process.env['ARCGIS_FEATURE_LAYER_URL'];
  if (!layerUrl) {
    logger.debug('ArcGIS: ARCGIS_FEATURE_LAYER_URL nu e setat, sar peste sync');
    return false;
  }

  const token = await obtineToken();
  if (!token) return false;

  // Editarea se face dupa cheia logica `punct_id`, nu dupa OBJECTID: OBJECTID este
  // generat de ArcGIS si nu il cunoastem din Firestore.
  const actualizare = [
    {
      attributes: {
        punct_id: punctId,
        stare,
        scor_incredere: scorIncredere,
        actualizat_la: Date.now(),
      },
    },
  ];

  try {
    const raspuns = await fetch(`${layerUrl}/applyEdits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        updates: JSON.stringify(actualizare),
        useGlobalIds: 'false',
        rollbackOnFailure: 'true',
        token,
        f: 'json',
      }),
    });

    const date = (await raspuns.json()) as {
      updateResults?: { success: boolean; error?: unknown }[];
      error?: unknown;
    };

    if (date.error) {
      logger.error('ArcGIS applyEdits a esuat', date.error);
      return false;
    }

    const reusit = date.updateResults?.[0]?.success === true;
    if (!reusit) {
      logger.warn('ArcGIS applyEdits: niciun rand actualizat', {
        punctId,
        rezultat: date.updateResults,
      });
    }
    return reusit;
  } catch (e) {
    logger.error('ArcGIS applyEdits: eroare de retea', e);
    return false;
  }
}
