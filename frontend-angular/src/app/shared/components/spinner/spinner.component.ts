import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-spinner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="spinner" [ngStyle]="getStyles()"></div>
  `,
  styles: [`
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    .spinner {
      border: 2px solid rgba(255, 255, 255, 0.15);
      border-radius: 50%;
      animation: spin 0.85s linear infinite;
      display: inline-block;
      box-sizing: border-box;
    }
  `]
})
export class SpinnerComponent {
  @Input() size: 'sm' | 'md' | 'lg' | string = 'md';
  @Input() color = 'var(--color-primary)';

  getStyles() {
    let dimension = '24px';
    let borderWidth = '2px';
    
    if (this.size === 'sm') {
      dimension = '16px';
      borderWidth = '2px';
    } else if (this.size === 'md') {
      dimension = '24px';
      borderWidth = '2px';
    } else if (this.size === 'lg') {
      dimension = '40px';
      borderWidth = '3px';
    } else if (typeof this.size === 'string' && this.size) {
      dimension = this.size;
      // Adjust border width dynamically for smaller sizes
      const numSize = parseFloat(this.size);
      if (!isNaN(numSize) && numSize < 20) {
        borderWidth = '1.5px';
      }
    }

    return {
      'width': dimension,
      'height': dimension,
      'border-width': borderWidth,
      'border-top-color': this.color
    };
  }
}
export default SpinnerComponent;
