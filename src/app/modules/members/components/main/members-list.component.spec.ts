import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { MembersModule } from '../../members.module';
import { Member } from '../../models/member.model';
import { UserService } from '../../services/user.service';
import { MembersListComponent } from './members-list.component';

const member: Member = {
  username: 'giao.ly',
  holyName: 'Maria',
  firstName: 'Giao',
  lastName: 'Ly',
  phone: '0901234567',
  email: 'giao.ly@example.com',
};

async function setup(type: string): Promise<ComponentFixture<MembersListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    members: signal<Member[]>([member]),
    getAll: vi.fn(() => of([member])),
  };

  await TestBed.configureTestingModule({
    imports: [MembersModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: UserService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(MembersListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('MembersListComponent role gating', () => {
  it('shows create, update and delete controls for Admin', async () => {
    const fixture = await setup('Admin');

    expect(fixture.nativeElement.querySelectorAll('.pi-plus')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.pi-pencil')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(1);
  });

  it('hides write controls for Viewer while keeping search and data visible', async () => {
    const fixture = await setup('Member');

    expect(fixture.nativeElement.querySelectorAll('.pi-plus')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.pi-pencil')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('input[type="text"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Maria');
  });
});
