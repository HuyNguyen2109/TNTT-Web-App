import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { TopbarComponent } from '../../shared/layout/topbar/topbar.component';

@Component({
  standalone: true,
  selector: 'app-access-denied',
  imports: [TranslateModule, ButtonModule, TopbarComponent],
  templateUrl: './access-denied.component.html',
  styleUrl: './access-denied.component.scss',
})
export class AccessDeniedComponent {
  private readonly router = inject(Router);

  protected goToLogin(): void {
    void this.router.navigate(['/login']);
  }
}
