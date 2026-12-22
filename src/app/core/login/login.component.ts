import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { TopbarComponent } from '../../shared/layout/topbar/topbar.component';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [TranslateModule, ButtonModule, TopbarComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly error = toSignal(
    this.route.queryParamMap.pipe(map(params => params.get('error'))),
    { initialValue: null },
  );

  protected loginWithSso(): void {
    window.location.href = '/auth/login';
  }
}
