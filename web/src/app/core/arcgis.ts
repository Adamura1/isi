/**
 * Configurarea globala a ArcGIS Maps SDK for JavaScript.
 *
 * Se apeleaza o singura data, cat mai devreme (din `app.config.ts`), pentru ca
 * `apiKey` trebuie sa fie setat INAINTE de prima cerere catre un serviciu securizat.
 */
import esriConfig from '@arcgis/core/config.js';
import { environment } from '../../environments/environment';

let configurat = false;

export function configureazaArcgis(): void {
  if (configurat) return;
  configurat = true;

  // Asset-urile (iconite, traduceri, teme) sunt servite din pachetul npm instalat
  // local. Vezi `angular.json` -> assets, unde folderul este copiat in build.
  esriConfig.assetsPath = '/assets/arcgis';

  if (environment.arcgis.apiKey) {
    esriConfig.apiKey = environment.arcgis.apiKey;
  }
}

/** `true` daca feature layer-ul cu puncte a fost publicat si configurat. */
export function featureLayerConfigurat(): boolean {
  return !!environment.arcgis.punctePortalItemId;
}
