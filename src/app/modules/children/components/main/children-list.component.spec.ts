import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { ChildrenModule } from '../../children.module';
import { Child } from '../../models/child.model';
import { ChildrenService } from '../../services/children.service';
import { ChildrenListComponent } from './children-list.component';

const child: Child = {
  holyName: 'Maria',
  firstName: 'Giao',
  lastName: 'Ly',
  birthday: '2015-01-01',
  classID: '1',
};

async function setup(type: string): Promise<ComponentFixture<ChildrenListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    children: signal<Child[]>([child]),
    getAll: vi.fn(() => of([child])),
  };

  await TestBed.configureTestingModule({
    imports: [ChildrenModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: ChildrenService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ChildrenListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ChildrenListComponent role gating', () => {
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
