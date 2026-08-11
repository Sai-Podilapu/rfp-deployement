import { Component, inject, signal, OnInit, AfterViewInit, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Title, Meta } from '@angular/platform-browser';
import { AuthService } from '../../core/services/auth.service';
import { ScrollAnimateDirective } from '../../shared/directives/scroll-animate.directive';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule, ScrollAnimateDirective],
  template: `
    <div class="landing-page" (scroll)="onScroll($event)">
      <!-- SECTION 1: NAVBAR -->
      <nav class="nav-bar" [class.scrolled]="scrolled()">
        <div class="nav-container">
          <div class="logo" (click)="scrollToSection('hero')">
            <!-- Premium SVG Prism Logo -->
            <svg class="logo-prism" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="prismGradNav" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="var(--color-primary)"/>
                  <stop offset="100%" stop-color="#FF5E62"/>
                </linearGradient>
              </defs>
              <path d="M12 3L2 21h20L12 3z" stroke="url(#prismGradNav)" stroke-width="2" stroke-linejoin="round" fill="rgba(227, 6, 19, 0.05)"/>
              <path d="M12 3L7 21M12 3L17 21M2 21h20M7 21l5-9 5 9" stroke="url(#prismGradNav)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>
            </svg>
            <span class="logo-text">RFP Prism</span>
          </div>

          <!-- Desktop Center Navigation Links -->
          <div class="nav-center" *ngIf="!isMobile()">
            <a (click)="scrollToSection('features')" class="nav-link" id="nav-lnk-features">Features</a>
            <a (click)="scrollToSection('how-it-works')" class="nav-link" id="nav-lnk-how-it-works">How It Works</a>
            <a class="nav-link disabled" [title]="'Coming Soon'" id="nav-lnk-pricing">Pricing</a>
          </div>

          <!-- Desktop Right CTAs -->
          <div class="nav-right" *ngIf="!isMobile()">
            @if (authService.isAuthenticated()) {
              <a routerLink="/dashboard" class="btn-primary" id="nav-btn-dashboard">Dashboard</a>
            } @else {
              <a routerLink="/login" class="btn-ghost" id="nav-btn-signin">Sign In</a>
              <a routerLink="/register" class="btn-primary" id="nav-btn-register">Get Started</a>
            }
          </div>

          <!-- Mobile Hamburger Toggle Menu -->
          <button 
            class="hamburger-btn" 
            *ngIf="isMobile()" 
            (click)="toggleMobileMenu()" 
            [attr.aria-expanded]="mobileMenuOpen()"
            id="nav-hamburger">
            <lucide-icon [name]="mobileMenuOpen() ? 'x' : 'menu'" class="hamburger-icon"></lucide-icon>
          </button>
        </div>
      </nav>

      <!-- MOBILE OVERLAY MENU -->
      <div class="mobile-overlay" *ngIf="isMobile() && mobileMenuOpen()">
        <div class="mobile-menu-links">
          <a (click)="scrollToSection('features')" class="mobile-menu-link">Features</a>
          <a (click)="scrollToSection('how-it-works')" class="mobile-menu-link">How It Works</a>
          <a class="mobile-menu-link disabled" [title]="'Coming Soon'">Pricing (Coming Soon)</a>
          <div class="mobile-menu-divider"></div>
          @if (authService.isAuthenticated()) {
            <a routerLink="/dashboard" class="btn-primary mobile-menu-btn" (click)="mobileMenuOpen.set(false)">Go to Dashboard</a>
          } @else {
            <a routerLink="/login" class="btn-ghost mobile-menu-btn" (click)="mobileMenuOpen.set(false)">Sign In</a>
            <a routerLink="/register" class="btn-primary mobile-menu-btn" (click)="mobileMenuOpen.set(false)">Get Started</a>
          }
        </div>
      </div>

      <!-- SECTION 2: HERO -->
      <header class="hero-section" id="hero">
        <!-- Animated Gradient Orbs Behind Content -->
        <div class="orb-container">
          <div class="orb orb-1"></div>
          <div class="orb orb-2"></div>
        </div>

        <div class="hero-container">
          <!-- Left Hero Content (60% width) -->
          <div class="hero-left">
            <span class="badge hero-badge">Powered by Azure OpenAI GPT-4o ✦</span>
            <h1 class="hero-title">
              Turn Any RFP Into a <br>
              <span class="gradient-text">Winning Proposal</span>
            </h1>
            <p class="hero-subtitle">
              Upload your RFP document. Our AI reads every requirement and generates a complete, submission-ready proposal in under 5 minutes.
            </p>
            <div class="hero-cta-row">
              <a [routerLink]="authService.isAuthenticated() ? '/dashboard' : '/register'" class="btn-primary btn-lg" id="hero-btn-cta">
                Generate Your First Proposal &rarr;
              </a>
              <button (click)="scrollToSection('how-it-works')" class="btn-ghost btn-lg" id="hero-btn-secondary">
                See How It Works
              </button>
            </div>
            <p class="trust-line">
              ✓ No subscription &middot; ✓ No setup &middot; ✓ Export-ready DOCX & PDF
            </p>
          </div>

          <!-- Right Hero Content (40% width) - Animated Mockup Card -->
          <div class="hero-right" *ngIf="!isMobile()">
            <div class="mockup-perspective">
              <div class="mockup-card">
              <!-- Mockup Upload Zone -->
              <div class="upload-mock">
                <div class="file-icon-wrapper">
                  <lucide-icon name="upload-cloud" class="file-icon-pulse"></lucide-icon>
                </div>
                <div class="file-details">
                  <span class="file-name">proposal_rfp_v2.pdf</span>
                  <span class="file-status">Upload Complete (3.4 MB)</span>
                </div>
              </div>

              <!-- Staggered Section Items -->
              <div class="generation-list">
                <div class="generation-item">
                  <div class="item-left">
                    <lucide-icon name="file-text" class="item-icon"></lucide-icon>
                    <span class="item-label">Executive Summary</span>
                  </div>
                  <div class="status-indicator">
                    <div class="status-dot"></div>
                    <lucide-icon name="check" class="status-check"></lucide-icon>
                  </div>
                </div>

                <div class="generation-item">
                  <div class="item-left">
                    <lucide-icon name="cpu" class="item-icon"></lucide-icon>
                    <span class="item-label">Technical Approach</span>
                  </div>
                  <div class="status-indicator">
                    <div class="status-dot"></div>
                    <lucide-icon name="check" class="status-check"></lucide-icon>
                  </div>
                </div>

                <div class="generation-item">
                  <div class="item-left">
                    <lucide-icon name="database" class="item-icon"></lucide-icon>
                    <span class="item-label">Compliance Mapping</span>
                  </div>
                  <div class="status-indicator">
                    <div class="status-dot"></div>
                    <lucide-icon name="check" class="status-check"></lucide-icon>
                  </div>
                </div>

                <div class="generation-item">
                  <div class="item-left">
                    <lucide-icon name="shield" class="item-icon"></lucide-icon>
                    <span class="item-label">Security & SLA</span>
                  </div>
                  <div class="status-indicator">
                    <div class="status-dot"></div>
                    <lucide-icon name="check" class="status-check"></lucide-icon>
                  </div>
                </div>

                <div class="generation-item">
                  <div class="item-left">
                    <lucide-icon name="briefcase" class="item-icon"></lucide-icon>
                    <span class="item-label">Commercial Estimate</span>
                  </div>
                  <div class="status-indicator">
                    <div class="status-dot"></div>
                    <lucide-icon name="check" class="status-check"></lucide-icon>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

      <!-- SECTION 3: HOW IT WORKS -->
      <section class="how-it-works-section" id="how-it-works">
        <div class="section-container">
          <div class="section-header" appScrollAnimate>
            <h2 class="section-title">From RFP to Proposal in 4 Steps</h2>
            <p class="section-desc">A simple, powerful workflow designed for enterprise pre-sales and bids teams</p>
          </div>

          <div class="steps-grid">
            <!-- Step 1 -->
            <div class="step-card" appScrollAnimate [delay]="0">
              <div class="step-badge-circle">1</div>
              <div class="step-icon-box">
                <lucide-icon name="upload-cloud" class="step-icon"></lucide-icon>
              </div>
              <h3 class="step-title">Upload RFP</h3>
              <p class="step-desc">Drop your PDF or DOCX. The AI parses instructions and client compliance points instantly.</p>
            </div>

            <!-- Step 2 -->
            <div class="step-card" appScrollAnimate [delay]="100">
              <div class="step-badge-circle">2</div>
              <div class="step-icon-box">
                <lucide-icon name="brain" class="step-icon"></lucide-icon>
              </div>
              <h3 class="step-title">AI Analysis</h3>
              <p class="step-desc">Requirements, key deadlines, and criteria details are cataloged automatically.</p>
            </div>

            <!-- Step 3 -->
            <div class="step-card" appScrollAnimate [delay]="200">
              <div class="step-badge-circle">3</div>
              <div class="step-icon-box">
                <lucide-icon name="zap" class="step-icon"></lucide-icon>
              </div>
              <h3 class="step-title">Parallel Generate</h3>
              <p class="step-desc">5 parallel AI agents compile all proposal chapters simultaneously using your knowledge base.</p>
            </div>

            <!-- Step 4 -->
            <div class="step-card" appScrollAnimate [delay]="300">
              <div class="step-badge-circle">4</div>
              <div class="step-icon-box">
                <lucide-icon name="download" class="step-icon"></lucide-icon>
              </div>
              <h3 class="step-title">Branded Export</h3>
              <p class="step-desc">Download a fully formatted, corporate-branded DOCX or PDF ready for customer submission.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 4: FEATURES GRID -->
      <section class="features-section" id="features">
        <div class="section-container">
          <div class="section-header" appScrollAnimate>
            <h2 class="section-title">Everything You Need to Win</h2>
            <p class="section-desc">Advanced generative workflows tailored to solve complex compliance questions and specifications</p>
          </div>

          <div class="features-grid">
            <!-- Feature 1 -->
            <div class="feature-card" appScrollAnimate [delay]="0">
              <div class="feature-title-row">
                <lucide-icon name="cpu" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">Parallel AI Agents</h3>
              </div>
              <p class="feature-desc">5 specialized AI agents write your proposal chapters simultaneously, sharing intelligence matrices.</p>
            </div>

            <!-- Feature 2 -->
            <div class="feature-card" appScrollAnimate [delay]="100">
              <div class="feature-title-row">
                <lucide-icon name="search" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">RFP Intelligence</h3>
              </div>
              <p class="feature-desc">Instantly matches client questions, schedules, constraints, and outlines compliance sheets.</p>
            </div>

            <!-- Feature 3 -->
            <div class="feature-card" appScrollAnimate [delay]="200">
              <div class="feature-title-row">
                <lucide-icon name="edit-3" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">Inline Editing</h3>
              </div>
              <p class="feature-desc">Edit sections directly in our split-view editor workspace with context-aware AI rewrite assistants.</p>
            </div>

            <!-- Feature 4 -->
            <div class="feature-card" appScrollAnimate [delay]="300">
              <div class="feature-title-row">
                <lucide-icon name="bar-chart-2" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">Confidence Scoring</h3>
              </div>
              <p class="feature-desc">Every paragraph is audited and scored to flag which parts need technical bid review.</p>
            </div>

            <!-- Feature 5 -->
            <div class="feature-card" appScrollAnimate [delay]="400">
              <div class="feature-title-row">
                <lucide-icon name="file-text" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">Branded Export</h3>
              </div>
              <p class="feature-desc">Export documents in high-fidelity DOCX or PDF templates designed around your styling sheets.</p>
            </div>

            <!-- Feature 6 -->
            <div class="feature-card" appScrollAnimate [delay]="500">
              <div class="feature-title-row">
                <lucide-icon name="database" class="feature-icon"></lucide-icon>
                <h3 class="feature-title">Proposal Memory</h3>
              </div>
              <p class="feature-desc">Leverages your indexed historical files, security audits, and case studies to match user intents.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 5: STATS BAR -->
      <section class="stats-bar">
        <div class="section-container stats-grid">
          <div class="stat-item">
            <span class="stat-number">{{ sectionsCount() }}+</span>
            <span class="stat-label">Proposal Sections</span>
          </div>
          <div class="stat-item">
            <span class="stat-number">{{ agentsCount() }}</span>
            <span class="stat-label">AI Agents in Parallel</span>
          </div>
          <div class="stat-item">
            <span class="stat-number">&lt;{{ minutesCount() }}</span>
            <span class="stat-label">Minutes Per Proposal</span>
          </div>
          <div class="stat-item">
            <span class="stat-number">{{ securityCount() }}%</span>
            <span class="stat-label">Azure-Hosted &amp; Secure</span>
          </div>
        </div>
      </section>

      <!-- SECTION 6: FINAL CTA -->
      <section class="final-cta-section">
        <div class="section-container" appScrollAnimate>
          <h2 class="cta-title">Ready to Win Your Next RFP?</h2>
          <p class="cta-desc">Start compiling compliance-perfect proposals in minutes. No credit card required.</p>
          <a [routerLink]="authService.isAuthenticated() ? '/dashboard' : '/register'" class="btn-primary btn-lg inline-block mt-8" id="cta-btn-start">
            Get Started Free &rarr;
          </a>
        </div>
      </section>

      <!-- SECTION 7: FOOTER -->
      <footer class="landing-footer">
        <div class="section-container footer-grid">
          <!-- Left Branding Block -->
          <div class="footer-left">
            <div class="logo" (click)="scrollToSection('hero')">
              <svg class="logo-prism" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 3L2 21h20L12 3z" stroke="var(--color-primary)" stroke-width="2" stroke-linejoin="round" fill="rgba(227, 6, 19, 0.05)"/>
              </svg>
              <span class="logo-text-sm">RFP Prism</span>
            </div>
            <p class="footer-tagline">AI-powered RFP proposal compilation platform for pre-sales and pre-contracts. Fully automated compliance matrices.</p>
          </div>

          <!-- Center Legal Links -->
          <div class="footer-center">
            <a class="footer-link">Privacy Policy</a>
            <a class="footer-link">Terms of Use</a>
            <a class="footer-link">Contact Support</a>
          </div>

          <!-- Right Copyright Blocks -->
          <div class="footer-right">
            <p class="powered-by">Powered by Azure OpenAI &middot; Built with &hearts; by Intertec Systems</p>
            <p class="copyright">&copy; 2025 RFP Prism. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=DM+Sans:wght@400;500;700&display=swap');
    
    .landing-page {
      width: 100%;
      height: 100%;
      overflow-y: auto;
      background-color: var(--color-bg-primary);
      color: var(--text-primary);
      font-family: 'DM Sans', var(--font-sans);
      position: relative;
    }
    
    .section-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 24px;
      position: relative;
      z-index: 2;
    }

    /* NAVBAR STYLES */
    .nav-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 70px;
      background-color: transparent;
      display: flex;
      align-items: center;
      transition: all 0.3s ease;
      z-index: 1000;
    }

    .nav-bar.scrolled {
      background-color: rgba(15, 15, 19, 0.9);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--color-border);
      height: 60px;
    }

    .nav-container {
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
    }

    .logo-prism {
      flex-shrink: 0;
      filter: drop-shadow(0 0 6px rgba(227, 6, 19, 0.25));
    }

    .logo-text {
      font-family: 'Sora', var(--font-sans);
      font-size: 18px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.5px;
    }

    .logo-text-sm {
      font-family: 'Sora', var(--font-sans);
      font-size: 16px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.5px;
    }

    .nav-center {
      display: flex;
      align-items: center;
      gap: 32px;
    }

    .nav-link {
      font-size: 14px;
      font-weight: 500;
      color: var(--text-secondary);
      text-decoration: none;
      cursor: pointer;
      transition: color 0.2s;

      &:hover {
        color: var(--text-primary);
      }

      &.disabled {
        color: var(--text-muted);
        cursor: not-allowed;
        opacity: 0.6;
      }
    }

    .nav-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .hamburger-btn {
      background: none;
      border: none;
      color: var(--text-primary);
      cursor: pointer;
      padding: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .hamburger-icon {
      width: 24px;
      height: 24px;
    }

    /* MOBILE MENU OVERLAY */
    .mobile-overlay {
      position: fixed;
      top: 60px;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(11, 14, 20, 0.95);
      backdrop-filter: blur(12px);
      z-index: 999;
      display: flex;
      flex-direction: column;
      padding: 40px 24px;
      animation: fadeInMobileMenu 0.25s ease-out forwards;
    }

    @keyframes fadeInMobileMenu {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .mobile-menu-links {
      display: flex;
      flex-direction: column;
      gap: 24px;
      align-items: center;
      width: 100%;
    }

    .mobile-menu-link {
      font-size: 18px;
      font-weight: 600;
      color: var(--text-secondary);
      text-decoration: none;
      cursor: pointer;
      
      &:hover {
        color: var(--text-primary);
      }
      
      &.disabled {
        color: var(--text-muted);
        opacity: 0.6;
        cursor: not-allowed;
      }
    }

    .mobile-menu-divider {
      width: 60px;
      height: 1px;
      background-color: var(--color-border);
      margin: 12px 0;
    }

    .mobile-menu-btn {
      max-width: 280px;
      width: 100%;
    }

    /* HERO SECTION */
    .hero-section {
      position: relative;
      min-height: 100vh;
      display: flex;
      align-items: center;
      background-color: var(--color-bg-primary);
      padding: 120px 0 80px 0;
      overflow: hidden;
    }

    .orb-container {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      overflow: hidden;
      pointer-events: none;
      z-index: 1;
    }

    .orb {
      position: absolute;
      width: 500px;
      height: 500px;
      border-radius: 50%;
      filter: blur(130px);
      opacity: 0.22;
      animation: floatOrbit 15s infinite alternate ease-in-out;
    }

    .orb-1 {
      background: radial-gradient(circle, #6366F1 0%, rgba(99, 102, 241, 0) 70%);
      top: -10%;
      left: -10%;
    }

    .orb-2 {
      background: radial-gradient(circle, #a855f7 0%, rgba(168, 85, 247, 0) 70%);
      bottom: -10%;
      right: -10%;
      animation-delay: -7.5s;
    }

    @keyframes floatOrbit {
      0% { transform: translateY(0px) scale(1); }
      100% { transform: translateY(-40px) scale(1.1); }
    }

    .hero-container {
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      align-items: center;
      gap: 48px;
      position: relative;
      z-index: 2;
    }

    .hero-left {
      width: 60%;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 24px;
    }

    .hero-badge {
      background-color: var(--color-primary-light);
      border: 1px solid var(--border-color-glow);
      color: var(--color-primary);
      font-size: 13px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: var(--radius-full);
      box-shadow: 0 0 12px rgba(227, 6, 19, 0.1);
      display: inline-block;
    }

    .hero-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 62px;
      line-height: 1.1;
      font-weight: 800;
      color: var(--text-primary);
      letter-spacing: -1.5px;
    }

    .gradient-text {
      background: linear-gradient(135deg, #6366F1, #8B5CF6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      color: transparent;
    }

    .hero-subtitle {
      font-size: 19px;
      line-height: 1.6;
      color: var(--text-secondary);
      max-width: 520px;
      margin: 0;
    }

    .hero-cta-row {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      margin-top: 8px;
    }

    .btn-primary.btn-lg, .btn-ghost.btn-lg {
      padding: 14px 28px;
      font-size: 16px;
      border-radius: var(--radius-md);
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1);
    }

    .btn-ghost {
      background: transparent;
      border: 1px solid var(--color-border);
      color: var(--text-primary);
      padding: 10px 20px;
      font-weight: 600;
      border-radius: var(--radius-md);
      text-decoration: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      transition: all 0.2s;

      &:hover {
        background-color: var(--color-bg-hover);
        border-color: rgba(255, 255, 255, 0.15);
      }
    }

    .trust-line {
      font-size: 13px;
      color: var(--text-muted);
      margin-top: 16px;
      font-weight: 500;
    }

    .hero-right {
      width: 40%;
      display: flex;
      justify-content: flex-end;
    }

    /* MOCKUP CARD STYLES */
    .mockup-perspective {
      perspective: 1200px;
      width: 100%;
      display: flex;
      justify-content: flex-end;
      align-items: center;
    }

    .mockup-card {
      background-color: #161c2a;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: var(--radius-lg);
      padding: 28px;
      box-shadow: -20px 20px 50px rgba(0, 0, 0, 0.55), 
                  0 0 40px rgba(99, 102, 241, 0.12);
      width: 100%;
      max-width: 440px;
      position: relative;
      transform-style: preserve-3d;
      transform: rotateY(-18deg) rotateX(12deg) rotateZ(-2deg);
      transition: transform 0.6s cubic-bezier(0.25, 0.8, 0.25, 1), 
                  box-shadow 0.6s cubic-bezier(0.25, 0.8, 0.25, 1),
                  background-color 0.3s;
      
      &:hover {
        transform: rotateY(-6deg) rotateX(6deg) rotateZ(-1deg) translateY(-8px);
        box-shadow: -10px 10px 40px rgba(0, 0, 0, 0.6), 
                    0 0 60px rgba(99, 102, 241, 0.25);
        background-color: #1e2638;
      }
    }

    .upload-mock {
      transform: translateZ(25px);
      transition: transform 0.3s;
    }

    .generation-list {
      transform: translateZ(15px);
      transition: transform 0.3s;
    }

    .upload-mock {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      background-color: rgba(255, 255, 255, 0.02);
      border: 1px dashed rgba(255, 255, 255, 0.12);
      border-radius: var(--radius-md);
      margin-bottom: 24px;
    }

    .file-icon-pulse {
      color: var(--color-primary);
      width: 22px;
      height: 22px;
      animation: pulseUploadIcon 1.5s infinite alternate ease-in-out;
    }

    @keyframes pulseUploadIcon {
      from { transform: scale(0.95); opacity: 0.8; }
      to { transform: scale(1.1); opacity: 1; }
    }

    .file-details {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .file-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .file-status {
      font-size: 11px;
      color: #10B981;
      font-weight: 500;
    }

    .generation-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .generation-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background-color: rgba(255, 255, 255, 0.01);
      border: 1px solid rgba(255, 255, 255, 0.04);
      border-radius: var(--radius-md);
      opacity: 0;
      transform: translateY(8px);
      animation: itemAppear 0.5s forwards cubic-bezier(0.25, 0.8, 0.25, 1);
    }

    .item-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .item-icon {
      width: 16px;
      height: 16px;
      color: #6366F1;
      flex-shrink: 0;
    }

    .item-label {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-secondary);
      white-space: nowrap;
      display: inline-block;
      overflow: hidden;
      width: 0;
    }

    /* Staggered Delay triggers */
    .generation-item:nth-child(1) { animation-delay: 1.0s; }
    .generation-item:nth-child(2) { animation-delay: 2.5s; }
    .generation-item:nth-child(3) { animation-delay: 4.0s; }
    .generation-item:nth-child(4) { animation-delay: 5.5s; }
    .generation-item:nth-child(5) { animation-delay: 7.0s; }

    .generation-item:nth-child(1) .item-label { animation: typing 0.6s steps(20, end) 1.2s forwards; }
    .generation-item:nth-child(2) .item-label { animation: typing 0.6s steps(20, end) 2.7s forwards; }
    .generation-item:nth-child(3) .item-label { animation: typing 0.6s steps(20, end) 4.2s forwards; }
    .generation-item:nth-child(4) .item-label { animation: typing 0.6s steps(20, end) 5.7s forwards; }
    .generation-item:nth-child(5) .item-label { animation: typing 0.6s steps(20, end) 7.2s forwards; }

    .status-indicator {
      width: 16px;
      height: 16px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #F59E0B;
      box-shadow: 0 0 8px #F59E0B;
    }

    .status-check {
      width: 14px;
      height: 14px;
      color: #10B981;
      opacity: 0;
      position: absolute;
    }

    /* Amber pulse triggers and switch to green check */
    .generation-item:nth-child(1) .status-dot { animation: pulseAmber 0.6s infinite alternate, fadeOutStatus 0.1s forwards 2.0s; }
    .generation-item:nth-child(1) .status-check { animation: fadeInStatus 0.2s forwards 2.0s; }

    .generation-item:nth-child(2) .status-dot { animation: pulseAmber 0.6s infinite alternate, fadeOutStatus 0.1s forwards 3.5s; }
    .generation-item:nth-child(2) .status-check { animation: fadeInStatus 0.2s forwards 3.5s; }

    .generation-item:nth-child(3) .status-dot { animation: pulseAmber 0.6s infinite alternate, fadeOutStatus 0.1s forwards 5.0s; }
    .generation-item:nth-child(3) .status-check { animation: fadeInStatus 0.2s forwards 5.0s; }

    .generation-item:nth-child(4) .status-dot { animation: pulseAmber 0.6s infinite alternate, fadeOutStatus 0.1s forwards 6.5s; }
    .generation-item:nth-child(4) .status-check { animation: fadeInStatus 0.2s forwards 6.5s; }

    .generation-item:nth-child(5) .status-dot { animation: pulseAmber 0.6s infinite alternate, fadeOutStatus 0.1s forwards 8.0s; }
    .generation-item:nth-child(5) .status-check { animation: fadeInStatus 0.2s forwards 8.0s; }

    @keyframes itemAppear {
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes typing {
      to { width: 140px; }
    }

    @keyframes pulseAmber {
      from { transform: scale(0.9); opacity: 0.6; }
      to { transform: scale(1.2); opacity: 1; }
    }

    @keyframes fadeOutStatus {
      to { opacity: 0; transform: scale(0); }
    }

    @keyframes fadeInStatus {
      to { opacity: 1; }
    }

    /* SECTION 3: HOW IT WORKS */
    .how-it-works-section {
      padding: 100px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
      background: linear-gradient(180deg, var(--color-bg-primary) 0%, rgba(20, 24, 38, 0.4) 100%);
      position: relative;
    }

    .section-header {
      text-align: center;
      margin-bottom: 56px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .section-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 40px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.5px;
      margin: 0;
    }

    .section-desc {
      font-size: 16px;
      color: var(--text-secondary);
      max-width: 600px;
      margin: 0;
    }

    .steps-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 24px;
    }

    .step-card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      padding: 32px 24px;
      background: rgba(255, 255, 255, 0.02);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: var(--radius-lg);
      transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
      transform-style: preserve-3d;
      
      &:hover {
        border-color: rgba(99, 102, 241, 0.4);
        box-shadow: 0 20px 45px rgba(0, 0, 0, 0.3), 
                    0 0 25px rgba(99, 102, 241, 0.15);
        transform: translateY(-8px) scale(1.03) perspective(1000px) rotateX(4deg) rotateY(2deg);
        background: rgba(255, 255, 255, 0.04);
      }

      .step-icon-box {
        transform: translateZ(15px);
      }
      .step-title {
        transform: translateZ(10px);
      }
    }

    .step-badge-circle {
      position: absolute;
      top: -12px;
      left: -12px;
      width: 36px;
      height: 36px;
      border-radius: var(--radius-full);
      background: linear-gradient(135deg, #6366F1, #8B5CF6);
      color: white;
      font-weight: 700;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 10px rgba(99, 102, 241, 0.3);
    }

    .step-icon-box {
      width: 50px;
      height: 50px;
      border-radius: var(--radius-md);
      background-color: rgba(99, 102, 241, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .step-icon {
      width: 24px;
      height: 24px;
      color: #6366F1;
    }

    .step-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 18px;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0;
    }

    .step-desc {
      font-size: 14.5px;
      line-height: 1.6;
      color: var(--text-secondary);
      margin: 0;
    }

    /* SECTION 4: FEATURES GRID */
    .features-section {
      padding: 100px 0;
      background: linear-gradient(180deg, rgba(20, 24, 38, 0.4) 0%, var(--color-bg-primary) 100%);
      border-top: 1px solid rgba(255, 255, 255, 0.05);
    }

    .features-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 28px;
    }

    .feature-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: rgba(255, 255, 255, 0.01);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.05);
      border-radius: var(--radius-md);
      padding: 28px 24px;
      transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
      transform-style: preserve-3d;
      position: relative;
      overflow: hidden;

      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 3px;
        height: 100%;
        background: linear-gradient(to bottom, #6366F1, #8B5CF6);
        transition: height 0.4s ease;
      }
      
      &:hover {
        border-color: rgba(139, 92, 246, 0.3);
        box-shadow: 0 15px 35px rgba(0, 0, 0, 0.25), 
                    0 0 20px rgba(139, 92, 246, 0.1);
        transform: translateY(-6px) scale(1.02) perspective(1000px) rotateX(3deg) rotateY(-2deg);
        background: rgba(255, 255, 255, 0.03);
      }
    }

    .feature-title-row {
      display: flex;
      align-items: center;
      gap: 12px;
      
      .feature-icon {
        width: 20px;
        height: 20px;
        color: #6366F1;
        flex-shrink: 0;
      }
    }

    .feature-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 17px;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0;
    }

    .feature-desc {
      font-size: 14px;
      line-height: 1.6;
      color: var(--text-secondary);
      margin: 0;
    }

    /* SECTION 5: STATS BAR */
    .stats-bar {
      background-color: var(--color-primary);
      padding: 48px 0;
      position: relative;
    }

    .stats-grid {
      display: flex;
      justify-content: space-around;
      align-items: center;
      flex-wrap: wrap;
      gap: 32px;
    }

    .stat-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      text-align: center;
      flex: 1;
      min-width: 180px;
    }

    .stat-number {
      font-family: 'Sora', var(--font-sans);
      font-size: 48px;
      font-weight: 800;
      color: white;
      line-height: 1;
    }

    .stat-label {
      font-family: 'DM Sans', var(--font-sans);
      font-size: 16px;
      color: rgba(255, 255, 255, 0.85);
      font-weight: 500;
    }

    /* SECTION 6: FINAL CTA */
    .final-cta-section {
      padding: 80px 0;
      text-align: center;
      border-top: 1px solid var(--color-border);
      background-color: var(--color-bg-primary);
    }

    .cta-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 44px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -1px;
      margin: 0;
    }

    .cta-desc {
      font-size: 18px;
      color: var(--text-secondary);
      max-width: 600px;
      margin: 16px auto 0 auto;
    }

    .mt-8 {
      margin-top: 32px;
    }
    
    .inline-block {
      display: inline-block;
    }

    /* SECTION 7: FOOTER */
    .landing-footer {
      background-color: var(--color-bg-surface);
      border-top: 1px solid var(--color-border);
      padding: 48px 0;
    }

    .footer-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 32px;
    }

    .footer-left {
      max-width: 340px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .footer-tagline {
      font-size: 13px;
      line-height: 1.6;
      color: var(--text-secondary);
      margin: 0;
    }

    .footer-center {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .footer-link {
      font-size: 13.5px;
      color: var(--text-secondary);
      text-decoration: none;
      cursor: pointer;
      transition: color 0.15s;

      &:hover {
        color: var(--color-primary);
      }
    }

    .footer-right {
      text-align: right;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .powered-by {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0;
    }

    .copyright {
      font-size: 12.5px;
      color: var(--text-muted);
      margin: 0;
    }

    /* RESPONSIVE MEDIA QUERIES */
    @media (max-width: 991px) {
      .hero-container {
        flex-direction: column;
        text-align: center;
        gap: 32px;
      }

      .hero-left {
        width: 100%;
        align-items: center;
      }

      .hero-title {
        font-size: 48px;
      }

      .steps-grid {
        grid-template-columns: repeat(2, 1fr);
      }

      .features-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 767px) {
      .hero-title {
        font-size: 38px;
      }

      .steps-grid {
        grid-template-columns: 1fr;
      }

      .features-grid {
        grid-template-columns: 1fr;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 24px;
      }

      .footer-grid {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 24px;
      }

      .footer-left {
        max-width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }

      .footer-center {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }

      .footer-right {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
    }
  `]
})
export class LandingComponent implements OnInit, AfterViewInit {
  authService = inject(AuthService);
  private titleService = inject(Title);
  private metaService = inject(Meta);
  private el = inject(ElementRef);

  scrolled = signal<boolean>(false);
  mobileMenuOpen = signal<boolean>(false);
  isMobile = signal<boolean>(window.innerWidth < 768);

  // Stats values
  sectionsCount = signal<number>(0);
  agentsCount = signal<number>(0);
  minutesCount = signal<number>(15);
  securityCount = signal<number>(0);

  @HostListener('window:resize')
  onResize() {
    this.isMobile.set(window.innerWidth < 768);
    if (window.innerWidth >= 768) {
      this.mobileMenuOpen.set(false);
    }
  }

  ngOnInit() {
    // SEO setup
    this.titleService.setTitle('RFP Prism - AI-Powered RFP Proposal Generation Platform');
    this.metaService.updateTag({ 
      name: 'description', 
      content: 'Turn any RFP document into a winning technical proposal in under 5 minutes. Powered by Azure OpenAI, RFP Prism automatically compiles compliant structured bids.' 
    });
  }

  ngAfterViewInit() {
    // Observe Stats Bar for intersection count up
    const statsEl = this.el.nativeElement.querySelector('.stats-bar');
    if (statsEl && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.animateStats();
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1 });
      observer.observe(statsEl);
    } else {
      // Fallback
      this.sectionsCount.set(20);
      this.agentsCount.set(5);
      this.minutesCount.set(5);
      this.securityCount.set(100);
    }
  }

  onScroll(event: Event) {
    const container = event.target as HTMLElement;
    this.scrolled.set(container.scrollTop > 80);
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update(open => !open);
  }

  scrollToSection(sectionId: string) {
    const container = this.el.nativeElement;
    const element = container.querySelector(`#${sectionId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    this.mobileMenuOpen.set(false);
  }

  private animateStats() {
    this.animateValue(0, 20, 1500, (v) => this.sectionsCount.set(v));
    this.animateValue(0, 5, 1000, (v) => this.agentsCount.set(v));
    this.animateValue(15, 5, 1200, (v) => this.minutesCount.set(v));
    this.animateValue(0, 100, 1500, (v) => this.securityCount.set(v));
  }

  private animateValue(start: number, end: number, duration: number, callback: (v: number) => void) {
    const startTime = performance.now();
    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentValue = Math.floor(start + easeProgress * (end - start));
      callback(currentValue);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        callback(end);
      }
    };
    requestAnimationFrame(step);
  }
}
export default LandingComponent;
