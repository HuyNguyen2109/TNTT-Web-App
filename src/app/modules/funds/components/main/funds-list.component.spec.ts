import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { FundsModule } from '../../funds.module';
import { FundEntry } from '../../models/fund-entry.model';
import { FundService } from '../../services/fund.service';
import { FundsListComponent } from './funds-list.component';

class ResizeObserverMock {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeAll(() => {
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
});

const entry: FundEntry = {
  amount: 100000,
  date: '2026-01-01',
  note: 'Ghi chú mẫu',
};

async function setup(type: string): Promise<ComponentFixture<FundsListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    childrenFund: signal<FundEntry[]>([entry]),
    internalFund: signal<FundEntry[]>([entry]),
    getAll: vi.fn(() => of({ childrenFund: [entry], internalFund: [entry] })),
  };

  await TestBed.configureTestingModule({
    imports: [FundsModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: FundService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(FundsListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('FundsListComponent role gating', () => {
  it('shows update and delete controls in both fund tables for Admin', async () => {
    const fixture = await setup('Admin');

    expect(fixture.nativeElement.querySelectorAll('.pi-pencil')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(2);
  });

  it('hides update and delete controls in both fund tables for Viewer', async () => {
    const fixture = await setup('Member');

    expect(fixture.nativeElement.querySelectorAll('.pi-pencil')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain('Ghi chú mẫu');
  });
});
