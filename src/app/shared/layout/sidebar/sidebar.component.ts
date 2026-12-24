import {
  Component,
  inject,
  ElementRef,
  OnInit,
  OnDestroy,
  computed,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RippleModule } from 'primeng/ripple';
import { TooltipModule } from 'primeng/tooltip';
import { AvatarModule } from 'primeng/avatar';
import { Menu, MenuModule } from 'primeng/menu';
import { MenuItem, MessageService } from 'primeng/api';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LayoutService } from '../layout.service';
import { PermissionsService } from '../../../core/services/permissions.service';
import { AuthService } from '../../../core/services/auth.service';
import { AppResource } from '../../../core/rbac/role-matrix';

interface NavItem {
  labelKey: string;
  icon: string;
  routerLink: string;
  resource: AppResource;
}

interface NavSection {
  id: 'dashboard' | 'internal';
  labelKey: string;
  items: NavItem[];
  nested: boolean;
}

const AVATAR_URL_PREFIXES = ['data:', 'http://', 'https://', '/'];

function isAvatarUrl(value: string | null | undefined): value is string {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return AVATAR_URL_PREFIXES.some(prefix => trimmed.startsWith(prefix));
}

@Component({
  standalone: true,
  selector: 'app-sidebar',
  imports: [
    RouterLink,
    RouterLinkActive,
    CommonModule,
    RippleModule,
    TooltipModule,
    AvatarModule,
    MenuModule,
    TranslateModule,
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent implements OnInit, OnDestroy {
  protected readonly layoutService = inject(LayoutService);
  protected readonly permissions = inject(PermissionsService);
  protected readonly auth = inject(AuthService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly el = inject(ElementRef);

  private readonly viewportWidth = signal(
    typeof window === 'undefined' ? 1280 : window.innerWidth,
  );
  private readonly onResize = () => {
    const width = window.innerWidth;
    const wasMobile = this.viewportWidth() <= 991;
    this.viewportWidth.set(width);

    if (
      wasMobile &&
      width > 991 &&
      (this.layoutService.mobileMenuActive() ||
        this.layoutService.overlayMenuActive())
    ) {
      this.layoutService.hideMobileMenu();
    }
  };

  readonly navSections: NavSection[] = [
    {
      id: 'dashboard',
      labelKey: 'NAV.SECTION_DASHBOARD',
      nested: false,
      items: [
        { labelKey: 'NAV.DASHBOARD', icon: 'pi pi-home', routerLink: '/dashboard', resource: 'dashboard' },
      ],
    },
    {
      id: 'internal',
      labelKey: 'NAV.SECTION_INTERNAL',
      nested: true,
      items: [
        { labelKey: 'NAV.CHILDREN',  icon: 'pi pi-users',    routerLink: '/children',  resource: 'children'  },
        { labelKey: 'NAV.MEMBERS',   icon: 'pi pi-id-card',  routerLink: '/members',   resource: 'members'   },
        { labelKey: 'NAV.FUNDS',     icon: 'pi pi-wallet',   routerLink: '/funds',     resource: 'funds'     },
        { labelKey: 'NAV.CLASSES',   icon: 'pi pi-book',     routerLink: '/classes',   resource: 'classes'   },
        { labelKey: 'NAV.EVENTS',    icon: 'pi pi-calendar', routerLink: '/events',    resource: 'events'    },
        { labelKey: 'NAV.DOCUMENTS', icon: 'pi pi-file',     routerLink: '/documents', resource: 'documents' },
      ],
    },
  ];

  readonly visibleNavSections = computed(() =>
    this.navSections
      .map(section => ({
        ...section,
        items: section.items.filter(item => this.permissions.can(item.resource, 'view')),
      }))
      .filter(section => section.items.length > 0),
  );

  /* Collapsed on desktop = user toggled rail; on mobile = compact rail until
   * the drawer overlay is opened. */
  protected readonly isCollapsed = computed(() => {
    const layout = this.layoutService;
    if (layout.menuMode() === 'overlay') {
      return !layout.overlayMenuActive();
    }
    if (this.viewportWidth() <= 991) {
      return !layout.mobileMenuActive();
    }
    return layout.staticMenuDesktopInactive();
  });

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

  protected readonly userMenuOpen = signal(false);

  protected get userMenuItems(): MenuItem[] {
    return [
      {
        label: this.translate.instant('NAV.LOGOUT'),
        icon: 'pi pi-sign-out',
        command: () => this.logout(),
      },
    ];
  }

  private outsideClickListener?: (e: Event) => void;

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.onResize);
    }

    this.outsideClickListener = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.layout-sidebar-toggle')) {
        return;
      }
      if (!this.el.nativeElement.contains(target)) {
        this.layoutService.hideMobileMenu();
      }
    };
    document.addEventListener('click', this.outsideClickListener);
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
    }
    if (this.outsideClickListener) {
      document.removeEventListener('click', this.outsideClickListener);
    }
  }

  protected toggleSidebar(): void {
    this.layoutService.onMenuToggle();
  }

  protected showFeedbackToast(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('NAV.FEEDBACK'),
      detail: this.translate.instant('NAV.FEEDBACK_TOAST'),
    });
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

  protected logout(): void {
    this.userMenuOpen.set(false);
    this.auth.logout();
  }
}
