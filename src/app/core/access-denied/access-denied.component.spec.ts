import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { AccessDeniedComponent } from './access-denied.component';

describe('AccessDeniedComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccessDeniedComponent],
      providers: [provideHttpClient(), provideRouter([]), provideTranslateService()],
    }).compileComponents();
  });

  it('navigates to /login when the single action button is clicked', () => {
    const fixture = TestBed.createComponent(AccessDeniedComponent);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      '.auth-card button',
    ) as HTMLButtonElement | null;
    expect(button).not.toBeNull();
    button?.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
