import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  action?: { label: string; fn: () => void };
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  toasts = signal<Toast[]>([]);

  private add(type: Toast['type'], message: string, action?: Toast['action']): void {
    const id = this.generateUuid();
    const toast: Toast = { id, type, message, action };
    
    this.toasts.update(current => [...current, toast]);

    setTimeout(() => {
      this.dismiss(id);
    }, 4000);
  }

  success(message: string, action?: Toast['action']): void {
    this.add('success', message, action);
  }

  error(message: string, action?: Toast['action']): void {
    this.add('error', message, action);
  }

  warning(message: string, action?: Toast['action']): void {
    this.add('warning', message, action);
  }

  info(message: string, action?: Toast['action']): void {
    this.add('info', message, action);
  }

  dismiss(id: string): void {
    this.toasts.update(current => current.filter(t => t.id !== id));
  }

  remove(id: string): void {
    this.dismiss(id);
  }

  private generateUuid(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }
}
export default ToastService;
