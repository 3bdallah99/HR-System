import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { PositionService } from '../../core/services/position.service';
import { DepartmentService } from '../../core/services/department.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { CurrencyService } from '../../core/services/currency.service';

import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { Department, Position, SavePositionDto } from '../../core/models';
import { serverMessage } from '../../core/http/api-response';
import { paramStr, writeListState } from '../../core/util/url-state';

import { BlurOnWheelDirective } from '../../shared/directives/blur-on-wheel.directive';
@Component({
  selector: 'app-position-list',
  standalone: true,
  imports: [BlurOnWheelDirective, CommonModule, ReactiveFormsModule, EmptyStateComponent],
  template: `
    <div class="page-container" [class.rtl]="ts.isRtl()">
      <!-- Header -->
      <div class="hr-page-header mb-4">
        <div class="header-content">
          <h2 class="page-title mb-0">{{ ts.t().positions.title }}</h2>
          <p class="page-subtitle mb-0">{{ ts.t().positions.subtitle }}</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary d-flex align-items-center gap-2" (click)="toggleForm()">
            <i class="fas fa-plus"></i>
            {{ ts.t().common.add }}
          </button>
        </div>
      </div>

      <!-- Search Bar -->
      <div class="hr-filter-bar mb-4" style="grid-template-columns: 2fr auto; align-items: end;">
        <div class="filter-item">
          <label class="filter-label">{{ ts.t().common.search }}</label>
          <div class="input-group">
            <span class="input-group-text bg-transparent border-end-0 text-muted">
              <i class="fas fa-search"></i>
            </span>
            <input type="text" class="form-control border-start-0" [placeholder]="ts.t().common.search"
                   [value]="searchTerm()" (input)="updateSearch($event)">
          </div>
        </div>
        <div class="filter-item text-md-end text-muted small align-self-center pb-2">
          <span>{{ ts.t().positions.totalPositions }} <strong class="text-primary financial-num">{{ filteredData().length }}</strong></span>
        </div>
      </div>

      <!-- Form Card (Slide in/out) -->
      <div class="form-card-container mb-4" [class.show]="showForm()">
        <div class="card premium-card border-0 shadow-sm">
          <div class="card-body p-4">
            <h5 class="card-title fw-bold mb-4">
              {{ editingId() ? (ts.t().common.edit) : (ts.t().common.add) }} {{ ts.t().positions.singular }}
            </h5>
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
              <div class="row g-3">
                <!-- Title -->
                <div class="col-md-4">
                  <div class="form-floating">
                    <input type="text" class="form-control" id="title" formControlName="title" placeholder=" ">
                    <label for="title">{{ ts.t().positions.jobTitle }} *</label>
                  </div>
                </div>

                <!-- Department Dropdown -->
                <div class="col-md-4">
                  <div class="form-floating">
                    <select class="form-select" id="departmentId" formControlName="departmentId">
                      <option [ngValue]="null" disabled selected>{{ ts.t().positions.selectDepartment }}</option>
                      @for (dept of departments(); track dept.id) {
                        <option [ngValue]="dept.id">{{ dept.name }}</option>
                      }
                    </select>
                    <label for="departmentId">{{ ts.t().positions.department }} *</label>
                  </div>
                </div>

                <!-- Base Salary -->
                <div class="col-md-4">
                  <div class="form-floating">
                    <input type="number" class="form-control" id="baseSalary" formControlName="baseSalary" blurOnWheel placeholder=" ">
                    <label for="baseSalary">{{ ts.t().positions.baseSalary }} *</label>
                  </div>
                </div>
              </div>

              <!-- Buttons -->
              <div class="d-flex justify-content-end mt-4 gap-2">
                <button type="button" class="btn btn-light rounded-pill px-4" (click)="toggleForm()">
                  {{ ts.t().common.cancel }}
                </button>
                <button type="submit" class="btn btn-primary btn-premium rounded-pill px-4" [disabled]="form.invalid || submitting()">
                  <i class="fas fa-spinner fa-spin me-2" *ngIf="submitting()"></i>
                  {{ ts.t().common.save }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- Data Table -->
      <div class="hr-table-card mb-4">
        <div class="table-responsive">
          <table class="hr-table">
            <thead>
              <tr>
                <th>{{ ts.t().positions.jobTitle }}</th>
                <th>{{ ts.t().positions.department }}</th>
                <th>{{ ts.t().positions.baseSalary }}</th>
                <th class="text-end">{{ ts.t().common.actions }}</th>
              </tr>
            </thead>
            <tbody>
              <!-- Skeleton Loading -->
              <ng-container *ngIf="loading()">
                <tr *ngFor="let i of [1,2,3]">
                  <td><div class="skeleton-text w-75"></div></td>
                  <td><div class="skeleton-text w-50"></div></td>
                  <td><div class="skeleton-text w-25"></div></td>
                  <td class="text-end"><div class="skeleton-text w-50 d-inline-block"></div></td>
                </tr>
              </ng-container>

              <!-- Data Rows -->
              <ng-container *ngIf="!loading() && filteredData().length > 0">
                <tr *ngFor="let item of filteredData()">
                  <td class="fw-bold">
                    <div class="d-flex align-items-center">
                      <div class="icon-circle me-3" [class.ms-3]="ts.isRtl()" [class.me-3]="!ts.isRtl()">
                        <i class="fas fa-briefcase"></i>
                      </div>
                      {{ item.title }}
                    </div>
                  </td>
                  <td>
                    <span class="hr-badge badge-neutral">
                      {{ item.departmentName || '-' }}
                    </span>
                  </td>
                  <td>
                    <span class="financial-num fw-bold text-success">
                      {{ item.baseSalary | number:'1.2-2' }} {{ currency.currencySymbol() }}
                    </span>
                  </td>
                  <td class="text-end">
                    <div class="btn-group btn-group-sm">
                      <button class="btn btn-sm btn-outline-primary" (click)="edit(item)" [title]="ts.t().common.edit" [attr.aria-label]="ts.t().common.edit">
                        <i class="fas fa-pen"></i>
                      </button>
                      <button class="btn btn-sm btn-outline-danger" (click)="delete(item.id)" [title]="ts.t().common.delete" [attr.aria-label]="ts.t().common.delete">
                        <i class="fas fa-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              </ng-container>

              <!-- Empty State -->
              <tr *ngIf="!loading() && filteredData().length === 0">
                <td colspan="4">
                  <app-empty-state icon="fa-briefcase"
                                   [title]="ts.t().common.noData"
                                   [message]="ts.t().positions.noPositionsDesc" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      padding: 1.5rem 0;
      background-color: transparent;
      font-family: inherit;
    }
    .rtl {
      direction: rtl;
    }
    .rtl .text-end { text-align: left !important; }

    .animate-fade-in-up {
      animation: fadeInUp 0.5s ease-out forwards;
    }

    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .premium-card {
      background: var(--bg-surface-solid, #ffffff);
      backdrop-filter: blur(10px);
      border-radius: 1rem;
      transition: all 0.3s ease;
    }
    .premium-card:hover {
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1) !important;
    }

    .btn-premium {
      background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%);
      border: none;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      color: white;
    }
    .btn-premium:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
      color: white;
    }

    .glass-input-group {
      border-radius: 1rem;
      overflow: hidden;
      border: 1px solid rgba(226, 232, 240, 0.8);
    }

    .form-card-container {
      max-height: 0;
      opacity: 0;
      overflow: hidden;
      transition: max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
    }
    .form-card-container.show {
      max-height: 800px;
      opacity: 1;
      margin-bottom: 1.5rem;
      overflow: visible;
    }

    .skeleton-text {
      height: 1rem;
      background: linear-gradient(90deg, #e2e8f0 25%, #cbd5e1 50%, #e2e8f0 75%);
      background-size: 200% 100%;
      animation: skeleton-loading 1.5s infinite;
      border-radius: 0.25rem;
    }
    @keyframes skeleton-loading {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .btn-icon {
      width: 32px;
      height: 32px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .icon-circle {
      width: 38px;
      height: 38px;
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      color: #059669;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
    }

    .rtl .form-floating > label {
      left: auto;
      right: 0;
      transform-origin: top right;
    }
    .rtl .form-floating > .form-control:focus ~ label,
    .rtl .form-floating > .form-control:not(:placeholder-shown) ~ label,
    .rtl .form-floating > .form-select ~ label {
      transform: scale(0.85) translateY(-0.5rem) translateX(0.15rem);
    }
  `]
})
export class PositionListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  confirmDialog = inject(ConfirmDialogService);
  svc = inject(PositionService);
  deptSvc = inject(DepartmentService);
  fb = inject(FormBuilder);
  currency = inject(CurrencyService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  data = signal<Position[]>([]);
  departments = signal<Department[]>([]);
  loading = signal(true);
  submitting = signal(false);
  searchTerm = signal('');
  showForm = signal(false);
  editingId = signal<number | null>(null);

  form = this.fb.group({
    title: this.fb.nonNullable.control('', Validators.required),
    baseSalary: this.fb.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    departmentId: this.fb.control<number | null>(null, Validators.required)
  });

  filteredData = computed(() => {
    const term = this.searchTerm().toLowerCase();
    if (!term) return this.data();
    return this.data().filter(item => 
      item.title?.toLowerCase().includes(term) ||
      item.departmentName?.toLowerCase().includes(term)
    );
  });

  ngOnInit() {
    // ?q= : filtering is client-side, so restoring it needs no reload.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.searchTerm.set(paramStr(params, 'q'));
    });
    this.loadData();
    this.loadDepartments();
  }

  loadDepartments() {
    this.deptSvc.getAll(1, 100).subscribe({
      next: page => this.departments.set(page.items)
    });
  }

  loadData() {
    this.loading.set(true);
    this.svc.getAll(1, 100).subscribe({
      next: page => {
        this.data.set(page.items);
        this.loading.set(false);
      },
      error: () => {
        this.toast.show(this.ts.t().positions.failedToLoadPositions, 'error');
        this.loading.set(false);
      }
    });
  }

  updateSearch(event: Event) {
    const term = (event.target as HTMLInputElement).value;
    this.searchTerm.set(term);
    writeListState(this.router, this.route, { q: term });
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
    this.form.reset({ title: '', baseSalary: 0, departmentId: null });
    this.editingId.set(null);
  }

  edit(item: Position) {
    this.editingId.set(item.id);
    this.form.patchValue({
      title: item.title,
      baseSalary: item.baseSalary,
      // CONTRACT MISMATCH: GetAllPositionsDto has no departmentId, so the department
      // can't be pre-selected; the user has to pick it again (same as before typing).
      departmentId: null
    });
    this.showForm.set(true);
  }

  async delete(id: number) {
    const msg = this.ts.t().positions.areYouSureYou;
    if (await this.confirmDialog.confirm({ message: msg, danger: true })) {
      this.svc.delete(id).subscribe({
        next: () => {
          this.toast.show(this.ts.t().positions.positionDeletedSuccessfully, 'success');
          this.loadData();
        },
        error: () => {
          this.toast.show(this.ts.t().positions.failedToDeletePosition, 'error');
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
    const payload: SavePositionDto = {
      title: value.title,
      baseSalary: Number(value.baseSalary),
      departmentId: Number(value.departmentId)
    };

    const req: Observable<number> = id ? this.svc.update(id, payload) : this.svc.create(payload);

    req.subscribe({
      next: () => {
        this.toast.show(this.ts.t().positions.positionSavedSuccessfully, 'success');
        this.submitting.set(false);
        this.closeForm();
        this.loadData();
      },
      error: (err: unknown) => {
        this.toast.show(serverMessage(err) || (this.ts.t().positions.failedToSavePosition), 'error');
        this.submitting.set(false);
      }
    });
  }
}
