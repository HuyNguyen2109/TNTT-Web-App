import { ApplicationInitStatus, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateLoader, TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subject, of } from 'rxjs';
import { appConfig } from './app.config';

@Component({
  standalone: true,
  imports: [TranslatePipe],
  template: `<span class="probe-brand">{{ 'NAV.BRAND' | translate }}</span>`,
})
class TranslationProbeComponent {}

describe('appConfig translation preload', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('waits for the active language loader before rendering translated UI', async () => {
    const viTranslations = {
      NAV: { BRAND: 'Xứ Đoàn' },
    };
    const pending = new Subject<Record<string, unknown>>();
    const loader = {
      getTranslation: vi.fn((lang: string): Observable<Record<string, unknown>> =>
        lang === 'vi' ? pending.asObservable() : of({ NAV: { BRAND: 'Parish' } }),
      ),
    };

    TestBed.configureTestingModule({
      imports: [TranslationProbeComponent],
      providers: [...appConfig.providers, { provide: TranslateLoader, useValue: loader }],
    });

    const translate = TestBed.inject(TranslateService);
    const initStatus = TestBed.inject(ApplicationInitStatus);
    let initialized = false;
    void initStatus.donePromise.then(() => {
      initialized = true;
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(loader.getTranslation).toHaveBeenCalledWith('vi');
    expect(initialized).toBe(false);
    expect(translate.instant('NAV.BRAND')).toBe('NAV.BRAND');

    pending.next(viTranslations);
    pending.complete();

    await initStatus.donePromise;

    expect(initialized).toBe(true);
    expect(translate.instant('NAV.BRAND')).toBe('Xứ Đoàn');

    const fixture = TestBed.createComponent(TranslationProbeComponent);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.probe-brand')?.textContent?.trim(),
    ).toBe('Xứ Đoàn');
  });

  it('keeps the configured loader available when switching languages later', async () => {
    const loader = {
      getTranslation: vi.fn((lang: string): Observable<Record<string, unknown>> =>
        lang === 'en'
          ? of({ NAV: { BRAND: 'Parish' } })
          : of({ NAV: { BRAND: 'Xứ Đoàn' } }),
      ),
    };

    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: TranslateLoader, useValue: loader }],
    });

    const translate = TestBed.inject(TranslateService);
    const initStatus = TestBed.inject(ApplicationInitStatus);
    await initStatus.donePromise;

    expect(translate.instant('NAV.BRAND')).toBe('Xứ Đoàn');

    await new Promise(resolve => {
      translate.use('en').subscribe({
        next: () => resolve(undefined),
        complete: () => resolve(undefined),
      });
    });

    expect(loader.getTranslation).toHaveBeenCalledWith('en');
    expect(translate.instant('NAV.BRAND')).toBe('Parish');
  });
});
