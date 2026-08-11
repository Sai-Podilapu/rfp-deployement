import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <div class="settings-page-wrapper animate-fade-in">
      <div class="settings-layout-grid">
        
        <!-- Left Sub-Navigation (200px) -->
        <aside class="settings-sub-nav">
          <div class="sub-nav-list">
            <a 
              routerLink="/settings/company" 
              routerLinkActive="active" 
              class="sub-nav-item">
              <lucide-icon name="briefcase" class="sub-nav-icon"></lucide-icon>
              <span>Company Profile</span>
            </a>
            
            <a 
              routerLink="/knowledge-base" 
              routerLinkActive="active" 
              class="sub-nav-item">
              <lucide-icon name="book" class="sub-nav-icon"></lucide-icon>
              <span>Knowledge Base</span>
            </a>
            
            <a 
              routerLink="/settings/account" 
              routerLinkActive="active" 
              class="sub-nav-item">
              <lucide-icon name="settings" class="sub-nav-icon"></lucide-icon>
              <span>Account</span>
            </a>

            <!-- Divider -->
            <div class="sub-nav-divider"></div>

            <!-- Greyed out Coming Soon sections -->
            <div class="sub-nav-item disabled" title="Coming Soon">
              <lucide-icon name="shield" class="sub-nav-icon"></lucide-icon>
              <span>Integrations</span>
              <span class="soon-badge">Soon</span>
            </div>

            <div class="sub-nav-item disabled" title="Coming Soon">
              <lucide-icon name="database" class="sub-nav-icon"></lucide-icon>
              <span>Billing</span>
              <span class="soon-badge">Soon</span>
            </div>
          </div>
        </aside>

        <!-- Right Content Area -->
        <main class="settings-content-area">
          <router-outlet></router-outlet>
        </main>

      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      height: 100%;
    }

    .settings-page-wrapper {
      padding: 0;
      height: 100%;
      width: 100%;
      overflow: hidden;
    }

    .settings-layout-grid {
      display: grid;
      grid-template-columns: 200px minmax(0, 1fr);
      height: 100%;
      width: 100%;
      overflow: hidden;

      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }

    /* Left Sidebar Navigation */
    .settings-sub-nav {
      width: 200px;
      border-right: 1px solid var(--color-border);
      background-color: var(--color-bg-surface);
      height: 100%;
      padding: 24px 8px;
      flex-shrink: 0;
      overflow-y: auto;

      @media (max-width: 768px) {
        width: 100%;
        border-right: none;
        border-bottom: 1px solid var(--color-border);
        padding: 12px;
      }
    }

    .sub-nav-list {
      display: flex;
      flex-direction: column;
      gap: 4px;

      @media (max-width: 768px) {
        flex-direction: row;
        flex-wrap: wrap;
        gap: 8px;
      }
    }

    .sub-nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      font-size: 13.5px;
      font-weight: 500;
      color: var(--color-text-secondary);
      text-decoration: none;
      cursor: pointer;
      transition: all 0.2s ease;
      position: relative;

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }

      &.active {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
        font-weight: 600;
      }

      &.disabled {
        opacity: 0.45;
        cursor: not-allowed;
        
        &:hover {
          background-color: transparent;
          color: var(--color-text-secondary);
        }
      }
    }

    .sub-nav-icon {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }

    .sub-nav-divider {
      height: 1px;
      background-color: var(--color-border);
      margin: 12px 8px;

      @media (max-width: 768px) {
        display: none;
      }
    }

    .soon-badge {
      font-size: 9px;
      font-weight: 700;
      background-color: var(--color-border-strong);
      color: var(--color-text-muted);
      padding: 1px 5px;
      border-radius: var(--radius-xs);
      margin-left: auto;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Right content area */
    .settings-content-area {
      flex: 1;
      overflow-y: auto;
      padding: 24px 32px 120px 32px;
      background-color: var(--color-bg-primary);

      @media (max-width: 768px) {
        padding: 16px;
      }
    }
  `]
})
export class SettingsComponent {}
export default SettingsComponent;
