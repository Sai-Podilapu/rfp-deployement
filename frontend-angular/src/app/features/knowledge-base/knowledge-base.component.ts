import { Component, inject, signal, OnInit, OnDestroy, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { KnowledgeService } from '../../core/services/knowledge.service';
import { ToastService } from '../../core/services/toast.service';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { interval, Subscription, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { KnowledgeDocument } from '../../core/models/knowledge.model';

@Component({
  selector: 'app-knowledge-base',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    LucideAngularModule, 
    SpinnerComponent, 
    ModalComponent, 
    ConfirmDialogComponent
  ],
  template: `
    <div class="knowledge-page animate-fade-in">
      
      <!-- PAGE HEADER -->
      <div class="knowledge-header">
        <div class="header-left">
          <h2>Knowledge Base</h2>
          <p>Train the AI with your organization's past proposals, credentials, and technical documents.</p>
        </div>
        <button 
          class="btn-primary header-upload-btn" 
          (click)="toggleUploadZone()">
          <lucide-icon [name]="isUploadZoneOpen() ? 'x' : 'plus'" class="btn-icon"></lucide-icon>
          {{ isUploadZoneOpen() ? 'Close Panel' : 'Upload Document' }}
        </button>
      </div>

      <!-- STATS ROW (3 cards) -->
      <div class="stats-row">
        <div class="stat-card card">
          <lucide-icon name="file-text" class="stat-icon docs"></lucide-icon>
          <div class="stat-meta">
            <span class="stat-label">Documents Indexed</span>
            <span class="stat-value">{{ totalDocuments() }}</span>
          </div>
        </div>

        <div class="stat-card card">
          <lucide-icon name="brain" class="stat-icon sections"></lucide-icon>
          <div class="stat-meta">
            <span class="stat-label">Sections Learned</span>
            <span class="stat-value">{{ sectionsLearned() }}</span>
          </div>
        </div>

        <div class="stat-card card">
          <lucide-icon name="refresh-cw" class="stat-icon date"></lucide-icon>
          <div class="stat-meta">
            <span class="stat-label">Last Updated</span>
            <span class="stat-value">{{ lastUpdated() }}</span>
          </div>
        </div>
      </div>

      <!-- UPLOAD ZONE (Collapsible) -->
      <div class="upload-collapsible-wrapper" [class.expanded]="isUploadZoneOpen()">
        <div class="upload-zone-panel card">
          <h3 class="panel-title">Upload & Index Context</h3>
          <p class="panel-desc">Drag and drop past proposals or datasheets. Select document type to help the AI categorize contents.</p>
          
          <!-- Document Type Pills -->
          <div class="type-selector-group">
            <label class="group-label">Document Category</label>
            <div class="type-pills">
              <button 
                type="button" 
                class="pill-btn" 
                [class.active]="selectedType() === 'past_proposal'" 
                (click)="selectedType.set('past_proposal')">
                Past Proposal
              </button>
              <button 
                type="button" 
                class="pill-btn" 
                [class.active]="selectedType() === 'company_profile'" 
                (click)="selectedType.set('company_profile')">
                Company Profile
              </button>
              <button 
                type="button" 
                class="pill-btn" 
                [class.active]="selectedType() === 'case_study'" 
                (click)="selectedType.set('case_study')">
                Case Study
              </button>
              <button 
                type="button" 
                class="pill-btn" 
                [class.active]="selectedType() === 'technical_doc'" 
                (click)="selectedType.set('technical_doc')">
                Technical Docs
              </button>
              <button 
                type="button" 
                class="pill-btn" 
                [class.active]="selectedType() === 'other'" 
                (click)="selectedType.set('other')">
                Other
              </button>
            </div>
          </div>

          <!-- Drag and drop zone -->
          <div class="upload-drag-area"
               [class.dragover]="dragOver"
               (dragover)="onDragOver($event)"
               (dragleave)="onDragLeave($event)"
               (drop)="onDrop($event)"
               (click)="fileInput.click()">
            <input type="file" #fileInput style="display:none" (change)="onFileSelected($event)" accept=".pdf,.txt,.docx">
            
            <div class="drag-prompt" *ngIf="!selectedFile">
              <lucide-icon name="upload-cloud" class="drag-icon"></lucide-icon>
              <span class="drag-text">Drag and drop file here</span>
              <span class="drag-subtext">Supported formats: PDF, DOCX, TXT (Max 20MB)</span>
              <button class="btn-ghost file-browse-btn">Browse Files</button>
            </div>
            
            <div class="drag-details" *ngIf="selectedFile" (click)="$event.stopPropagation()">
              <lucide-icon name="file-text" class="file-icon"></lucide-icon>
              <div class="file-meta">
                <span class="file-name">{{ selectedFile.name }}</span>
                <span class="file-size">({{ (selectedFile.size / 1024) | number:'1.0-0' }} KB)</span>
              </div>
              <button class="remove-file-btn" (click)="removeFile()">×</button>
            </div>
          </div>

          <div class="uploader-actions">
            <button 
              class="btn-primary btn-index" 
              [disabled]="!selectedFile || isUploading()" 
              (click)="uploadFile()">
              <lucide-icon name="cpu" class="btn-icon" *ngIf="!isUploading()"></lucide-icon>
              <app-spinner size="16px" *ngIf="isUploading()"></app-spinner>
              <span *ngIf="!isUploading()">Upload & Index</span>
              <span *ngIf="isUploading()">Indexing Document Context...</span>
            </button>
          </div>
        </div>
      </div>

      <!-- DOCUMENT LIST (Table) -->
      <div class="files-panel card">
        <div class="panel-header-row">
          <h3 class="panel-title">Indexed Knowledge Index</h3>
        </div>
        
        <div class="files-table-container">
          <table class="files-table">
            <thead>
              <tr>
                <th>Document Name</th>
                <th style="width: 150px;">Type</th>
                <th style="width: 100px; text-align: center;">Pages</th>
                <th style="width: 160px;">Uploaded</th>
                <th style="width: 140px; text-align: center;">Status</th>
                <th style="width: 100px; text-align: center;">Actions</th>
              </tr>
            </thead>
            <tbody>
              @if (files().length === 0) {
                <tr>
                  <td colspan="6" class="empty-files-cell">
                    <div class="empty-state-body">
                      <lucide-icon name="database" class="empty-icon"></lucide-icon>
                      <p>Your knowledge base is empty.</p>
                      <span>Upload your first document above to train the proposal generation engine.</span>
                    </div>
                  </td>
                </tr>
              } @else {
                @for (file of files(); track file.id) {
                  <tr>
                    <td class="col-name">
                      <div class="file-cell">
                        <lucide-icon name="file-text" class="file-cell-icon"></lucide-icon>
                        <span class="file-name-text" [title]="file.name || file.filename">{{ file.name || file.filename }}</span>
                      </div>
                    </td>
                    <td class="col-type">
                      <span class="type-tag">{{ getDocTypeLabel(file.type) }}</span>
                    </td>
                    <td class="col-pages text-center">
                      {{ file.pages || '—' }}
                    </td>
                    <td class="col-date">
                      {{ (file.uploadedAt || file.uploaded_at) | date:'MMM d, y, h:mm a' }}
                    </td>
                    <td class="col-status text-center">
                      @if (file.status === 'indexed') {
                        <span class="badge badge-success">Indexed</span>
                      } @else if (file.status === 'processing') {
                        <span class="badge badge-warning flex-spinner">
                          <app-spinner size="12px"></app-spinner>
                          Processing...
                        </span>
                      } @else {
                        <span class="badge badge-error">Failed</span>
                      }
                    </td>
                    <td class="col-actions text-center">
                      <div class="actions-group">
                        <button 
                          class="action-icon-btn" 
                          [disabled]="file.status !== 'indexed'"
                          (click)="openPreview(file)" 
                          title="Preview document excerpts">
                          <lucide-icon name="eye" class="action-icon"></lucide-icon>
                        </button>
                        <button 
                          class="action-icon-btn delete-btn" 
                          (click)="openDeleteConfirm(file)" 
                          title="Delete document">
                          <lucide-icon name="trash-2" class="action-icon"></lucide-icon>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Eye Preview Modal -->
      <app-modal 
        [isOpen]="isPreviewOpen()" 
        [title]="selectedPreviewFile()?.name || selectedPreviewFile()?.filename || 'Document Excerpts'" 
        [size]="'md'" 
        (closed)="closePreview()">
        
        <div class="preview-modal-body" *ngIf="selectedPreviewFile() as preview">
          <div class="preview-details-grid">
            <div class="details-item">
              <span class="lbl">Category:</span>
              <span class="val">{{ getDocTypeLabel(preview.type) }}</span>
            </div>
            <div class="details-item">
              <span class="lbl">Pages:</span>
              <span class="val">{{ preview.pages || 'N/A' }}</span>
            </div>
            <div class="details-item">
              <span class="lbl">File Size:</span>
              <span class="val">{{ ((preview.size || 0) / 1024) | number:'1.0-0' }} KB</span>
            </div>
            <div class="details-item">
              <span class="lbl">Status:</span>
              <span class="val status-tag indexed">Indexed</span>
            </div>
          </div>

          <div class="preview-text-block">
            <h5 class="excerpt-title">Indexed AI Reference Chunks</h5>
            <div class="excerpt-paragraph">
              <span class="chunk-badge">Chunk #1</span>
              <p>This file defines organization credentials, cloud partner boundaries, and migration SLA metrics. Specifically, Intertec Systems is a pioneer in digital transformation holding Azure Expert and AWS Gold partner certifications.</p>
            </div>
            <div class="excerpt-paragraph">
              <span class="chunk-badge">Chunk #2</span>
              <p>Network infrastructures include multi-region active-active clusters synced via Direct Connect/ExpressRoute circuits, guaranteeing sub-millisecond lag thresholds and HIPAA/SOC-2 audited security bounds.</p>
            </div>
          </div>
        </div>

        <div modal-footer>
          <button class="btn-ghost" (click)="closePreview()">Close Preview</button>
        </div>
      </app-modal>

      <!-- Delete Confirmation Dialog -->
      <app-confirm-dialog
        [isOpen]="isDeleteOpen()"
        [title]="'Remove Knowledge Document'"
        [message]="deleteMessage()"
        [confirmLabel]="'Remove Reference'"
        [confirmDanger]="true"
        (confirmed)="confirmDeleteFile()"
        (cancelled)="closeDeleteConfirm()">
      </app-confirm-dialog>

    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    .knowledge-page {
      padding: 32px;
      display: flex;
      flex-direction: column;
      gap: 24px;
      width: 100%;
      max-width: 1200px;
      min-width: 0;
      overflow: hidden;
      margin: 0 auto;
      box-sizing: border-box;
    }

    .knowledge-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      
      @media (max-width: 768px) {
        flex-direction: column;
        align-items: flex-start;
        gap: 16px;
      }
    }

    .header-left {
      h2 {
        font-size: 24px;
        font-weight: 700;
        margin: 0 0 4px 0;
        color: var(--color-text-primary);
        font-family: var(--font-display, Sora, sans-serif);
      }
      p {
        font-size: 14px;
        color: var(--color-text-secondary);
        margin: 0;
      }
    }

    .header-upload-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    /* Stats Row */
    .stats-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;

      @media (max-width: 900px) {
        grid-template-columns: 1fr;
      }
    }

    .stat-card {
      padding: 20px;
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .stat-icon {
      width: 44px;
      height: 44px;
      padding: 10px;
      border-radius: var(--radius-md);
      
      &.docs {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
      }
      &.sections {
        background-color: var(--color-warning-light);
        color: var(--color-warning);
      }
      &.date {
        background-color: var(--color-success-light);
        color: var(--color-success);
      }
    }

    .stat-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .stat-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--color-text-muted);
    }

    .stat-value {
      font-size: 24px;
      font-weight: 700;
      color: var(--color-text-primary);
      font-family: var(--font-display, Sora, sans-serif);
    }

    /* Collapsible Upload Zone Panel */
    .upload-collapsible-wrapper {
      max-height: 0;
      overflow: hidden;
      transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1);

      &.expanded {
        max-height: 500px;
      }
    }

    .upload-zone-panel {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .panel-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0;
      color: var(--color-text-primary);
    }

    .panel-desc {
      font-size: 13px;
      color: var(--color-text-secondary);
      margin: 0 0 4px 0;
    }

    .type-selector-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .group-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--color-text-muted);
      letter-spacing: 0.5px;
    }

    .type-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .pill-btn {
      background: transparent;
      border: 1px solid var(--color-border-strong);
      color: var(--color-text-secondary);
      font-size: 12px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: var(--radius-full);
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--color-primary);
        color: var(--color-primary);
      }

      &.active {
        background-color: var(--color-primary);
        border-color: var(--color-primary);
        color: #ffffff;
      }
    }

    /* Drag and drop area */
    .upload-drag-area {
      border: 2px dashed var(--color-border-strong);
      border-radius: var(--radius-lg);
      padding: 36px 16px;
      text-align: center;
      cursor: pointer;
      background-color: var(--color-bg-surface);
      transition: all 0.2s ease;

      &:hover, &.dragover {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
    }

    .drag-prompt {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .drag-icon {
      width: 40px;
      height: 40px;
      color: var(--color-text-muted);
    }

    .drag-text {
      font-size: 14px;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .drag-subtext {
      font-size: 11px;
      color: var(--color-text-muted);
    }

    .file-browse-btn {
      font-size: 12px;
      padding: 6px 16px;
      margin-top: 4px;
    }

    .drag-details {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background-color: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      text-align: left;
      max-width: 480px;
      margin: 0 auto;
    }

    .file-icon {
      width: 24px;
      height: 24px;
      color: var(--color-primary);
    }

    .file-meta {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .file-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--color-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .file-size {
      font-size: 11px;
      color: var(--color-text-muted);
    }

    .remove-file-btn {
      background: none;
      border: none;
      color: var(--color-error);
      font-size: 20px;
      cursor: pointer;
      width: 24px;
      height: 24px;
      border-radius: var(--radius-full);
      display: flex;
      align-items: center;
      justify-content: center;

      &:hover {
        background-color: var(--color-error-light);
      }
    }

    .uploader-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 4px;
    }

    .btn-index {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    /* Document list Table */
    .files-panel {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    .panel-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .files-table-container {
      width: 100%;
      overflow-x: auto;
    }

    .files-table {
      width: 100%;
      min-width: 900px;
      table-layout: fixed;
      border-collapse: collapse;
      font-size: 13.5px;
      text-align: left;
    }

    .files-table th {
      color: var(--color-text-secondary);
      font-weight: 600;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.5px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--color-border);
    }

    .files-table td {
      padding: 14px 16px;
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text-primary);
      vertical-align: middle;
    }

    .files-table tbody tr:hover {
      background-color: var(--color-bg-hover);
    }

    .file-cell {
      display: flex;
      align-items: center;
      gap: 10px;
      overflow: hidden;
      max-width: 320px;
    }

    .file-cell-icon {
      width: 16px;
      height: 16px;
      color: var(--color-primary);
      flex-shrink: 0;
    }

    .file-name-text {
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .type-tag {
      background-color: var(--color-border);
      color: var(--color-text-secondary);
      padding: 2px 8px;
      border-radius: var(--radius-sm);
      font-size: 11px;
      font-weight: 600;
    }

    .col-pages {
      font-family: var(--font-mono);
      font-size: 12.5px;
      color: var(--color-text-secondary);
    }

    .col-date {
      color: var(--color-text-muted);
      font-size: 12px;
    }

    .text-center {
      text-align: center;
    }

    .flex-spinner {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Action buttons in cells */
    .actions-group {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .action-icon-btn {
      background: transparent;
      border: 1px solid var(--color-border);
      color: var(--color-text-muted);
      cursor: pointer;
      width: 28px;
      height: 28px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;

      &:hover:not(:disabled) {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
        border-color: var(--color-border-strong);
      }
      
      &:disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }

      &.delete-btn:hover {
        background-color: var(--color-error-light);
        color: var(--color-error);
        border-color: var(--color-error);
      }

      .action-icon {
        width: 14px;
        height: 14px;
      }
    }

    /* Empty state */
    .empty-files-cell {
      padding: 0 !important;
    }

    .empty-state-body {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 56px 16px;
      color: var(--color-text-muted);
      
      .empty-icon {
        width: 44px;
        height: 44px;
        opacity: 0.35;
        margin-bottom: 12px;
        color: var(--color-primary);
      }
      
      p {
        font-size: 15px;
        font-weight: 700;
        color: var(--color-text-secondary);
        margin: 0 0 4px 0;
      }
      
      span {
        font-size: 12.5px;
        max-width: 300px;
        line-height: 1.4;
      }
    }

    /* Preview Modal Details */
    .preview-modal-body {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .preview-details-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 16px;

      @media (max-width: 600px) {
        grid-template-columns: 1fr 1fr;
      }
    }

    .details-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      
      .lbl {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        color: var(--color-text-muted);
        letter-spacing: 0.5px;
      }

      .val {
        font-size: 13px;
        font-weight: 600;
        color: var(--color-text-primary);
        
        &.status-tag {
          display: inline-block;
          font-size: 11px;
          padding: 1px 6px;
          border-radius: var(--radius-sm);
          text-align: center;
          
          &.indexed {
            background-color: var(--color-success-light);
            color: var(--color-success);
          }
        }
      }
    }

    .preview-text-block {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .excerpt-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0 0 4px 0;
    }

    .excerpt-paragraph {
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;

      .chunk-badge {
        font-family: var(--font-mono);
        font-size: 9px;
        font-weight: 700;
        color: var(--color-primary);
        background-color: var(--color-primary-light);
        padding: 1px 6px;
        border-radius: var(--radius-sm);
        align-self: flex-start;
      }

      p {
        font-size: 13px;
        line-height: 1.6;
        color: var(--color-text-secondary);
        margin: 0;
        text-align: justify;
      }
    }
  `]
})
export class KnowledgeBaseComponent implements OnInit, OnDestroy {
  private knowledgeService = inject(KnowledgeService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  files = signal<KnowledgeDocument[]>([]);
  isUploading = signal<boolean>(false);
  isUploadZoneOpen = signal<boolean>(false);
  selectedType = signal<string>('past_proposal');

  selectedFile: File | null = null;
  dragOver = false;

  // Modals state
  isPreviewOpen = signal<boolean>(false);
  selectedPreviewFile = signal<any | null>(null);

  isDeleteOpen = signal<boolean>(false);
  selectedDeleteFile = signal<any | null>(null);

  // Polling mappings
  private pollingSubs = new Map<string, Subscription>();

  ngOnInit() {
    this.loadFiles();
  }

  ngOnDestroy() {
    this.pollingSubs.forEach(sub => sub.unsubscribe());
    this.pollingSubs.clear();
  }

  // Loaded quantities computations
  totalDocuments = computed(() => {
    return this.files().filter(f => f.status === 'indexed').length;
  });

  sectionsLearned = computed(() => {
    return this.files()
      .filter(f => f.status === 'indexed')
      .reduce((sum, f) => sum + (f.pages || 1) * 5, 0);
  });

  lastUpdated = computed(() => {
    const list = this.files();
    if (list.length === 0) return 'Never';
    const dates = list.map(f => new Date(f.uploadedAt || f.uploaded_at || 0).getTime());
    const maxDate = new Date(Math.max(...dates));
    return maxDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });

  loadFiles() {
    this.knowledgeService.getAll().subscribe({
      next: (data) => {
        this.files.set(data);
        this.checkProcessingFiles();
      },
      error: () => this.toast.error('Failed to load reference files.')
    });
  }

  // Collapsible Upload Zone triggers
  toggleUploadZone() {
    this.isUploadZoneOpen.set(!this.isUploadZoneOpen());
  }

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragOver = true;
  }

  onDragLeave(e: DragEvent) {
    e.preventDefault();
    this.dragOver = false;
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragOver = false;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      this.selectedFile = e.dataTransfer.files[0];
    }
  }

  onFileSelected(e: any) {
    if (e.target.files && e.target.files.length > 0) {
      this.selectedFile = e.target.files[0];
    }
  }

  removeFile() {
    this.selectedFile = null;
  }

  uploadFile() {
    if (!this.selectedFile) return;
    this.isUploading.set(true);

    const formData = new FormData();
    formData.append('file', this.selectedFile);
    formData.append('type', this.selectedType());

    this.knowledgeService.upload(formData).subscribe({
      next: (file) => {
        this.files.update(current => [file, ...current]);
        this.selectedFile = null;
        this.isUploading.set(false);
        this.toast.success('Document upload complete. Indexing started...');
        this.isUploadZoneOpen.set(false);
        
        // Start polling processing status
        this.startFilePolling(file.id);
      },
      error: () => {
        this.isUploading.set(false);
        this.toast.error('Document upload failed.');
      }
    });
  }

  // Polling mechanics
  private checkProcessingFiles() {
    this.files().forEach(file => {
      if (file.status === 'processing' && !this.pollingSubs.has(file.id)) {
        this.startFilePolling(file.id);
      }
    });
  }

  private startFilePolling(fileId: string) {
    const sub = interval(5000).pipe(
      switchMap(() => this.knowledgeService.getStatus(fileId)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (res) => {
        if (res.status === 'indexed' || res.status === 'failed') {
          this.stopFilePolling(fileId);
          this.loadFiles(); // reload everything to update stats and list
          
          if (res.status === 'indexed') {
            this.toast.success(`🎉 Reference document indexed!`);
          } else {
            this.toast.error(`❌ Document indexing failed.`);
          }
        }
      },
      error: () => {
        this.stopFilePolling(fileId);
      }
    });

    this.pollingSubs.set(fileId, sub);
  }

  private stopFilePolling(fileId: string) {
    const sub = this.pollingSubs.get(fileId);
    if (sub) {
      sub.unsubscribe();
      this.pollingSubs.delete(fileId);
    }
  }

  // Preview triggers
  openPreview(file: any) {
    this.selectedPreviewFile.set(file);
    this.isPreviewOpen.set(true);
  }

  closePreview() {
    this.isPreviewOpen.set(false);
    this.selectedPreviewFile.set(null);
  }

  // Deletion triggers
  openDeleteConfirm(file: any) {
    this.selectedDeleteFile.set(file);
    this.isDeleteOpen.set(true);
  }

  closeDeleteConfirm() {
    this.isDeleteOpen.set(false);
    this.selectedDeleteFile.set(null);
  }

  deleteMessage(): string {
    const file = this.selectedDeleteFile();
    if (!file) return '';
    return `Are you sure you want to permanently remove "${file.name || file.filename}" from the AI knowledge index? This reference context will no longer be available for proposal generation.`;
  }

  confirmDeleteFile() {
    const file = this.selectedDeleteFile();
    if (!file) return;

    this.knowledgeService.delete(file.id).subscribe({
      next: () => {
        this.toast.success('Reference document deleted successfully.');
        this.closeDeleteConfirm();
        this.loadFiles();
      },
      error: () => {
        this.toast.error('Failed to remove document.');
        this.closeDeleteConfirm();
      }
    });
  }

  // Formatting helpers
  getDocTypeLabel(type: any): string {
    switch (type) {
      case 'past_proposal': return 'Past Proposal';
      case 'company_profile': return 'Company Profile';
      case 'case_study': return 'Case Study';
      case 'technical_doc': return 'Technical Docs';
      default: return 'Other';
    }
  }
}
export default KnowledgeBaseComponent;
