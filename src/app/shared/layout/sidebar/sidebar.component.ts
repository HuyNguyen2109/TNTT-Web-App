import { Component, inject, ElementRef, OnInit, OnDestroy, computed } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RippleModule } from 'primeng/ripple';
import { LayoutService } from '../layout.service';
import { PermissionsService } from '../../../core/services/permissions.service';
import { AppResource } from '../../../core/rbac/role-matrix';

interface NavItem {
  label: string;
  icon: string;
  routerLink: string;
  resource: AppResource;
}

@Component({
  standalone: true,
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, CommonModule, RippleModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent implements OnInit, OnDestroy {
  protected readonly layoutService = inject(LayoutService);
  protected readonly permissions = inject(PermissionsService);
  private readonly el = inject(ElementRef);

  readonly navItems: NavItem[] = [
    { label: 'Thông tin chung', icon: 'pi pi-home',      routerLink: '/dashboard', resource: 'dashboard' },
    { label: 'Thiếu Nhi',      icon: 'pi pi-users',     routerLink: '/children',  resource: 'children'  },
    { label: 'Giáo Lý Viên',   icon: 'pi pi-id-card',   routerLink: '/members',   resource: 'members'   },
    { label: 'Quỹ',            icon: 'pi pi-wallet',    routerLink: '/funds',     resource: 'funds'     },
    { label: 'Lớp',            icon: 'pi pi-book',      routerLink: '/classes',   resource: 'classes'   },
    { label: 'Sự kiện',        icon: 'pi pi-calendar',  routerLink: '/events',    resource: 'events'    },
    { label: 'Tài liệu',       icon: 'pi pi-file',      routerLink: '/documents', resource: 'documents' },
  ];

  readonly visibleNavItems = computed(() =>
    this.navItems.filter(item => this.permissions.can(item.resource, 'view')),
  );

  private outsideClickListener?: (e: Event) => void;

  ngOnInit(): void {
    this.outsideClickListener = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.layout-menu-button')) {
        return;
      }
      if (!this.el.nativeElement.contains(target)) {
        this.layoutService.hideMobileMenu();
      }
    };
    document.addEventListener('click', this.outsideClickListener);
  }

  ngOnDestroy(): void {
    if (this.outsideClickListener) {
      document.removeEventListener('click', this.outsideClickListener);
    }
  }
}
