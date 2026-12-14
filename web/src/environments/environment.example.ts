/**
 * Sablon de configurare. Copiati acest fisier in `environment.ts` si completati valorile.
 *
 *   copy src\environments\environment.example.ts src\environments\environment.ts
 *
 * `environment.ts` NU se commiteaza (vezi .gitignore) - contine chei.
 *
 * ATENTIE: tot ce se afla aici ajunge in bundle-ul livrat browserului. Puneti aici doar
 * chei cu drept de CITIRE. Cheia ArcGIS cu drept de scriere sta in Cloud Functions
 * (Secret Manager), niciodata aici.
 */
export const environment = {
  production: false,

  /** Firebase - din consola: Project settings > General > Your apps > Web app > SDK setup */
  firebase: {
    apiKey: 'AIza...',
    authDomain: 'returmap.firebaseapp.com',
    projectId: 'returmap',
    storageBucket: 'returmap.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:0000000000000000000000',
  },

  /** Emulatoarele Firebase pentru dezvoltare locala (`firebase emulators:start`). */
  useEmulators: false,

  arcgis: {
    /**
     * API key cu scope DOAR de citire (Location services: Basemaps, Geocoding,
     * Routing + acces la item-ul feature layer-ului).
     * Daca ramane gol, harta foloseste basemap-ul OpenStreetMap, care nu cere cheie.
     */
    apiKey: '',

    /** ID-ul item-ului ArcGIS Online pentru feature layer-ul `puncte_sgr`. */
    punctePortalItemId: '',

    /** ID-ul item-ului pentru limitele administrative ale sectoarelor. */
    sectoarePortalItemId: '',

    /** Servicii de analiza (valorile implicite ArcGIS Online). */
    geocodeUrl:
      'https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer',
    closestFacilityUrl:
      'https://route-api.arcgis.com/arcgis/rest/services/World/ClosestFacility/NAServer/ClosestFacility_World',
    serviceAreaUrl:
      'https://route-api.arcgis.com/arcgis/rest/services/World/ServiceAreas/NAServer/ServiceArea_World',
  },

  /** Parametrii de business - vezi sectiunea 9 din documentatie (Presupuneri). */
  reguli: {
    /** Raza in metri sub care un raport e considerat "la fata locului" (presupunerea 6). */
    razaLaFataLoculuiM: 300,
    /** Cate ore este valabil un raport (presupunerea 7). */
    valabilitateRaportOre: 6,
    /** Raza maxima de cautare a unui automat functional (UC5). */
    razaCautareM: 3000,
    /** Scorul minim de incredere pentru a considera un punct "sigur functional". */
    scorMinimIncredere: 0.5,
    /**
     * Pragul de scor de la care starea calculata din rapoarte apare pe harta. Un raport de la
     * fata locului da ~0.5 la inceput si ramane peste 0.4 aproximativ o ora; doua rapoarte de la
     * distanta trec si ele de prag. Raportul unui administrator are scor 1, deci trece imediat.
     */
    scorMinimAfisare: 0.4,
  },
};
