import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { LeaveService } from '../../core/services/leave.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

import { EmployeeLeaveRequest, LeaveRequest, LeaveStatus, LeaveType, PaginatedResult, SubmitLeaveDto } from '../../core/models';
import { serverMessage } from '../../core/http/api-response';
import { paramOneOf, paramStr, writeListState } from '../../core/util/url-state';
import { LeaveFiltersComponent } from './components/leave-filters.component';
import { LeaveFormComponent, LeaveForm } from './components/leave-form.component';
import { LeaveCardsComponent } from './components/leave-cards.component';
import { LeaveTableComponent } from './components/leave-table.component';
import { LeaveDetailsModalComponent } from './components/leave-details-modal.component';

/**
 * One row of the list. HR sees LeaveRequest (with employee/department names);
 * an employee sees EmployeeLeaveRequest, which has no names.
 */
export type LeaveRow = Omit<LeaveRequest, 'employeeName' | 'departmentName'> & {
  employeeName?: string;
  departmentName?: string;
};

/** Leave requests: HR sees and decides everyone's, an employee sees and submits their own. */
@Component({
  selector: 'app-leave-list',
  standalone: true,
  imports: [LeaveFiltersComponent, LeaveFormComponent, LeaveCardsComponent, LeaveTableComponent, LeaveDetailsModalComponent],
  templateUrl: './leave-list.component.html',
  styleUrl: './leave-list.component.scss'
})
export class LeaveListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  leaveSvc = inject(LeaveService);
  confirmDialog = inject(ConfirmDialogService);
  authService = inject(AuthService);
  fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  items = signal<LeaveRow[]>([]);
  loading = signal(false);
  submitting = signal(false);
  showForm = signal(false);
  searchTerm = signal('');
  statusFilter = signal<LeaveStatus | ''>('');

  viewMode = signal<'cards' | 'table'>('table');
  selectedLeave = signal<LeaveRow | null>(null);

  form: LeaveForm = this.fb.nonNullable.group({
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
    // ?q=&status= : filtering is client-side, so restoring them needs no reload.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.searchTerm.set(paramStr(params, 'q'));
      this.statusFilter.set(paramOneOf<LeaveStatus>(params, 'status', ['Pending', 'Approved', 'Rejected']));
    });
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

  onSearch(term: string) {
    this.searchTerm.set(term);
    this.writeUrl();
  }

  onStatusFilter(status: LeaveStatus | '') {
    this.statusFilter.set(status);
    this.writeUrl();
  }

  private writeUrl() {
    writeListState(this.router, this.route, { q: this.searchTerm(), status: this.statusFilter() });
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

  /** An employee withdraws one of their own pending requests. */
  async cancel(id: number) {
    const empId = this.authService.getEmployeeId();
    if (!empId) return;
    if (!(await this.confirmDialog.confirm({
      title: this.ts.t().leaves.confirmCancelRequest,
      message: this.ts.t().leaves.cancelRequestNote,
      confirmText: this.ts.t().leaves.cancelRequest,
      cancelText: this.ts.t().common.close
    }))) return;
    this.leaveSvc.cancel(id, empId).subscribe({
      next: () => {
        this.toast.show(this.ts.t().leaves.leaveRequestCancelled, 'success');
        this.loadData();
      },
      error: (err: unknown) => {
        this.toast.show(serverMessage(err) || this.ts.t().leaves.failedToCancelRequest, 'error');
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
