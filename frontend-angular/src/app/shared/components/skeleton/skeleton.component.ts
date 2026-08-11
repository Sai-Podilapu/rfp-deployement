import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (type === 'card') {
      <div class="skeleton-card-container">
        <div class="skeleton-shimmer header-line"></div>
        <div class="skeleton-shimmer body-line"></div>
        <div class="skeleton-shimmer body-line short"></div>
      </div>
    } @else if (type === 'section') {
      <div class="skeleton-section-container">
        <div class="skeleton-shimmer section-header"></div>
        @for (i of [1, 2, 3, 4, 5]; track $index) {
          <div class="skeleton-shimmer section-paragraph" [style.width]="i === 5 ? '60%' : '100%'"></div>
        }
      </div>
    } @else if (type === 'table') {
      <div class="skeleton-table-container">
        <!-- Header Row -->
        <div class="skeleton-table-row header">
          @for (c of [1, 2, 3, 4]; track $index) {
            <div class="skeleton-shimmer col"></div>
          }
        </div>
        <!-- Body Rows -->
        @for (r of getRowsArray(); track $index) {
          <div class="skeleton-table-row">
            @for (c of [1, 2, 3, 4]; track $index) {
              <div class="skeleton-shimmer col"></div>
            }
          </div>
        }
      </div>
    } @else {
      <!-- 'text', 'line', 'title', 'avatar', 'button' -->
      <div class="skeleton-shimmer single-item" 
           [class]="'skeleton-' + type" 
           [ngStyle]="getStyles()"></div>
    }
  `,
  styles: [`
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    .skeleton-shimmer {
      background: linear-gradient(90deg, var(--color-bg-card) 25%, var(--color-bg-hover) 50%, var(--color-bg-card) 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: var(--radius-sm);
      display: inline-block;
      width: 100%;
    }
    
    /* Single item presets */
    .skeleton-text, .skeleton-line {
      height: 16px;
    }
    .skeleton-title {
      height: 28px;
      border-radius: var(--radius-md);
    }
    .skeleton-avatar {
      border-radius: var(--radius-full);
      aspect-ratio: 1 / 1;
    }
    .skeleton-button {
      height: 40px;
      border-radius: var(--radius-md);
    }
    
    /* Card structures */
    .skeleton-card-container {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 24px;
      background-color: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      width: 100%;
      
      .header-line {
        height: 20px;
        width: 40%;
        margin-bottom: 8px;
        border-radius: var(--radius-md);
      }
      .body-line {
        height: 14px;
        width: 100%;
        
        &.short {
          width: 70%;
        }
      }
    }
    
    /* Section structures */
    .skeleton-section-container {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      padding: 16px;
      
      .section-header {
        height: 22px;
        width: 30%;
        margin-bottom: 12px;
        border-radius: var(--radius-md);
      }
      .section-paragraph {
        height: 14px;
        margin-bottom: 4px;
      }
    }
    
    /* Table structures */
    .skeleton-table-container {
      display: flex;
      flex-direction: column;
      width: 100%;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      overflow: hidden;
      
      .skeleton-table-row {
        display: flex;
        border-bottom: 1px solid var(--color-border);
        padding: 12px 20px;
        gap: 20px;
        align-items: center;
        background-color: var(--color-bg-card);
        
        &:last-child {
          border-bottom: none;
        }
        
        &.header {
          background-color: rgba(0, 0, 0, 0.05);
          .col {
            height: 16px;
            opacity: 0.7;
          }
        }
        
        .col {
          height: 14px;
          flex: 1;
          
          &:first-child {
            flex: 0 0 60px;
          }
        }
      }
    }
  `]
})
export class SkeletonComponent {
  @Input() type: 'text' | 'card' | 'table' | 'section' | 'line' | 'title' | 'avatar' | 'button' = 'text';
  @Input() width = '100%';
  @Input() height = '16px';
  @Input() rows = 3;

  getStyles() {
    const styles: Record<string, string> = {};
    if (this.width) styles['width'] = this.width;
    
    // Apply custom height only to single item elements
    if (this.type !== 'card' && this.type !== 'section' && this.type !== 'table') {
      if (this.height) styles['height'] = this.height;
    }
    return styles;
  }

  getRowsArray(): number[] {
    return Array(Math.max(1, this.rows)).fill(0);
  }
}
export default SkeletonComponent;
