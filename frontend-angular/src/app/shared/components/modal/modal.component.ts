import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { trigger, transition, style, animate } from '@angular/animations';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  animations: [
    trigger('backdrop', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('200ms ease-out', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0 }))
      ])
    ]),
    trigger('panel', [
      transition(':enter', [
        style({ transform: 'scale(0.95) translateY(12px)', opacity: 0 }),
        animate('250ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'scale(1) translateY(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('150ms ease-in', style({ transform: 'scale(0.95) translateY(12px)', opacity: 0 }))
      ])
    ])
  ],
  template: `
    <div class="modal-backdrop" *ngIf="isOpen" (click)="closeOnBackdrop($event)" @backdrop>
      <div class="modal-panel" 
           [class]="'modal-' + size" 
           (click)="$event.stopPropagation()" 
           @panel>
        
        <!-- Modal Header -->
        <div class="modal-header">
          <h3 class="modal-title">{{ title }}</h3>
          <button class="modal-close-btn" (click)="onClose()">
            <lucide-icon name="x" class="close-icon"></lucide-icon>
          </button>
        </div>
        
        <!-- Modal Body Content -->
        <div class="modal-body">
          <ng-content></ng-content>
        </div>
        
        <!-- Modal Footer Content -->
        <div class="modal-footer">
          <ng-content select="[modal-footer]"></ng-content>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(4px);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    
    .modal-panel {
      background: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      padding: 24px;
      position: relative;
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      max-height: 90vh;
      width: 100%;
      overflow: hidden;
    }
    
    .modal-sm { max-width: 400px; }
    .modal-md { max-width: 560px; }
    .modal-lg { max-width: 720px; }
    
    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--color-border);
    }
    
    .modal-title {
      font-size: 18px;
      font-weight: 600;
      margin: 0;
      color: var(--color-text-primary);
    }
    
    .modal-close-btn {
      background: none;
      border: none;
      color: var(--color-text-muted);
      cursor: pointer;
      padding: 6px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.2s, color 0.2s;
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }
      
      .close-icon {
        width: 16px;
        height: 16px;
      }
    }
    
    .modal-body {
      padding: 20px 0;
      overflow-y: auto;
      flex: 1;
      color: var(--color-text-secondary);
      font-size: 14px;
      line-height: 1.5;
    }
    
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      padding-top: 16px;
      border-top: 1px solid var(--color-border);
      
      &:empty {
        display: none;
      }
    }
    
    @media (max-width: 768px) {
      .modal-backdrop {
        padding: 0;
        align-items: flex-end;
      }
      
      .modal-panel {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        width: 100% !important;
        max-width: 100% !important;
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
        max-height: 90vh;
        overflow-y: auto;
        animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
    
    @keyframes slideUp {
      from { transform: translateY(100%); }
      to { transform: translateY(0); }
    }
  `]
})
export class ModalComponent {
  @Input() isOpen = false;
  @Input() title = '';
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  @Input() closeOnBackdropClick = true;

  @Output() closed = new EventEmitter<void>();

  onClose() {
    this.closed.emit();
  }

  closeOnBackdrop(event: MouseEvent) {
    if (this.closeOnBackdropClick && event.target === event.currentTarget) {
      this.onClose();
    }
  }
}
export default ModalComponent;
