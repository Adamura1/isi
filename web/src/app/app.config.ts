import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideAppInitializer,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { configureazaArcgis } from './core/arcgis';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // `apiKey` trebuie setat inainte de prima cerere catre un serviciu ArcGIS.
    provideAppInitializer(() => configureazaArcgis()),
  ],
};
