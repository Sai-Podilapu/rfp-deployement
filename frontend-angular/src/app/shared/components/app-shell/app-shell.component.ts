import { Component, inject, signal, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, NavigationEnd, ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { trigger, transition, style, animate, query } from '@angular/animations';
import { filter, Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { AuthService } from '../../../core/services/auth.service';

export const routeAnimations = trigger('routeAnimations', [
  transition('* <=> *', [
    query(':enter', [
      style({ opacity: 0 }),
      animate('200ms ease-out', style({ opacity: 1 }))
    ], { optional: true })
  ])
]);

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule, 
    RouterOutlet, 
    RouterLink, 
    RouterLinkActive, 
    SidebarComponent, 
    TopbarComponent, 
    LucideAngularModule
  ],
  animations: [routeAnimations],
  template: `
    <div class="shell-layout">
      <!-- Left Sidebar (240px fixed on desktop, hidden on mobile) -->
      <app-sidebar *ngIf="!isMobile()"></app-sidebar>
      
      <!-- Right Main Workspace Content Area -->
      <div class="main-workspace" [class.mobile-layout]="isMobile()">
        <app-topbar [title]="activeTitle()"></app-topbar>
        
        <main class="page-content" [@routeAnimations]="prepareRoute(outlet)">
          <router-outlet #outlet="outlet"></router-outlet>
        </main>

        <!-- Mobile Full-Screen Slide-Down Overlay Menu -->
        <div 
          class="mobile-overlay-menu" 
          [class.open]="isMobile() && isMobileMenuOpen()">
          <nav class="mobile-overlay-nav">
            <a routerLink="/dashboard" routerLinkActive="active" class="mobile-overlay-link" (click)="closeMobileMenu()">
              <lucide-icon name="layout-dashboard" class="link-icon"></lucide-icon>
              <span>Dashboard</span>
            </a>
            <a routerLink="/chat" routerLinkActive="active" class="mobile-overlay-link" (click)="closeMobileMenu()">
              <div class="nav-icon-wrapper">
                <lucide-icon name="message-square" class="link-icon" [size]="20"></lucide-icon>
                <span class="nav-ai-dot"></span>
              </div>
              <span>Prism AI</span>
            </a>
            <a routerLink="/proposals/new" routerLinkActive="active" class="mobile-overlay-link" (click)="closeMobileMenu()">
              <lucide-icon name="plus-circle" class="link-icon"></lucide-icon>
              <span>New Proposal</span>
            </a>
            <a routerLink="/knowledge-base" routerLinkActive="active" class="mobile-overlay-link" (click)="closeMobileMenu()">
              <lucide-icon name="book-open" class="link-icon"></lucide-icon>
              <span>Knowledge Base</span>
            </a>
            <a routerLink="/settings" routerLinkActive="active" class="mobile-overlay-link" (click)="closeMobileMenu()">
              <lucide-icon name="settings" class="link-icon"></lucide-icon>
              <span>Settings</span>
            </a>
            
            <div class="overlay-divider"></div>
            
            <button class="mobile-overlay-link logout-btn" (click)="logoutMobile()">
              <lucide-icon name="log-out" class="link-icon"></lucide-icon>
              <span>Sign Out</span>
            </button>
          </nav>
        </div>

        <!-- Mobile Bottom Tab Bar Navigation -->
        <nav class="mobile-bottom-nav" *ngIf="isMobile()">
          <a routerLink="/dashboard" routerLinkActive="active" class="mobile-tab">
            <lucide-icon name="layout-dashboard" class="mobile-tab-icon"></lucide-icon>
            <span class="mobile-tab-label">Dashboard</span>
          </a>
          <a routerLink="/chat" routerLinkActive="active" class="mobile-tab">
            <div class="nav-icon-wrapper">
              <lucide-icon name="message-square" class="mobile-tab-icon" [size]="20"></lucide-icon>
              <span class="nav-ai-dot"></span>
            </div>
            <span class="mobile-tab-label">Prism AI</span>
          </a>
          <a routerLink="/proposals/new" routerLinkActive="active" class="mobile-tab">
            <lucide-icon name="plus-circle" class="mobile-tab-icon"></lucide-icon>
            <span class="mobile-tab-label">New</span>
          </a>
          <a routerLink="/knowledge-base" routerLinkActive="active" class="mobile-tab">
            <lucide-icon name="book-open" class="mobile-tab-icon"></lucide-icon>
            <span class="mobile-tab-label">Knowledge</span>
          </a>
          <a routerLink="/settings" routerLinkActive="active" class="mobile-tab">
            <lucide-icon name="settings" class="mobile-tab-icon"></lucide-icon>
            <span class="mobile-tab-label">Settings</span>
          </a>
        </nav>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .shell-layout {
      display: flex;
      width: 100%;
      max-width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: var(--color-bg-primary);
      position: relative;
    }
    
    .main-workspace {
      flex: 1;
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      position: relative;
      min-width: 0;
    }
    
    .page-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overflow-x: hidden;
      background-color: var(--color-bg-primary);
      position: relative;
      padding: 28px 24px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }

    /* Mobile bottom navigation bar styling */
    .mobile-bottom-nav {
      display: none;
    }

    /* Mobile Overlay Menu */
    .mobile-overlay-menu {
      position: fixed;
      top: 60px;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: #000000;
      z-index: 200;
      display: flex;
      flex-direction: column;
      padding: 32px 24px;
      transform: translateY(-100%);
      opacity: 0;
      visibility: hidden;
      transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease, visibility 0.3s;
      overflow-y: auto;
    }
    
    .mobile-overlay-menu.open {
      transform: translateY(0);
      opacity: 1;
      visibility: visible;
    }

    .mobile-overlay-nav {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
    }
    
    .mobile-overlay-link {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      font-size: 18px;
      font-weight: 600;
      color: #ffffff;
      text-decoration: none;
      background-color: rgba(255, 255, 255, 0.05);
      border-radius: var(--radius-md);
      transition: background-color 0.2s ease;
      cursor: pointer;
      border: none;
      text-align: left;
      width: 100%;
      min-height: 56px;
    }
    
    .mobile-overlay-link:hover, .mobile-overlay-link.active {
      background-color: var(--color-primary);
      color: #ffffff;
    }
    
    .overlay-divider {
      height: 1px;
      background-color: rgba(255, 255, 255, 0.1);
      margin: 16px 0;
    }
    
    .logout-btn {
      color: #ef4444;
      background-color: rgba(239, 68, 68, 0.05);
    }
    .logout-btn:hover {
      background-color: rgba(239, 68, 68, 0.2);
      color: #ef4444;
    }

    .link-icon {
      width: 20px;
      height: 20px;
    }
    
    .nav-icon-wrapper { position: relative; display: inline-block; }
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
    
    @media (max-width: 767px) {
      .page-content {
        padding: 16px 16px 80px 16px;
      }

      .mobile-bottom-nav {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        height: 60px;
        background-color: var(--color-bg-surface);
        border-top: 1px solid var(--color-border);
        display: flex;
        align-items: center;
        justify-content: space-around;
        z-index: 990;
        box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05);
      }

      .mobile-tab {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: var(--color-text-secondary);
        text-decoration: none;
        gap: 4px;
        flex: 1;
        height: 100%;
        transition: color 0.2s ease;
        cursor: pointer;
      }

      .mobile-tab-icon {
        width: 24px;
        height: 24px;
        transition: transform 0.15s ease;
      }

      .mobile-tab-label {
        font-size: 11px;
      }

      .mobile-tab.active {
        color: var(--color-primary);
        font-weight: 600;
        
        .mobile-tab-icon {
          transform: scale(1.05);
          fill: var(--color-primary-light);
        }
      }
    }
  `]
})
export class AppShellComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private authService = inject(AuthService);
  private sub?: Subscription;
  
  activeTitle = signal<string>('Dashboard');
  isSidebarOpen = signal<boolean>(false);
  isMobileMenuOpen = signal<boolean>(false);
  isMobile = signal<boolean>(false);

  @HostListener('window:resize')
  onResize() {
    this.checkViewport();
  }

  ngOnInit() {
    this.checkViewport();
    this.updateTitle();
    
    this.sub = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.updateTitle();
      this.closeMobileMenu();
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen.update(open => !open);
  }

  closeMobileMenu() {
    this.isMobileMenuOpen.set(false);
  }

  logoutMobile() {
    this.closeMobileMenu();
    this.authService.logout();
  }

  prepareRoute(outlet: RouterOutlet) {
    return outlet && outlet.activatedRouteData && outlet.activatedRouteData['title'];
  }

  private checkViewport() {
    const mobile = window.innerWidth < 768;
    this.isMobile.set(mobile);
    if (!mobile) {
      this.closeMobileMenu();
    }
  }

  private updateTitle() {
    let route = this.activatedRoute;
    while (route.firstChild) {
      route = route.firstChild;
    }
    const title = route.snapshot.data['title'] || 'RFP Prism';
    this.activeTitle.set(title);
  }
}
export default AppShellComponent;
