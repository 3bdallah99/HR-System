import { Component, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { UploadAttendanceSheetResult } from '../../../core/models';

/** Drop zone, chosen file and import result. The parent does the upload. */
@Component({
  selector: 'app-attendance-upload-modal',
  standalone: true,
  imports: [CommonModule],
  host: { style: 'display: contents' },
  templateUrl: './attendance-upload-modal.component.html',
  styleUrl: './attendance-upload-modal.component.scss'
})
export class AttendanceUploadModalComponent {
  ts = inject(TranslationService);
  selectedFile = input.required<File | null>();
  uploading = input.required<boolean>();
  uploadResult = input.required<UploadAttendanceSheetResult | null>();
  fileSelected = output<File>();
  cleared = output<void>();
  process = output<void>();
  closed = output<void>();

  /** Pure UI state of the drop zone. */
  isDragging = signal(false);

  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal')) {
      this.closed.emit();
    }
  }

  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.fileSelected.emit(file);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) this.fileSelected.emit(files[0]);
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
