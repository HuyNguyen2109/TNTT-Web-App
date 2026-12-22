import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { DocumentsModule } from '../../documents.module';
import { DocumentModel } from '../../models/document.model';
import { DocumentService } from '../../services/document.service';
import { DocumentsListComponent } from './documents-list.component';

const documentModel: DocumentModel = {
  documentName: 'Tài liệu mẫu',
  uploadedAt: '2026-01-01',
};

async function setup(type: string): Promise<ComponentFixture<DocumentsListComponent>> {
  const currentUser = signal<User | null>({ type } as User);
  const fakeService = {
    loading: signal(false),
    documents: signal<DocumentModel[]>([documentModel]),
    getAll: vi.fn(() => of([documentModel])),
  };

  await TestBed.configureTestingModule({
    imports: [DocumentsModule],
    providers: [
      provideTranslateService(),
      { provide: AuthService, useValue: { currentUser } },
      { provide: DocumentService, useValue: fakeService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(DocumentsListComponent);
  fixture.detectChanges();
  return fixture;
}

describe('DocumentsListComponent role gating', () => {
  it('shows upload, download and delete controls for Admin', async () => {
    const fixture = await setup('Admin');

    expect(fixture.nativeElement.querySelectorAll('.pi-upload')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.pi-download')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(1);
  });

  it('hides upload and delete for Viewer but keeps search, download and data visible', async () => {
    const fixture = await setup('Member');

    expect(fixture.nativeElement.querySelectorAll('.pi-upload')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.pi-trash')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.pi-download')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('input[type="text"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Tài liệu mẫu');
  });
});
