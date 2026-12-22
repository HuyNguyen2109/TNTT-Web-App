import { Component, inject, computed, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { RippleModule } from 'primeng/ripple';
import { TooltipModule } from 'primeng/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { LayoutService } from '../layout.service';

const AVATAR_URL_PREFIXES = ['data:', 'http://', 'https://', '/'];

function isAvatarUrl(value: string | null | undefined): value is string {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return AVATAR_URL_PREFIXES.some(prefix => trimmed.startsWith(prefix));
}

@Component({
  standalone: true,
  selector: 'app-topbar',
  imports: [RouterLink, AvatarModule, RippleModule, TooltipModule, TranslateModule],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
})
export class TopbarComponent {
  protected readonly auth = inject(AuthService);
  protected readonly layoutService = inject(LayoutService);
  private readonly router = inject(Router);

  readonly showMenu = input(true);

  protected readonly displayName = computed(() => this.auth.displayName().trim());

  protected readonly avatarImage = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return undefined;
    if (isAvatarUrl(user.avatarLocation)) return user.avatarLocation.trim();
    if (isAvatarUrl(user.avatar)) return user.avatar.trim();
    return undefined;
  });

  protected readonly userInitial = computed(() => {
    const name = this.displayName();
    if (!name) return 'U';

    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  });

  protected goToLogin(): void {
    void this.router.navigate(['/login']);
  }
}
