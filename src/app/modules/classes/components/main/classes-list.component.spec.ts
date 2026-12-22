import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { ClassesModule } from '../../classes.module';
import { ClassModel } from '../../models/class.model';
import { ClassService } from '../../services/class.service';
import { ClassesListComponent } from './classes-list.component';

const classModel: ClassModel = {
  className: 'Lớp 1',
  teacherUsername: 'giao.ly',
};

async function setup(type: string): Promise<ComponentFixture<ClassesListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    classes: signal<ClassModel[]>([classModel]),
    getAll: vi.fn(() => of([classModel])),
  };

  await TestBed.configureTestingModule({
    imports: [ClassesModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: ClassService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ClassesListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ClassesListComponent role gating', () => {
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
    expect(fixture.nativeElement.textContent).toContain('Lớp 1');
  });
});
