import { Component, Input, Output, EventEmitter, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ModalComponent } from './modal.component';
import { ExportService } from '../../../core/services/export.service';
import { ToastService } from '../../../core/services/toast.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-export-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, ModalComponent],
  template: `
    <app-modal 
      [isOpen]="isOpen" 
      [title]="'Export Proposal'" 
      [size]="exportState() === 'config' ? 'lg' : 'md'" 
      [closeOnBackdropClick]="exportState() !== 'progress'"
      (closed)="onClose()">
      
      <!-- VIEW 1: EXPORT CONFIGURATION -->
      <div class="export-modal-body" *ngIf="exportState() === 'config'">
        <p class="export-intro">
          Configure the design and content boundaries for your generated document below.
        </p>

        <!-- SECTION 1 — FORMAT -->
        <div class="setting-group">
          <label class="setting-label">1. Select Document Format</label>
          <div class="format-cards-grid">
            <div 
              class="format-card" 
              [class.active]="format() === 'pdf'" 
              (click)="format.set('pdf')">
              <div class="format-icon pdf">
                <lucide-icon name="file-text"></lucide-icon>
              </div>
              <div class="format-info">
                <span class="format-name">Technical PDF</span>
                <span class="format-desc">High-fidelity layout, print-ready with page breaks</span>
              </div>
              <div class="format-radio">
                <span class="radio-inner" *ngIf="format() === 'pdf'"></span>
              </div>
            </div>

            <div 
              class="format-card" 
              [class.active]="format() === 'docx'" 
              (click)="format.set('docx')">
              <div class="format-icon docx">
                <lucide-icon name="briefcase"></lucide-icon>
              </div>
              <div class="format-info">
                <span class="format-name">Microsoft Word (.docx)</span>
                <span class="format-desc">Standard style sheets, fully editable structure</span>
              </div>
              <div class="format-radio">
                <span class="radio-inner" *ngIf="format() === 'docx'"></span>
              </div>
            </div>

            <div 
              class="format-card" 
              [class.active]="format() === 'both'" 
              (click)="format.set('both')">
              <div class="format-icon both">
                <lucide-icon name="zap"></lucide-icon>
              </div>
              <div class="format-info">
                <span class="format-name">ZIP Bundle (PDF + DOCX)</span>
                <span class="format-desc">Compile both formats together in a ZIP package</span>
              </div>
              <div class="format-radio">
                <span class="radio-inner" *ngIf="format() === 'both'"></span>
              </div>
            </div>
          </div>
        </div>

        <div class="config-grid">
          <!-- SECTION 2 — BRANDING & STYLE -->
          <div class="setting-group">
            <label class="setting-label">2. Cover Page & Branding</label>
            <div class="options-list">
              <label class="checkbox-row">
                <input type="checkbox" [checked]="includeCoverPage()" (change)="includeCoverPage.set(!includeCoverPage())">
                <span class="checkbox-box"></span>
                <div class="checkbox-label">
                  <span class="opt-title">Include Cover Page</span>
                  <span class="opt-desc">Includes client title page metadata</span>
                </div>
              </label>

              <!-- Expanded Cover Page settings -->
              <div class="expanded-cover-settings" *ngIf="includeCoverPage()">
                <div class="inner-setting">
                  <span class="inner-label">Cover Accent Color</span>
                  <div class="color-picker-row">
                    @for (preset of colorPresets; track preset.value) {
                      <button 
                        type="button" 
                        class="preset-color-btn"
                        [class.active]="coverColor() === preset.value"
                        [style.background-color]="preset.value"
                        [title]="preset.name"
                        (click)="coverColor.set(preset.value)">
                        <lucide-icon name="check" class="preset-check" *ngIf="coverColor() === preset.value"></lucide-icon>
                      </button>
                    }
                    <label class="custom-color-label" [class.active]="isCustomColor()">
                      <input 
                        type="color" 
                        [value]="coverColor()" 
                        (input)="onCustomColorChange($event)"
                        class="color-picker-input">
                      <span class="custom-color-swatch" [style.background-color]="coverColor()"></span>
                      <span class="custom-hex-text">Custom Hex</span>
                    </label>
                  </div>
                </div>

                <div class="inner-setting">
                  <span class="inner-label">Logo Alignment</span>
                  <div class="alignment-selector">
                    <button 
                      type="button" 
                      class="align-btn" 
                      [class.active]="logoPlacement() === 'left'"
                      (click)="logoPlacement.set('left')">
                      Left
                    </button>
                    <button 
                      type="button" 
                      class="align-btn" 
                      [class.active]="logoPlacement() === 'center'"
                      (click)="logoPlacement.set('center')">
                      Center
                    </button>
                    <button 
                      type="button" 
                      class="align-btn" 
                      [class.active]="logoPlacement() === 'right'"
                      (click)="logoPlacement.set('right')">
                      Right
                    </button>
                  </div>
                </div>
              </div>

              <label class="checkbox-row">
                <input type="checkbox" [checked]="includeToc()" (change)="includeToc.set(!includeToc())">
                <span class="checkbox-box"></span>
                <div class="checkbox-label">
                  <span class="opt-title">Include Table of Contents</span>
                  <span class="opt-desc">Generates numbered index navigation</span>
                </div>
              </label>

              <label class="checkbox-row">
                <input type="checkbox" [checked]="includePageNumbers()" (change)="includePageNumbers.set(!includePageNumbers())">
                <span class="checkbox-box"></span>
                <div class="checkbox-label">
                  <span class="opt-title">Include Page Numbers</span>
                  <span class="opt-desc">Footnotes for multi-page indexes</span>
                </div>
              </label>

              <div class="watermark-container">
                <label class="checkbox-row">
                  <input type="checkbox" [checked]="includeWatermark()" (change)="includeWatermark.set(!includeWatermark())">
                  <span class="checkbox-box"></span>
                  <div class="checkbox-label">
                    <span class="opt-title">Overlay Watermark</span>
                    <span class="opt-desc">Diagonal status imprint text</span>
                  </div>
                </label>
                <input 
                  *ngIf="includeWatermark()"
                  type="text" 
                  class="watermark-text-input" 
                  [(ngModel)]="watermarkText"
                  placeholder="e.g., DRAFT OR CONFIDENTIAL"
                  maxlength="25">
              </div>

              <label class="checkbox-row">
                <input type="checkbox" [checked]="includeConfidence()" (change)="includeConfidence.set(!includeConfidence())">
                <span class="checkbox-box"></span>
                <div class="checkbox-label">
                  <span class="opt-title">Display Confidence Scores</span>
                  <span class="opt-desc">Appends review indicators next to headings</span>
                </div>
              </label>

              <label class="checkbox-row">
                <input type="checkbox" [checked]="includeCloudEstimate()" (change)="includeCloudEstimate.set(!includeCloudEstimate())">
                <span class="checkbox-box"></span>
                <div class="checkbox-label">
                  <span class="opt-title">Include Cloud Cost Estimate</span>
                  <span class="opt-desc">Appends AWS/Azure cost comparison appendix</span>
                </div>
              </label>
            </div>
          </div>

          <!-- SECTION 3 — SECTIONS TO INCLUDE -->
          <div class="setting-group">
            <label class="setting-label">3. Sections to Export</label>
            <div class="sections-select-card">
              <div class="sections-select-header">
                <span class="selected-badge">{{ getSelectedSectionsCount() }} / {{ sectionsList.length }} Selected</span>
                <div class="select-actions">
                  <button type="button" class="btn-link-xs" (click)="selectAllSections(true)">Select All</button>
                  <span class="btn-divider">|</span>
                  <button type="button" class="btn-link-xs" (click)="selectAllSections(false)">Clear All</button>
                </div>
              </div>
              
              <div class="sections-checkbox-list">
                @for (sec of sectionsList; track sec.id) {
                  <label class="section-checkbox-row" [class.checked]="selectedSections()[sec.id]">
                    <input 
                      type="checkbox" 
                      [checked]="selectedSections()[sec.id]"
                      (change)="toggleSection(sec.id)">
                    <span class="checkbox-box-mini"></span>
                    <span class="sec-num">{{ sec.order }}</span>
                    <span class="sec-name-span">{{ sec.name }}</span>
                  </label>
                }
              </div>
            </div>

            <!-- Footer Notes Text Area -->
            <div class="footer-note-section">
              <span class="inner-label">Footer Notice (Optional)</span>
              <textarea 
                class="footer-textarea" 
                [(ngModel)]="footerText" 
                placeholder="e.g., Confidential - For internal evaluation only."
                maxlength="200"></textarea>
            </div>
          </div>
        </div>
      </div>

      <!-- VIEW 2: EXPORT PROGRESS -->
      <div class="export-progress-body" *ngIf="exportState() === 'progress'">
        <div class="progress-animation-container">
          <div class="pulsing-aura-outer">
            <div class="pulsing-aura"></div>
            <div class="doc-icon-circle">
              <lucide-icon name="file-text" class="icon-large" *ngIf="format() === 'pdf'"></lucide-icon>
              <lucide-icon name="briefcase" class="icon-large" *ngIf="format() === 'docx'"></lucide-icon>
              <lucide-icon name="zap" class="icon-large" *ngIf="format() === 'both'"></lucide-icon>
            </div>
          </div>
          
          <h3 class="progress-status-title">Compiling Document Layout</h3>
          <p class="progress-status-desc">Applying brand colors, tables, and compiling AST tags.</p>
          
          <!-- Progress Bar -->
          <div class="overall-progress-bar-container">
            <div class="overall-progress-track">
              <div class="overall-progress-fill" [style.width.%]="progressPercent()"></div>
            </div>
            <span class="progress-percent-label">{{ progressPercent() }}%</span>
          </div>

          <!-- Checklist -->
          <div class="progress-checklist">
            @for (step of progressSteps; track $index) {
              <div class="checklist-row" [class.done]="currentStepIndex() > $index" [class.processing]="currentStepIndex() === $index">
                <span class="checklist-status">
                  @if (currentStepIndex() > $index) {
                    <lucide-icon name="check" class="status-check-icon"></lucide-icon>
                  } @else if (currentStepIndex() === $index) {
                    <lucide-icon name="refresh-cw" class="status-spinner-icon animate-spin"></lucide-icon>
                  } @else {
                    <span class="status-pending-dot"></span>
                  }
                </span>
                <span class="checklist-label">{{ step.label }}</span>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- VIEW 3: DONE / DOWNLOAD -->
      <div class="export-done-body" *ngIf="exportState() === 'done'">
        <div class="done-container">
          <div class="success-icon-container">
            <lucide-icon name="check-circle" class="icon-success-large"></lucide-icon>
          </div>

          <h3 class="done-title">Document Ready for Download</h3>
          <p class="done-desc">The compilation successfully packaged all selected chapters.</p>

          <div class="file-metadata-card">
            <div class="file-icon-badge" [class]="format()">
              <lucide-icon name="file-text" *ngIf="format() === 'pdf'"></lucide-icon>
              <lucide-icon name="briefcase" *ngIf="format() === 'docx'"></lucide-icon>
              <lucide-icon name="zap" *ngIf="format() === 'both'"></lucide-icon>
            </div>
            <div class="metadata-info">
              <span class="meta-filename">{{ getDownloadFilename() }}</span>
              <span class="meta-details">
                Format: {{ getFormatDisplay() }} • Size: {{ getFileSizeString() }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- FOOTER ACTIONS IN APP-MODAL -->
      <div modal-footer class="export-footer-actions">
        <!-- View 1 Actions -->
        @if (exportState() === 'config') {
          <button class="btn-ghost" (click)="onClose()">
            Cancel
          </button>
          <button class="btn-primary" (click)="onExport()" [disabled]="getSelectedSectionsCount() === 0">
            <span class="btn-flex">
              <lucide-icon name="download" class="btn-icon"></lucide-icon>
              Generate Document
            </span>
          </button>
        }
        
        <!-- View 2 Actions -->
        @if (exportState() === 'progress') {
          <button class="btn-ghost" (click)="cancelExport()">
            Abort Compilation
          </button>
        }

        <!-- View 3 Actions -->
        @if (exportState() === 'done') {
          <button class="btn-ghost" (click)="resetAndClose()">
            Close
          </button>
          <button class="btn-primary" (click)="triggerDownload()">
            <span class="btn-flex">
              <lucide-icon name="download" class="btn-icon"></lucide-icon>
              Download Now
            </span>
          </button>
        }
      </div>
    </app-modal>
  `,
  styles: [`
    .export-modal-body {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .export-intro {
      font-size: 13.5px;
      color: var(--color-text-secondary);
      margin: 0 0 4px 0;
    }

    .setting-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .setting-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      font-weight: 700;
      color: var(--color-text-muted);
      margin-bottom: 2px;
    }

    .format-cards-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }

    @media (max-width: 640px) {
      .format-cards-grid {
        grid-template-columns: 1fr;
      }
    }

    .format-card {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      cursor: pointer;
      background-color: var(--color-bg-card);
      transition: all 0.2s ease;
      position: relative;
      user-select: none;

      &:hover {
        border-color: var(--color-border-strong);
        background-color: var(--color-bg-hover);
      }

      &.active {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
    }

    .format-icon {
      width: 36px;
      height: 36px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      flex-shrink: 0;

      &.pdf { background-color: #ef4444; }
      &.docx { background-color: #3b82f6; }
      &.both { background-color: #8b5cf6; }
    }

    .format-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
    }

    .format-name {
      font-size: 14px;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .format-desc {
      font-size: 11px;
      color: var(--color-text-muted);
      line-height: 1.4;
    }

    .format-radio {
      position: absolute;
      top: 14px;
      right: 14px;
      width: 16px;
      height: 16px;
      border-radius: var(--radius-full);
      border: 1px solid var(--color-border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: var(--color-bg-surface);

      .radio-inner {
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        background-color: var(--color-primary);
      }
    }

    .format-card.active .format-radio {
      border-color: var(--color-primary);
    }

    .config-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }

    @media (max-width: 640px) {
      .config-grid {
        grid-template-columns: 1fr;
      }
    }

    .options-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      padding: 16px;
      border-radius: var(--radius-md);
      height: 100%;
    }

    .checkbox-row {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      cursor: pointer;
      position: relative;
      user-select: none;

      input {
        position: absolute;
        opacity: 0;
        cursor: pointer;
        height: 0;
        width: 0;
      }
    }

    .checkbox-box {
      width: 18px;
      height: 18px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--color-border-strong);
      margin-top: 2px;
      background-color: var(--color-bg-card);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .checkbox-row input:checked ~ .checkbox-box {
      background-color: var(--color-primary);
      border-color: var(--color-primary);

      &::after {
        content: "✓";
        color: #ffffff;
        font-size: 11px;
        font-weight: bold;
      }
    }

    .checkbox-label {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .opt-title {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--color-text-primary);
    }

    .opt-desc {
      font-size: 11.5px;
      color: var(--color-text-muted);
    }

    .expanded-cover-settings {
      border-left: 2px solid var(--color-border-strong);
      padding-left: 14px;
      margin-left: 8px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 4px;
    }

    .inner-setting {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .inner-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--color-text-secondary);
    }

    .color-picker-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .preset-color-btn {
      width: 24px;
      height: 24px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(0,0,0,0.15);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      transition: transform 0.1s ease;

      &:hover {
        transform: scale(1.1);
      }

      &.active {
        box-shadow: 0 0 0 2px var(--color-bg-card), 0 0 0 4px var(--color-primary);
      }
    }

    .preset-check {
      width: 12px;
      height: 12px;
      color: #ffffff;
    }

    .custom-color-label {
      position: relative;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      background-color: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-full);
      padding: 3px 10px 3px 4px;
      height: 24px;
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--color-border-strong);
      }

      &.active {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
    }

    .color-picker-input {
      position: absolute;
      opacity: 0;
      width: 100%;
      height: 100%;
      cursor: pointer;
      inset: 0;
    }

    .custom-color-swatch {
      width: 16px;
      height: 16px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(0,0,0,0.1);
    }

    .custom-hex-text {
      font-size: 11px;
      font-weight: 600;
      color: var(--color-text-secondary);
    }

    .alignment-selector {
      display: flex;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      overflow: hidden;
      max-width: 180px;
    }

    .align-btn {
      flex: 1;
      font-size: 11px;
      font-weight: 600;
      padding: 6px 12px;
      background: var(--color-bg-card);
      border: none;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.2s;
      text-align: center;

      &:not(:last-child) {
        border-right: 1px solid var(--color-border);
      }

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }

      &.active {
        background-color: var(--color-primary);
        color: #ffffff;
      }
    }

    .watermark-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .watermark-text-input {
      font-size: 12px;
      background: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      padding: 6px 10px;
      color: var(--color-text-primary);
      outline: none;
      margin-left: 30px;
      max-width: 200px;
      transition: border-color 0.2s;

      &:focus {
        border-color: var(--color-primary);
      }
    }

    .sections-select-card {
      border: 1px solid var(--color-border);
      background-color: var(--color-bg-surface);
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      height: 200px;
      overflow: hidden;
    }

    .sections-select-header {
      padding: 8px 12px;
      background-color: var(--color-bg-card);
      border-bottom: 1px solid var(--color-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;
    }

    .selected-badge {
      font-size: 11px;
      font-weight: 700;
      color: var(--color-primary);
      background-color: var(--color-primary-light);
      padding: 2px 8px;
      border-radius: var(--radius-full);
    }

    .select-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .btn-link-xs {
      background: none;
      border: none;
      font-size: 11px;
      font-weight: 600;
      color: var(--color-text-muted);
      cursor: pointer;
      transition: color 0.15s;

      &:hover {
        color: var(--color-primary);
      }
    }

    .btn-divider {
      color: var(--color-border-strong);
      font-size: 10px;
    }

    .sections-checkbox-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .section-checkbox-row {
      display: flex;
      align-items: center;
      padding: 6px 8px;
      border-radius: var(--radius-sm);
      cursor: pointer;
      gap: 8px;
      user-select: none;
      transition: background-color 0.15s;

      &:hover {
        background-color: var(--color-bg-hover);
      }

      &.checked {
        background-color: rgba(99, 102, 241, 0.04);
      }

      input {
        position: absolute;
        opacity: 0;
        cursor: pointer;
        width: 0;
        height: 0;
      }
    }

    .checkbox-box-mini {
      width: 14px;
      height: 14px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-xs);
      background-color: var(--color-bg-card);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
      flex-shrink: 0;
    }

    .section-checkbox-row input:checked ~ .checkbox-box-mini {
      background-color: var(--color-primary);
      border-color: var(--color-primary);

      &::after {
        content: "✓";
        color: #ffffff;
        font-size: 9px;
        font-weight: bold;
      }
    }

    .sec-num {
      font-size: 11px;
      font-weight: 700;
      color: var(--color-text-muted);
      width: 16px;
      text-align: right;
    }

    .sec-name-span {
      font-size: 12.5px;
      color: var(--color-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }

    .section-checkbox-row input:checked ~ .sec-name-span {
      color: var(--color-text-primary);
      font-weight: 500;
    }

    .footer-note-section {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 4px;
    }

    .footer-textarea {
      width: 100%;
      height: 60px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      padding: 8px 10px;
      font-size: 12px;
      background: var(--color-bg-card);
      color: var(--color-text-primary);
      outline: none;
      resize: none;
      font-family: var(--font-body);
      transition: border-color 0.2s;

      &:focus {
        border-color: var(--color-primary);
      }
    }

    /* ==========================================================================
       VIEW 2: PROGRESS VIEW
       ========================================================================== */
    .export-progress-body {
      padding: 24px 0;
    }

    .progress-animation-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .pulsing-aura-outer {
      position: relative;
      margin-bottom: 24px;
      width: 72px;
      height: 72px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    @keyframes auraPulse {
      0% { transform: scale(1); opacity: 0.15; }
      50% { transform: scale(1.25); opacity: 0.35; }
      100% { transform: scale(1); opacity: 0.15; }
    }

    .pulsing-aura {
      position: absolute;
      inset: -12px;
      background-color: var(--color-primary);
      border-radius: var(--radius-full);
      animation: auraPulse 2s infinite ease-in-out;
      z-index: 0;
    }

    .doc-icon-circle {
      position: relative;
      width: 72px;
      height: 72px;
      border-radius: var(--radius-full);
      background-color: var(--color-bg-card);
      border: 2px solid var(--color-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--color-primary);
      z-index: 1;
      box-shadow: var(--shadow-md);
    }

    .icon-large {
      width: 32px;
      height: 32px;
    }

    .progress-status-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0 0 4px 0;
    }

    .progress-status-desc {
      font-size: 13px;
      color: var(--color-text-muted);
      margin: 0 0 24px 0;
    }

    .overall-progress-bar-container {
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 360px;
      gap: 12px;
      margin-bottom: 24px;
    }

    .overall-progress-track {
      flex: 1;
      height: 8px;
      background-color: var(--color-border);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .overall-progress-fill {
      height: 100%;
      background-color: var(--color-primary);
      border-radius: var(--radius-full);
      transition: width 0.15s ease-out;
    }

    .progress-percent-label {
      font-size: 13px;
      font-weight: 700;
      color: var(--color-text-primary);
      width: 36px;
      text-align: right;
    }

    .progress-checklist {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      max-width: 320px;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 16px;
      text-align: left;
    }

    .checklist-row {
      display: flex;
      align-items: center;
      gap: 12px;
      opacity: 0.4;
      transition: opacity 0.3s;

      &.done {
        opacity: 1;
        .checklist-label {
          color: var(--color-text-secondary);
        }
      }

      &.processing {
        opacity: 1;
        .checklist-label {
          color: var(--color-text-primary);
          font-weight: 600;
        }
      }
    }

    .checklist-status {
      width: 18px;
      height: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .status-check-icon {
      color: var(--color-success);
      width: 16px;
      height: 16px;
    }

    .status-spinner-icon {
      color: var(--color-primary);
      width: 14px;
      height: 14px;
    }

    .status-pending-dot {
      width: 6px;
      height: 6px;
      border-radius: var(--radius-full);
      background-color: var(--color-border-strong);
    }

    .checklist-label {
      font-size: 13px;
      color: var(--color-text-muted);
    }

    .animate-spin {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* ==========================================================================
       VIEW 3: DONE VIEW
       ========================================================================== */
    .export-done-body {
      padding: 24px 0;
    }

    .done-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    @keyframes checkPulse {
      0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
      70% { transform: scale(1.05); box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
      100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }

    .success-icon-container {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 64px;
      height: 64px;
      border-radius: var(--radius-full);
      background-color: var(--color-success-light);
      color: var(--color-success);
      margin-bottom: 20px;
      animation: checkPulse 2s infinite ease-in-out;
    }

    .icon-success-large {
      width: 36px;
      height: 36px;
    }

    .done-title {
      font-size: 18px;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0 0 6px 0;
    }

    .done-desc {
      font-size: 13.5px;
      color: var(--color-text-secondary);
      margin: 0 0 24px 0;
    }

    .file-metadata-card {
      display: flex;
      align-items: center;
      gap: 14px;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      width: 100%;
      max-width: 440px;
      text-align: left;
    }

    .file-icon-badge {
      width: 40px;
      height: 40px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      flex-shrink: 0;

      &.pdf { background-color: #ef4444; }
      &.docx { background-color: #3b82f6; }
      &.both { background-color: #8b5cf6; }
    }

    .metadata-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      overflow: hidden;
    }

    .meta-filename {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--color-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .meta-details {
      font-size: 11.5px;
      color: var(--color-text-muted);
    }

    /* ==========================================================================
       FOOTER ACTIONS
       ========================================================================== */
    .export-footer-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      width: 100%;
    }

    .btn-flex {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-icon {
      width: 16px;
      height: 16px;
    }
  `]
})
export class ExportModalComponent implements OnDestroy {
  private exportService = inject(ExportService);
  private toast = inject(ToastService);

  @Input() proposalId = '';
  @Input() proposalTitle = '';
  @Input() clientName = '';
  @Input() isOpen = false;
  
  private _sections: any[] = [];
  @Input() set sections(val: any[]) {
    this._sections = val || [];
    // Automatically select all sections by default if not already initialized
    const current = this.selectedSections();
    const updated = { ...current };
    let changed = false;
    this._sections.forEach(sec => {
      if (updated[sec.id] === undefined) {
        updated[sec.id] = true;
        changed = true;
      }
    });
    if (changed) {
      this.selectedSections.set(updated);
    }
  }

  @Input() set initialFormat(val: 'pdf' | 'docx' | 'both') {
    if (val) {
      this.format.set(val === 'both' ? 'both' : val);
    }
  }

  @Output() closed = new EventEmitter<void>();

  // Configuration Signals
  format = signal<'pdf' | 'docx' | 'both'>('pdf');
  includeCoverPage = signal<boolean>(true);
  coverColor = signal<string>('#6366f1');
  logoPlacement = signal<'left' | 'center' | 'right'>('left');
  includeToc = signal<boolean>(true);
  includePageNumbers = signal<boolean>(true);
  includeWatermark = signal<boolean>(false);
  watermarkText = signal<string>('');
  includeConfidence = signal<boolean>(false);
  includeCloudEstimate = signal<boolean>(true);
  footerText = signal<string>('');
  selectedSections = signal<Record<string, boolean>>({});

  // View States
  exportState = signal<'config' | 'progress' | 'done'>('config');
  currentStepIndex = signal<number>(0);
  progressPercent = signal<number>(0);

  // Background Tasks / Blobs
  private apiSubscription?: Subscription;
  private timerId: any = null;
  completedBlob?: Blob;

  // Preset Cover Accent Colors
  colorPresets = [
    { value: '#6366f1', name: 'Indigo Brand' },
    { value: '#64748b', name: 'Corporate Slate' },
    { value: '#10b981', name: 'Emerald Modern' },
    { value: '#f43f5e', name: 'Crimson Elegant' },
    { value: '#f59e0b', name: 'Amber Warm' }
  ];

  progressSteps = [
    { label: 'Compiling section contents...' },
    { label: 'Formatting layouts and page breaks...' },
    { label: 'Applying brand color styling...' },
    { label: 'Rendering final document...' }
  ];

  get sectionsList() {
    return this._sections;
  }

  isCustomColor(): boolean {
    return !this.colorPresets.some(preset => preset.value.toLowerCase() === this.coverColor().toLowerCase());
  }

  onCustomColorChange(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.coverColor.set(val);
  }

  getSelectedSectionsCount(): number {
    return Object.values(this.selectedSections()).filter(Boolean).length;
  }

  selectAllSections(checked: boolean) {
    const updated: Record<string, boolean> = {};
    this.sectionsList.forEach(sec => {
      updated[sec.id] = checked;
    });
    this.selectedSections.set(updated);
  }

  toggleSection(sectionId: string) {
    const updated = { ...this.selectedSections() };
    updated[sectionId] = !updated[sectionId];
    this.selectedSections.set(updated);
  }

  onClose() {
    this.closed.emit();
  }

  resetAndClose() {
    this.exportState.set('config');
    this.onClose();
  }

  cancelExport() {
    this.cleanup();
    this.exportState.set('config');
  }

  private cleanup() {
    if (this.apiSubscription) {
      this.apiSubscription.unsubscribe();
      this.apiSubscription = undefined;
    }
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  ngOnDestroy() {
    this.cleanup();
  }

  onExport() {
    if (!this.proposalId) return;

    this.cleanup();
    this.exportState.set('progress');
    this.currentStepIndex.set(0);
    this.progressPercent.set(0);
    this.completedBlob = undefined;

    let apiDone = false;
    let apiFailed = false;
    let apiError: any = null;
    let blobResult: Blob | null = null;

    const selectedFormat = this.format();
    const exportFormat = selectedFormat === 'both' ? 'pdf' : selectedFormat;

    // Call export service
    this.apiSubscription = this.exportService.exportProposal(this.proposalId, { 
      format: exportFormat,
      includeCloudEstimate: this.includeCloudEstimate()
    }).subscribe({
      next: (blob) => {
        apiDone = true;
        blobResult = blob;
      },
      error: (err) => {
        apiFailed = true;
        apiError = err;
      }
    });

    const startTime = Date.now();
    const durationPerStep = 600; // ms

    this.timerId = setInterval(() => {
      const elapsed = Date.now() - startTime;
      let step = Math.floor(elapsed / durationPerStep);
      
      if (step > 3) {
        step = 3;
      }

      let targetProgress = 0;
      if (step === 0) {
        targetProgress = Math.min(25, Math.floor((elapsed / durationPerStep) * 25));
      } else if (step === 1) {
        targetProgress = Math.min(50, 25 + Math.floor(((elapsed - durationPerStep) / durationPerStep) * 25));
      } else if (step === 2) {
        targetProgress = Math.min(75, 50 + Math.floor(((elapsed - 2 * durationPerStep) / durationPerStep) * 25));
      } else {
        // Step 3 (rendering): hold at 95% until API returns
        targetProgress = Math.min(95, 75 + Math.floor(((elapsed - 3 * durationPerStep) / durationPerStep) * 20));
      }

      this.currentStepIndex.set(step);
      this.progressPercent.set(targetProgress);

      if (apiDone && elapsed >= 4 * durationPerStep) {
        this.cleanup();
        this.currentStepIndex.set(4);
        this.progressPercent.set(100);
        this.completedBlob = blobResult || undefined;

        setTimeout(() => {
          this.exportState.set('done');
          this.triggerDownload();
        }, 400);
      } else if (apiFailed) {
        this.cleanup();
        this.toast.error('Failed to compile document: ' + (apiError?.message || 'Server timeout'));
        this.exportState.set('config');
      }
    }, 50);
  }

  getDownloadFilename(): string {
    const cleanTitle = (this.proposalTitle || 'proposal').toLowerCase().replace(/[^a-z0-9]/g, '_');
    const ext = this.format() === 'both' ? 'zip' : this.format();
    return `proposal_${cleanTitle}.${ext}`;
  }

  getFormatDisplay(): string {
    switch (this.format()) {
      case 'pdf': return 'PDF Document';
      case 'docx': return 'Microsoft Word (.docx)';
      case 'both': return 'ZIP Archive (PDF + DOCX)';
    }
  }

  getFileSizeString(): string {
    if (!this.completedBlob) return '0 KB';
    const bytes = this.completedBlob.size;
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  }

  triggerDownload() {
    if (!this.completedBlob) return;

    try {
      const url = window.URL.createObjectURL(this.completedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = this.getDownloadFilename();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      this.toast.success(`🎉 Saved ${this.getDownloadFilename()}!`);
    } catch (e) {
      console.error(e);
      this.toast.error('Failed to trigger local file download.');
    }
  }
}

export default ExportModalComponent;
