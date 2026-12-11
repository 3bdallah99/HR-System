import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { LeaveService } from '../../core/services/leave.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';

import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../shared/pipes/leave-type.pipe';
import { EmployeeLeaveRequest, LeaveRequest, LeaveStatus, LeaveType, PaginatedResult, SubmitLeaveDto } from '../../core/models';
import { serverMessage } from '../../core/http/api-response';

/**
 * One row of the list. HR sees LeaveRequest (with employee/department names);
 * an employee sees EmployeeLeaveRequest, which has no names.
 */
export type LeaveRow = Omit<LeaveRequest, 'employeeName' | 'departmentName'> & {
  employeeName?: string;
  departmentName?: string;
};
@Component({
  selector: 'app-leave-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, EmptyStateComponent, StatusBadgeComponent, AppDatePipe, LeaveTypePipe],
  template: `
    <div class="page-container" [class.rtl]="ts.isRtl()">
      <!-- Top Header & Actions -->
      <div class="hr-page-header mb-4">
        <div class="header-content">
          <h2 class="page-title mb-0">{{ ts.t().leaves.leaveRequests }}</h2>
          <p class="page-subtitle mb-0">{{ ts.t().leaves.manageReviewAndSubmit }}</p>
        </div>

        <div class="header-actions">
          <!-- View Switcher -->
          <div class="view-mode-toggle btn-group p-1 rounded-pill bg-surface border">
            <button class="btn btn-sm rounded-pill px-3" [class.active]="viewMode() === 'table'" (click)="viewMode.set('table')">
              <i class="fas fa-list me-1"></i> {{ ts.t().leaves.table }}
            </button>
            <button class="btn btn-sm rounded-pill px-3" [class.active]="viewMode() === 'cards'" (click)="viewMode.set('cards')">
              <i class="fas fa-th-large me-1"></i> {{ ts.t().leaves.cards }}
            </button>
          </div>

          <!-- Request Leave Button -->
          <button class="btn btn-primary d-flex align-items-center gap-2" (click)="toggleForm()">
            <i class="fas fa-calendar-plus"></i>
            {{ ts.t().leaves.requestLeave }}
          </button>
        </div>
      </div>

      <!-- Filter Toolbar -->
      <div class="hr-filter-bar mb-4" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)) auto; align-items: end;">
        <div class="filter-item">
          <label class="filter-label">{{ ts.t().common.search }}</label>
          <div class="input-group">
            <span class="input-group-text bg-transparent border-end-0 text-muted">
              <i class="fas fa-search"></i>
            </span>
            <input type="text" class="form-control border-start-0" 
                   [placeholder]="ts.t().leaves.searchByNameOr"
                   [value]="searchTerm()" (input)="updateSearch($event)">
          </div>
        </div>

        <div class="filter-item">
          <label class="filter-label">{{ ts.t().leaves.status }}</label>
          <select class="form-select" (change)="onStatusFilter($event)">
            <option value="">{{ ts.t().leaves.allStatuses }}</option>
            <option value="Pending">{{ ts.t().leaves.pending }}</option>
            <option value="Approved">{{ ts.t().leaves.approved }}</option>
            <option value="Rejected">{{ ts.t().leaves.rejected }}</option>
          </select>
        </div>

        <div class="filter-item text-md-end text-muted small align-self-center pb-2">
          <span>{{ ts.t().leaves.totalRequests }} <strong class="text-primary financial-num">{{ filteredItems().length }}</strong></span>
        </div>
      </div>

      <!-- Slide-in Request Form -->
      <div class="form-card-container mb-4" [class.show]="showForm()">
        <div class="card premium-card border-0 shadow-lg rounded-4 overflow-hidden">
          <div class="card-header border-0 bg-gradient-primary text-white p-4">
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <h5 class="fw-bold mb-1">{{ ts.t().leaves.submitLeaveRequest }}</h5>
                <p class="small text-white-50 mb-0">{{ ts.t().leaves.specifyLeaveTypeDates }}</p>
              </div>
              <button class="btn btn-sm btn-light btn-close-white rounded-circle" (click)="closeForm()">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>

          <div class="card-body p-4">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
              <div class="row g-3">
                <div class="col-md-4">
                  <div class="form-floating">
                    <select class="form-select rounded-3" id="leaveType" formControlName="leaveType">
                      <!-- Values must match the backend LeaveType enum: Sick, Vacation, Unpaid, Casual -->
                      <option value="Vacation">{{ ts.t().leaves.annual }}</option>
                      <option value="Sick">{{ ts.t().leaves.sick }}</option>
                      <option value="Casual">{{ ts.t().leaves.casual }}</option>
                      <option value="Unpaid">{{ ts.t().leaves.unpaid }}</option>
                    </select>
                    <label for="leaveType">{{ ts.t().leaves.leaveType }} *</label>
                  </div>
                </div>

                <div class="col-md-4">
                  <div class="form-floating">
                    <input type="date" class="form-control rounded-3" id="startDate" formControlName="startDate" placeholder=" ">
                    <label for="startDate">{{ ts.t().leaves.startDate }} *</label>
                  </div>
                </div>

                <div class="col-md-4">
                  <div class="form-floating">
                    <input type="date" class="form-control rounded-3" id="endDate" formControlName="endDate" placeholder=" ">
                    <label for="endDate">{{ ts.t().leaves.endDate }} *</label>
                  </div>
                </div>

                <div class="col-12">
                  <div class="form-floating">
                    <textarea class="form-control rounded-3" id="reason" formControlName="reason" style="height: 100px" placeholder=" "></textarea>
                    <label for="reason">{{ ts.t().leaves.reasonNotes }}</label>
                  </div>
                </div>
              </div>

              <div class="d-flex justify-content-end mt-4 gap-2">
                <button type="button" class="btn btn-light rounded-pill px-4" (click)="closeForm()">
                  {{ ts.t().common.cancel }}
                </button>
                <button type="submit" class="btn btn-primary btn-premium rounded-pill px-5" [disabled]="form.invalid || submitting()">
                  <i class="fas fa-spinner fa-spin me-2" *ngIf="submitting()"></i>
                  {{ ts.t().leaves.submitRequest }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- VIEW 1: Modern Cards Grid -->
      @if (viewMode() === 'cards') {
        <div class="row g-4 mb-4">
          @if (loading()) {
            @for (i of [1,2,3,4]; track i) {
              <div class="col-12 col-md-6 col-xl-4">
                <div class="leave-card-modern p-4 rounded-4 shadow-sm">
                  <div class="skeleton-text w-50 mb-3"></div>
                  <div class="skeleton-text w-100 mb-2"></div>
                  <div class="skeleton-text w-75"></div>
                </div>
              </div>
            }
          }

          @if (!loading() && filteredItems().length > 0) {
            @for (item of filteredItems(); track item.id) {
              <div class="col-12 col-md-6 col-xl-4">
                <div class="leave-card-modern p-4 rounded-4 shadow-sm position-relative" (click)="viewLeaveDetails(item)">
                  <div class="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      <h5 class="fw-bold mb-1 text-card-title">{{ item.employeeName || ts.t().common.employee }}</h5>
                      <span class="small text-muted">{{ item.departmentName || '-' }}</span>
                    </div>

                    <app-status-badge [status]="item.status" />
                  </div>

                  <div class="leave-details-box p-3 rounded-3 bg-surface border mb-3">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <span class="text-muted small"><i class="fas fa-tag me-1 text-primary"></i> {{ ts.t().leaves.leaveTypeLabel }}</span>
                      <strong class="text-primary">{{ item.leaveType | leaveType }}</strong>
                    </div>
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <span class="text-muted small"><i class="fas fa-calendar-alt me-1 text-info"></i> {{ ts.t().leaves.periodLabel }}</span>
                      <span class="small font-monospace">{{ item.startDate | appDate:'shortDate' }} - {{ item.endDate | appDate:'shortDate' }}</span>
                    </div>
                    <div class="d-flex justify-content-between align-items-center">
                      <span class="text-muted small"><i class="fas fa-clock me-1 text-warning"></i> {{ ts.t().leaves.daysLabel }}</span>
                      <span class="badge bg-secondary bg-opacity-10 text-strong rounded-pill">{{ item.totalDays || 1 }} {{ ts.t().leaves.day }}</span>
                    </div>
                  </div>

                  <div class="pt-2 border-top d-flex justify-content-between align-items-center text-muted small">
                    <span class="text-truncate" style="max-width: 180px;">{{ item.reason || ts.t().leaves.noReason }}</span>
                    <span class="text-primary fw-bold click-hint">
                      {{ ts.t().leaves.details }} <i class="fas" [class.fa-arrow-left]="ts.isRtl()" [class.fa-arrow-right]="!ts.isRtl()"></i>
                    </span>
                  </div>
                </div>
              </div>
            }
          }
        </div>
      }

      <!-- VIEW 2: Modern Table -->
      @if (viewMode() === 'table') {
        <div class="hr-table-card mb-4">
          <div class="table-responsive">
            <table class="hr-table">
              <thead>
                <tr>
                  <th>{{ ts.t().common.employee }}</th>
                  <th>{{ ts.t().common.type }}</th>
                  <th>{{ ts.t().leaves.startDate }}</th>
                  <th>{{ ts.t().leaves.endDate }}</th>
                  <th>{{ ts.t().common.days }}</th>
                  <th>{{ ts.t().leaves.status }}</th>
                  <th class="text-end">{{ ts.t().common.actions }}</th>
                </tr>
              </thead>
              <tbody>
                @if (loading()) {
                  @for (i of [1,2,3]; track i) {
                    <tr>
                      <td><div class="skeleton-text w-75"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-25"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td class="text-end"><div class="skeleton-text w-50 d-inline-block"></div></td>
                    </tr>
                  }
                }

                @if (!loading() && filteredItems().length > 0) {
                  @for (item of filteredItems(); track item.id) {
                    <tr class="modern-row" (click)="viewLeaveDetails(item)">
                      <td class="fw-bold text-card-title hover-underline">
                        {{ item.employeeName || ts.t().common.employee }}
                      </td>
                      <td>
                        <span class="hr-badge badge-neutral">
                          {{ item.leaveType | leaveType }}
                        </span>
                      </td>
                      <td class="text-muted">{{ item.startDate | appDate:'mediumDate' }}</td>
                      <td class="text-muted">{{ item.endDate | appDate:'mediumDate' }}</td>
                      <td><span class="financial-num fw-bold">{{ item.totalDays || 1 }}</span></td>
                      <td>
                        <app-status-badge [status]="item.status" size="sm" />
                      </td>
                      <td class="text-end" (click)="$event.stopPropagation()">
                        @if (item.status === 'Pending' && authService.isHR()) {
                          <div class="btn-group btn-group-sm">
                            <button class="btn btn-sm btn-success" (click)="approve(item.id)">
                              <i class="fas fa-check me-1"></i> {{ ts.t().leaves.approve }}
                            </button>
                            <button class="btn btn-sm btn-outline-danger" (click)="reject(item.id)">
                              <i class="fas fa-times me-1"></i> {{ ts.t().leaves.reject }}
                            </button>
                          </div>
                        } @else {
                          <span class="text-muted small">-</span>
                        }
                      </td>
                    </tr>
                  }
                }

                @if (!loading() && filteredItems().length === 0) {
                  <tr>
                    <td colspan="7" class="text-center py-5">
                      <app-empty-state icon="fa-calendar-times"
                                       [title]="ts.t().leaves.noLeaveRequestsFound" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- LEAVE DETAILS POPUP MODAL -->
      @if (selectedLeave(); as leave) {
        <div class="modal-backdrop-custom" (click)="closeLeaveDetails()">
          <div class="employee-detail-modal shadow-2xl rounded-4 overflow-hidden" (click)="$event.stopPropagation()">
            <div class="modal-profile-banner p-4 text-white position-relative" [style.background]="getLeaveGradient(leave.status)">
              <button class="btn-close-modal rounded-circle" (click)="closeLeaveDetails()">
                <i class="fas fa-times"></i>
              </button>
              <div class="d-flex align-items-center gap-3 mt-2">
                <div class="large-avatar-circle shadow-lg">
                  <i class="fas fa-plane-departure fa-lg"></i>
                </div>
                <div>
                  <h3 class="fw-bold mb-1">{{ leave.employeeName || ts.t().leaves.leaveRequest }}</h3>
                  <span class="badge bg-surface text-strong rounded-pill px-3 py-1 shadow-sm">
                    {{ leave.leaveType | leaveType }} • {{ leave.totalDays || 1 }} {{ ts.t().leaves.day }}
                  </span>
                </div>
              </div>
            </div>

            <div class="modal-profile-body p-4">
              <h6 class="text-uppercase text-muted fw-bold mb-3 small">
                {{ ts.t().leaves.requestInformation }}
              </h6>

              <div class="row g-3 mb-4">
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border">
                    <small class="text-muted d-block">{{ ts.t().leaves.startDate }}</small>
                    <span class="fw-bold fs-6">{{ leave.startDate | appDate:'fullDate' }}</span>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border">
                    <small class="text-muted d-block">{{ ts.t().leaves.endDate }}</small>
                    <span class="fw-bold fs-6">{{ leave.endDate | appDate:'fullDate' }}</span>
                  </div>
                </div>

                <div class="col-12">
                  <div class="info-box p-3 rounded-3 bg-surface border">
                    <small class="text-muted d-block">{{ ts.t().leaves.reasonNotes }}</small>
                    <p class="mb-0 fw-medium text-strong mt-1">{{ leave.reason || ts.t().common.notes }}</p>
                  </div>
                </div>

                <div class="col-12">
                  <div class="info-box p-3 rounded-3 bg-surface border d-flex justify-content-between align-items-center">
                    <small class="text-muted">{{ ts.t().leaves.currentStatus }}</small>
                    <app-status-badge [status]="leave.status" size="lg" [showIcon]="true" />
                  </div>
                </div>
              </div>

              <!-- HR Actions -->
              @if (leave.status === 'Pending' && authService.isHR()) {
                <div class="d-flex justify-content-end gap-2 pt-3 border-top">
                  <button class="btn btn-danger rounded-pill px-4" (click)="reject(leave.id); closeLeaveDetails()">
                    <i class="fas fa-times me-1"></i> {{ ts.t().leaves.reject }}
                  </button>
                  <button class="btn btn-success rounded-pill px-5" (click)="approve(leave.id); closeLeaveDetails()">
                    <i class="fas fa-check me-1"></i> {{ ts.t().leaves.approve }}
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem 0; background-color: transparent; font-family: inherit; }
    .rtl { direction: rtl; }
    .rtl .text-end { text-align: left !important; }

    .btn-premium {
      background: linear-gradient(135deg, var(--accent) 0%, var(--primary-light) 100%);
      border: none;
      transition: all 0.25s ease;
      color: white;
    }
    .btn-premium:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px -4px rgba(59, 130, 246, 0.5);
      color: white;
    }

    .view-mode-toggle { background: var(--bg-surface-solid, #ffffff); }
    .view-mode-toggle .btn { border: none; color: var(--text-secondary, #64748b); font-weight: 500; }
    .view-mode-toggle .btn.active { background: var(--accent); color: #ffffff; }

    .toolbar-card, .leave-card-modern, .modern-table-card {
      background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(226, 232, 240, 0.8)) !important;
    }

    .leave-card-modern {
      cursor: pointer;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .leave-card-modern:hover {
      transform: translateY(-4px);
      box-shadow: 0 14px 28px -6px rgba(0, 0, 0, 0.15) !important;
      border-color: var(--accent) !important;
    }

    .glass-input-group, .bg-surface-select {
      background: rgba(0, 0, 0, 0.03);
      border-radius: 12px;
      border: 1px solid var(--border-color, #e2e8f0) !important;
      color: var(--text-primary);
    }

    .modern-table thead th {
      border-bottom: 2px solid var(--border-color, #e2e8f0);
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--text-secondary, #64748b);
      background: transparent;
    }
    .modern-row { cursor: pointer; transition: all 0.2s ease; }
    .modern-row:hover { background-color: rgba(59, 130, 246, 0.04) !important; }

    .form-card-container {
      max-height: 0;
      opacity: 0;
      overflow: hidden;
      transition: max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
    }
    .form-card-container.show { max-height: 800px; opacity: 1; overflow: visible; }

    .modal-backdrop-custom {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(8px); z-index: 1050; display: flex; align-items: center; justify-content: center; padding: 1.5rem;
    }
    .employee-detail-modal {
      width: 100%; max-width: 620px; background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(255, 255, 255, 0.15));
    }
    .btn-close-modal {
      position: absolute; top: 1rem; inset-inline-end: 1rem; width: 36px; height: 36px;
      background: rgba(0, 0, 0, 0.25); border: none; color: white; display: flex; align-items: center; justify-content: center;
    }
    .large-avatar-circle {
      width: 64px; height: 64px; border-radius: 18px; background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px); color: white; display: flex; align-items: center; justify-content: center;
    }

    .badge-pending { background-color: rgba(245, 158, 11, 0.15); color: var(--warning); border: 1px solid rgba(245, 158, 11, 0.3); }
    .badge-approved { background-color: rgba(16, 185, 129, 0.15); color: var(--success); border: 1px solid rgba(16, 185, 129, 0.3); }
    .badge-rejected { background-color: rgba(239, 68, 68, 0.15); color: var(--danger); border: 1px solid rgba(239, 68, 68, 0.3); }
  `]
})
export class LeaveListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  leaveSvc = inject(LeaveService);
  authService = inject(AuthService);
  fb = inject(FormBuilder);

  items = signal<LeaveRow[]>([]);
  loading = signal(false);
  submitting = signal(false);
  showForm = signal(false);
  searchTerm = signal('');
  statusFilter = signal<LeaveStatus | ''>('');

  viewMode = signal<'cards' | 'table'>('table');
  selectedLeave = signal<LeaveRow | null>(null);

  form = this.fb.nonNullable.group({
    leaveType: this.fb.nonNullable.control<LeaveType>('Vacation', Validators.required),
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    reason: ['']
  });

  filteredItems = computed(() => {
    let list = this.items();
    const status = this.statusFilter();
    if (status) {
      list = list.filter(item => item.status === status);
    }
    const term = this.searchTerm().toLowerCase();
    if (term) {
      list = list.filter(item => 
        item.employeeName?.toLowerCase().includes(term) ||
        item.leaveType?.toLowerCase().includes(term) ||
        item.reason?.toLowerCase().includes(term)
      );
    }
    return list;
  });

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.loading.set(true);
    const empId = this.authService.isHR() ? undefined : this.authService.getEmployeeId();
    
    const req: Observable<PaginatedResult<LeaveRequest | EmployeeLeaveRequest>> = (empId && !this.authService.isHR())
      ? this.leaveSvc.getByEmployee(empId)
      : this.leaveSvc.getAll();

    req.subscribe({
      next: page => {
        this.items.set(page.items);
        this.loading.set(false);
      },
      error: () => {
        this.toast.show(this.ts.t().leaves.failedToLoadLeave, 'error');
        this.loading.set(false);
      }
    });
  }

  updateSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onStatusFilter(event: Event) {
    this.statusFilter.set((event.target as HTMLSelectElement).value as LeaveStatus | '');
  }

  viewLeaveDetails(item: LeaveRow) {
    this.selectedLeave.set(item);
  }

  closeLeaveDetails() {
    this.selectedLeave.set(null);
  }

  toggleForm() {
    this.showForm.update(v => !v);
  }

  closeForm() {
    this.showForm.set(false);
    this.form.reset({ leaveType: 'Vacation', startDate: '', endDate: '', reason: '' });
  }


  getLeaveGradient(status: string): string {
    switch (status) {
      case 'Approved': return 'linear-gradient(135deg, #059669 0%, var(--success) 100%)';
      case 'Rejected': return 'linear-gradient(135deg, #dc2626 0%, #f43f5e 100%)';
      default: return 'linear-gradient(135deg, #d97706 0%, var(--warning) 100%)';
    }
  }

  approve(id: number) {
    this.leaveSvc.approve(id).subscribe({
      next: () => {
        this.toast.show(this.ts.t().leaves.leaveRequestApproved, 'success');
        this.loadData();
      },
      error: () => {
        this.toast.show(this.ts.t().leaves.failedToApproveRequest, 'error');
      }
    });
  }

  reject(id: number) {
    const note = prompt(this.ts.t().leaves.rejectionReasonOptional);
    this.leaveSvc.reject(id, note || null).subscribe({
      next: () => {
        this.toast.show(this.ts.t().leaves.leaveRequestRejected, 'warning');
        this.loadData();
      },
      error: () => {
        this.toast.show(this.ts.t().leaves.failedToRejectRequest, 'error');
      }
    });
  }

  onSubmit() {
    if (this.form.invalid) return;
    const empId = this.authService.getEmployeeId();
    if (!empId) {
      this.toast.show(this.ts.t().leaves.employeeIdNotFound, 'error');
      return;
    }
    this.submitting.set(true);

    const value = this.form.getRawValue();
    const payload: SubmitLeaveDto = {
      employeeId: empId,
      leaveType: value.leaveType,
      startDate: value.startDate,
      endDate: value.endDate,
      reason: value.reason
    };

    this.leaveSvc.submit(payload).subscribe({
      next: () => {
        this.toast.show(this.ts.t().leaves.leaveRequestSubmittedSuccessfully, 'success');
        this.submitting.set(false);
        this.closeForm();
        this.loadData();
      },
      error: (err: unknown) => {
        this.toast.show(serverMessage(err) || (this.ts.t().leaves.failedToSubmitRequest), 'error');
        this.submitting.set(false);
      }
    });
  }
}
