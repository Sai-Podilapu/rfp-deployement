import { Component, inject, signal, OnInit, computed, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-company-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule],
  template: `
    <div class="company-settings-container animate-fade-in">
      
      <!-- Unsaved Changes Banner -->
      <div class="unsaved-changes-banner" *ngIf="isDirty()">
        <lucide-icon name="alert-triangle" class="banner-icon"></lucide-icon>
        <span>⚠️ You have unsaved changes. Make sure to click "Save Changes" before navigating away.</span>
      </div>

      <div class="settings-title-block">
        <h3>Company Profile</h3>
        <p>Used to personalize all generated proposals automatically.</p>
      </div>

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="settings-form-grid card">
        
        <!-- Logo Upload Row -->
        <div class="form-row logo-row">
          <label class="form-label">Company Logo</label>
          <div class="logo-upload-container">
            <div class="logo-circle" (click)="triggerLogoUpload()" title="Click to upload logo">
              <input 
                type="file" 
                #logoInput 
                style="display: none;" 
                accept="image/*" 
                (change)="onLogoSelected($event)">
              
              @if (logoPreview()) {
                <img [src]="logoPreview()" class="logo-image" alt="Company Logo Preview">
              } @else {
                <span class="logo-initials">{{ companyInitials() }}</span>
              }
              
              <div class="logo-hover-overlay">
                <lucide-icon name="upload-cloud" class="overlay-upload-icon"></lucide-icon>
              </div>
            </div>
            <div class="logo-helper">
              <span class="logo-helper-title">Organization Icon</span>
              <span class="logo-helper-desc">Supports PNG, JPG, or SVG. Square aspect ratio recommended.</span>
            </div>
          </div>
        </div>

        <!-- Name & Tagline -->
        <div class="form-row-double">
          <div class="form-group">
            <label class="form-label" for="comp-name">Company Name *</label>
            <input 
              type="text" 
              id="comp-name" 
              class="input-field" 
              formControlName="name" 
              placeholder="e.g. Intertec Systems">
            <div class="error-msg" *ngIf="form.get('name')?.touched && form.get('name')?.invalid">
              Company name is required.
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="comp-tagline">Company Tagline</label>
            <input 
              type="text" 
              id="comp-tagline" 
              class="input-field" 
              formControlName="tagline" 
              placeholder="e.g. Leading IT Services & Cloud Solutions Provider">
          </div>
        </div>

        <!-- Industry & Website -->
        <div class="form-row-double">
          <div class="form-group">
            <label class="form-label" for="comp-industry">Industry</label>
            <select id="comp-industry" class="input-field select-field" formControlName="industry">
              <option value="Technology">Technology</option>
              <option value="Finance">Finance</option>
              <option value="Healthcare">Healthcare</option>
              <option value="Government">Government</option>
              <option value="Manufacturing">Manufacturing</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="comp-url">Website URL</label>
            <input 
              type="url" 
              id="comp-url" 
              class="input-field" 
              formControlName="websiteUrl" 
              placeholder="https://example.com">
          </div>
        </div>

        <!-- Company Description -->
        <div class="form-group full-width">
          <label class="form-label" for="comp-desc">Company Description</label>
          <textarea 
            id="comp-desc" 
            class="input-field textarea" 
            rows="3" 
            formControlName="description" 
            placeholder="2-3 sentences about your company used in proposals..."></textarea>
        </div>

        <!-- Tag input for Core Competencies -->
        <div class="form-group full-width">
          <label class="form-label">Core Competencies</label>
          <div class="tag-input-wrapper">
            <div class="tags-container" *ngIf="competencies().length > 0">
              @for (tag of competencies(); track tag) {
                <span class="badge badge-primary competency-tag">
                  {{ tag }}
                  <button type="button" class="tag-remove-btn" (click)="removeCompetency(tag)">×</button>
                </span>
              }
            </div>
            
            <div class="tag-input-box-row">
              <input 
                type="text" 
                class="input-field" 
                [(ngModel)]="newCompetencyText" 
                [ngModelOptions]="{standalone: true}"
                (keydown.enter)="addCompetency($event)"
                placeholder="Type competency and press Enter to add">
              <button 
                type="button" 
                class="btn-ghost" 
                (click)="addCompetency($event)">
                + Add
              </button>
            </div>
          </div>
        </div>

        <!-- Key Differentiators -->
        <div class="form-group full-width">
          <label class="form-label" for="comp-diff">Key Differentiators</label>
          <textarea 
            id="comp-diff" 
            class="input-field textarea" 
            rows="2" 
            formControlName="differentiators" 
            placeholder="What makes your company stand out from competitors?"></textarea>
        </div>

        <!-- PROPOSAL DEFAULTS section (card with gray left border) -->
        <div class="proposal-defaults-card full-width">
          <h4 class="defaults-title">Proposal Defaults</h4>
          <p class="defaults-desc">Default configurations applied to new proposal generations.</p>
          
          <div class="defaults-grid">
            <div class="form-group">
              <label class="form-label">Default Tone</label>
              <div class="radio-group">
                <label class="radio-label">
                  <input type="radio" value="Professional" formControlName="defaultTone">
                  <span class="radio-custom"></span>
                  Professional
                </label>
                <label class="radio-label">
                  <input type="radio" value="Technical" formControlName="defaultTone">
                  <span class="radio-custom"></span>
                  Technical
                </label>
                <label class="radio-label">
                  <input type="radio" value="Executive" formControlName="defaultTone">
                  <span class="radio-custom"></span>
                  Executive
                </label>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Default Export Format</label>
              <div class="radio-group">
                <label class="radio-label">
                  <input type="radio" value="DOCX" formControlName="defaultExportFormat">
                  <span class="radio-custom"></span>
                  DOCX
                </label>
                <label class="radio-label">
                  <input type="radio" value="PDF" formControlName="defaultExportFormat">
                  <span class="radio-custom"></span>
                  PDF
                </label>
                <label class="radio-label">
                  <input type="radio" value="Both" formControlName="defaultExportFormat">
                  <span class="radio-custom"></span>
                  Both
                </label>
              </div>
            </div>

            <div class="form-group full-width">
              <label class="form-label" for="def-footer">Default Proposal Footer</label>
              <input 
                type="text" 
                id="def-footer" 
                class="input-field" 
                formControlName="proposalFooter" 
                placeholder="e.g. Confidential — Intertec Systems LLC">
            </div>
          </div>
        </div>

        <!-- Save button row -->
        <div class="form-actions-row full-width">
          <button 
            type="submit" 
            class="btn-primary" 
            [disabled]="form.invalid || isSaving()">
            <span *ngIf="!isSaving()">Save Changes</span>
            <span *ngIf="isSaving()">Saving Settings...</span>
          </button>
        </div>

      </form>
    </div>
  `,
  styles: [`
    .company-settings-container {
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

    .unsaved-changes-banner {
      background-color: var(--color-warning-light, rgba(245, 158, 11, 0.08));
      border: 1px solid var(--color-warning, #f59e0b);
      border-radius: var(--radius-md);
      padding: 12px 16px;
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--color-warning, #f59e0b);
      font-size: 13.5px;
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(245, 158, 11, 0.05);

      .banner-icon {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
      }
    }

    .settings-form-grid {
      padding: 28px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;

      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }

    .form-row {
      grid-column: span 2;
      display: flex;
      flex-direction: column;
      gap: 8px;
      
      @media (max-width: 768px) {
        grid-column: span 1;
      }
    }

    .form-row-double {
      grid-column: span 2;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;

      @media (max-width: 768px) {
        grid-column: span 1;
        grid-template-columns: 1fr;
      }
    }

    .full-width {
      grid-column: span 2;
      
      @media (max-width: 768px) {
        grid-column: span 1;
      }
    }

    .logo-row {
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 20px;
      margin-bottom: 4px;
    }

    .logo-upload-container {
      display: flex;
      align-items: center;
      gap: 20px;
    }

    .logo-circle {
      width: 100px;
      height: 100px;
      border-radius: var(--radius-full);
      border: 2px dashed var(--color-border-strong);
      background-color: var(--color-bg-surface);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
      transition: border-color 0.2s, background-color 0.2s;

      &:hover {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
        
        .logo-hover-overlay {
          opacity: 1;
        }
      }
    }

    .logo-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .logo-initials {
      font-size: 28px;
      font-weight: 700;
      color: var(--color-primary);
      font-family: var(--font-display);
    }

    .logo-hover-overlay {
      position: absolute;
      inset: 0;
      background-color: rgba(0, 0, 0, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s;
    }

    .overlay-upload-icon {
      width: 24px;
      height: 24px;
      color: #ffffff;
    }

    .logo-helper {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .logo-helper-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .logo-helper-desc {
      font-size: 12px;
      color: var(--color-text-muted);
      max-width: 280px;
      line-height: 1.4;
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

    .select-field {
      appearance: none;
      background-image: url("data:image/svg+xml;utf8,<svg fill='white' height='24' viewBox='0 0 24 24' width='24' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/><path d='M0 0h24v24H0z' fill='none'/></svg>");
      background-repeat: no-repeat;
      background-position: right 12px center;
      background-size: 16px;
      padding-right: 36px;
      cursor: pointer;
    }

    body[data-theme="light"] .select-field {
      background-image: url("data:image/svg+xml;utf8,<svg fill='black' height='24' viewBox='0 0 24 24' width='24' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/><path d='M0 0h24v24H0z' fill='none'/></svg>");
    }

    .textarea {
      resize: vertical;
      line-height: 1.5;
    }

    .error-msg {
      font-size: 11px;
      color: var(--color-error);
      font-weight: 500;
    }

    /* Tags input styling */
    .tag-input-wrapper {
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .tags-container {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .competency-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      font-size: 12px;
      border-radius: var(--radius-full);
      
      &.badge-primary {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
        border: 1px solid rgba(99, 102, 241, 0.15);
      }
    }

    .tag-remove-btn {
      background: none;
      border: none;
      color: var(--color-primary);
      cursor: pointer;
      font-weight: bold;
      font-size: 14px;
      line-height: 1;
      padding: 0;
      margin-left: 2px;

      &:hover {
        opacity: 0.7;
      }
    }

    .tag-input-box-row {
      display: flex;
      gap: 10px;
      
      input {
        flex: 1;
      }
      
      button {
        padding: 0 16px;
      }
    }

    /* Proposal Defaults Card */
    .proposal-defaults-card {
      border-left: 4px solid var(--color-border-strong);
      background-color: var(--color-bg-surface);
      border-top: 1px solid var(--color-border);
      border-right: 1px solid var(--color-border);
      border-bottom: 1px solid var(--color-border);
      border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 12px;
    }

    .defaults-title {
      font-size: 15px;
      font-weight: 700;
      margin: 0;
      color: var(--color-text-primary);
      font-family: var(--font-display);
    }

    .defaults-desc {
      font-size: 12px;
      color: var(--color-text-muted);
      margin: 0 0 8px 0;
    }

    .defaults-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      
      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }

    /* Radios styling */
    .radio-group {
      display: flex;
      gap: 16px;
      padding: 8px 0;
    }

    .radio-label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13.5px;
      color: var(--color-text-secondary);
      cursor: pointer;
      user-select: none;
      position: relative;

      input {
        position: absolute;
        opacity: 0;
        cursor: pointer;
        width: 0;
        height: 0;
      }
    }

    .radio-custom {
      width: 18px;
      height: 18px;
      border-radius: var(--radius-full);
      border: 1px solid var(--color-border-strong);
      background-color: var(--color-bg-card);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .radio-label input:checked ~ .radio-custom {
      border-color: var(--color-primary);
      &::after {
        content: "";
        width: 10px;
        height: 10px;
        border-radius: var(--radius-full);
        background-color: var(--color-primary);
      }
    }

    .form-actions-row {
      display: flex;
      justify-content: flex-end;
      padding-top: 10px;
    }
  `]
})
export class CompanySettingsComponent implements OnInit {
  private settingsService = inject(SettingsService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  form!: FormGroup;
  logoPreview = signal<string>('');
  competencies = signal<string[]>([]);
  newCompetencyText = '';
  isSaving = signal<boolean>(false);
  originalValue = signal<string>('');

  @ViewChild('logoInput') logoInput!: ElementRef<HTMLInputElement>;

  ngOnInit() {
    this.initForm();
    this.loadSettings();
  }

  private initForm() {
    this.form = this.fb.group({
      logo: [''],
      name: ['', Validators.required],
      tagline: [''],
      industry: ['Technology'],
      description: [''],
      differentiators: [''],
      websiteUrl: [''],
      defaultTone: ['Professional'],
      defaultExportFormat: ['Both'],
      proposalFooter: ['']
    });
  }

  private loadSettings() {
    this.settingsService.getCompany().subscribe({
      next: (data) => {
        this.form.patchValue(data);
        if (data.logo) {
          this.logoPreview.set(data.logo);
        }
        if (data.competencies) {
          this.competencies.set(data.competencies);
        }
        this.saveOriginalSnapshot();
      },
      error: () => {
        this.toast.error('Failed to load company profile.');
      }
    });
  }

  private saveOriginalSnapshot() {
    const rawVal = {
      ...this.form.value,
      competencies: [...this.competencies()]
    };
    this.originalValue.set(JSON.stringify(rawVal));
  }

  // Dirty check computed
  isDirty = computed(() => {
    if (!this.originalValue()) return false;
    const currentVal = {
      ...this.form.value,
      competencies: [...this.competencies()]
    };
    return this.originalValue() !== JSON.stringify(currentVal);
  });

  companyInitials = computed(() => {
    const name = this.form.get('name')?.value || '';
    if (!name) return 'CO';
    return name.slice(0, 2).toUpperCase();
  });

  triggerLogoUpload() {
    this.logoInput.nativeElement.click();
  }

  onLogoSelected(event: any) {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        this.toast.error('Logo file size must be less than 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        this.logoPreview.set(base64);
        this.form.patchValue({ logo: base64 });
      };
      reader.readAsDataURL(file);
    }
  }

  addCompetency(event: Event) {
    event.preventDefault();
    const tag = this.newCompetencyText.trim();
    if (tag && !this.competencies().includes(tag)) {
      this.competencies.update(prev => [...prev, tag]);
      this.newCompetencyText = '';
    }
  }

  removeCompetency(tag: string) {
    this.competencies.update(prev => prev.filter(t => t !== tag));
  }

  onSubmit() {
    if (this.form.invalid) return;

    this.isSaving.set(true);
    const data = {
      ...this.form.value,
      competencies: this.competencies()
    };

    this.settingsService.updateCompany(data).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toast.success('Settings saved successfully!');
        this.saveOriginalSnapshot();
      },
      error: () => {
        this.isSaving.set(false);
        this.toast.error('Failed to save settings.');
      }
    });
  }
}
export default CompanySettingsComponent;
