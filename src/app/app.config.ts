import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

import { routes } from './app.routes';
import { apiInterceptor } from './core/interceptors/api.interceptor';

const AppThemePreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#eef4ff',
      100: '#d9e6ff',
      200: '#bcd3ff',
      300: '#91b6f5',
      400: '#5f8ed0',
      500: '#2f5d9e',
      600: '#244b83',
      700: '#1c3c6a',
      800: '#173156',
      900: '#142b4a',
      950: '#0c1c30',
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideAnimationsAsync(),
    providePrimeNG({ theme: { preset: AppThemePreset, options: { darkModeSelector: false } } }),
    provideTranslateService({ lang: 'vi', fallbackLang: 'vi' }),
    provideTranslateHttpLoader({ prefix: './assets/i18n/', suffix: '.json' }),
    MessageService,
  ],
};
