import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { DepartmentService } from '../../core/services/department.service';
import { LeaveService } from '../../core/services/leave.service';
import { AttendanceService } from '../../core/services/attendance.service';
import { PayrollService } from '../../core/services/payroll.service';
import { LeaveRequest, EmployeeLeaveRequest, LeaveBalance, TardinessSummary } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';
import { TranslationService } from '../../core/services/translation.service';
import { ApiError } from '../../core/http/api-response';
import { DashboardHrStatsComponent } from './components/dashboard-hr-stats.component';
import { DashboardPendingApprovalsComponent } from './components/dashboard-pending-approvals.component';
import { DashboardShortcutsComponent } from './components/dashboard-shortcuts.component';
import { DashboardTardinessWidgetComponent } from './components/dashboard-tardiness-widget.component';
import { DashboardBalanceOverviewComponent } from './components/dashboard-balance-overview.component';
import { DashboardRecentLeavesComponent } from './components/dashboard-recent-leaves.component';

/** Home page: HR KPIs and approvals, or the employee's own tardiness and leave overview. */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    DashboardHrStatsComponent,
    DashboardPendingApprovalsComponent,
    DashboardShortcutsComponent,
    DashboardTardinessWidgetComponent,
    DashboardBalanceOverviewComponent,
    DashboardRecentLeavesComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  ts = inject(TranslationService);
  private authService = inject(AuthService);
  private employeeService = inject(EmployeeService);
  private departmentService = inject(DepartmentService);
  private leaveService = inject(LeaveService);
  private attendanceService = inject(AttendanceService);
  private payrollService = inject(PayrollService);
  private toastService = inject(ToastService);

  today = new Date();
  currentMonth = new Date().getMonth() + 1;
  currentYear = new Date().getFullYear();

  formattedDate = computed(() => {
    const locale = this.ts.isRtl() ? 'ar-EG-u-nu-latn' : 'en-US';
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(this.today);
    } catch {
      return this.today.toDateString();
    }
  });

  isHR = this.authService.isHR;
  userRole = computed(() => {
    const role = this.authService.currentUser()?.role || 'Employee';
    if (role === 'HR') {
      return this.ts.t().common.hrAdmin;
    }
    return this.ts.t().common.employee;
  });
  userName = computed(() => {
    const fullName = this.authService.currentUser()?.fullName;
    if (fullName) return fullName;
    const email = this.authService.currentUser()?.email;
    if (!email) return this.ts.t().common.user;
    const raw = email.split('@')[0];
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  // HR State
  isLoadingHR = signal(false);
  totalEmployees = signal(0);
  totalDepartments = signal(0);
  pendingLeavesCount = signal(0);
  monthlyDisbursed = signal(0);
  pendingLeaves = signal<LeaveRequest[]>([]);

  // Employee State
  isLoadingEmployee = signal(false);
  tardinessSummary = signal<TardinessSummary | null>(null);
  leaveBalances = signal<LeaveBalance[]>([]);
  myRecentLeaves = signal<EmployeeLeaveRequest[]>([]);

  ngOnInit() {
    if (this.isHR()) {
      this.loadHRDashboard();
    } else {
      this.loadEmployeeDashboard();
    }
  }

  loadHRDashboard() {
    this.isLoadingHR.set(true);

    // 1. Employees count
    this.employeeService.getAll(1, 1).subscribe({
      next: page => this.totalEmployees.set(page.totalCount)
    });

    // 2. Departments count
    this.departmentService.getAll(1, 1).subscribe({
      next: page => this.totalDepartments.set(page.totalCount)
    });

    // 3. Pending leave requests
    this.leaveService.getAll('Pending', undefined, 1, 10).subscribe({
      next: page => {
        this.isLoadingHR.set(false);
        this.pendingLeaves.set(page.items);
        this.pendingLeavesCount.set(page.totalCount);
      },
      error: () => this.isLoadingHR.set(false)
    });

    // 4. Current month payroll snapshot
    this.payrollService.getByMonth(this.currentMonth, this.currentYear).subscribe({
      next: summary => this.monthlyDisbursed.set(summary.totalNetPay)
    });
  }

  loadEmployeeDashboard() {
    const empId = this.authService.getEmployeeId();
    if (!empId) {
      this.isLoadingEmployee.set(false);
      this.tardinessSummary.set(null);
      this.leaveBalances.set([]);
      this.myRecentLeaves.set([]);
      return;
    }

    this.isLoadingEmployee.set(true);

    // 1. Tardiness for current month
    this.attendanceService.getTardiness(empId, this.currentYear, this.currentMonth).subscribe({
      next: summary => this.tardinessSummary.set(summary)
    });

    // 2. Leave balances
    this.leaveService.getBalances(empId, this.currentYear).subscribe({
      next: balances => this.leaveBalances.set(balances)
    });

    // 3. My recent requests
    this.leaveService.getByEmployee(empId, undefined, this.currentYear, 1, 5).subscribe({
      next: page => {
        this.isLoadingEmployee.set(false);
        this.myRecentLeaves.set(page.items);
      },
      error: () => this.isLoadingEmployee.set(false)
    });
  }

  quickApprove(leaveId: number) {
    this.leaveService.approve(leaveId).subscribe({
      next: () => {
        this.toastService.success(this.ts.t().dashboard.leaveApprovedSuccess);
        this.loadHRDashboard();
      },
      error: (err: unknown) => {
        // HTTP errors were already toasted by the interceptor; only `success: false` needs one here.
        if (err instanceof ApiError) {
          this.toastService.error(err.message || this.ts.t().dashboard.approvalFailed);
        }
      }
    });
  }
}
