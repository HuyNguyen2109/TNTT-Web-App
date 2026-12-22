import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { EventsModule } from '../../events.module';
import { EventModel } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { EventsListComponent } from './events-list.component';

const eventModel: EventModel = {
  eventName: 'Sự kiện mẫu',
  date: '2026-01-01',
  description: 'Mô tả',
};

async function setup(type: string): Promise<ComponentFixture<EventsListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    events: signal<EventModel[]>([eventModel]),
    getAll: vi.fn(() => of([eventModel])),
  };

  await TestBed.configureTestingModule({
    imports: [EventsModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: EventService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(EventsListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('EventsListComponent role gating', () => {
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
    expect(fixture.nativeElement.textContent).toContain('Sự kiện mẫu');
  });
});
