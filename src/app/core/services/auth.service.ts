import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, tap, throwError } from 'rxjs';
import { User } from '../models/user.model';

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly _currentUser = signal<User | null>(null);
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);
  readonly displayName = computed(() => {
    const user = this._currentUser();
    if (!user) return '';
    const fullname = user.fullname?.trim();
    return fullname || user.username;
  });

  checkSession(): Observable<User> {
    return this.http.get<ApiResponse<User>>('/api/v1/users/me').pipe(
      map(res => {
        if (!res?.success || !res.data) {
          throw new Error('Invalid session response');
        }
        return res.data;
      }),
      tap(user => this._currentUser.set(user)),
      catchError(err => {
        this._currentUser.set(null);
        return throwError(() => err);
      }),
    );
  }

  logout(): void {
    window.location.href = '/auth/logout';
  }
}
