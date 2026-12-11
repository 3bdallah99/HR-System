import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslationService } from '../../core/services/translation.service';
import { PayrollService } from '../../core/services/payroll.service';
import { AuthService } from '../../core/auth/auth.service';
import { PayrollSlip, PayrollSummaryItem } from '../../core/models';
import { paramInt, writeListState } from '../../core/util/url-state';
import { PayslipFiltersComponent } from './components/payslip-filters.component';
import { PayslipSummaryComponent } from './components/payslip-summary.component';
import { PayslipTableComponent } from './components/payslip-table.component';
import { PayslipDetailModalComponent } from './components/payslip-detail-modal.component';

/**
 * One table row. HR sees PayrollSummaryItem; an employee sees their own PayrollSlip,
 * which has no employee/department/position fields (employeeId/Name are filled in here).
 */
export type PayslipRow = Pick<
  PayrollSummaryItem,
  | 'id' | 'employeeId' | 'employeeName' | 'basicSalary' | 'grossPay' | 'overtimePay'
  | 'housingAllowance' | 'transportationAllowance' | 'mealAllowance' | 'otherAllowances'
  | 'absenceDeduction' | 'tardinessDeduction' | 'socialInsurance' | 'taxAmount' | 'otherDeductions'
  | 'totalDeductions' | 'netPay' | 'daysPresent' | 'daysAbsent' | 'paymentDate'
> & { departmentName?: string; positionTitle?: string; month?: number };

/** The KPI cards above the table. */
export interface PayslipTotals {
  totalBasicSalary: number;
  totalGrossPay: number;
  totalOvertimePay: number;
  totalDeductions: number;
  totalNetPay: number;
  totalEmployees: number;
}

/** Payslips: HR sees a month's run for everyone, an employee sees their own slips. */
@Component({
  selector: 'app-payslip-list',
  standalone: true,
  imports: [PayslipFiltersComponent, PayslipSummaryComponent, PayslipTableComponent, PayslipDetailModalComponent],
  templateUrl: './payslip-list.component.html',
  styleUrl: './payslip-list.component.scss'
})
export class PayslipListComponent implements OnInit {
  ts = inject(TranslationService);
  payrollService = inject(PayrollService);
  authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  t = computed(() => this.ts.t());
  isRtl = computed(() => this.ts.isRtl());

  month = signal<number>(new Date().getMonth() + 1);
  year = signal<number>(new Date().getFullYear());
  
  payslips = signal<PayslipRow[]>([]);
  summary = signal<PayslipTotals | null>(null);
  loading = signal<boolean>(false);
  selectedSlip = signal<PayslipRow | null>(null);

  cycleRange = computed(() => {
    const m = this.month();
    const y = this.year();
    if (!m || !y) return '';
    let prevM = m - 1;
    let prevY = y;
    if (prevM === 0) {
      prevM = 12;
      prevY = y - 1;
    }
    const pad = (n: number) => n.toString().padStart(2, '0');
    const startStr = `26/${pad(prevM)}/${prevY}`;
    const endStr = `25/${pad(m)}/${y}`;
    if (this.isRtl()) {
      return `الدورة المالية: ${startStr} إلى ${endStr}`;
    }
    return `Payroll Cycle: ${startStr} to ${endStr}`;
  });

  ngOnInit() {
    // ?month=&year= : the first emission does the initial load; later ones come from
    // Back/Forward or a link to this page. Our own writes match the state, so they're skipped.
    let loaded = false;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const now = new Date();
      const m = paramInt(params, 'month');
      const month = m && m <= 12 ? m : now.getMonth() + 1;
      const year = paramInt(params, 'year') ?? now.getFullYear();
      if (loaded && month === this.month() && year === this.year()) return;
      loaded = true;
      this.month.set(month);
      this.year.set(year);
      this.fetch();
    });
  }

  /** Search button: remember the period in the URL, then load it. */
  loadPayslips() {
    writeListState(this.router, this.route, { month: this.month(), year: this.year() });
    this.fetch();
  }

  private fetch() {
    this.loading.set(true);

    if (this.authService.isHR()) {
      this.payrollService.getByMonth(this.month(), this.year()).subscribe({
        next: data => {
          this.loading.set(false);
          this.summary.set({
            totalBasicSalary: data.totalBasicSalary,
            totalGrossPay: data.totalGrossPay,
            totalOvertimePay: data.totalOvertimePay,
            totalDeductions: data.totalDeductions,
            totalNetPay: data.totalNetPay,
            // Was `data.totalEmployees`, which the DTO doesn't have (always showed 0).
            totalEmployees: data.payslipsCount
          });
          this.payslips.set(data.payslips);
        },
        error: () => {
          this.loading.set(false);
          this.summary.set(null);
          this.payslips.set([]);
        }
      });
    } else {
      const empId = this.authService.getEmployeeId();
      if (!empId) {
        this.loading.set(false);
        this.summary.set(null);
        this.payslips.set([]);
        return;
      }

      this.payrollService.getByEmployee(empId, this.year()).subscribe({
        next: page => {
          this.loading.set(false);
          // PayrollSlip carries no employee fields; label the rows with the signed-in user.
          const user = this.authService.currentUser();
          const employeeName = user?.fullName || user?.email?.split('@')?.[0] || `Employee #${empId}`;
          const listWithMeta: PayslipRow[] = page.items.map((item: PayrollSlip) => ({
            ...item,
            employeeId: empId,
            employeeName
          }));
          const filtered = listWithMeta.filter(item => item.month === this.month());
          const displayList = filtered.length > 0 ? filtered : (this.month() ? [] : listWithMeta);
          this.payslips.set(displayList);

          if (displayList.length > 0) {
            const totalGross = displayList.reduce((sum, s) => sum + (s.grossPay || 0), 0);
            const totalDeductions = displayList.reduce((sum, s) => sum + (s.totalDeductions || 0), 0);
            const totalNet = displayList.reduce((sum, s) => sum + (s.netPay || 0), 0);
            this.summary.set({
              totalBasicSalary: displayList[0]?.basicSalary || 0,
              totalGrossPay: totalGross,
              totalOvertimePay: displayList[0]?.overtimePay || 0,
              totalDeductions: totalDeductions,
              totalNetPay: totalNet,
              totalEmployees: 1
            });
          } else {
            this.summary.set(null);
          }
        },
        error: () => {
          this.loading.set(false);
          this.summary.set(null);
          this.payslips.set([]);
        }
      });
    }
  }

  openDetail(slip: PayslipRow) {
    this.selectedSlip.set(slip);
  }

  closeDetail() {
    this.selectedSlip.set(null);
  }

  printSlip() {
    window.print();
  }
}
