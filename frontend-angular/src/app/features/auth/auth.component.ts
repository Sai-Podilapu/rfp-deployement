import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';

export const passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');

  if (password && confirmPassword) {
    if (password.value !== confirmPassword.value) {
      const errors = { ...confirmPassword.errors, passwordMismatch: true };
      confirmPassword.setErrors(errors);
      return { passwordMismatch: true };
    } else {
      if (confirmPassword.errors) {
        const errors = { ...confirmPassword.errors };
        delete errors['passwordMismatch'];
        confirmPassword.setErrors(Object.keys(errors).length ? errors : null);
      }
    }
  }
  return null;
};

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule, SpinnerComponent],
  template: `
    <div class="auth-container animate-fade-in">
      <!-- Left Panel: Branding & Slogans -->
      <div class="left-panel">
        <div class="left-panel-content">
          <!-- Logo & Brand Name -->
          <div class="brand-header">
            <svg width="48" height="48" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" class="logo-prism">
              <defs>
                <linearGradient id="prism-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#FF512F" />
                  <stop offset="50%" stop-color="#DD2476" />
                  <stop offset="100%" stop-color="#6366F1" />
                </linearGradient>
              </defs>
              <path d="M20 5 L35 32 L5 32 Z" stroke="url(#prism-grad)" stroke-width="2.5" stroke-linejoin="round" fill="rgba(221, 36, 118, 0.05)" />
              <line x1="20" y1="5" x2="20" y2="23" stroke="url(#prism-grad)" stroke-width="2.5" />
              <line x1="20" y1="23" x2="5" y2="32" stroke="url(#prism-grad)" stroke-width="2.5" />
              <line x1="20" y1="23" x2="35" y2="32" stroke="url(#prism-grad)" stroke-width="2.5" />
              <polygon points="20,12 25,23 15,23" fill="url(#prism-grad)" opacity="0.3" />
            </svg>
            <span class="brand-name">RFP Prism</span>
          </div>

          <!-- Tagline -->
          <h1 class="brand-tagline">AI-powered proposals that win.</h1>

          <!-- Features checklist -->
          <ul class="features-list">
            <li>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="check-icon">
                <circle cx="12" cy="12" r="10" stroke="currentColor" fill="none" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Generate 20-section proposals in minutes</span>
            </li>
            <li>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="check-icon">
                <circle cx="12" cy="12" r="10" stroke="currentColor" fill="none" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Powered by Azure OpenAI GPT-4o</span>
            </li>
            <li>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="check-icon">
                <circle cx="12" cy="12" r="10" stroke="currentColor" fill="none" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Export submission-ready DOCX/PDF instantly</span>
            </li>
          </ul>

          <!-- Testimonial Quote -->
          <div class="testimonial-card">
            <p class="quote">"We cut proposal writing time from 3 days to 20 minutes."</p>
            <p class="author">— Intertec Systems, IT Services Division</p>
          </div>
        </div>
      </div>

      <!-- Right Panel: Auth Forms -->
      <div class="right-panel">
        <div class="right-panel-content">
          <!-- Form Header -->
          <div class="form-header">
            <h2 class="form-title">{{ isLoginMode ? 'Welcome back' : 'Create Account' }}</h2>
            <p class="form-subtitle">{{ isLoginMode ? 'Enter credentials to access your workspace' : 'Register credentials to access your workspace' }}</p>
          </div>

          <!-- Tabs Sign In / Create Account -->
          <div class="auth-tabs">
            <button 
              type="button" 
              class="tab-btn" 
              [class.active]="isLoginMode" 
              (click)="toggleMode(true)">
              Sign In
            </button>
            <button 
              type="button" 
              class="tab-btn" 
              [class.active]="!isLoginMode" 
              (click)="toggleMode(false)">
              Create Account
            </button>
          </div>

          <!-- Error Alert Banner -->
          <div class="error-banner animate-fade-in" *ngIf="errorMessage()">
            {{ errorMessage() }}
          </div>

          <!-- Actual Forms -->
          <form [formGroup]="authForm" (ngSubmit)="onSubmit()" class="auth-form" novalidate>
            <!-- Full Name (Register Mode Only) -->
            <div class="form-group animate-fade-in" *ngIf="!isLoginMode">
              <label class="form-label" for="name">Full Name</label>
              <input 
                type="text" 
                id="name" 
                class="input-field" 
                formControlName="name" 
                placeholder="Vamsi Prasad"
                [class.input-error]="hasFieldError('name')"
                [attr.disabled]="authService.isLoading() ? true : null">
              <div class="field-error animate-fade-in" *ngIf="hasFieldError('name')">
                {{ getFieldErrorMsg('name') }}
              </div>
            </div>

            <!-- Email Address (Both Modes) -->
            <div class="form-group">
              <label class="form-label" for="email">Work Email</label>
              <input 
                type="email" 
                id="email" 
                class="input-field" 
                formControlName="email" 
                placeholder="vamsipitta2101&#64;gmail.com"
                [class.input-error]="hasFieldError('email')"
                [attr.disabled]="authService.isLoading() ? true : null">
              <div class="field-error animate-fade-in" *ngIf="hasFieldError('email')">
                {{ getFieldErrorMsg('email') }}
              </div>
            </div>

            <!-- Company Name (Register Mode Only) -->
            <div class="form-group animate-fade-in" *ngIf="!isLoginMode">
              <label class="form-label" for="company">Company Name</label>
              <input 
                type="text" 
                id="company" 
                class="input-field" 
                formControlName="company" 
                placeholder="Intertec Systems"
                [class.input-error]="hasFieldError('company')"
                [attr.disabled]="authService.isLoading() ? true : null">
              <div class="field-error animate-fade-in" *ngIf="hasFieldError('company')">
                {{ getFieldErrorMsg('company') }}
              </div>
            </div>

            <!-- Password (Both Modes) -->
            <div class="form-group">
              <label class="form-label" for="password">Password</label>
              <div class="password-wrapper">
                <input 
                  [type]="showPassword() ? 'text' : 'password'" 
                  id="password" 
                  class="input-field" 
                  formControlName="password" 
                  placeholder="••••••••••••"
                  [class.input-error]="hasFieldError('password')"
                  [attr.disabled]="authService.isLoading() ? true : null">
                <button 
                  type="button" 
                  class="password-toggle-btn" 
                  (click)="showPassword.set(!showPassword())"
                  [attr.disabled]="authService.isLoading() ? true : null"
                  title="Toggle Password Visibility">
                  <lucide-icon [name]="showPassword() ? 'eye-off' : 'eye'" class="toggle-icon"></lucide-icon>
                </button>
              </div>
              
              <!-- Strength meter bar (Register Mode Only) -->
              <div class="strength-meter-container animate-fade-in" *ngIf="!isLoginMode">
                <div class="strength-bars">
                  <div class="bar" [class.active]="passwordStrength() >= 1" [class.red]="passwordStrength() === 1" [class.amber]="passwordStrength() === 2 || passwordStrength() === 3" [class.green]="passwordStrength() === 4"></div>
                  <div class="bar" [class.active]="passwordStrength() >= 2" [class.amber]="passwordStrength() === 2 || passwordStrength() === 3" [class.green]="passwordStrength() === 4"></div>
                  <div class="bar" [class.active]="passwordStrength() >= 3" [class.amber]="passwordStrength() === 3" [class.green]="passwordStrength() === 4"></div>
                  <div class="bar" [class.active]="passwordStrength() >= 4" [class.green]="passwordStrength() === 4"></div>
                </div>
                <span class="strength-label" [ngClass]="passwordStrengthLabel().toLowerCase()">
                  {{ passwordStrengthLabel() }}
                </span>
              </div>
              
              <div class="field-error animate-fade-in" *ngIf="hasFieldError('password')">
                {{ getFieldErrorMsg('password') }}
              </div>
            </div>

            <!-- Confirm Password (Register Mode Only) -->
            <div class="form-group animate-fade-in" *ngIf="!isLoginMode">
              <label class="form-label" for="confirmPassword">Confirm Password</label>
              <input 
                type="password" 
                id="confirmPassword" 
                class="input-field" 
                formControlName="confirmPassword" 
                placeholder="Repeat password"
                [class.input-error]="hasFieldError('confirmPassword')"
                [attr.disabled]="authService.isLoading() ? true : null">
              <div class="field-error animate-fade-in" *ngIf="hasFieldError('confirmPassword')">
                {{ getFieldErrorMsg('confirmPassword') }}
              </div>
            </div>

            <!-- Remember me & Forgot Password row (Login Mode Only) -->
            <div class="remember-forgot-row" *ngIf="isLoginMode">
              <label class="checkbox-label">
                <input 
                  type="checkbox" 
                  class="checkbox-input" 
                  [attr.disabled]="authService.isLoading() ? true : null">
                Remember me
              </label>
              <a class="forgot-link" href="javascript:void(0)">Forgot password?</a>
            </div>

            <!-- Submit Button -->
            <button 
              type="submit" 
              class="btn-primary w-full mt-4" 
              [disabled]="authService.isLoading()"
              id="auth-submit-btn">
              <div class="submit-btn-content">
                <app-spinner size="sm" color="#ffffff" *ngIf="authService.isLoading()"></app-spinner>
                <span>{{ isLoginMode ? 'Sign In' : 'Create Account' }}</span>
              </div>
            </button>

            <!-- Microsoft OAuth SSO (Login Mode Only) -->
            <ng-container *ngIf="isLoginMode">
              <div class="form-divider">or</div>
              <button 
                type="button" 
                class="btn-ms" 
                [disabled]="authService.isLoading()"
                id="auth-microsoft-btn">
                <svg width="20" height="20" viewBox="0 0 23 23" fill="none" xmlns="http://www.w3.org/2000/svg" class="ms-logo">
                  <path d="M0 0h11v11H0z" fill="#F25022"/>
                  <path d="M12 0h11v11H12z" fill="#7FBA00"/>
                  <path d="M0 12h11v11H0z" fill="#00A4EF"/>
                  <path d="M12 12h11v11H12z" fill="#FFB900"/>
                </svg>
                Continue with Microsoft
              </button>
            </ng-container>
          </form>
        </div>
      </div>
    </div>

    <!-- SUCCESS CHECKMARK OVERLAY -->
    <div class="success-overlay" *ngIf="isSuccess()">
      <div class="checkmark-circle">
        <lucide-icon name="check-circle" class="success-check-icon"></lucide-icon>
      </div>
    </div>
  `,
  styles: [`
    .auth-container {
      display: flex;
      min-height: 100vh;
      width: 100vw;
      overflow-x: hidden;
      font-family: var(--font-sans);
    }

    /* Left Panel Styles */
    .left-panel {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 60px;
      position: relative;
      overflow: hidden;
      transition: background 0.3s ease;
    }

    /* Light/Dark mode backgrounds for Left Panel */
    :host-context([data-theme="light"]) .left-panel {
      background: linear-gradient(135deg, #F5F7FF 0%, #E9ECFC 100%);
    }
    :host-context([data-theme="dark"]) .left-panel {
      background: linear-gradient(135deg, #090B11 0%, #111522 100%);
    }

    /* Ambient glowing orbs inside left panel in dark mode only */
    .left-panel::before {
      content: '';
      position: absolute;
      width: 400px;
      height: 400px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(99, 102, 241, 0) 70%);
      top: -100px;
      left: -100px;
      filter: blur(80px);
      pointer-events: none;
    }

    .left-panel-content {
      max-width: 460px;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 36px;
      z-index: 2;
    }

    .brand-header {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .logo-prism {
      flex-shrink: 0;
    }

    .brand-name {
      font-size: 30px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    :host-context([data-theme="light"]) .brand-name {
      color: #0F172A;
    }
    :host-context([data-theme="dark"]) .brand-name {
      color: #FFFFFF;
    }

    .brand-tagline {
      font-size: 24px;
      font-weight: 600;
      line-height: 1.3;
      letter-spacing: -0.5px;
    }
    :host-context([data-theme="light"]) .brand-tagline {
      color: #334155;
    }
    :host-context([data-theme="dark"]) .brand-tagline {
      color: #9FA6B5;
    }

    .features-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .features-list li {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 15px;
      font-weight: 500;
    }
    :host-context([data-theme="light"]) .features-list li {
      color: #475569;
    }
    :host-context([data-theme="dark"]) .features-list li {
      color: #E2E8F0;
    }

    .check-icon {
      flex-shrink: 0;
    }
    :host-context([data-theme="light"]) .check-icon {
      color: #4F46E5;
    }
    :host-context([data-theme="dark"]) .check-icon {
      color: #818CF8;
    }

    .testimonial-card {
      margin-top: 40px;
      padding: 24px 0;
      border-top: 1px solid;
    }
    :host-context([data-theme="light"]) .testimonial-card {
      border-color: rgba(0, 0, 0, 0.06);
    }
    :host-context([data-theme="dark"]) .testimonial-card {
      border-color: rgba(255, 255, 255, 0.06);
    }

    .testimonial-card .quote {
      font-size: 15px;
      font-style: italic;
      line-height: 1.5;
      margin-bottom: 12px;
    }
    :host-context([data-theme="light"]) .testimonial-card .quote {
      color: #475569;
    }
    :host-context([data-theme="dark"]) .testimonial-card .quote {
      color: #9FA6B5;
    }

    .testimonial-card .author {
      font-size: 13px;
      font-weight: 600;
    }
    :host-context([data-theme="light"]) .testimonial-card .author {
      color: #64748B;
    }
    :host-context([data-theme="dark"]) .testimonial-card .author {
      color: #6C7485;
    }

    /* Right Panel Styles */
    .right-panel {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 60px;
      transition: background 0.3s ease;
    }

    :host-context([data-theme="light"]) .right-panel {
      background: #FFFFFF;
    }
    :host-context([data-theme="dark"]) .right-panel {
      background: #0B0E14;
    }

    .right-panel-content {
      max-width: 400px;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 32px;
    }

    .form-header {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .form-title {
      font-size: 32px;
      font-weight: 700;
      letter-spacing: -0.5px;
    }
    :host-context([data-theme="light"]) .form-title {
      color: #0F172A;
    }
    :host-context([data-theme="dark"]) .form-title {
      color: #FFFFFF;
    }

    .form-subtitle {
      font-size: 15px;
    }
    :host-context([data-theme="light"]) .form-subtitle {
      color: #64748B;
    }
    :host-context([data-theme="dark"]) .form-subtitle {
      color: #9FA6B5;
    }

    /* Segmented Control / Tabs */
    .auth-tabs {
      display: flex;
      border-bottom: 1px solid;
      gap: 24px;
    }
    :host-context([data-theme="light"]) .auth-tabs {
      border-color: #E2E8F0;
    }
    :host-context([data-theme="dark"]) .auth-tabs {
      border-color: rgba(255, 255, 255, 0.08);
    }

    .tab-btn {
      background: none;
      border: none;
      padding: 12px 4px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      position: relative;
      transition: color 0.2s ease;
    }
    :host-context([data-theme="light"]) .tab-btn {
      color: #64748B;
    }
    :host-context([data-theme="dark"]) .tab-btn {
      color: #6C7485;
    }

    :host-context([data-theme="light"]) .tab-btn:hover {
      color: #0F172A;
    }
    :host-context([data-theme="dark"]) .tab-btn:hover {
      color: #FFFFFF;
    }

    .tab-btn.active {
      color: #4F46E5 !important;
    }
    :host-context([data-theme="dark"]) .tab-btn.active {
      color: #818CF8 !important;
    }

    .tab-btn.active::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 0;
      right: 0;
      height: 2px;
      background-color: #4F46E5;
      border-radius: 99px;
    }
    :host-context([data-theme="dark"]) .tab-btn.active::after {
      background-color: #818CF8;
    }

    /* Error Banner exactly between tabs and Work Email */
    .error-banner {
      background-color: #FEE2E2;
      border: 1px solid #FCA5A5;
      color: #991B1B;
      border-radius: 8px;
      padding: 16px;
      font-size: 13.5px;
      line-height: 1.5;
      box-sizing: border-box;
      width: 100%;
      word-break: break-all;
    }
    :host-context([data-theme="dark"]) .error-banner {
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: #FCA5A5;
    }

    /* Forms */
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .form-label {
      font-size: 14px;
      font-weight: 600;
    }
    :host-context([data-theme="light"]) .form-label {
      color: #334155;
    }
    :host-context([data-theme="dark"]) .form-label {
      color: #9FA6B5;
    }

    .input-field {
      width: 100%;
      border-radius: 8px;
      padding: 14px 16px;
      font-size: 15px;
      transition: all 0.2s ease-in-out;
      box-sizing: border-box;
      outline: none;
    }
    :host-context([data-theme="light"]) .input-field {
      background-color: #EFF2FC;
      border: 1px solid #D1D9F5;
      color: #0F172A;
    }
    :host-context([data-theme="dark"]) .input-field {
      background-color: #0D121F;
      border: 1px solid #1E293B;
      color: #FFFFFF;
    }

    :host-context([data-theme="light"]) .input-field:focus {
      border-color: #4F46E5;
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
      background-color: #FFFFFF;
    }
    :host-context([data-theme="dark"]) .input-field:focus {
      border-color: #818CF8;
      box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.15);
      background-color: #0B0E14;
    }

    .input-field::placeholder {
      color: #94A3B8;
    }
    :host-context([data-theme="dark"]) .input-field::placeholder {
      color: #475569;
    }

    .input-field.input-error {
      border-color: #EF4444 !important;
    }
    .input-field.input-error:focus {
      box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.15) !important;
    }

    .password-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }

    .password-toggle-btn {
      position: absolute;
      right: 14px;
      background: none;
      border: none;
      color: #94A3B8;
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 4px;
      border-radius: 4px;
      transition: color 0.15s;
    }
    :host-context([data-theme="dark"]) .password-toggle-btn {
      color: #475569;
    }

    .password-toggle-btn:hover {
      color: #4F46E5;
    }
    :host-context([data-theme="dark"]) .password-toggle-btn:hover {
      color: #FFFFFF;
    }

    .toggle-icon {
      width: 18px;
      height: 18px;
    }

    .field-error {
      font-size: 12px;
      color: #EF4444;
      font-weight: 500;
      margin-top: 4px;
    }

    /* Remember & Forgot Row */
    .remember-forgot-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 14px;
      font-weight: 500;
    }

    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      user-select: none;
    }
    :host-context([data-theme="light"]) .checkbox-label {
      color: #475569;
    }
    :host-context([data-theme="dark"]) .checkbox-label {
      color: #9FA6B5;
    }

    .checkbox-input {
      cursor: pointer;
      width: 16px;
      height: 16px;
      accent-color: #4F46E5;
    }
    :host-context([data-theme="dark"]) .checkbox-input {
      accent-color: #818CF8;
    }

    .forgot-link {
      text-decoration: none;
      font-weight: 600;
    }
    :host-context([data-theme="light"]) .forgot-link {
      color: #64748B;
    }
    :host-context([data-theme="dark"]) .forgot-link {
      color: #94A3B8;
    }

    .forgot-link:hover {
      text-decoration: underline;
      color: #4F46E5;
    }
    :host-context([data-theme="dark"]) .forgot-link:hover {
      color: #818CF8;
    }

    /* Primary Buttons */
    .btn-primary {
      background: #4F46E5;
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      font-size: 15px;
      font-weight: 600;
      height: 48px;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.2);
      width: 100%;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    :host-context([data-theme="dark"]) .btn-primary {
      background: #6366F1;
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.2);
    }

    .btn-primary:hover:not(:disabled) {
      background: #4338CA;
      box-shadow: 0 6px 16px rgba(79, 70, 229, 0.35);
      transform: translateY(-1px);
    }
    :host-context([data-theme="dark"]) .btn-primary:hover:not(:disabled) {
      background: #4F46E5;
      box-shadow: 0 6px 16px rgba(99, 102, 241, 0.35);
    }

    .btn-primary:active:not(:disabled) {
      transform: translateY(0);
    }

    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    /* Form Divider */
    .form-divider {
      display: flex;
      align-items: center;
      text-align: center;
      font-size: 13px;
      font-weight: 600;
      margin: 8px 0;
    }
    :host-context([data-theme="light"]) .form-divider {
      color: #94A3B8;
    }
    :host-context([data-theme="dark"]) .form-divider {
      color: #475569;
    }

    .form-divider::before, .form-divider::after {
      content: '';
      flex: 1;
      border-bottom: 1px solid;
    }
    :host-context([data-theme="light"]) .form-divider::before, :host-context([data-theme="light"]) .form-divider::after {
      border-color: #E2E8F0;
    }
    :host-context([data-theme="dark"]) .form-divider::before, :host-context([data-theme="dark"]) .form-divider::after {
      border-color: rgba(255, 255, 255, 0.08);
    }

    .form-divider::before { margin-right: 1.5em; }
    .form-divider::after { margin-left: 1.5em; }

    /* Microsoft SSO Button */
    .btn-ms {
      background-color: #FFFFFF;
      border: 1px solid #D1D5DB;
      color: #1F2937;
      border-radius: 8px;
      height: 48px;
      font-size: 15px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      cursor: pointer;
      transition: all 0.2s ease;
      width: 100%;
      box-sizing: border-box;
    }
    :host-context([data-theme="dark"]) .btn-ms {
      background-color: transparent;
      border-color: rgba(255, 255, 255, 0.15);
      color: #FFFFFF;
    }

    .btn-ms:hover:not([disabled]) {
      background-color: #F9FAFB;
      border-color: #9CA3AF;
    }
    :host-context([data-theme="dark"]) .btn-ms:hover:not([disabled]) {
      background-color: rgba(255, 255, 255, 0.03);
      border-color: rgba(255, 255, 255, 0.3);
    }

    .btn-ms:active:not([disabled]) {
      transform: scale(0.99);
    }

    .ms-logo {
      flex-shrink: 0;
    }

    /* Strength meter indicators */
    .strength-meter-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 8px;
    }

    .strength-bars {
      display: flex;
      gap: 4px;
    }

    .strength-bars .bar {
      flex: 1;
      height: 4px;
      border-radius: 2px;
      background-color: #E2E8F0;
      transition: background-color 0.2s ease;
    }
    :host-context([data-theme="dark"]) .strength-bars .bar {
      background-color: #1E293B;
    }

    .strength-bars .bar.active.red { background-color: #EF4444; }
    .strength-bars .bar.active.amber { background-color: #F59E0B; }
    .strength-bars .bar.active.green { background-color: #10B981; }

    .strength-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      align-self: flex-end;
    }
    .strength-label.weak { color: #EF4444; }
    .strength-label.fair, .strength-label.good { color: #F59E0B; }
    .strength-label.strong { color: #10B981; }

    /* Success checkmark banner */
    .success-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(8px);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .checkmark-circle {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background-color: rgba(16, 185, 129, 0.1);
      border: 2px solid #10b981;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: scale(0);
      animation: scaleInCheck 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }

    .success-check-icon {
      width: 48px;
      height: 48px;
      color: #10b981;
    }

    @keyframes scaleInCheck {
      to { transform: scale(1); }
    }

    .submit-btn-content {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: center;
      width: 100%;
      height: 100%;
    }

    /* Responsive adjustments */
    @media (max-width: 1024px) {
      .left-panel {
        padding: 40px;
      }
      .right-panel {
        padding: 40px;
      }
    }

    @media (max-width: 768px) {
      .left-panel {
        display: none;
      }
      .right-panel {
        width: 100%;
        flex: none;
        padding: 40px 20px;
      }
    }
  `],
})
export class AuthComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  
  authService = inject(AuthService);
  
  authForm!: FormGroup;
  isLoginMode = true;
  showPassword = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  isSuccess = signal<boolean>(false);

  // Strength meter indicators
  passwordStrength = signal<number>(0);
  passwordStrengthLabel = signal<string>('Weak');

  private routeSub?: Subscription;

  toggleMode(login: boolean) {
    this.router.navigate([login ? '/login' : '/register']);
  }

  ngOnInit() {
    this.syncMode();

    // Listen to route changes (if switching between tabs)
    this.routeSub = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.syncMode();
    });
  }

  ngOnDestroy() {
    this.routeSub?.unsubscribe();
  }

  private syncMode() {
    const path = this.route.snapshot.routeConfig?.path || '';
    this.isLoginMode = path.includes('login');
    this.errorMessage.set(null);
    this.initForm();
  }

  private initForm() {
    if (this.isLoginMode) {
      this.authForm = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(8)]]
      });
    } else {
      this.authForm = this.fb.group({
        name: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        company: ['', Validators.required],
        password: ['', [Validators.required, Validators.minLength(8)]],
        confirmPassword: ['', Validators.required]
      }, { validators: passwordMatchValidator });

      // Calculate password strength on change
      this.authForm.get('password')?.valueChanges.subscribe(val => {
        this.calculateStrength(val || '');
      });
    }
  }

  hasFieldError(field: string): boolean {
    const control = this.authForm.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getFieldErrorMsg(field: string): string {
    const control = this.authForm.get(field);
    if (!control || !control.errors) return '';

    if (control.errors['required']) {
      switch (field) {
        case 'name': return 'Full name is required';
        case 'email': return 'Email is required';
        case 'company': return 'Company name is required';
        case 'password': return 'Password is required';
        case 'confirmPassword': return 'Confirm password is required';
        default: return 'This field is required';
      }
    }

    if (control.errors['email']) {
      return 'Must be a valid email';
    }

    if (control.errors['minlength']) {
      return 'Password must be at least 8 characters';
    }

    if (control.errors['passwordMismatch']) {
      return 'Passwords do not match';
    }

    return 'Invalid value';
  }

  calculateStrength(pwd: string) {
    if (!pwd) {
      this.passwordStrength.set(0);
      this.passwordStrengthLabel.set('Weak');
      return;
    }
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd) && /[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    this.passwordStrength.set(score);
    
    if (score <= 1) {
      this.passwordStrengthLabel.set('Weak');
    } else if (score === 2) {
      this.passwordStrengthLabel.set('Fair');
    } else if (score === 3) {
      this.passwordStrengthLabel.set('Good');
    } else {
      this.passwordStrengthLabel.set('Strong');
    }
  }

  onSubmit() {
    this.errorMessage.set(null);

    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      return;
    }

    const val = this.authForm.value;
    
    // Disable inputs dynamically during submit by locking controls
    this.authForm.disable();

    if (this.isLoginMode) {
      this.authService.login({ email: val.email, password: val.password }).subscribe({
        next: () => {
          this.isSuccess.set(true);
          setTimeout(() => {
            this.router.navigate(['/dashboard']);
          }, 500);
        },
        error: (err) => {
          this.authForm.enable();
          this.errorMessage.set(err.error?.error || err.message || 'Authentication failed. Please check credentials.');
        }
      });
    } else {
      this.authService.register({ name: val.name, email: val.email, company: val.company, password: val.password }).subscribe({
        next: () => {
          this.isSuccess.set(true);
          setTimeout(() => {
            this.router.navigate(['/dashboard']);
          }, 500);
        },
        error: (err) => {
          this.authForm.enable();
          this.errorMessage.set(err.error?.error || err.message || 'Registration failed. Please try again.');
        }
      });
    }
  }
}
export default AuthComponent;
