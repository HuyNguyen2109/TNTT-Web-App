import { Component, inject, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { RippleModule } from 'primeng/ripple';
import { TooltipModule } from 'primeng/tooltip';
import { Menu, MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { PopoverModule } from 'primeng/popover';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';

const AVATAR_URL_PREFIXES = ['data:', 'http://', 'https://', '/'];

function isAvatarUrl(value: string | null | undefined): value is string {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return AVATAR_URL_PREFIXES.some(prefix => trimmed.startsWith(prefix));
}

@Component({
  standalone: true,
  selector: 'app-topbar',
  imports: [
    AvatarModule,
    RippleModule,
    TooltipModule,
    MenuModule,
    PopoverModule,
    TranslateModule,
  ],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
})
export class TopbarComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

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

  protected readonly hasNotifications = computed(
    () => (this.auth.currentUser()?.notifications?.length ?? 0) > 0,
  );

  protected readonly userMenuOpen = signal(false);
  protected readonly notificationsOpen = signal(false);

  protected get userMenuItems(): MenuItem[] {
    return [
      {
        label: this.translate.instant('NAV.LOGOUT'),
        icon: 'pi pi-sign-out',
        command: () => this.logout(),
      },
    ];
  }

  protected goToLogin(): void {
    void this.router.navigate(['/login']);
  }

  protected toggleUserMenu(menu: Menu, event: Event): void {
    menu.toggle(event);
    this.userMenuOpen.set(Boolean(menu.visible));
  }

  protected onUserMenuShow(): void {
    this.userMenuOpen.set(true);
  }

  protected onUserMenuHide(): void {
    this.userMenuOpen.set(false);
  }

  protected onNotificationsShow(): void {
    this.notificationsOpen.set(true);
  }

  protected onNotificationsHide(): void {
    this.notificationsOpen.set(false);
  }

  protected logout(): void {
    this.userMenuOpen.set(false);
    this.auth.logout();
  }
}
