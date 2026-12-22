import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { User } from '../models/user.model';
import { AuthService } from './auth.service';
import { PermissionsService } from './permissions.service';

function userWithType(type: string): User {
  return {
    id: 1,
    username: 'giao.ly',
    email: 'giao.ly@example.com',
    holyname: 'Maria',
    fullname: 'Maria Giao Ly',
    phone_number: null,
    birthday: null,
    holy_birthday: null,
    type,
    class: null,
    avatar: '',
    avatarMimeType: '',
    avatarLocation: '',
    notifications: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function createFakeAuth(initialUser: User | null) {
  const currentUser = signal<User | null>(initialUser);
  return {
    currentUser,
    isAuthenticated: computed(() => currentUser() !== null),
    displayName: computed(() => currentUser()?.fullname?.trim() ?? ''),
  };
}

describe('PermissionsService', () => {
  function setup(initialUser: User | null) {
    const fakeAuth = createFakeAuth(initialUser);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: fakeAuth }],
    });
    return {
      service: TestBed.inject(PermissionsService),
      fakeAuth,
    };
  }

  it('maps Admin users to Admin with full access', () => {
    const { service } = setup(userWithType('Admin'));

    expect(service.role()).toBe('Admin');
    expect(service.isAdmin()).toBe(true);
    expect(service.can('children', 'create')).toBe(true);
    expect(service.can('funds', 'delete')).toBe(true);
  });

  it('maps legacy root users to Admin', () => {
    const { service } = setup(userWithType(' root '));

    expect(service.role()).toBe('Admin');
    expect(service.isAdmin()).toBe(true);
    expect(service.can('documents', 'create')).toBe(true);
  });

  it.each(['Viewer', 'Member', 'unknown'])(
    'maps %s users to read-only Viewer',
    type => {
      const { service } = setup(userWithType(type));

      expect(service.role()).toBe('Viewer');
      expect(service.isAdmin()).toBe(false);
      expect(service.can('dashboard', 'view')).toBe(true);
      expect(service.can('members', 'create')).toBe(false);
      expect(service.can('events', 'update')).toBe(false);
      expect(service.can('classes', 'delete')).toBe(false);
    },
  );

  it('treats a signed-out user as read-only Viewer', () => {
    const { service } = setup(null);

    expect(service.role()).toBe('Viewer');
    expect(service.isAdmin()).toBe(false);
    expect(service.can('dashboard', 'view')).toBe(true);
    expect(service.can('dashboard', 'update')).toBe(false);
  });

  it('reacts when the current user role changes', () => {
    const { service, fakeAuth } = setup(userWithType('Member'));

    expect(service.role()).toBe('Viewer');
    expect(service.can('children', 'create')).toBe(false);

    fakeAuth.currentUser.set(userWithType('Admin'));

    expect(service.role()).toBe('Admin');
    expect(service.isAdmin()).toBe(true);
    expect(service.can('children', 'create')).toBe(true);

    fakeAuth.currentUser.set(null);

    expect(service.role()).toBe('Viewer');
    expect(service.isAdmin()).toBe(false);
    expect(service.can('children', 'create')).toBe(false);
  });
});
