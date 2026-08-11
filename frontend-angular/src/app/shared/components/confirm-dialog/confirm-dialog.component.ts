import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalComponent } from '../modal/modal.component';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, ModalComponent],
  template: `
    <app-modal [isOpen]="isOpen" [title]="title" size="sm" (closed)="onCancel()">
      <div class="confirm-dialog-content">
        <p class="confirm-message">{{ message }}</p>
      </div>
      
      <div modal-footer class="confirm-actions">
        <button type="button" class="btn-ghost btn-sm" (click)="onCancel()">Cancel</button>
        <button type="button" 
                class="btn-sm"
                [class.btn-danger]="confirmDanger"
                [class.btn-primary]="!confirmDanger"
                (click)="onConfirm()">
          {{ confirmLabel }}
        </button>
      </div>
    </app-modal>
  `,
  styles: [`
    .confirm-dialog-content {
      padding: 8px 0;
    }
    .confirm-message {
      font-size: 14px;
      line-height: 1.5;
      color: var(--color-text-secondary);
      margin: 0;
    }
    .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      width: 100%;
    }
    
    .btn-sm {
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 600;
      border-radius: var(--radius-md);
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.2s ease;
    }
    
    .btn-primary {
      background-color: var(--color-primary);
      color: #ffffff;
      
      &:hover {
        background-color: var(--color-primary-hover);
      }
    }
    
    .btn-danger {
      background-color: var(--color-error);
      color: #ffffff;
      
      &:hover {
        background-color: #b91c1c;
      }
    }
    
    .btn-ghost {
      background: transparent;
      border-color: var(--color-border);
      color: var(--color-text-secondary);
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }
    }
  `]
})
export class ConfirmDialogComponent {
  @Input() isOpen = false;
  @Input() title = 'Confirm Action';
  @Input() message = 'Are you sure you want to proceed?';
  @Input() confirmLabel = 'Confirm';
  @Input() confirmDanger = false;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onConfirm() {
    this.confirmed.emit();
  }

  onCancel() {
    this.cancelled.emit();
  }
}
export default ConfirmDialogComponent;
