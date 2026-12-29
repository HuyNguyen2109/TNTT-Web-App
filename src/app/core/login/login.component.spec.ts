import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const setup = async (error?: string) => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(convertToParamMap(error ? { error } : {})) },
        },
      ],
    }).compileComponents();

    return TestBed.createComponent(LoginComponent);
  };

  it('renders a single primary SSO button and calls the SSO login handler on click', async () => {
    const fixture = await setup();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('.auth-card button');
    expect(buttons.length).toBe(1);

    const component = fixture.componentInstance as unknown as { loginWithSso: () => void };
    const spy = vi.spyOn(component, 'loginWithSso').mockImplementation(() => {});

    (buttons[0] as HTMLButtonElement).click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('does not render the header login button on the login page', async () => {
    const fixture = await setup();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-topbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('.layout-topbar-login')).toBeNull();
    expect(fixture.nativeElement.querySelector('.layout-topbar')).toBeNull();
  });

  it('shows the friendly error alert when redirected with ?error=sso_failed', async () => {
    const fixture = await setup('sso_failed');
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
  });

  it('does not show an error alert without an error query param', async () => {
    const fixture = await setup();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert).toBeNull();
  });
});
