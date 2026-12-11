import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { Department, SaveDepartmentDto } from '../../core/models';
import { DepartmentService } from '../../core/services/department.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { paramStr, writeListState } from '../../core/util/url-state';
import { DepartmentFiltersComponent } from './components/department-filters.component';
import { DepartmentFormComponent, DepartmentForm } from './components/department-form.component';
import { DepartmentCardsComponent } from './components/department-cards.component';
import { DepartmentTableComponent } from './components/department-table.component';
import { DepartmentDetailsModalComponent } from './components/department-details-modal.component';

/** Departments: list (cards or table), search, add/edit/delete and a details popup. */
@Component({
  selector: 'app-department-list',
  standalone: true,
  imports: [
    DepartmentFiltersComponent,
    DepartmentFormComponent,
    DepartmentCardsComponent,
    DepartmentTableComponent,
    DepartmentDetailsModalComponent
  ],
  templateUrl: './department-list.component.html',
  styleUrl: './department-list.component.scss'
})
export class DepartmentListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  confirmDialog = inject(ConfirmDialogService);
  svc = inject(DepartmentService);
  fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  data = signal<Department[]>([]);
  loading = signal(true);
  submitting = signal(false);
  searchTerm = signal('');
  showForm = signal(false);
  editingId = signal<number | null>(null);

  viewMode = signal<'cards' | 'table'>('cards');
  selectedDept = signal<Department | null>(null);

  form: DepartmentForm = this.fb.nonNullable.group({
    name: ['', Validators.required]
  });

  filteredData = computed(() => {
    const term = this.searchTerm().toLowerCase();
    if (!term) return this.data();
    return this.data().filter(item => 
      item.name?.toLowerCase().includes(term) 
    );
  });

  ngOnInit() {
    // ?q= : filtering is client-side, so restoring it needs no reload.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.searchTerm.set(paramStr(params, 'q'));
    });
    this.loadData();
  }

  loadData() {
    this.loading.set(true);
    this.svc.getAll(1, 100).subscribe({
      next: page => {
        this.data.set(page.items);
        this.loading.set(false);
      },
      error: () => {
        this.toast.show(this.ts.t().departments.failedToLoadDepartments, 'error');
        this.loading.set(false);
      }
    });
  }

  onSearch(term: string) {
    this.searchTerm.set(term);
    writeListState(this.router, this.route, { q: term });
  }

  viewDepartmentDetails(item: Department) {
    this.selectedDept.set(item);
  }

  closeDepartmentDetails() {
    this.selectedDept.set(null);
  }

  toggleForm() {
    if (this.showForm()) {
      this.closeForm();
    } else {
      this.showForm.set(true);
    }
  }

  closeForm() {
    this.showForm.set(false);
    this.form.reset();
    this.editingId.set(null);
  }

  edit(item: Department) {
    this.editingId.set(item.id);
    this.form.patchValue({ name: item.name });
    this.showForm.set(true);
  }

  async delete(id: number) {
    const msg = this.ts.t().departments.areYouSureYou;
    if (await this.confirmDialog.confirm({ message: msg, danger: true })) {
      this.svc.delete(id).subscribe({
        next: () => {
          this.toast.show(this.ts.t().departments.departmentDeletedSuccessfully, 'success');
          this.loadData();
        },
        error: () => {
          this.toast.show(this.ts.t().departments.failedToDeleteDepartment, 'error');
        }
      });
    }
  }

  onSubmit() {
    if (this.form.invalid) return;
    this.submitting.set(true);
    const id = this.editingId();
    const payload: SaveDepartmentDto = { name: this.form.getRawValue().name };

    const req: Observable<unknown> = id ? this.svc.update(id, payload) : this.svc.create(payload);

    req.subscribe({
      next: () => {
        this.toast.show(this.ts.t().departments.departmentSavedSuccessfully, 'success');
        this.submitting.set(false);
        this.closeForm();
        this.loadData();
      },
      error: () => {
        this.toast.show(this.ts.t().departments.failedToSaveDepartment, 'error');
        this.submitting.set(false);
      }
    });
  }
}
