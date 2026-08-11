import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { trigger, transition, style, animate } from '@angular/animations';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  animations: [
    trigger('slideIn', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate('250ms ease-out', style({ transform: 'translateX(0)', opacity: 1 }))
      ])
    ]),
    trigger('fadeOut', [
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0 }))
      ])
    ])
  ],
  template: `
    <div class="toast-container">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" 
             [class]="'toast-' + toast.type" 
             @slideIn 
             @fadeOut>
          <div class="toast-icon-wrapper">
            @switch (toast.type) {
              @case ('success') { <lucide-icon name="check-circle" class="icon-success"></lucide-icon> }
              @case ('error') { <lucide-icon name="x-circle" class="icon-error"></lucide-icon> }
              @case ('warning') { <lucide-icon name="alert-triangle" class="icon-warning"></lucide-icon> }
              @case ('info') { <lucide-icon name="info" class="icon-info"></lucide-icon> }
            }
          </div>
          <div class="toast-content">
            <span class="toast-message">{{ toast.message }}</span>
            @if (toast.action) {
              <button class="toast-action-btn" (click)="toast.action.fn()">
                {{ toast.action.label }}
              </button>
            }
          </div>
          <button class="toast-close" (click)="toastService.remove(toast.id)">
            <lucide-icon name="x" class="close-icon"></lucide-icon>
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: 360px;
      width: 100%;
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 14px 16px;
      border-radius: var(--radius-md);
      border: 1px solid;
      backdrop-filter: blur(8px);
      box-shadow: var(--shadow-md);
    }
    .toast-success {
      background: var(--color-success-light);
      border-color: var(--color-success);
      color: var(--color-success);
    }
    .toast-error {
      background: var(--color-error-light);
      border-color: var(--color-error);
      color: var(--color-error);
    }
    .toast-warning {
      background: var(--color-warning-light);
      border-color: var(--color-warning);
      color: var(--color-warning);
    }
    .toast-info {
      background: var(--color-info-light);
      border-color: var(--color-info);
      color: var(--color-info);
    }
    .toast-icon-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;
      
      lucide-icon {
        width: 18px;
        height: 18px;
        color: currentColor;
      }
    }
    .toast-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .toast-message {
      font-size: 14px;
      font-weight: 500;
      color: var(--color-text-primary);
      line-height: 1.4;
    }
    .toast-action-btn {
      align-self: flex-start;
      background: transparent;
      border: none;
      font-size: 12px;
      font-weight: 600;
      color: var(--color-primary);
      cursor: pointer;
      padding: 0;
      text-decoration: underline;
      transition: color 0.2s;
      
      &:hover {
        color: var(--color-primary-hover);
      }
    }
    .toast-close {
      background: none;
      border: none;
      color: var(--color-text-muted);
      cursor: pointer;
      padding: 2px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius-sm);
      transition: background-color 0.2s, color 0.2s;
      margin-top: 2px;
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }
      
      .close-icon {
        width: 14px;
        height: 14px;
      }
    }
  `]
})
export class ToastComponent {
  toastService = inject(ToastService);
}
export default ToastComponent;
