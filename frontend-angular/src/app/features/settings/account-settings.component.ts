import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from '../../shared/components/modal/modal.component';

@Component({
  selector: 'app-account-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, ModalComponent],
  template: `
    <div class="account-settings-container animate-fade-in">
      
      <div class="settings-title-block">
        <h3>Account Settings</h3>
        <p>Manage your account credentials and security preferences.</p>
      </div>

      <!-- User Card -->
      <div class="account-user-card card" *ngIf="authService.currentUser() as user">
        <div class="avatar-circle">
          <span>{{ userInitials() }}</span>
        </div>
        <div class="user-meta">
          <div class="user-name-row">
            <h4 class="user-fullname">{{ user.name }}</h4>
            <span class="role-badge">Administrator</span>
          </div>
          <span class="user-email">{{ user.email }}</span>
          <span class="user-joined">Member since June 2026</span>
        </div>
      </div>

      <!-- Change Password Card -->
      <div class="card settings-section-card">
        <h4 class="section-card-title">Change Password</h4>
        <p class="section-card-desc">Keep your account secure by using a strong, unique password.</p>
        
        <form (ngSubmit)="onUpdatePassword()" class="password-form">
          <div class="form-group">
            <label class="form-label" for="curr-pass">Current Password</label>
            <input 
              type="password" 
              id="curr-pass" 
              class="input-field" 
              [(ngModel)]="currentPassword" 
              name="currentPassword" 
              required>
          </div>

          <div class="form-row-double">
            <div class="form-group">
              <label class="form-label" for="new-pass">New Password</label>
              <input 
                type="password" 
                id="new-pass" 
                class="input-field" 
                [(ngModel)]="newPassword" 
                name="newPassword" 
                (input)="checkConfirmMatch()"
                required>
              
              <!-- Strength meter bar -->
              <div class="strength-meter-container" *ngIf="newPassword()">
                <div class="strength-meter-bar">
                  <div class="strength-fill" [class]="passwordStrength().class" [style.width.%]="passwordStrength().score"></div>
                </div>
                <span class="strength-label" [class]="passwordStrength().class">
                  Password Strength: <strong>{{ passwordStrength().text }}</strong>
                </span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="conf-pass">Confirm New Password</label>
              <input 
                type="password" 
                id="conf-pass" 
                class="input-field" 
                [(ngModel)]="confirmPassword" 
                name="confirmPassword" 
                (input)="checkConfirmMatch()"
                required>
              <div class="error-msg" *ngIf="confirmPassword() && !passwordsMatch()">
                Passwords do not match.
              </div>
            </div>
          </div>

          <div class="form-actions">
            <button 
              type="submit" 
              class="btn-primary" 
              [disabled]="!isPasswordFormValid() || isUpdatingPassword()">
              <span *ngIf="!isUpdatingPassword()">Update Password</span>
              <span *ngIf="isUpdatingPassword()">Updating...</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Danger Zone Card -->
      <div class="danger-zone-card card">
        <div class="danger-card-header">
          <lucide-icon name="alert-triangle" class="danger-icon"></lucide-icon>
          <h4 class="danger-title">Danger Zone</h4>
        </div>
        <p class="danger-desc">Permanently delete your account and all associated data, including proposals, uploads, and profiles. This action is irreversible.</p>
        <div class="danger-action-row">
          <button class="btn-danger-outline" (click)="openDeleteModal()">
            Delete Account
          </button>
        </div>
      </div>

      <!-- Custom Account Deletion Verification Modal -->
      <app-modal 
        [isOpen]="isDeleteModalOpen()" 
        [title]="'Delete Account Permanently'" 
        (closed)="closeDeleteModal()">
        
        <div class="delete-modal-body" *ngIf="authService.currentUser() as user">
          <div class="alert-box-danger">
            <lucide-icon name="alert-triangle" class="alert-icon-lg"></lucide-icon>
            <div class="alert-text">
              <strong>Crucial Warning:</strong> Deleting your account will instantly remove all your personal data, credentials, indexed files, and generated RFPs. There is no way to recover this data.
            </div>
          </div>

          <p class="email-prompt">
            To proceed, please re-enter your email address: <strong>{{ user.email }}</strong>
          </p>

          <div class="form-group">
            <input 
              type="email" 
              class="input-field" 
              [(ngModel)]="deleteEmailConfirm" 
              placeholder="Type your email address here"
              name="deleteEmailConfirm">
          </div>
        </div>

        <div modal-footer class="delete-modal-footer">
          <button 
            class="btn-ghost" 
            (click)="closeDeleteModal()" 
            [disabled]="isDeletingAccount()">
            Cancel
          </button>
          <button 
            class="btn-danger" 
            [disabled]="isDeleteDisabled() || isDeletingAccount()"
            (click)="confirmDeleteAccount()">
            <span *ngIf="!isDeletingAccount()">I understand, delete my account</span>
            <span *ngIf="isDeletingAccount()">Deleting Account...</span>
          </button>
        </div>
      </app-modal>

    </div>
  `,
  styles: [`
    .account-settings-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 8px 0;
    }

    .settings-title-block {
      margin-bottom: 8px;
      h3 {
        font-size: 18px;
        font-weight: 700;
        margin: 0 0 4px 0;
        color: var(--color-text-primary);
      }
      p {
        font-size: 13.5px;
        color: var(--color-text-muted);
        margin: 0;
      }
    }

    /* User details card */
    .account-user-card {
      padding: 24px;
      display: flex;
      align-items: center;
      gap: 20px;
    }

    .avatar-circle {
      width: 60px;
      height: 60px;
      border-radius: var(--radius-full);
      background-color: var(--color-primary-light);
      color: var(--color-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      font-weight: 700;
      font-family: var(--font-display);
      border: 1px solid rgba(99, 102, 241, 0.2);
    }

    .user-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .user-name-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .user-fullname {
      font-size: 16px;
      font-weight: 700;
      margin: 0;
      color: var(--color-text-primary);
    }

    .role-badge {
      font-size: 10.5px;
      font-weight: 700;
      color: var(--color-primary);
      background-color: var(--color-primary-light);
      padding: 2px 8px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(99, 102, 241, 0.15);
    }

    .user-email {
      font-size: 13.5px;
      color: var(--color-text-secondary);
    }

    .user-joined {
      font-size: 11px;
      color: var(--color-text-muted);
    }

    /* Settings section cards */
    .settings-section-card {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .section-card-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0;
      color: var(--color-text-primary);
    }

    .section-card-desc {
      font-size: 13px;
      color: var(--color-text-muted);
      margin: 0 0 16px 0;
      line-height: 1.4;
    }

    .password-form {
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
      font-size: 13px;
      font-weight: 600;
      color: var(--color-text-secondary);
    }

    .form-row-double {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;

      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }

    .error-msg {
      font-size: 11px;
      color: var(--color-error);
      font-weight: 500;
    }

    /* Strength meter */
    .strength-meter-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 4px;
    }

    .strength-meter-bar {
      width: 100%;
      height: 4px;
      background-color: var(--color-border);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .strength-fill {
      height: 100%;
      border-radius: var(--radius-full);
      transition: width 0.3s, background-color 0.3s;

      &.weak { background-color: var(--color-error); }
      &.fair { background-color: var(--color-warning); }
      &.good { background-color: #3b82f6; }
      &.strong { background-color: var(--color-success); }
    }

    .strength-label {
      font-size: 11px;
      color: var(--color-text-muted);
      
      &.weak strong { color: var(--color-error); }
      &.fair strong { color: var(--color-warning); }
      &.good strong { color: #3b82f6; }
      &.strong strong { color: var(--color-success); }
    }

    .form-actions {
      display: flex;
      justify-content: flex-end;
    }

    /* Danger zone styling */
    .danger-zone-card {
      border: 1px solid var(--color-error);
      padding: 24px;
      background-color: rgba(239, 68, 68, 0.02);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .danger-card-header {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--color-error);

      .danger-icon {
        width: 18px;
        height: 18px;
      }
    }

    .danger-title {
      font-size: 16px;
      font-weight: 700;
      margin: 0;
    }

    .danger-desc {
      font-size: 13px;
      color: var(--color-text-secondary);
      line-height: 1.5;
      margin: 0;
    }

    .danger-action-row {
      display: flex;
      justify-content: flex-start;
      margin-top: 8px;
    }

    .btn-danger-outline {
      background: transparent;
      border: 1px solid var(--color-error);
      color: var(--color-error);
      padding: 8px 18px;
      font-size: 13.5px;
      font-weight: 600;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        background-color: var(--color-error);
        color: #ffffff;
      }
    }

    /* Custom Deletion modal */
    .delete-modal-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .alert-box-danger {
      background-color: var(--color-error-light, rgba(239, 68, 68, 0.08));
      border: 1px solid var(--color-error, #ef6868);
      border-radius: var(--radius-md);
      padding: 16px;
      display: flex;
      gap: 14px;
      align-items: flex-start;

      .alert-icon-lg {
        width: 24px;
        height: 24px;
        color: var(--color-error, #ef6868);
        flex-shrink: 0;
      }

      .alert-text {
        font-size: 13px;
        line-height: 1.5;
        color: var(--color-text-primary);
      }
    }

    .email-prompt {
      font-size: 14px;
      color: var(--color-text-secondary);
      margin: 0;
      strong {
        color: var(--color-text-primary);
      }
    }

    .delete-modal-footer {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      width: 100%;
    }
  `]
})
export class AccountSettingsComponent {
  authService = inject(AuthService);
  private toast = inject(ToastService);

  // Password fields
  currentPassword = '';
  newPassword = signal<string>('');
  confirmPassword = signal<string>('');

  isUpdatingPassword = signal<boolean>(false);
  passwordsMatch = signal<boolean>(true);

  // Deletion modal fields
  isDeleteModalOpen = signal<boolean>(false);
  deleteEmailConfirm = '';
  isDeletingAccount = signal<boolean>(false);

  userInitials = computed(() => {
    const user = this.authService.currentUser();
    if (!user) return 'US';
    return user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });

  // Reactive Password Strength Meter
  passwordStrength = computed(() => {
    const pass = this.newPassword();
    if (!pass) return { score: 0, text: '', class: '' };
    
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score === 1) return { score: 25, text: 'Weak', class: 'weak' };
    if (score === 2) return { score: 50, text: 'Fair', class: 'fair' };
    if (score === 3) return { score: 75, text: 'Good', class: 'good' };
    if (score === 4) return { score: 100, text: 'Strong', class: 'strong' };
    
    return { score: 0, text: '', class: '' };
  });

  checkConfirmMatch() {
    this.passwordsMatch.set(this.newPassword() === this.confirmPassword());
  }

  isPasswordFormValid(): boolean {
    return (
      !!this.currentPassword.trim() &&
      !!this.newPassword().trim() &&
      this.newPassword().length >= 8 &&
      this.passwordsMatch()
    );
  }

  onUpdatePassword() {
    if (!this.isPasswordFormValid()) return;

    this.isUpdatingPassword.set(true);
    // Simulate updating API
    setTimeout(() => {
      this.isUpdatingPassword.set(false);
      this.toast.success('🔑 Password updated successfully!');
      this.currentPassword = '';
      this.newPassword.set('');
      this.confirmPassword.set('');
    }, 1500);
  }

  // Deletion mechanics
  openDeleteModal() {
    this.deleteEmailConfirm = '';
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal() {
    this.isDeleteModalOpen.set(false);
  }

  isDeleteDisabled(): boolean {
    const user = this.authService.currentUser();
    return !user || this.deleteEmailConfirm.trim().toLowerCase() !== user.email.toLowerCase();
  }

  confirmDeleteAccount() {
    if (this.isDeleteDisabled()) return;

    this.isDeletingAccount.set(true);
    // Simulate API deletion call
    setTimeout(() => {
      this.isDeletingAccount.set(false);
      this.closeDeleteModal();
      this.toast.success('Your account has been deleted.');
      this.authService.logout();
    }, 2000);
  }
}
export default AccountSettingsComponent;
