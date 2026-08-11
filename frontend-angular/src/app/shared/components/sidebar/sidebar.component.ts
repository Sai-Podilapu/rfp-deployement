import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <aside class="sidebar-aside">
      <!-- Sidebar Header / Logo -->
      <div class="sidebar-header" routerLink="/dashboard">
        <div class="logo-container">
          <!-- Custom Premium SVG Prism Logo -->
          <svg class="logo-prism" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="prismGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="var(--color-primary)"/>
                <stop offset="100%" stop-color="#FF5E62"/>
              </linearGradient>
            </defs>
            <path d="M12 3L2 21h20L12 3z" stroke="url(#prismGrad)" stroke-width="2" stroke-linejoin="round" fill="rgba(227, 6, 19, 0.05)"/>
            <path d="M12 3L7 21M12 3L17 21M2 21h20M7 21l5-9 5 9" stroke="url(#prismGrad)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>
          </svg>
          <span class="logo-text">RFP Prism</span>
        </div>
      </div>

      <!-- Navigation Menu Links -->
      <nav class="sidebar-nav">
        <a 
          routerLink="/dashboard" 
          routerLinkActive="active" 
          class="nav-link">
          <lucide-icon name="bar-chart-2" class="nav-icon"></lucide-icon>
          <span class="nav-text">Dashboard</span>
        </a>

        <a 
          routerLink="/chat" 
          routerLinkActive="active" 
          class="nav-link">
          <div class="nav-icon-wrapper">
            <lucide-icon name="message-square" class="nav-icon"></lucide-icon>
            <span class="nav-ai-dot"></span>
          </div>
          <span class="nav-text">Prism AI</span>
        </a>
        
        <a 
          routerLink="/proposals/new" 
          routerLinkActive="active" 
          class="nav-link">
          <lucide-icon name="plus" class="nav-icon"></lucide-icon>
          <span class="nav-text">New Proposal</span>
        </a>
        
        <a 
          routerLink="/knowledge-base" 
          routerLinkActive="active" 
          class="nav-link">
          <lucide-icon name="book" class="nav-icon"></lucide-icon>
          <span class="nav-text">Knowledge Base</span>
        </a>
        
        <a 
          routerLink="/settings" 
          routerLinkActive="active" 
          class="nav-link">
          <lucide-icon name="settings" class="nav-icon"></lucide-icon>
          <span class="nav-text">Settings</span>
        </a>
      </nav>

      <!-- Sidebar Footer Section -->
      <div class="sidebar-footer">
        <!-- User Information Circle Profile -->
        <div class="user-profile" *ngIf="authService.currentUser() as user">
          <div class="avatar-indigo">{{ user.name.substring(0, 2).toUpperCase() }}</div>
          <div class="user-details">
            <span class="user-name" [title]="user.name">{{ user.name }}</span>
            <span class="user-email" [title]="user.email">{{ user.email }}</span>
          </div>
        </div>

        <!-- Actions: Theme Toggle & Logout stacked professionally -->
        <div class="footer-actions">
          <button 
            class="footer-action-btn theme-toggle" 
            (click)="themeService.toggle()" 
            [title]="themeService.isLight() ? 'Switch to Dark Mode' : 'Switch to Light Mode'">
            <lucide-icon [name]="themeService.isLight() ? 'moon' : 'sun'" class="footer-action-icon"></lucide-icon>
            <span>{{ themeService.isLight() ? 'Dark Mode' : 'Light Mode' }}</span>
          </button>
          
          <button class="footer-action-btn logout" (click)="logout()" title="Log Out">
            <lucide-icon name="log-out" class="footer-action-icon"></lucide-icon>
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  `,
  styles: [`
    :host {
      display: block;
      width: 240px;
      height: 100%;
      flex-shrink: 0;
      z-index: 990;
    }
    
    .sidebar-aside {
      width: 240px;
      height: 100%;
      background-color: var(--color-bg-surface);
      border-right: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      position: relative;
    }
    
    .sidebar-header {
      padding: 18px 24px;
      border-bottom: 1px solid var(--color-border);
      cursor: pointer;
      display: flex;
      align-items: center;
      height: 60px; /* Topbar height sync */
    }
    
    .logo-container {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .logo-prism {
      flex-shrink: 0;
      filter: drop-shadow(0 0 6px rgba(227, 6, 19, 0.2));
    }
    
    .logo-text {
      font-family: 'Sora', var(--font-sans);
      font-size: 18px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.5px;
      white-space: nowrap;
    }
    
    .sidebar-nav {
      flex: 1;
      padding: 24px 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow-y: auto;
    }
    
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 16px;
      color: var(--text-secondary);
      text-decoration: none;
      border-radius: var(--radius-md);
      font-size: 14px;
      font-weight: 500;
      transition: background-color 0.2s, color 0.2s;
      border-left: 3px solid transparent;
      cursor: pointer;
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--text-primary);
      }
      
      &.active {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
        font-weight: 600;
        border-left: 3px solid var(--color-primary);
      }
    }
    
    .nav-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
    
    .nav-text {
      white-space: nowrap;
    }
    
    .sidebar-footer {
      padding: 16px;
      border-top: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: auto;
    }

    .user-profile {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 4px;
      border-radius: var(--radius-lg);
      overflow: hidden;
      min-width: 0;
    }
    
    .avatar-indigo {
      width: 38px;
      height: 38px;
      border-radius: var(--radius-full);
      background-color: #4f46e5;
      color: #ffffff;
      font-weight: 700;
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 2px 8px rgba(79, 70, 229, 0.25);
    }
    
    .user-details {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      flex: 1;
      min-width: 0;
    }
    
    .user-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    
    .user-email {
      font-size: 11px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .footer-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 4px;
    }

    .footer-action-btn {
      background: none;
      border: 1px solid var(--color-border);
      color: var(--text-secondary);
      border-radius: var(--radius-md);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 12px;
      height: 40px;
      font-size: 13px;
      font-weight: 500;
      transition: all 0.2s ease;
      padding: 0 16px;
      width: 100%;
      box-sizing: border-box;
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--text-primary);
        border-color: var(--color-primary);
      }
      
      &.logout:hover {
        background-color: rgba(239, 68, 68, 0.1);
        color: #ef4444;
        border-color: rgba(239, 68, 68, 0.2);
      }
    }

    .footer-action-icon {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }

    .nav-icon-wrapper { position: relative; }
    .nav-ai-dot {
      position: absolute;
      top: -2px;
      right: -2px;
      width: 6px;
      height: 6px;
      background: var(--color-success);
      border-radius: 50%;
      border: 1px solid var(--color-bg-surface);
      animation: pulse-dot 2s infinite;
    }
    @keyframes pulse-dot {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }

    /* Mobile Sliding Overlay style */
    @media (max-width: 767px) {
      :host {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        z-index: 999;
        transform: translateX(-100%);
        transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        box-shadow: 4px 0 24px rgba(0, 0, 0, 0.15);
      }

      :host.sidebar-mobile-open {
        transform: translateX(0);
      }

      :host.sidebar-hidden {
        transform: translateX(-100%);
      }
    }
  `]
})
export class SidebarComponent {
  authService = inject(AuthService);
  themeService = inject(ThemeService);

  logout() {
    this.authService.logout();
  }
}
export default SidebarComponent;
