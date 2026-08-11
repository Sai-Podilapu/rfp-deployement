import { Component, inject, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ThemeService } from '../../../core/services/theme.service';
import { AuthService } from '../../../core/services/auth.service';
import { AppShellComponent } from '../app-shell/app-shell.component';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule],
  template: `
    <header class="topbar-header">
      <div class="topbar-left">
        <!-- Hamburger menu icon - only visible on mobile, toggles slide-down overlay -->
        <button 
          class="hamburger-btn" 
          *ngIf="shell.isMobile()" 
          (click)="shell.toggleMobileMenu()"
          title="Toggle Menu">
          <lucide-icon [name]="shell.isMobileMenuOpen() ? 'x' : 'menu'" class="hamburger-icon"></lucide-icon>
        </button>
        
        <!-- On desktop: show current page title (read from route data) -->
        <h2 class="page-title" *ngIf="!shell.isMobile()">{{ title }}</h2>
      </div>

      <div class="topbar-right">
        <!-- Notification Bell Icon (badge with count if > 0) -->
        <div class="notification-wrapper">
          <button class="icon-btn" title="Notifications">
            <lucide-icon name="bell" class="topbar-icon"></lucide-icon>
            <span class="badge" *ngIf="notificationCount() > 0">{{ notificationCount() }}</span>
          </button>
        </div>

        <!-- Theme Toggle (desktop duplicate for convenience) -->
        <button 
          class="icon-btn theme-toggle" 
          *ngIf="!shell.isMobile()" 
          (click)="themeService.toggle()" 
          [title]="themeService.isLight() ? 'Switch to Dark Mode' : 'Switch to Light Mode'">
          <lucide-icon [name]="themeService.isLight() ? 'moon' : 'sun'" class="topbar-icon"></lucide-icon>
        </button>

        <div class="divider" *ngIf="!shell.isMobile()"></div>

        <!-- User avatar with dropdown menu on click -->
        <div class="user-dropdown-container" *ngIf="authService.currentUser() as user">
          <button class="avatar-btn" (click)="toggleDropdown()" [class.active]="isDropdownOpen()">
            <div class="avatar-indigo-sm">{{ user.name.substring(0, 2).toUpperCase() }}</div>
            <span class="user-name-label" *ngIf="!shell.isMobile()">{{ user.name }}</span>
          </button>

          <!-- Click outside overlay backdrop -->
          <div class="dropdown-backdrop" *ngIf="isDropdownOpen()" (click)="isDropdownOpen.set(false)"></div>

          <!-- Dropdown items: "My Profile" | "Settings" | divider | "Sign Out" -->
          <div class="profile-dropdown-menu" *ngIf="isDropdownOpen()">
            <div class="dropdown-header">
              <p class="header-name">{{ user.name }}</p>
              <p class="header-email">{{ user.email }}</p>
            </div>
            <div class="dropdown-divider"></div>
            <a routerLink="/settings" class="dropdown-item" (click)="isDropdownOpen.set(false)">
              <lucide-icon name="settings" class="dropdown-item-icon"></lucide-icon>
              My Profile
            </a>
            <a routerLink="/settings" class="dropdown-item" (click)="isDropdownOpen.set(false)">
              <lucide-icon name="settings" class="dropdown-item-icon"></lucide-icon>
              Settings
            </a>
            <div class="dropdown-divider"></div>
            <button class="dropdown-item logout" (click)="logout()">
              <lucide-icon name="log-out" class="dropdown-item-icon"></lucide-icon>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </header>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }

    .topbar-header {
      height: 60px; /* TOP BAR 60px height sticky */
      background-color: var(--color-bg-primary);
      border-bottom: 1px solid var(--color-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      position: sticky;
      top: 0;
      z-index: 900;
      backdrop-filter: blur(8px);
    }
    
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .hamburger-btn {
      background: none;
      border: none;
      color: var(--text-primary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
      border-radius: var(--radius-md);
      transition: background-color 0.2s;
      
      &:hover {
        background-color: var(--color-bg-hover);
      }
    }

    .hamburger-icon {
      width: 20px;
      height: 20px;
    }
    
    .page-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0;
      font-family: 'Sora', var(--font-sans);
    }
    
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    
    .icon-btn {
      background: none;
      border: none;
      color: var(--text-secondary);
      width: 36px;
      height: 36px;
      border-radius: var(--radius-md);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      transition: all 0.2s ease;
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--text-primary);
      }
    }
    
    .topbar-icon {
      width: 18px;
      height: 18px;
    }

    .badge {
      position: absolute;
      top: 4px;
      right: 4px;
      background-color: var(--color-primary);
      color: white;
      font-size: 9px;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: var(--radius-full);
      min-width: 14px;
      text-align: center;
    }
    
    .divider {
      width: 1px;
      height: 20px;
      background-color: var(--color-border);
      margin: 0 4px;
    }
    
    .user-dropdown-container {
      position: relative;
    }

    .avatar-btn {
      background: none;
      border: none;
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: var(--radius-md);
      transition: background-color 0.2s;

      &:hover, &.active {
        background-color: var(--color-bg-hover);
      }
    }

    .avatar-indigo-sm {
      width: 32px;
      height: 32px;
      border-radius: var(--radius-full);
      background-color: #4f46e5;
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 2px 6px rgba(79, 70, 229, 0.2);
    }

    .user-name-label {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-primary);
    }

    .dropdown-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 991;
    }

    .profile-dropdown-menu {
      position: absolute;
      top: 42px;
      right: 0;
      width: 220px;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
      padding: 6px;
      z-index: 992;
      display: flex;
      flex-direction: column;
      animation: fadeInDropdown 0.15s ease-out forwards;
    }

    @keyframes fadeInDropdown {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .dropdown-header {
      padding: 10px 12px;
    }
    
    .header-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0;
    }

    .header-email {
      font-size: 11px;
      color: var(--text-muted);
      margin: 2px 0 0 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dropdown-divider {
      height: 1px;
      background-color: var(--color-border);
      margin: 4px 0;
    }

    .dropdown-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      color: var(--text-secondary);
      font-size: 13px;
      font-weight: 500;
      text-decoration: none;
      border-radius: var(--radius-md);
      transition: all 0.15s ease;
      cursor: pointer;
      border: none;
      background: none;
      text-align: left;
      width: 100%;

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--text-primary);
      }

      &.logout:hover {
        background-color: rgba(239, 68, 68, 0.1);
        color: #ef4444;
      }
    }

    .dropdown-item-icon {
      width: 15px;
      height: 15px;
    }
  `]
})
export class TopbarComponent {
  @Input() title = 'RFP Prism';
  
  shell = inject(AppShellComponent);
  themeService = inject(ThemeService);
  authService = inject(AuthService);
  
  notificationCount = signal<number>(3);
  isDropdownOpen = signal<boolean>(false);

  toggleDropdown() {
    this.isDropdownOpen.update(open => !open);
  }

  logout() {
    this.isDropdownOpen.set(false);
    this.authService.logout();
  }
}
export default TopbarComponent;
