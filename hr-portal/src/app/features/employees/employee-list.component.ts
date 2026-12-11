import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, EMPTY, catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmployeeService } from '../../core/services/employee.service';
import { DepartmentService } from '../../core/services/department.service';
import { PositionService } from '../../core/services/position.service';
import { TranslationService } from '../../core/services/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { CurrencyService } from '../../core/services/currency.service';
import { AvatarComponent, avatarGradient, initialsOf } from '../../shared/ui/avatar.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PaginatorComponent } from '../../shared/ui/paginator.component';

import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AvatarComponent, StatusBadgeComponent, EmptyStateComponent, PaginatorComponent, AppDatePipe],
  template: `
    <div class="page-container" [class.rtl]="ts.isRtl()">
      <!-- Top Header & Actions -->
      <div class="hr-page-header mb-4">
        <div class="header-content">
          <h2 class="page-title mb-0">{{ ts.t().employees.employeeDirectory }}</h2>
          <p class="page-subtitle mb-0">{{ ts.t().employees.manageAndViewAll }}</p>
        </div>

        <div class="header-actions">
          <!-- View Mode Switcher -->
          <div class="view-mode-toggle btn-group p-1 rounded-pill bg-surface border">
            <button class="btn btn-sm rounded-pill px-3" [class.active]="viewMode() === 'table'" (click)="viewMode.set('table')">
              <i class="fas fa-list me-1"></i> {{ ts.t().employees.table }}
            </button>
            <button class="btn btn-sm rounded-pill px-3" [class.active]="viewMode() === 'cards'" (click)="viewMode.set('cards')">
              <i class="fas fa-th-large me-1"></i> {{ ts.t().employees.cards }}
            </button>
          </div>

          <!-- Add Button -->
          <button class="btn btn-primary d-flex align-items-center gap-2" (click)="toggleForm()">
            <i class="fas fa-user-plus"></i>
            {{ ts.t().employees.addEmployee }}
          </button>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="hr-filter-bar mb-4" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)) auto; align-items: end;">
        <!-- Search Input -->
        <div class="filter-item">
          <label class="filter-label">{{ ts.t().employees.quickSearch }}</label>
          <div class="input-group">
            <span class="input-group-text bg-transparent border-end-0 text-muted">
              <i class="fas fa-search"></i>
            </span>
            <input type="text" class="form-control border-start-0" 
                   [placeholder]="ts.t().employees.searchByNameEmail"
                   [value]="searchTerm()" (input)="updateSearch($event)">
          </div>
        </div>

        <!-- Department Filter -->
        <div class="filter-item">
          <label class="filter-label">{{ ts.t().employees.department }}</label>
          <select class="form-select" (change)="onFilterDepartment($event)">
            <option value="">{{ ts.t().employees.allDepartments }}</option>
            @for (dept of departments(); track dept.id) {
              <option [value]="dept.id">{{ dept.name }}</option>
            }
          </select>
        </div>

        <!-- Total Count Badge -->
        <div class="filter-item text-md-end text-muted small align-self-center pb-2">
          <span>{{ ts.t().employees.total }} <strong class="text-primary financial-num">{{ totalCount() }}</strong> {{ ts.t().employees.employees }}</span>
        </div>
      </div>

      <!-- Slide-in Add/Edit Form Card -->
      <div class="form-card-container mb-4" [class.show]="showForm()">
        <div class="card premium-card border-0 shadow-lg rounded-4 overflow-hidden">
          <div class="card-header border-0 bg-gradient-primary text-white p-4">
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <h5 class="fw-bold mb-1">
                  {{ editingId() ? (ts.t().employees.editEmployee) : (ts.t().employees.newEmployeeRegistration) }}
                </h5>
                <p class="small text-white-50 mb-0">{{ ts.t().employees.fillInTheBasic }}</p>
              </div>
              <button class="btn btn-sm btn-light btn-close-white rounded-circle" (click)="closeForm()">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>

          <div class="card-body p-4">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
              <div class="row g-3">
                <div class="col-md-6">
                  <div class="form-floating">
                    <input type="text" class="form-control rounded-3" id="name" formControlName="name" placeholder=" ">
                    <label for="name">{{ ts.t().employees.fullName }} *</label>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="form-floating">
                    <input type="email" class="form-control rounded-3" id="email" formControlName="email" placeholder=" ">
                    <label for="email">{{ ts.t().employees.email }} *</label>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="form-floating">
                    <input type="text" class="form-control rounded-3" id="phone" formControlName="phone" placeholder=" ">
                    <label for="phone">{{ ts.t().employees.phone }} *</label>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="form-floating">
                    <input type="text" class="form-control rounded-3" id="address" formControlName="address" placeholder=" ">
                    <label for="address">{{ ts.t().employees.address }} *</label>
                  </div>
                </div>

                <div class="col-md-4">
                  <div class="form-floating">
                    <input type="date" class="form-control rounded-3" id="hireDate" formControlName="hireDate" placeholder=" ">
                    <label for="hireDate">{{ ts.t().employees.hireDate }} *</label>
                  </div>
                </div>

                <div class="col-md-4">
                  <div class="form-floating">
                    <select class="form-select rounded-3" id="departmentId" formControlName="departmentId" (change)="onDepartmentChange()">
                      <option [ngValue]="null" disabled selected>{{ ts.t().employees.selectDepartment }}</option>
                      @for (dept of departments(); track dept.id) {
                        <option [value]="dept.id">{{ dept.name }}</option>
                      }
                    </select>
                    <label for="departmentId">{{ ts.t().employees.department }} *</label>
                  </div>
                </div>

                <div class="col-md-4">
                  <div class="form-floating">
                    <select class="form-select rounded-3" id="positionId" formControlName="positionId">
                      <option [ngValue]="null" disabled selected>{{ ts.t().employees.selectPosition }}</option>
                      @for (pos of filteredPositions(); track pos.id) {
                        <option [value]="pos.id">{{ pos.title }} ({{ pos.departmentName || (pos.baseSalary | number:'1.2-2') + ' ' + currency.currencySymbol() }})</option>
                      }
                    </select>
                    <label for="positionId">{{ ts.t().employees.position }} *</label>
                  </div>
                </div>

                <!-- Active Status Toggle -->
                <div class="col-12">
                  <div class="form-check form-switch p-3 bg-muted rounded-3 d-flex align-items-center justify-content-between">
                    <div>
                      <label class="form-check-label fw-bold mb-0 cursor-pointer" for="empIsActive">
                        {{ ts.t().employees.employeeActiveStatus }}
                      </label>
                      <div class="text-muted small">
                        {{ form.get('isActive')?.value 
                          ? (ts.t().employees.employeeIsActiveAnd) 
                          : (ts.t().employees.employeeIsInactiveAnd) }}
                      </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                      <span class="badge" [ngClass]="form.get('isActive')?.value ? 'bg-success' : 'bg-secondary'">
                        {{ form.get('isActive')?.value ? (ts.t().employees.active) : (ts.t().employees.inactive) }}
                      </span>
                      <input class="form-check-input fs-5 m-0 cursor-pointer" type="checkbox" role="switch" id="empIsActive" formControlName="isActive">
                    </div>
                  </div>
                </div>
              </div>

              <div class="d-flex justify-content-end mt-4 gap-2">
                <button type="button" class="btn btn-light rounded-pill px-4" (click)="closeForm()">
                  {{ ts.t().common.cancel }}
                </button>
                <button type="submit" class="btn btn-primary btn-premium rounded-pill px-5" [disabled]="form.invalid || submitting()">
                  <i class="fas fa-spinner fa-spin me-2" *ngIf="submitting()"></i>
                  {{ ts.t().employees.saveEmployee }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- VIEW 1: Modern Interactive Cards Grid -->
      @if (viewMode() === 'cards') {
        <div class="row g-4 mb-4">
          <!-- Skeleton Loading -->
          @if (loading()) {
            @for (i of [1,2,3,4,5,6]; track i) {
              <div class="col-12 col-md-6 col-xl-4">
                <div class="employee-card-modern p-4 rounded-4 shadow-sm">
                  <div class="d-flex gap-3 align-items-center mb-3">
                    <div class="skeleton-circle"></div>
                    <div class="flex-grow-1">
                      <div class="skeleton-text w-75 mb-2"></div>
                      <div class="skeleton-text w-50"></div>
                    </div>
                  </div>
                  <div class="skeleton-text w-100 mb-2"></div>
                  <div class="skeleton-text w-75"></div>
                </div>
              </div>
            }
          }

          <!-- Actual Employee Cards -->
          @if (!loading() && data().length > 0) {
            @for (item of data(); track item.id) {
              <div class="col-12 col-md-6 col-xl-4">
                <div class="employee-card-modern p-4 rounded-4 shadow-sm position-relative" (click)="viewEmployeeDetails(item)">
                  <!-- Top Row: Avatar + Info + Actions -->
                  <div class="d-flex justify-content-between align-items-start mb-3">
                    <div class="d-flex gap-3 align-items-center">
                      <app-avatar [name]="item.name" [seed]="item.id" />
                      <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                          <h5 class="fw-bold mb-0 text-card-title">{{ item.name }}</h5>
                          <app-status-badge [status]="item.isActive" size="sm" />
                        </div>
                        <span class="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-1">
                          {{ item.positionTitle || ts.t().common.employee }}
                        </span>
                      </div>
                    </div>

                    <!-- Quick Action Menu -->
                    <div class="dropdown" (click)="$event.stopPropagation()">
                      <button class="btn btn-sm btn-icon btn-light rounded-circle" (click)="edit(item)" [title]="ts.t().common.edit" [attr.aria-label]="ts.t().common.edit">
                        <i class="fas fa-pen text-primary"></i>
                      </button>
                      <button class="btn btn-sm btn-icon btn-light rounded-circle ms-1" (click)="delete(item.id)" [title]="ts.t().common.delete" [attr.aria-label]="ts.t().common.delete">
                        <i class="fas fa-trash text-danger"></i>
                      </button>
                    </div>
                  </div>

                  <!-- Details Pill Grid -->
                  <div class="details-pill-grid mb-3">
                    <div class="pill-item">
                      <i class="fas fa-building text-primary opacity-75"></i>
                      <span>{{ item.departmentName || '-' }}</span>
                    </div>
                    <div class="pill-item">
                      <i class="fas fa-phone text-success opacity-75"></i>
                      <span dir="ltr">{{ item.phone }}</span>
                    </div>
                    <div class="pill-item">
                      <i class="fas fa-envelope text-info opacity-75"></i>
                      <span class="text-truncate" style="max-width: 140px;">{{ item.email }}</span>
                    </div>
                    <div class="pill-item">
                      <i class="fas fa-wallet text-warning opacity-75"></i>
                      <span class="fw-bold">{{ item.baseSalary | number:'1.2-2' }} {{ currency.currencySymbol() }}</span>
                    </div>
                  </div>

                  <!-- Footer: View Details hint -->
                  <div class="card-footer-action pt-3 border-top d-flex justify-content-between align-items-center text-muted small">
                    <span><i class="fas fa-calendar-alt me-1"></i> {{ item.hireDate | appDate:'mediumDate' }}</span>
                    <span class="text-primary fw-bold click-hint">
                      {{ ts.t().employees.viewProfile }} <i class="fas" [class.fa-arrow-left]="ts.isRtl()" [class.fa-arrow-right]="!ts.isRtl()"></i>
                    </span>
                  </div>
                </div>
              </div>
            }
          }
        </div>
      }

      <!-- VIEW 2: Ultra-Modern Floating Table -->
      @if (viewMode() === 'table') {
        <div class="hr-table-card mb-4">
          <div class="table-responsive">
            <table class="hr-table">
              <thead>
                <tr>
                  <th>{{ ts.t().common.employee }}</th>
                  <th>{{ ts.t().employees.department }}</th>
                  <th>{{ ts.t().employees.position }}</th>
                  <th>{{ ts.t().employees.email }}</th>
                  <th>{{ ts.t().employees.phone }}</th>
                  <th>{{ ts.t().employees.salary }}</th>
                  <th class="text-end">{{ ts.t().common.actions }}</th>
                </tr>
              </thead>
              <tbody>
                <!-- Loading Skeletons -->
                @if (loading()) {
                  @for (i of [1,2,3,4,5]; track i) {
                    <tr>
                      <td><div class="skeleton-text w-75"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-75"></div></td>
                      <td><div class="skeleton-text w-50"></div></td>
                      <td><div class="skeleton-text w-25"></div></td>
                      <td class="text-end"><div class="skeleton-text w-50 d-inline-block"></div></td>
                    </tr>
                  }
                }

                <!-- Rows -->
                @if (!loading() && data().length > 0) {
                  @for (item of data(); track item.id) {
                    <tr class="modern-row" (click)="viewEmployeeDetails(item)">
                      <!-- Name & Avatar -->
                      <td>
                        <div class="d-flex align-items-center">
                          <app-avatar class="me-3" [class.ms-3]="ts.isRtl()" [class.me-3]="!ts.isRtl()" [name]="item.name" [seed]="item.id" />
                          <div>
                            <div class="d-flex align-items-center gap-2">
                              <span class="fw-bold text-card-title hover-underline">{{ item.name }}</span>
                              <app-status-badge [status]="item.isActive" size="sm" />
                            </div>
                            <small class="text-muted d-block">{{ item.address || '-' }}</small>
                          </div>
                        </div>
                      </td>

                      <!-- Department -->
                      <td>
                        <span class="hr-badge badge-neutral">
                          <i class="fas fa-building me-1 opacity-75"></i> {{ item.departmentName || '-' }}
                        </span>
                      </td>

                      <!-- Position -->
                      <td>
                        <span class="hr-badge badge-info">
                          <i class="fas fa-briefcase me-1 opacity-75"></i> {{ item.positionTitle || '-' }}
                        </span>
                      </td>

                      <!-- Email -->
                      <td class="text-muted">
                        <span class="d-flex align-items-center">
                          <i class="fas fa-envelope text-muted me-2 opacity-50"></i> {{ item.email }}
                        </span>
                      </td>

                      <!-- Phone -->
                      <td class="text-muted financial-num" dir="ltr">
                        {{ item.phone }}
                      </td>

                      <!-- Base Salary -->
                      <td>
                        <span class="financial-num fw-bold text-success">
                          {{ item.baseSalary | number:'1.2-2' }} {{ currency.currencySymbol() }}
                        </span>
                      </td>

                      <!-- Actions -->
                      <td class="text-end" (click)="$event.stopPropagation()">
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
                  }
                }

                <!-- Empty State -->
                @if (!loading() && data().length === 0) {
                  <tr>
                    <td colspan="7" class="text-center py-5">
                      <app-empty-state icon="fa-users"
                                       [title]="ts.t().employees.noEmployeesFound"
                                       [message]="ts.t().employees.tryAdjustingYourSearch" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Pagination -->
      @if (!loading()) {
        <app-paginator [page]="page()" [pageSize]="pageSize()" [total]="totalCount()" (pageChange)="goToPage($event)" />
      }

      <!-- ======================================================== -->
      <!-- SLIDING EMPLOYEE PROFILE DETAILS MODAL / CARD OVERLAY -->
      <!-- ======================================================== -->
      @if (selectedEmployee()) {
        <div class="modal-backdrop-custom" (click)="closeEmployeeDetails()">
          <div class="employee-detail-modal shadow-2xl rounded-4 overflow-hidden" (click)="$event.stopPropagation()">
            <!-- Banner Header -->
            <div class="modal-profile-banner p-4 text-white position-relative" [style.background]="avatarGradient(selectedEmployee().id)">
              <button class="btn-close-modal rounded-circle" (click)="closeEmployeeDetails()">
                <i class="fas fa-times"></i>
              </button>

              <div class="d-flex align-items-center gap-4 mt-3">
                <div class="large-avatar-circle shadow-lg">
                  {{ initialsOf(selectedEmployee().name) }}
                  <span class="status-indicator" [class.online]="selectedEmployee().isActive" [class.offline]="!selectedEmployee().isActive"></span>
                </div>
                <div>
                  <div class="d-flex align-items-center gap-2 mb-1">
                    <h3 class="fw-bold mb-0">{{ selectedEmployee().name }}</h3>
                    <span class="badge rounded-pill" [ngClass]="selectedEmployee().isActive ? 'bg-success' : 'bg-danger'" style="font-size: 0.75rem;">
                      {{ selectedEmployee().isActive ? (ts.t().employees.active) : (ts.t().employees.inactive) }}
                    </span>
                  </div>
                  <div class="d-flex gap-2 flex-wrap">
                    <span class="badge bg-surface text-strong rounded-pill px-3 py-1 shadow-sm">
                      <i class="fas fa-briefcase text-primary me-1"></i> {{ selectedEmployee().positionTitle || ts.t().common.employee }}
                    </span>
                    <span class="badge bg-black bg-opacity-25 text-white rounded-pill px-3 py-1">
                      <i class="fas fa-building me-1"></i> {{ selectedEmployee().departmentName || ts.t().employees.department }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Profile Info Body -->
            <div class="modal-profile-body p-4">
              <h6 class="text-uppercase text-muted fw-bold mb-3 small letter-spacing-1">
                {{ ts.t().employees.employeeDetails }}
              </h6>

              <div class="row g-3 mb-4">
                <!-- Email -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-primary bg-primary bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-envelope"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.emailAddress }}</small>
                        <span class="fw-bold d-block text-break" [title]="selectedEmployee().email">{{ selectedEmployee().email }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Phone -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-success bg-success bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-phone"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.phoneNumber }}</small>
                        <span class="fw-bold d-block" dir="ltr">{{ selectedEmployee().phone || (ts.t().employees.notSpecified) }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Address -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-danger bg-danger bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-map-marker-alt"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.address }}</small>
                        <span class="fw-bold d-block text-break">{{ selectedEmployee().address || (ts.t().employees.notSpecified) }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Hire Date -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-warning bg-warning bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-calendar-check"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.hireDate }}</small>
                        <span class="fw-bold d-block">{{ selectedEmployee().hireDate | appDate:'fullDate' }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Base Salary -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-success bg-success bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-money-bill-wave"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.baseSalary }}</small>
                        <span class="fw-bold text-success fs-5 d-block">{{ selectedEmployee().baseSalary | number:'1.2-2' }} {{ currency.currencySymbol() }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Department / Position -->
                <div class="col-md-6">
                  <div class="info-box p-3 rounded-3 bg-surface border h-100">
                    <div class="d-flex align-items-center gap-3">
                      <div class="info-icon text-info bg-info bg-opacity-10 rounded-circle flex-shrink-0">
                        <i class="fas fa-id-card"></i>
                      </div>
                      <div class="info-content">
                        <small class="text-muted d-block">{{ ts.t().employees.employeeId }}</small>
                        <span class="fw-bold d-block" dir="ltr">#EMP-{{ selectedEmployee().id }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="d-flex justify-content-end gap-2 pt-3 border-top">
                <button class="btn btn-outline-danger rounded-pill px-4" (click)="delete(selectedEmployee().id); closeEmployeeDetails()">
                  <i class="fas fa-trash me-1"></i> {{ ts.t().common.delete }}
                </button>
                <button class="btn btn-primary btn-premium rounded-pill px-4" (click)="edit(selectedEmployee()); closeEmployeeDetails()">
                  <i class="fas fa-pen me-1"></i> {{ ts.t().employees.editProfile }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-container {
      padding: 1.5rem 0;
      background-color: transparent;
      font-family: inherit;
    }
    .rtl { direction: rtl; }
    .rtl .text-end { text-align: left !important; }

    /* Animated gradient button */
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

    /* View Switcher */
    .view-mode-toggle {
      background: var(--bg-surface-solid, #ffffff);
    }
    .view-mode-toggle .btn {
      border: none;
      color: var(--text-secondary, #64748b);
      font-weight: 500;
      transition: all 0.2s ease;
    }
    .view-mode-toggle .btn.active {
      background: var(--accent);
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(59, 130, 246, 0.3);
    }

    /* Toolbar Card */
    .toolbar-card {
      background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(226, 232, 240, 0.8)) !important;
    }
    .glass-input-group {
      background: rgba(0, 0, 0, 0.03);
      border-radius: 12px;
      border: 1px solid var(--border-color, #e2e8f0);
    }
    .bg-surface-select {
      background-color: rgba(0, 0, 0, 0.03);
      border: 1px solid var(--border-color, #e2e8f0) !important;
      color: var(--text-primary);
    }

    /* Employee Modern Cards */
    .employee-card-modern {
      background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(226, 232, 240, 0.8));
      cursor: pointer;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .employee-card-modern:hover {
      transform: translateY(-4px);
      box-shadow: 0 14px 28px -6px rgba(0, 0, 0, 0.15) !important;
      border-color: var(--accent) !important;
    }
    .text-card-title {
      color: var(--text-primary, #0f172a);
    }
    .employee-card-modern:hover .click-hint {
      transform: translateX(-4px);
    }

    .details-pill-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
    }
    .pill-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      background: rgba(0, 0, 0, 0.02);
      border-radius: 8px;
      font-size: 0.8rem;
      color: var(--text-secondary, #64748b);
    }

    /* Modern Table Rows */
    .modern-table-card {
      background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(226, 232, 240, 0.8)) !important;
    }
    .modern-table thead th {
      border-bottom: 2px solid var(--border-color, #e2e8f0);
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary, #64748b);
      background: transparent;
    }
    .modern-row {
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .modern-row:hover {
      background-color: rgba(59, 130, 246, 0.04) !important;
    }
    .modern-row:hover .hover-underline {
      color: var(--accent) !important;
    }

    /* Skeleton loaders */
    .skeleton-circle {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: linear-gradient(90deg, #e2e8f0 25%, #cbd5e1 50%, #e2e8f0 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }
    .skeleton-text {
      height: 12px;
      background: linear-gradient(90deg, #e2e8f0 25%, #cbd5e1 50%, #e2e8f0 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 4px;
    }
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Modal / Profile Card Overlay */
    .modal-backdrop-custom {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(8px);
      z-index: 1050;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      animation: fadeIn 0.25s ease-out;
    }
    .employee-detail-modal {
      width: 100%;
      max-width: 650px;
      background: var(--bg-surface-solid, #ffffff);
      border: 1px solid var(--border-color, rgba(255, 255, 255, 0.15));
      animation: scaleUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes scaleUp {
      from { transform: scale(0.95) translateY(15px); opacity: 0; }
      to { transform: scale(1) translateY(0); opacity: 1; }
    }
    .btn-close-modal {
      position: absolute;
      top: 1rem;
      inset-inline-end: 1rem;
      width: 36px;
      height: 36px;
      background: rgba(0, 0, 0, 0.25);
      border: none;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }
    .btn-close-modal:hover {
      background: rgba(0, 0, 0, 0.45);
      transform: rotate(90deg);
    }
    .large-avatar-circle {
      width: 72px;
      height: 72px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      color: white;
      font-size: 1.75rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid rgba(255, 255, 255, 0.5);
      position: relative;
    }
    .status-indicator {
      position: absolute;
      bottom: -2px;
      inset-inline-end: -2px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 2px solid white;
    }
    .status-indicator.online {
      background: var(--success);
    }
    .status-indicator.offline {
      background: var(--danger);
    }

    .info-box {
      transition: all 0.2s ease;
    }
    .info-content {
      min-width: 0;
      flex: 1 1 0%;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .info-icon {
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      flex-shrink: 0;
    }

    .btn-icon {
      width: 32px;
      height: 32px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .form-card-container {
      max-height: 0;
      opacity: 0;
      overflow: hidden;
      transition: max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
    }
    .form-card-container.show {
      max-height: 1000px;
      opacity: 1;
      overflow: visible;
    }
  `]
})
export class EmployeeListComponent implements OnInit {
  ts = inject(TranslationService);
  toast = inject(ToastService);
  confirmDialog = inject(ConfirmDialogService);
  svc = inject(EmployeeService);
  deptSvc = inject(DepartmentService);
  posSvc = inject(PositionService);
  currency = inject(CurrencyService);
  fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  // Typing pauses 300 ms before searching; switchMap drops any older request still in flight,
  // so a slow earlier response can never overwrite newer results.
  private search$ = new Subject<string>();
  private reload$ = new Subject<void>();

  data = signal<any[]>([]);
  departments = signal<any[]>([]);
  positions = signal<any[]>([]);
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
  selectedEmployee = signal<any | null>(null);

  page = signal(1);
  pageSize = signal(12);

  form: FormGroup = this.fb.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    address: ['', Validators.required],
    hireDate: ['', Validators.required],
    departmentId: [null, Validators.required],
    positionId: [null, Validators.required],
    isActive: [true]
  });

  filteredPositions = computed(() => {
    const selectedDeptId = this.form.get('departmentId')?.value;
    if (!selectedDeptId) return this.positions();
    return this.positions().filter(p => !p.departmentId || p.departmentId === Number(selectedDeptId));
  });

  // Shared helpers, used by the profile banner in the template.
  readonly avatarGradient = avatarGradient;
  readonly initialsOf = initialsOf;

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
    ).subscribe((res: any) => {
      const items = res.data?.items || (Array.isArray(res.data) ? res.data : (res.data?.items || res.items || []));
      this.data.set(items);
      this.totalCount.set((res.data?.totalCount ?? res.totalCount) ?? items.length);
      this.loading.set(false);
    });

    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(term => {
      this.searchTerm.set(term);
      this.page.set(1);
      this.loadData();
    });

    this.loadData();
    this.loadDropdowns();
  }

  loadDropdowns() {
    this.deptSvc.getAll(1, 100).subscribe({
      next: (res: any) => {
        const items = res.data?.items || (Array.isArray(res.data) ? res.data : []);
        this.departments.set(items);
      }
    });

    this.posSvc.getAll(1, 100).subscribe({
      next: (res: any) => {
        const items = res.data?.items || (Array.isArray(res.data) ? res.data : []);
        this.positions.set(items);
      }
    });
  }

  onDepartmentChange() {
    const currentPosId = this.form.get('positionId')?.value;
    const available = this.filteredPositions();
    if (currentPosId && !available.some(p => p.id === currentPosId)) {
      this.form.get('positionId')?.setValue(null);
    }
  }

  onFilterDepartment(event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedDepartmentId.set(val ? Number(val) : null);
    this.page.set(1);
    this.loadData();
  }

  loadData() {
    this.reload$.next();
  }

  updateSearch(event: Event) {
    this.search$.next((event.target as HTMLInputElement).value);
  }

  viewEmployeeDetails(item: any) {
    this.selectedEmployee.set(item);
  }

  closeEmployeeDetails() {
    this.selectedEmployee.set(null);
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

  edit(item: any) {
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
      isActive: item.isActive !== undefined ? item.isActive : true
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
        error: () => {
          this.toast.show(this.ts.t().employees.failedToDeleteEmployee, 'error');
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
    const payload = {
      ...this.form.value,
      departmentId: Number(this.form.value.departmentId),
      positionId: Number(this.form.value.positionId),
      isActive: Boolean(this.form.value.isActive),
      managerId: id ? this.editingManagerId() : null
    };

    const req = id ? this.svc.update(id, payload) : this.svc.create(payload);

    (req as any).subscribe({
      next: () => {
        this.toast.show(this.ts.t().employees.employeeSavedSuccessfully, 'success');
        this.submitting.set(false);
        this.closeForm();
        this.loadData();
      },
      error: (err: any) => {
        this.toast.show(err?.error?.message || (this.ts.t().employees.failedToSaveEmployee), 'error');
        this.submitting.set(false);
      }
    });
  }

  goToPage(page: number) {
    this.page.set(page);
    this.loadData();
  }
}
