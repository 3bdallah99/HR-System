import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, EMPTY, catchError, debounceTime, filter, switchMap } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { CreateEmployeeDto, Department, Employee, Position, UpdateEmployeeDto } from '../../core/models';
import { serverMessage } from '../../core/http/api-response';
import { paramInt, paramStr, writeListState } from '../../core/util/url-state';
import { EmployeeService } from '../../core/services/employee.service';
import { DepartmentService } from '../../core/services/department.service';
import { PositionService } from '../../core/services/position.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { PaginatorComponent } from '../../shared/ui/paginator.component';
import { EmployeeFiltersComponent } from './components/employee-filters.component';
import { EmployeeFormComponent, EmployeeForm } from './components/employee-form.component';
import { EmployeeCardsComponent } from './components/employee-cards.component';
import { EmployeeTableComponent } from './components/employee-table.component';
import { EmployeeDetailsModalComponent } from './components/employee-details-modal.component';
import { EmployeeResetPasswordModalComponent } from './components/employee-reset-password-modal.component';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Employee directory: owns the list, filters, paging and the add/edit form.
 * The children in ./components only render and emit.
 */
@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [
    PaginatorComponent,
    EmployeeFiltersComponent,
    EmployeeFormComponent,
    EmployeeCardsComponent,
    EmployeeTableComponent,
    EmployeeDetailsModalComponent,
    EmployeeResetPasswordModalComponent
  ],
  templateUrl: './employee-list.component.html',
  styleUrl: './employee-list.component.scss'
})
export class EmployeeListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  confirmDialog = inject(ConfirmDialogService);
  svc = inject(EmployeeService);
  deptSvc = inject(DepartmentService);
  posSvc = inject(PositionService);
  fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // Typing pauses 300 ms before searching; switchMap drops any older request still in flight,
  // so a slow earlier response can never overwrite newer results.
  private search$ = new Subject<string>();
  private reload$ = new Subject<void>();

  data = signal<Employee[]>([]);
  departments = signal<Department[]>([]);
  positions = signal<Position[]>([]);
  totalCount = signal(0);
  loading = signal(true);
  submitting = signal(false);
  searchTerm = signal('');
  selectedDepartmentId = signal<number | null>(null);
  showForm = signal(false);
  editingId = signal<number | null>(null);
  // The form has no manager picker; keep the existing manager so saving doesn't clear it.
  editingManagerId = signal<number | null>(null);

  // Modern UI states
  viewMode = signal<'cards' | 'table'>('table');
  selectedEmployee = signal<Employee | null>(null);
  authService = inject(AuthService);
  resetTarget = signal<Employee | null>(null);
  resettingPassword = signal(false);

  page = signal(1);
  pageSize = signal(12);

  form: EmployeeForm = this.fb.group({
    name: this.fb.nonNullable.control('', Validators.required),
    email: this.fb.nonNullable.control('', [Validators.required, Validators.email]),
    phone: this.fb.nonNullable.control('', Validators.required),
    address: this.fb.nonNullable.control('', Validators.required),
    hireDate: this.fb.nonNullable.control('', Validators.required),
    departmentId: this.fb.control<number | null>(null, Validators.required),
    positionId: this.fb.control<number | null>(null, Validators.required),
    isActive: this.fb.nonNullable.control(true)
  });

  filteredPositions = computed(() => {
    // CONTRACT MISMATCH: GetAllPositionsDto has no departmentId, so positions can't be
    // filtered by department; every position is offered (same result as before typing,
    // when `!p.departmentId` was always true).
    return this.positions();
  });

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        const deptId = this.selectedDepartmentId() || undefined;
        const term = this.searchTerm()?.trim() || undefined;
        return this.svc.getAll(this.page(), this.pageSize(), term, undefined, deptId).pipe(
          catchError(() => {
            this.toast.show(this.ts.t().employees.failedToLoadEmployees, 'error');
            this.loading.set(false);
            return EMPTY;
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(page => {
      this.data.set(page.items);
      this.totalCount.set(page.totalCount);
      this.loading.set(false);
    });

    this.search$.pipe(
      debounceTime(300),
      // Compare with the current term, not the last typed one: the URL can change it too.
      filter(term => term !== this.searchTerm()),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(term => {
      this.searchTerm.set(term);
      this.page.set(1);
      this.loadData();
    });

    // ?q=&dept=&page= : the first emission does the initial load; later ones come from
    // Back/Forward or a link to this page. Our own writes match the state, so they're skipped.
    let loaded = false;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const term = paramStr(params, 'q');
      const deptId = paramInt(params, 'dept');
      const page = paramInt(params, 'page') ?? 1;
      if (loaded && term === this.searchTerm() && deptId === this.selectedDepartmentId() && page === this.page()) return;
      loaded = true;
      this.searchTerm.set(term);
      this.selectedDepartmentId.set(deptId);
      this.page.set(page);
      this.reload$.next();
    });

    this.loadDropdowns();
  }

  loadDropdowns() {
    this.deptSvc.getAll(1, 100).subscribe({
      next: page => this.departments.set(page.items)
    });

    this.posSvc.getAll(1, 100).subscribe({
      next: page => this.positions.set(page.items)
    });
  }

  onDepartmentChange() {
    const currentPosId = this.form.get('positionId')?.value;
    const available = this.filteredPositions();
    if (currentPosId && !available.some(p => p.id === currentPosId)) {
      this.form.get('positionId')?.setValue(null);
    }
  }

  onFilterDepartment(departmentId: number | null) {
    this.selectedDepartmentId.set(departmentId);
    this.page.set(1);
    this.loadData();
  }

  /** Mirrors the list state into the URL, then (re)loads the current page. */
  loadData() {
    writeListState(this.router, this.route, {
      q: this.searchTerm(),
      dept: this.selectedDepartmentId(),
      page: this.page() > 1 ? this.page() : null
    });
    this.reload$.next();
  }

  onSearch(term: string) {
    this.search$.next(term);
  }

  viewEmployeeDetails(item: Employee) {
    this.selectedEmployee.set(item);
  }

  closeEmployeeDetails() {
    this.selectedEmployee.set(null);
  }

  openResetPassword(emp: Employee) {
    this.resetTarget.set(emp);
  }

  resetPassword(newPassword: string) {
    const emp = this.resetTarget();
    if (!emp) return;
    this.resettingPassword.set(true);
    this.authService.resetEmployeePassword(emp.id, newPassword).subscribe({
      next: () => {
        this.resettingPassword.set(false);
        this.resetTarget.set(null);
        this.toast.show(this.ts.t().employees.passwordResetDone, 'success');
      },
      error: (err: unknown) => {
        this.resettingPassword.set(false);
        this.toast.show(serverMessage(err) || this.ts.t().employees.passwordResetFailed, 'error');
      }
    });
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
    this.form.reset({
      isActive: true
    });
    this.editingId.set(null);
    this.editingManagerId.set(null);
  }

  edit(item: Employee) {
    this.editingId.set(item.id);
    this.editingManagerId.set(item.managerId ?? null);
    this.form.patchValue({
      name: item.name,
      email: item.email,
      phone: item.phone,
      address: item.address,
      hireDate: item.hireDate ? item.hireDate.substring(0, 10) : '',
      departmentId: item.departmentId,
      positionId: item.positionId,
      isActive: item.isActive
    });
    this.showForm.set(true);
  }

  async delete(id: number) {
    const msg = this.ts.t().employees.areYouSureYou;
    if (await this.confirmDialog.confirm({ message: msg, danger: true })) {
      this.svc.delete(id).subscribe({
        next: () => {
          this.toast.show(this.ts.t().employees.employeeDeletedSuccessfully, 'success');
          this.loadData();
        },
        error: (err: unknown) => {
          // e.g. "has payroll records, deactivate instead"
          this.toast.show(serverMessage(err) || this.ts.t().employees.failedToDeleteEmployee, 'error');
        }
      });
    }
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const id = this.editingId();
    const value = this.form.getRawValue();
    const payload: CreateEmployeeDto & UpdateEmployeeDto = {
      name: value.name,
      email: value.email,
      phone: value.phone,
      address: value.address,
      hireDate: value.hireDate,
      departmentId: Number(value.departmentId),
      positionId: Number(value.positionId),
      isActive: Boolean(value.isActive),
      managerId: id ? this.editingManagerId() : null
    };

    const req: Observable<unknown> = id ? this.svc.update(id, payload) : this.svc.create(payload);

    req.subscribe({
      next: () => {
        this.toast.show(this.ts.t().employees.employeeSavedSuccessfully, 'success');
        this.submitting.set(false);
        this.closeForm();
        this.loadData();
      },
      error: (err: unknown) => {
        this.toast.show(serverMessage(err) || (this.ts.t().employees.failedToSaveEmployee), 'error');
        this.submitting.set(false);
      }
    });
  }

  goToPage(page: number) {
    this.page.set(page);
    this.loadData();
  }
}
