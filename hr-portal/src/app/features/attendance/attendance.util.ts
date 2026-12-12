import { AttendanceRecord } from '../../core/models';

/** The status buckets the attendance UI colours by. */
export type ResolvedStatus = 'present' | 'late' | 'absent' | 'onLeave' | 'weekend';

/** Everything resolveItemStatus() looks at; both attendance record DTOs satisfy it. */
export type StatusSource = Pick<AttendanceRecord, 'status' | 'note' | 'clockIn'> & { lateMinutes?: number };

/**
 * Buckets one record. The note is checked first because imported sheets mark
 * weekends and leave days in free text (Arabic or English) rather than in the status.
 */
export function resolveItemStatus(item: StatusSource): ResolvedStatus {
  const note = (item.note || '').toLowerCase();
  const s = item.status.toLowerCase();

  if (s === 'weekend' || note.includes('عطلة') || note.includes('weekend') || note.includes('جمعة') || note.includes('friday') || note.includes('سبت') || note.includes('saturday')) {
    return 'weekend';
  }
  if (s.includes('leave') || note.includes('إجازة') || note.includes('أجازة') || note.includes('اجازة') || note.includes('leave')) {
    return 'onLeave';
  }
  if (s.includes('late') || (item.lateMinutes && item.lateMinutes > 0)) {
    return 'late';
  }
  if (s.includes('present') || item.clockIn) {
    return 'present';
  }
  return 'absent';
}

export interface MonthOption {
  value: number;
  nameAr: string;
  nameEn: string;
}

export const MONTHS: readonly MonthOption[] = [
  { value: 1, nameAr: 'يناير (01)', nameEn: 'January (01)' },
  { value: 2, nameAr: 'فبراير (02)', nameEn: 'February (02)' },
  { value: 3, nameAr: 'مارس (03)', nameEn: 'March (03)' },
  { value: 4, nameAr: 'أبريل (04)', nameEn: 'April (04)' },
  { value: 5, nameAr: 'مايو (05)', nameEn: 'May (05)' },
  { value: 6, nameAr: 'يونيو (06)', nameEn: 'June (06)' },
  { value: 7, nameAr: 'يوليو (07)', nameEn: 'July (07)' },
  { value: 8, nameAr: 'أغسطس (08)', nameEn: 'August (08)' },
  { value: 9, nameAr: 'سبتمبر (09)', nameEn: 'September (09)' },
  { value: 10, nameAr: 'أكتوبر (10)', nameEn: 'October (10)' },
  { value: 11, nameAr: 'نوفمبر (11)', nameEn: 'November (11)' },
  { value: 12, nameAr: 'ديسمبر (12)', nameEn: 'December (12)' }
];

/** Local calendar date as `yyyy-MM-dd`. */
export function formatDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
