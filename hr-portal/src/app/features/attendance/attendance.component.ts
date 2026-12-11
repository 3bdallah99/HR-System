import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { AttendanceService } from '../../core/services/attendance.service';
import { EmployeeService } from '../../core/services/employee.service';
import { DepartmentService } from '../../core/services/department.service';
import { AuthService } from '../../core/auth/auth.service';
import { serverMessage } from '../../core/http/api-response';
import {
  UploadAttendanceSheetResult,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  EmployeeAttendanceRecord,
  MonthlyAttendanceMatrix,
  TardinessSummary,
  Department,
  Employee
} from '../../core/models';
import { formatDate } from './attendance.util';
import { AttendanceDayNavigatorComponent } from './components/attendance-day-navigator.component';
import { AttendanceStatsComponent } from './components/attendance-stats.component';
import { AttendanceDailyFiltersComponent } from './components/attendance-daily-filters.component';
import { AttendanceDailyTableComponent } from './components/attendance-daily-table.component';
import { AttendanceMatrixFiltersComponent } from './components/attendance-matrix-filters.component';
import { AttendanceMonthMatrixComponent } from './components/attendance-month-matrix.component';
import { AttendanceEmployeeFiltersComponent } from './components/attendance-employee-filters.component';
import { AttendanceTardinessCardComponent } from './components/attendance-tardiness-card.component';
import { AttendanceEmployeeTimesheetComponent } from './components/attendance-employee-timesheet.component';
import { AttendanceUploadModalComponent } from './components/attendance-upload-modal.component';

type AttendanceTab = 'daily' | 'monthly' | 'employee';

/**
 * Attendance page: daily snapshot, monthly matrix and per-employee timesheet tabs,
 * plus the sheet upload. Owns all data and state; the children in ./components are presentational.
 */
@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [
    CommonModule,
    AttendanceDayNavigatorComponent,
    AttendanceStatsComponent,
    AttendanceDailyFiltersComponent,
    AttendanceDailyTableComponent,
    AttendanceMatrixFiltersComponent,
    AttendanceMonthMatrixComponent,
    AttendanceEmployeeFiltersComponent,
    AttendanceTardinessCardComponent,
    AttendanceEmployeeTimesheetComponent,
    AttendanceUploadModalComponent
  ],
  templateUrl: './attendance.component.html',
  styleUrl: './attendance.component.scss'
})
export class AttendanceComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  attendanceSvc = inject(AttendanceService);
  employeeService = inject(EmployeeService);
  departmentService = inject(DepartmentService);
  authService = inject(AuthService);

  activeTab = signal<AttendanceTab>('daily');

  // ─── Daily snapshot ──────────────────────────────────────────────────
  selectedDate = signal<string>(formatDate(new Date()));
  dailySearchTerm = signal('');
  statusFilter = signal<AttendanceStatus | ''>('');
  items = signal<AttendanceRecord[]>([]);
  totalCount = signal(0);
  page = signal(1);
  /** A whole day fits on one page. */
  pageSize = 100;
  loading = signal(false);
  stats = signal<AttendanceSummary>({ present: 0, late: 0, absent: 0, onLeave: 0 });

  /** The loaded day, narrowed by the search box (name, badge or employee id). */
  filteredDailyItems = computed(() => {
    const list = this.items();
    const term = this.dailySearchTerm().trim().toLowerCase();
    if (!term) return list;
    return list.filter(item =>
      (item.employeeName && item.employeeName.toLowerCase().includes(term)) ||
      (item.badgeNumber && item.badgeNumber.toLowerCase().includes(term)) ||
      String(item.employeeId).includes(term)
    );
  });

  // ─── Monthly matrix ──────────────────────────────────────────────────
  matrixYear = signal<number | string>(new Date().getFullYear());
  matrixMonth = signal<number | string>(new Date().getMonth() + 1);
  matrixDeptId = signal<number | undefined>(undefined);
  isPayrollCycle = signal<boolean>(false);
  matrixData = signal<MonthlyAttendanceMatrix | null>(null);
  matrixLoading = signal<boolean>(false);

  // ─── Employee timesheet ──────────────────────────────────────────────
  drillEmployeeId = signal<number | undefined>(undefined);
  drillMonth = signal<number | string>(new Date().getMonth() + 1);
  drillYear = signal<number | string>(new Date().getFullYear());
  employeeRecords = signal<EmployeeAttendanceRecord[]>([]);
  tardinessSummary = signal<TardinessSummary | null>(null);
  employeeLoading = signal<boolean>(false);

  // ─── Pickers ─────────────────────────────────────────────────────────
  employees = signal<Employee[]>([]);
  departments = signal<Department[]>([]);

  // ─── Upload & template ───────────────────────────────────────────────
  showUploadModal = signal(false);
  showTemplateMenu = signal(false);
  selectedFile = signal<File | null>(null);
  uploading = signal(false);
  uploadResult = signal<UploadAttendanceSheetResult | null>(null);

  ngOnInit() {
    if (!this.authService.isHR()) {
      // An employee only has their own monthly timesheet; the daily snapshot and the
      // matrix are HR views (the matrix API is HR-only).
      this.drillEmployeeId.set(this.authService.getEmployeeId() ?? undefined);
      this.activeTab.set('employee');
      this.loadEmployeeTimesheet();
      return;
    }
    this.loadEmployees();
    this.loadDepartments();
    this.loadData(1);
  }

  loadEmployees() {
    if (this.authService.isHR()) {
      this.employeeService.getAll(1, 1000).subscribe({
        next: page => this.employees.set(page.items),
        error: () => {}
      });
    }
  }

  loadDepartments() {
    if (this.authService.isHR()) {
      this.departmentService.getAll(1, 100).subscribe({
        next: page => this.departments.set(page.items),
        error: () => {}
      });
    }
  }

  switchTab(tab: AttendanceTab) {
    this.activeTab.set(tab);
    if (tab === 'monthly' && !this.matrixData()) {
      this.loadMonthlyMatrix();
    } else if (tab === 'employee' && this.drillEmployeeId() && this.employeeRecords().length === 0) {
      this.loadEmployeeTimesheet();
    }
  }

  // ─── Daily ───────────────────────────────────────────────────────────

  onDateChange(newDate: string) {
    this.selectedDate.set(newDate);
    this.loadData(1);
  }

  navigateDay(delta: number) {
    const cur = new Date(this.selectedDate());
    cur.setDate(cur.getDate() + delta);
    this.onDateChange(formatDate(cur));
  }

  goToToday() {
    this.onDateChange(formatDate(new Date()));
  }

  onStatusFilter(status: AttendanceStatus | '') {
    this.statusFilter.set(status);
    this.loadData(1);
  }

  loadData(pageIndex: number = 1) {
    this.page.set(pageIndex);
    this.loading.set(true);
    // An employee only ever sees their own records; HR sees everyone.
    const empId = this.authService.isHR() ? undefined : (this.authService.getEmployeeId() || undefined);
    const day = this.selectedDate();

    this.attendanceSvc.getAll(this.page(), this.pageSize, empId, day, day, this.statusFilter()).subscribe({
      next: page => {
        this.items.set(page.items);
        this.totalCount.set(page.totalCount);
        // AttendancePaginatedResult always carries the summary for the whole filtered day.
        this.stats.set(page.summary);
        this.loading.set(false);
      },
      error: () => {
        this.toast.show(this.ts.t().attendance.loadFailed, 'error');
        this.loading.set(false);
      }
    });
  }

  resetFilters() {
    this.dailySearchTerm.set('');
    this.statusFilter.set('');
    this.loadData(1);
  }

  // ─── Monthly ─────────────────────────────────────────────────────────

  togglePayrollCycle() {
    this.isPayrollCycle.update(v => !v);
    this.loadMonthlyMatrix();
  }

  loadMonthlyMatrix() {
    this.matrixLoading.set(true);
    this.attendanceSvc.getMonthlyMatrix(
      Number(this.matrixYear()),
      Number(this.matrixMonth()),
      this.matrixDeptId(),
      this.isPayrollCycle()
    ).subscribe({
      next: matrix => {
        this.matrixData.set(matrix);
        this.matrixLoading.set(false);
      },
      error: (err: unknown) => {
        this.matrixLoading.set(false);
        this.toast.show(serverMessage(err) || 'Failed to load monthly matrix', 'error');
      }
    });
  }

  // ─── Employee timesheet ──────────────────────────────────────────────

  drillDownEmployee(empId: number) {
    this.drillEmployeeId.set(empId);
    this.switchTab('employee');
    this.loadEmployeeTimesheet();
  }

  loadEmployeeTimesheet() {
    const employeeId = this.drillEmployeeId();
    if (!employeeId) return;

    this.employeeLoading.set(true);

    const y = Number(this.drillYear());
    const m = Number(this.drillMonth());
    const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    this.attendanceSvc.getByEmployee(employeeId, startDate, endDate, 1, 31).subscribe({
      next: page => {
        this.employeeRecords.set(page.items);
        this.employeeLoading.set(false);
      },
      error: () => this.employeeLoading.set(false)
    });

    this.attendanceSvc.getTardiness(employeeId, y, m).subscribe({
      next: summary => this.tardinessSummary.set(summary),
      error: () => this.tardinessSummary.set(null)
    });
  }

  // ─── Template download & sheet upload ────────────────────────────────

  toggleTemplateMenu() {
    this.showTemplateMenu.update(v => !v);
  }

  downloadTemplate(format: 'excel' | 'csv') {
    this.showTemplateMenu.set(false);
    this.attendanceSvc.downloadTemplate(format).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = format === 'excel' ? 'Attendance_Import_Template.xlsx' : 'Attendance_Import_Template.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.show(this.ts.t().attendance.templateDownloadFailed, 'error')
    });
  }

  openUploadModal() {
    this.selectedFile.set(null);
    this.uploadResult.set(null);
    this.showUploadModal.set(true);
  }

  closeUploadModal() {
    this.showUploadModal.set(false);
    this.selectedFile.set(null);
    this.uploadResult.set(null);
  }

  onFileChosen(file: File) {
    this.selectedFile.set(file);
    this.uploadResult.set(null);
  }

  clearSelectedFile() {
    this.selectedFile.set(null);
    this.uploadResult.set(null);
  }

  processUpload() {
    const file = this.selectedFile();
    if (!file) return;

    this.uploading.set(true);
    this.attendanceSvc.uploadAttendanceSheet(file).subscribe({
      next: result => {
        this.uploading.set(false);
        this.uploadResult.set(result);
        this.toast.show(this.ts.t().attendance.uploadSuccess, 'success');
        // Refresh whatever the current tab shows.
        if (this.activeTab() === 'daily') {
          this.loadData(1);
        } else if (this.activeTab() === 'monthly') {
          this.loadMonthlyMatrix();
        }
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.toast.show(serverMessage(err) || this.ts.t().attendance.sheetProcessFailed, 'error');
      }
    });
  }
}
