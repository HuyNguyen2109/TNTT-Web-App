import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { firstValueFrom } from 'rxjs';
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

const ACTIVE_LANGUAGE = 'vi';

export function preloadTranslations(): Promise<unknown> {
  const translate = inject(TranslateService);
  return firstValueFrom(translate.use(ACTIVE_LANGUAGE)).catch(() => undefined);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideAnimationsAsync(),
    providePrimeNG({ theme: { preset: AppThemePreset, options: { darkModeSelector: false } } }),
    provideTranslateService({ lang: ACTIVE_LANGUAGE, fallbackLang: ACTIVE_LANGUAGE }),
    provideTranslateHttpLoader({ prefix: './assets/i18n/', suffix: '.json' }),
    provideAppInitializer(preloadTranslations),
    MessageService,
  ],
};
