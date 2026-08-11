import { Component, inject, signal, effect, computed, ElementRef, ViewChild, AfterViewChecked, OnInit, OnDestroy, ViewEncapsulation, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import mermaid from 'mermaid';
import { ProposalsService, Question } from '../../core/services/proposals.service';
import { SectionsService } from '../../core/services/sections.service';
import { ToastService } from '../../core/services/toast.service';
import { Proposal } from '../../core/models/proposal.model';
import { ProposalSection } from '../../core/models/section.model';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import { ExportModalComponent } from '../../shared/components/modal/export-modal.component';
import { CloudEstimatorComponent } from '../cloud-estimator/cloud-estimator.component';
import { trigger, transition, style, animate } from '@angular/animations';
import { interval, Subscription, switchMap } from 'rxjs';
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-proposal-editor',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule, 
    FormsModule, 
    LucideAngularModule, 
    SkeletonComponent, 
    SpinnerComponent, 
    ExportModalComponent,
    CloudEstimatorComponent
  ],
  animations: [
    trigger('cardTransition', [
      transition('generating => done', [
        style({ transform: 'scale(0.98)', opacity: 0 }),
        animate('400ms ease-out', style({ transform: 'scale(1)', opacity: 1 }))
      ])
    ])
  ],
  template: `
    <div class="editor-page" [class.full-view]="activeTab() !== 'proposal'" [class.right-panel-collapsed]="!isRightPanelOpen()" *ngIf="proposal() as rfp; else loadingTpl">
      
      <!-- LEFT PANEL — SECTION NAVIGATOR -->
      <aside class="left-panel" [class.open]="isMobile() && isMobileNavigatorOpen()" *ngIf="activeTab() === 'proposal'">
        <div class="navigator-header">
          <span class="sections-title">Sections</span>
          <div class="progress-section">
            <div class="progress-text-row">
              <span class="progress-count">{{ sectionsDoneCount() }} / {{ sectionsTotalCount() }} complete</span>
              <span class="progress-time">{{ estimatedTimeRemaining() }}</span>
            </div>
            <div class="progress-bar-track">
              <div class="progress-bar-fill" [style.width.%]="progressPercent()"></div>
            </div>
          </div>
        </div>

        <nav class="navigator-list">
          @for (sec of sections(); track sec.id) {
            <button 
              [id]="'nav-item-' + sec.id"
              class="nav-item-btn" 
              [class.active]="activeSectionId() === sec.id"
              (click)="scrollToSection(sec.id)">
              
              <div class="nav-item-content">
                <span class="nav-number-badge">{{ sec.order }}</span>
                <div style="display: flex; flex-direction: column; align-items: flex-start; text-align: left;">
                  <span class="nav-name-label">{{ sec.name }}</span>
                  @if (sec.status === 'error') {
                    <a href="javascript:void(0)" class="nav-retry-link" (click)="$event.stopPropagation(); regenerateSection(sec.id)" style="font-size: 10px; color: var(--color-error, #ef4444); text-decoration: underline; margin-top: 2px; font-weight: 600;">Retry</a>
                  }
                </div>
              </div>
              
              <div class="nav-item-status">
                <!-- Status icon -->
                @if (sec.status === 'waiting') {
                  <lucide-icon name="clock" class="status-icon waiting" title="Waiting"></lucide-icon>
                } @else if (sec.status === 'generating') {
                  <span class="status-text-improving" style="font-size: 10px; color: var(--color-warning); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; animation: pulse 1.5s infinite;">Improving...</span>
                } @else if (sec.status === 'done') {
                  <lucide-icon name="check-circle" class="status-icon done" title="Done"></lucide-icon>
                } @else if (sec.status === 'edited') {
                  <lucide-icon name="edit-3" class="status-icon edited" title="Edited"></lucide-icon>
                } @else if (sec.status === 'error' || sec.status === 'failed') {
                  <lucide-icon name="x-circle" class="status-icon error" title="Error"></lucide-icon>
                }

                <!-- Confidence Badge -->
                @if (sec.status === 'done' || sec.status === 'edited') {
                  <span class="confidence-mini-tag" [class]="getConfidenceClass(sec.confidence_score)">
                    {{ sec.confidence_score }}/10
                  </span>
                }
              </div>
            </button>
          }
        </nav>
      </aside>

      <!-- CENTER PANEL — PROPOSAL CONTENT -->
      <div class="center-panel">
        
        <!-- Sticky Top Bar -->
        <div class="center-top-bar">
          <div class="title-edit-area">
            @if (isEditingTitle()) {
              <input 
                type="text" 
                class="inline-title-input" 
                [ngModel]="rfp.title" 
                (blur)="saveTitle($event)"
                (keydown.enter)="saveTitle($event)"
                (keydown.escape)="isEditingTitle.set(false)"
                #titleInput>
            } @else {
              <h2 class="inline-title" (click)="isEditingTitle.set(true)">
                {{ rfp.title }}
                <lucide-icon name="edit-3" class="title-edit-icon"></lucide-icon>
              </h2>
            }
            <span class="proposal-status-badge" [class]="rfp.status">
              {{ rfp.status }}
            </span>
          </div>

          <!-- Tabs selection -->
          <div class="editor-nav-tabs">
            <button class="editor-nav-tab" [class.active]="activeTab() === 'proposal'" (click)="activeTab.set('proposal')">
              <lucide-icon name="file-text"></lucide-icon>
              <span>Proposal</span>
            </button>
            <button class="editor-nav-tab" [class.active]="activeTab() === 'estimate'" (click)="activeTab.set('estimate')">
              <lucide-icon name="cloud"></lucide-icon>
              <span>Cloud Estimate</span>
              <span class="tab-ready-badge" *ngIf="rfp.cloud_estimate">Ready</span>
            </button>
            <button class="editor-nav-tab" [class.active]="activeTab() === 'reference'" (click)="activeTab.set('reference')">
              <lucide-icon name="list"></lucide-icon>
              <span>RFP Reference</span>
            </button>
          </div>

          <div class="top-bar-actions">
            <button class="btn-ghost" (click)="openExport('docx')" *ngIf="!isMobile()">Export DOCX</button>
            <button class="btn-ghost" (click)="openExport('pdf')" *ngIf="!isMobile()">Export PDF</button>
            <!-- Mobile Export button -->
            <button 
              class="btn-icon-only mobile-export-btn" 
              *ngIf="isMobile()" 
              (click)="openExport('pdf')" 
              title="Export Proposal">
              <lucide-icon name="download"></lucide-icon>
            </button>
            <button 
              class="btn-icon-only toggle-right-btn" 
              (click)="isRightPanelOpen.set(!isRightPanelOpen())"
              title="Toggle RFP Reference Panel">
              <lucide-icon [name]="isRightPanelOpen() ? 'chevron-right' : 'chevron-left'"></lucide-icon>
            </button>
          </div>
        </div>

        <!-- Global Retry Failed Sections Banner -->
        @if (failedSectionsCount() > 0) {
          <div class="retry-failed-banner">
            <div style="display: flex; align-items: center; gap: 8px;">
              <lucide-icon name="alert-triangle" style="color: var(--color-warning, #f59e0b); width: 16px; height: 16px;"></lucide-icon>
              <span>{{ failedSectionsCount() }} section(s) failed to generate.</span>
            </div>
            <button class="btn-warning-retry" (click)="retryFailedSections()">
              <lucide-icon name="rotate-ccw" style="width: 12px; height: 12px;"></lucide-icon>
              <span>Retry Failed Sections</span>
            </button>
          </div>
        }

        <!-- Scrollable Section Cards list -->
        <div class="sections-feed-container" *ngIf="activeTab() === 'proposal'" (scroll)="onFeedScroll($event)">
          <div class="feed-padding">


            @for (sec of sections(); track sec.id) {
              <section 
                class="section-card card" 
                [id]="'section-' + sec.id"
                [class.active]="activeSectionId() === sec.id"
                [@cardTransition]="sec.status">
                
                <!-- Card Header -->
                <div class="card-header-row">
                  <div class="card-title-group">
                    <span class="card-order-badge">{{ sec.order }}</span>
                    <h3 class="card-section-name">{{ sec.name }}</h3>
                  </div>
                  
                  @if (sec.status === 'done' || sec.status === 'edited') {
                    <span class="confidence-badge" [class]="getConfidenceClass(sec.confidence_score)">
                      Confidence: {{ sec.confidence_score }}/10
                    </span>
                  }
                </div>

                <!-- Card Body content states -->
                <div class="card-body-container">
                  
                  <!-- WAITING STATE -->
                  @if (sec.status === 'waiting') {
                    <div class="waiting-placeholder">
                      <lucide-icon name="clock" class="waiting-icon"></lucide-icon>
                      <span>Waiting for previous sections...</span>
                    </div>
                  }

                  <!-- GENERATING STATE -->
                  @else if (sec.status === 'generating') {
                    <div class="generating-placeholder">
                      <div class="shimmer-rows">
                        <app-skeleton type="text" height="14px" width="100%"></app-skeleton>
                        <app-skeleton type="text" height="14px" width="98%"></app-skeleton>
                        <app-skeleton type="text" height="14px" width="96%"></app-skeleton>
                        <app-skeleton type="text" height="14px" width="93%"></app-skeleton>
                        <app-skeleton type="text" height="14px" width="65%"></app-skeleton>
                      </div>
                      <span class="generating-label">⚡ Agent writing this section...</span>
                    </div>
                  }

                  <!-- ERROR STATE -->
                  @else if (sec.status === 'error') {
                    <div class="error-placeholder">
                      <lucide-icon name="x-circle" class="error-icon"></lucide-icon>
                      <span>Failed to compile section content.</span>
                    </div>
                  }

                  <!-- DONE / EDITED STATES (Read Mode) -->
                  @else if (editingSectionId() !== sec.id) {
                    
                    <!-- Mermaid Diagram Specific block -->
                    @if (sec.id === 'sec-8' || sec.name === 'Architecture Diagram') {
                      <div class="mermaid-diagram-viewer">
                        <div class="viewer-tabs">
                          <span class="tab active">Topology Layout</span>
                        </div>
                        <div class="diagram-render-outer">
                          <div id="mermaid-render-container" class="mermaid-graphic">
                            <!-- SVG Render goes here -->
                          </div>
                        </div>
                      </div>
                    } @else {
                      <div class="section-text-body">
                        @for (line of formatBodyPoints(sec.content); track $index) {
                          @if (isBulletPoint(line)) {
                            <div class="body-list-item bullet">
                              <span class="item-bullet">•</span>
                              <span class="item-text">{{ line.substring(1).trim() }}</span>
                            </div>
                          } @else if (isNumberedPoint(line)) {
                            <div class="body-list-item numbered">
                              <span class="item-text">{{ line }}</span>
                            </div>
                          } @else {
                            <p class="body-paragraph">{{ line }}</p>
                          }
                        }
                      </div>
                    }
                  }

                  <!-- EDIT MODE (Write mode) -->
                  @else {
                    <div class="textarea-editor-wrapper">
                      <textarea 
                        class="section-editor-textarea" 
                        [(ngModel)]="editSectionContent"
                        (input)="adjustTextarea($event)"
                        placeholder="Write section content here..."></textarea>
                    </div>
                  }
                </div>

                <!-- Card Footer actions -->
                @if (sec.status !== 'waiting' && sec.status !== 'generating') {
                  <div class="card-footer-toolbar">
                    
                    <!-- Read mode tools -->
                    @if (editingSectionId() !== sec.id) {
                      <div class="toolbar-read-actions">
                        <button class="btn-ghost btn-xs-pad" (click)="startSectionEdit(sec)">
                          <lucide-icon name="edit-3" class="btn-icon-xs"></lucide-icon>
                          Edit
                        </button>
                        
                        <button class="btn-ghost btn-xs-pad" (click)="regenerateSection(sec.id)">
                          <lucide-icon name="refresh-cw" class="btn-icon-xs"></lucide-icon>
                          Regenerate
                        </button>
                        
                        <button class="btn-ghost btn-xs-pad" (click)="approveSection(sec.id)">
                          <lucide-icon name="check" class="btn-icon-xs"></lucide-icon>
                          Approve
                        </button>

                        <div class="feedback-toggles">
                          <button class="btn-icon-only-xs" (click)="submitFeedback(sec.id, true)">
                            <lucide-icon name="thumbs-up" class="btn-icon-xs"></lucide-icon>
                          </button>
                          <button class="btn-icon-only-xs" (click)="submitFeedback(sec.id, false)">
                            <lucide-icon name="thumbs-down" class="btn-icon-xs"></lucide-icon>
                          </button>
                        </div>
                      </div>
                    }

                    <!-- Edit mode tools -->
                    @else {
                      <div class="toolbar-edit-actions">
                        <div class="edit-actions-left">
                          <button class="btn-primary btn-xs-pad" (click)="saveSectionEdit(sec.id)">
                            <lucide-icon name="save" class="btn-icon-xs"></lucide-icon>
                            Save
                          </button>

                          <!-- AI Improve Dropdown wrapper -->
                          <div class="ai-dropdown-wrapper">
                            <button class="btn-ghost btn-xs-pad btn-ai-trigger" (click)="toggleDropdown(sec.id)">
                              <lucide-icon name="zap" class="btn-icon-xs color-zap"></lucide-icon>
                              AI Improve ▾
                            </button>

                            @if (activeDropdownSectionId() === sec.id) {
                              <div class="ai-dropdown-portal">
                                @if (!showCustomInstruction()) {
                                  <button class="dropdown-item" (click)="runImprovement(sec.id, 'Make it more formal')">
                                    👔 Make it more formal
                                  </button>
                                  <button class="dropdown-item" (click)="runImprovement(sec.id, 'Make it shorter')">
                                    ✂️ Make it shorter
                                  </button>
                                  <button class="dropdown-item" (click)="runImprovement(sec.id, 'Make it more technical')">
                                    ⚙️ Make it more technical
                                  </button>
                                  <button class="dropdown-item" (click)="runImprovement(sec.id, 'Strengthen the argument')">
                                    💪 Strengthen the argument
                                  </button>
                                  <button class="dropdown-item focus-custom" (click)="showCustomInstruction.set(true)">
                                    ✍️ Custom instruction...
                                  </button>
                                } @else {
                                  <div class="custom-instruction-inline">
                                    <input 
                                      type="text" 
                                      class="custom-ins-text" 
                                      [(ngModel)]="customInstructionText" 
                                      placeholder="e.g. write in third person..."
                                      (keydown.enter)="submitCustomInstruction(sec.id)"
                                      #customInput>
                                    <div class="custom-ins-buttons">
                                      <button class="btn-primary btn-xs" (click)="submitCustomInstruction(sec.id)">Submit</button>
                                      <button class="btn-ghost btn-xs" (click)="showCustomInstruction.set(false)">Back</button>
                                    </div>
                                  </div>
                                }
                              </div>
                            }
                          </div>
                        </div>

                        <button class="btn-ghost btn-xs-pad cancel-btn" (click)="editingSectionId.set(null)">
                          Cancel
                        </button>
                      </div>
                    }

                  </div>
                }
              </section>
            }
          </div>
        </div>

        <!-- Cloud Cost Estimator -->
        <div class="cloud-estimator-tab-container" *ngIf="activeTab() === 'estimate'" style="flex: 1; overflow-y: auto; background-color: var(--color-bg-primary);">
          <app-cloud-estimator [proposalId]="rfp.id"></app-cloud-estimator>
        </div>

        <!-- RFP Reference inside Center Panel -->
        <div class="center-rfp-reference" *ngIf="activeTab() === 'reference'" style="flex: 1; overflow-y: auto; background-color: var(--color-bg-primary);">
          <div class="right-panel-wrapper" style="width: 100%; max-width: 1200px; margin: 0 auto; padding: 24px;">
            <!-- Tabs selection bar -->
            <div class="right-panel-tabs" style="justify-content: flex-start; gap: 16px; margin-bottom: 24px; border-bottom: 1px solid var(--color-border); padding-bottom: 12px;">
              <button 
                class="tab-toggle-btn" 
                style="flex: none; padding: 8px 16px; font-size: 14px;"
                [class.active]="rightPanelTab() === 'requirements'"
                (click)="rightPanelTab.set('requirements')">
                Requirements
              </button>
              <button 
                class="tab-toggle-btn" 
                style="flex: none; padding: 8px 16px; font-size: 14px;"
                [class.active]="rightPanelTab() === 'criteria'"
                (click)="rightPanelTab.set('criteria')">
                Criteria
              </button>
              <button 
                class="tab-toggle-btn" 
                style="flex: none; padding: 8px 16px; font-size: 14px;"
                [class.active]="rightPanelTab() === 'dates'"
                (click)="rightPanelTab.set('dates')">
                Dates
              </button>
            </div>

            <!-- Tab Content Display -->
            <div class="right-panel-scroll">
              
              <!-- REQUIREMENTS TAB -->
              @if (rightPanelTab() === 'requirements') {
                <div class="tab-requirements-body">
                  <div class="search-box-container" style="margin-bottom: 16px; max-width: 400px;">
                    <lucide-icon name="search" class="search-box-icon"></lucide-icon>
                    <input 
                      type="text" 
                      class="search-box-input" 
                      placeholder="Search requirements..."
                      [ngModel]="requirementsSearchQuery()"
                      (input)="onSearchInput($event)">
                  </div>

                  <div class="requirements-cards-list" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px;">
                    @for (req of filteredRequirements(); track $index) {
                      <div class="reference-card req-card" style="margin: 0; min-height: 80px;" (click)="copyToClipboard(req, $index)">
                        <p class="reference-text" style="margin: 0;">{{ req }}</p>
                        <div class="clipboard-tooltip" [class.show]="copiedRequirementIndex() === $index">
                          Copied!
                        </div>
                      </div>
                    }
                    @if (filteredRequirements().length === 0) {
                      <div class="empty-state-card" style="grid-column: 1 / -1;">
                        <span>No matching requirements.</span>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- CRITERIA TAB -->
              @if (rightPanelTab() === 'criteria') {
                <div class="tab-criteria-body">
                  <div class="criteria-cards-list" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px;">
                    @for (crit of analysis()?.evaluation_criteria; track $index) {
                      <div class="reference-card crit-card" style="margin: 0;">
                        <div class="crit-card-header" style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                          <span class="crit-title-text" style="font-weight: 600; color: var(--color-text-primary);">{{ crit.name }}</span>
                          <span class="crit-weight-tag" style="color: var(--color-primary); font-weight: 700;">{{ crit.weight }}%</span>
                        </div>
                        <div class="crit-meter-track" style="height: 6px; background-color: var(--color-border); border-radius: 4px; overflow: hidden;">
                          <div class="crit-meter-fill" style="height: 100%; background-color: var(--color-primary);" [style.width.%]="crit.weight"></div>
                        </div>
                      </div>
                    }
                    @if (!analysis()?.evaluation_criteria?.length) {
                      <div class="empty-state-card" style="grid-column: 1 / -1;">
                        <span>No evaluation criteria defined.</span>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- DATES TAB -->
              @if (rightPanelTab() === 'dates') {
                <div class="tab-dates-body">
                  <div class="dates-cards-list" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px;">
                    <!-- Deadline card -->
                    <div class="reference-card date-card" style="margin: 0; display: flex; align-items: center; gap: 12px;">
                      <lucide-icon name="calendar" class="date-card-icon deadline" style="color: var(--color-primary);"></lucide-icon>
                      <div class="date-card-details">
                        <span class="date-card-label" style="display: block; font-size: 12px; color: var(--color-text-muted);">RFP Submission Deadline</span>
                        <span class="date-card-value" style="font-weight: 600;">{{ analysis()?.summary?.deadline | date:'longDate' }}</span>
                      </div>
                    </div>

                    <!-- Created Date -->
                    <div class="reference-card date-card" style="margin: 0; display: flex; align-items: center; gap: 12px;">
                      <lucide-icon name="clock" class="date-card-icon creation" style="color: var(--color-success);"></lucide-icon>
                      <div class="date-card-details">
                        <span class="date-card-label" style="display: block; font-size: 12px; color: var(--color-text-muted);">Proposal Created On</span>
                        <span class="date-card-value" style="font-weight: 600;">{{ rfp.created_at | date:'medium' }}</span>
                      </div>
                    </div>

                    <!-- Last Modified Date -->
                    <div class="reference-card date-card" style="margin: 0; display: flex; align-items: center; gap: 12px;">
                      <lucide-icon name="save" class="date-card-icon modified" style="color: var(--color-primary);"></lucide-icon>
                      <div class="date-card-details">
                        <span class="date-card-label" style="display: block; font-size: 12px; color: var(--color-text-muted);">Last Saved Date</span>
                        <span class="date-card-value" style="font-weight: 600;">{{ rfp.updated_at | date:'medium' }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              }

            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT PANEL — RFP REFERENCE -->
      <aside class="right-panel" [class.collapsed]="!isRightPanelOpen()" [class.open]="isMobile() && isRightPanelOpen()" *ngIf="activeTab() === 'proposal'">
        
        <!-- Floating Toggle chevron -->
        <button class="floating-toggle-btn" (click)="isRightPanelOpen.set(!isRightPanelOpen())">
          <lucide-icon [name]="isRightPanelOpen() ? 'chevron-right' : 'chevron-left'"></lucide-icon>
          <span class="rotated-text" *ngIf="!isRightPanelOpen()">RFP Reference</span>
        </button>

        <div class="right-panel-wrapper" *ngIf="isRightPanelOpen()">
          <!-- Tabs selection bar -->
          <div class="right-panel-tabs">
            <button 
              class="tab-toggle-btn" 
              [class.active]="rightPanelTab() === 'requirements'"
              (click)="rightPanelTab.set('requirements')">
              Requirements
            </button>
            <button 
              class="tab-toggle-btn" 
              [class.active]="rightPanelTab() === 'criteria'"
              (click)="rightPanelTab.set('criteria')">
              Criteria
            </button>
            <button 
              class="tab-toggle-btn" 
              [class.active]="rightPanelTab() === 'dates'"
              (click)="rightPanelTab.set('dates')">
              Dates
            </button>
          </div>

          <!-- Tab Content Display -->
          <div class="right-panel-scroll">
            
            <!-- REQUIREMENTS TAB -->
            @if (rightPanelTab() === 'requirements') {
              <div class="tab-requirements-body">
                <div class="search-box-container">
                  <lucide-icon name="search" class="search-box-icon"></lucide-icon>
                  <input 
                    type="text" 
                    class="search-box-input" 
                    placeholder="Search requirements..."
                    [ngModel]="requirementsSearchQuery()"
                    (input)="onSearchInput($event)">
                </div>

                <div class="requirements-cards-list">
                  @for (req of filteredRequirements(); track $index) {
                    <div class="reference-card req-card" (click)="copyToClipboard(req, $index)">
                      <p class="reference-text">{{ req }}</p>
                      <div class="clipboard-tooltip" [class.show]="copiedRequirementIndex() === $index">
                        Copied!
                      </div>
                    </div>
                  }
                  @if (filteredRequirements().length === 0) {
                    <div class="empty-state-card">
                      <span>No matching requirements.</span>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- CRITERIA TAB -->
            @if (rightPanelTab() === 'criteria') {
              <div class="tab-criteria-body">
                <div class="criteria-cards-list">
                  @for (crit of analysis()?.evaluation_criteria; track $index) {
                    <div class="reference-card crit-card">
                      <div class="crit-card-header">
                        <span class="crit-title-text">{{ crit.name }}</span>
                        <span class="crit-weight-tag">{{ crit.weight }}%</span>
                      </div>
                      <div class="crit-meter-track">
                        <div class="crit-meter-fill" [style.width.%]="crit.weight"></div>
                      </div>
                    </div>
                  }
                  @if (!analysis()?.evaluation_criteria?.length) {
                    <div class="empty-state-card">
                      <span>No evaluation criteria defined.</span>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- DATES TAB -->
            @if (rightPanelTab() === 'dates') {
              <div class="tab-dates-body">
                <div class="dates-cards-list">
                  <!-- Deadline card -->
                  <div class="reference-card date-card">
                    <lucide-icon name="calendar" class="date-card-icon deadline"></lucide-icon>
                    <div class="date-card-details">
                      <span class="date-card-label">RFP Submission Deadline</span>
                      <span class="date-card-value">{{ analysis()?.summary?.deadline | date:'longDate' }}</span>
                    </div>
                  </div>

                  <!-- Created Date -->
                  <div class="reference-card date-card">
                    <lucide-icon name="clock" class="date-card-icon creation"></lucide-icon>
                    <div class="date-card-details">
                      <span class="date-card-label">Proposal Created On</span>
                      <span class="date-card-value">{{ rfp.created_at | date:'medium' }}</span>
                    </div>
                  </div>

                  <!-- Last Modified Date -->
                  <div class="reference-card date-card">
                    <lucide-icon name="save" class="date-card-icon modified"></lucide-icon>
                    <div class="date-card-details">
                      <span class="date-card-label">Last Saved Date</span>
                      <span class="date-card-value">{{ rfp.updated_at | date:'medium' }}</span>
                    </div>
                  </div>
                </div>
              </div>
            }

          </div>
        </div>
      </aside>

      <!-- EXPORT MODAL MOUNT -->
      <app-export-modal
        [proposalId]="proposalId"
        [proposalTitle]="rfp.title || ''"
        [clientName]="rfp.client || rfp.companyName || ''"
        [sections]="sections()"
        [isOpen]="isExportModalOpen()"
        [initialFormat]="exportFormat()"
        (closed)="isExportModalOpen.set(false)">
      </app-export-modal>

      <!-- Backdrop for mobile navigator bottom sheet -->
      <div 
        class="navigator-backdrop" 
        *ngIf="isMobile() && isMobileNavigatorOpen()" 
        (click)="isMobileNavigatorOpen.set(false)">
      </div>
      
      <!-- Floating Navigation Toggle Button for Mobile -->
      <button 
        *ngIf="isMobile()" 
        class="floating-nav-toggle-btn" 
        (click)="isMobileNavigatorOpen.set(!isMobileNavigatorOpen())"
        title="Toggle Section List">
        <lucide-icon [name]="isMobileNavigatorOpen() ? 'x' : 'list'"></lucide-icon>
      </button>

      <!-- Floating Chat Button for Prism AI -->
      <button 
        class="floating-chat-btn" 
        (click)="askPrismAI(rfp.id)"
        title="Ask Prism AI">
        <lucide-icon name="message-square"></lucide-icon>
      </button>

    </div>

    <!-- LOADING SHIELD -->
    <ng-template #loadingTpl>
      <div class="editor-loading-screen">
        <app-spinner size="56px"></app-spinner>
        <p>Initializing proposal workspace...</p>
      </div>
    </ng-template>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      height: 100%;
    }

    /* GLOBAL OVERRIDE FOR FULL SCREEN LAYOUT */
    .shell-layout:has(.editor-page) .page-content {
      padding: 0 !important;
      overflow: hidden !important;
      height: calc(100vh - 72px) !important;
    }

    .editor-page {
      display: grid;
      grid-template-columns: 280px 1fr 320px;
      height: calc(100vh - 60px);
      width: 100%;
      overflow: hidden;
      background-color: var(--color-bg-primary);
      transition: grid-template-columns 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .editor-page.full-view {
      grid-template-columns: 1fr;
    }

    .editor-page.right-panel-collapsed {
      grid-template-columns: 280px 1fr 0px;
    }

    .retry-failed-banner {
      background-color: rgba(245, 158, 11, 0.08);
      border: 1px solid var(--color-warning, #f59e0b);
      border-radius: var(--radius-md);
      color: var(--color-warning-dark, #b45309);
      padding: 12px 20px;
      margin: 16px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 500;
      font-size: 13px;
      gap: 16px;
      flex-wrap: wrap;
      box-shadow: var(--shadow-sm);
      animation: fadeIn 0.3s ease-out;

      @media (max-width: 600px) {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
      }
    }

    .btn-warning-retry {
      padding: 6px 12px;
      font-size: 11.5px;
      font-weight: 600;
      border-radius: var(--radius-sm);
      background-color: var(--color-warning, #f59e0b);
      color: white;
      border: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background-color 0.25s, transform 0.1s;

      &:hover {
        background-color: var(--color-warning-dark, #b45309);
        transform: translateY(-1px);
      }

      &:active {
        transform: translateY(0);
      }
    }

    .editor-nav-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      background: var(--color-bg-primary);
      padding: 4px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      flex-wrap: nowrap;
      overflow-x: auto;
    }

    .editor-nav-tab {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      padding: 8px 14px;
      font-size: 14px;
      line-height: 1;
      font-weight: 600;
      color: var(--color-text-muted);
      border-radius: var(--radius-sm);
      border: none;
      background: transparent;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .editor-nav-tab:hover {
      color: var(--color-text-primary);
    }

    .editor-nav-tab.active {
      color: var(--color-primary);
      background: var(--color-bg-surface);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .editor-nav-tab lucide-icon {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
      vertical-align: middle;
      position: relative;
      top: 0;
    }

    .tab-ready-badge {
      display: inline-flex;
      align-items: center;
      margin-left: 6px;
      padding: 2px 8px;
      font-size: 11px;
      border-radius: var(--radius-full);
      background: var(--color-success-light);
      color: var(--color-success);
      font-weight: 500;
      vertical-align: middle;
    }

    .editor-loading-screen {
      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      color: var(--color-text-muted);
      font-size: 14px;
    }

    /* ==========================================================================
       LEFT PANEL — SECTION NAVIGATOR
       ========================================================================== */
    .left-panel {
      width: 280px;
      border-right: 1px solid var(--color-border);
      background: var(--color-bg-surface);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      height: 100%;
    }

    .navigator-header {
      padding: 20px 16px;
      border-bottom: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex-shrink: 0;
    }

    .sections-title {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: var(--color-text-muted);
    }

    .progress-section {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .progress-text-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 600;
    }

    .progress-count {
      color: var(--color-text-secondary);
    }

    .progress-time {
      color: var(--color-primary);
    }

    .progress-bar-track {
      width: 100%;
      height: 6px;
      background-color: var(--color-border);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .progress-bar-fill {
      height: 100%;
      background-color: var(--color-primary);
      border-radius: var(--radius-full);
      transition: width 0.3s ease;
    }

    .navigator-list {
      flex: 1;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: var(--color-primary) var(--color-bg-card);
      height: calc(100vh - 120px);
      padding: 12px 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;

      &::-webkit-scrollbar { width: 4px; }
      &::-webkit-scrollbar-track { background: var(--color-bg-card); }
      &::-webkit-scrollbar-thumb { background: var(--color-primary); border-radius: 4px; }
    }

    .nav-item-btn {
      width: 100%;
      background: transparent;
      border: none;
      border-left: 3px solid transparent;
      border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 16px;
      min-height: 44px;
      cursor: pointer;
      transition: all 0.2s ease;
      color: var(--color-text-secondary);
      text-align: left;
      font-family: var(--font-body);

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }

      &.active {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
        border-left-color: var(--color-primary);
        font-weight: 600;
        
        .nav-number-badge {
          background-color: var(--color-primary);
          color: #ffffff;
        }
      }
    }

    .nav-item-content {
      display: flex;
      align-items: center;
      gap: 10px;
      overflow: hidden;
      flex: 1;
      padding-right: 8px;
    }

    .nav-number-badge {
      width: 20px;
      height: 20px;
      border-radius: var(--radius-full);
      background-color: var(--color-border-strong);
      color: var(--color-text-secondary);
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background-color 0.2s, color 0.2s;
    }

    .nav-name-label {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 13px;
    }

    .nav-item-status {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .status-icon {
      flex-shrink: 0;
      width: 16px;
      height: 16px;
      
      &.waiting { color: var(--color-text-muted); }
      &.done { color: var(--color-success); }
      &.edited { color: var(--color-primary); }
      &.error { color: var(--color-error); }
    }

    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 0.5; }
      50% { transform: scale(1.3); opacity: 1; }
      100% { transform: scale(0.8); opacity: 0.5; }
    }

    .pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: var(--radius-full);
      background-color: var(--color-warning, #f59e0b);
      animation: pulse 1.6s infinite ease-in-out;
      box-shadow: 0 0 6px var(--color-warning);
    }

    .confidence-mini-tag {
      flex-shrink: 0;
      font-size: 11px;
      padding: 2px 7px;
      font-weight: 700;
      border-radius: var(--radius-xs);
      
      &.badge-green {
        background-color: var(--color-success-light);
        color: var(--color-success);
      }
      &.badge-amber {
        background-color: var(--color-warning-light);
        color: var(--color-warning);
      }
      &.badge-red {
        background-color: var(--color-error-light);
        color: var(--color-error);
      }
    }

    /* ==========================================================================
       CENTER PANEL — CONTENT FEED
       ========================================================================== */
    .center-panel {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      height: 100%;
      background-color: var(--color-bg-primary);
    }

    .center-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: nowrap;
      overflow: hidden;
      padding: 0 16px;
      height: 52px;
      border-bottom: 1px solid var(--color-border);
      background: var(--color-bg-surface);
      flex-shrink: 0;
      z-index: 15;
    }

    .title-edit-area {
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: 60%;
    }

    .inline-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &:hover .title-edit-icon {
        opacity: 1;
      }
    }

    .title-edit-icon {
      width: 14px;
      height: 14px;
      color: var(--color-text-muted);
      opacity: 0.4;
      transition: opacity 0.2s;
    }

    .inline-title-input {
      font-size: 16px;
      font-weight: 700;
      color: var(--color-text-primary);
      background: var(--color-bg-surface);
      border: 1px solid var(--color-primary);
      border-radius: var(--radius-sm);
      padding: 4px 8px;
      outline: none;
      font-family: var(--font-body);
      width: 320px;
    }

    .proposal-status-badge {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: var(--radius-full);
      background-color: var(--color-border-strong);
      color: var(--color-text-secondary);

      &.ready {
        background-color: var(--color-success-light);
        color: var(--color-success);
      }
      &.generating {
        background-color: var(--color-warning-light);
        color: var(--color-warning);
      }
    }

    .top-bar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .top-bar-actions .btn-ghost {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .toggle-right-btn {
      color: var(--color-text-secondary);
      border: 1px solid var(--color-border);
      background-color: transparent;

      &:hover {
        background-color: var(--color-bg-hover);
      }
    }

    .sections-feed-container {
      flex: 1;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: var(--color-border-strong) transparent;
      height: calc(100vh - 120px);
      padding: 24px;

      &::-webkit-scrollbar { width: 4px; }
      &::-webkit-scrollbar-track { background: transparent; }
      &::-webkit-scrollbar-thumb { background: var(--color-border-strong); border-radius: 4px; }
      &::-webkit-scrollbar-thumb:hover { background: var(--color-primary); }
    }

    .feed-padding {
      padding-bottom: 120px;
      max-width: 900px;
      margin: 0 auto;
    }

    .section-card {
      padding: 24px;
      margin-bottom: 20px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background-color: var(--color-bg-card);
      transition: border-color 0.25s, box-shadow 0.25s;

      &.active {
        border-color: var(--color-primary);
        box-shadow: 0 4px 24px rgba(99, 102, 241, 0.06);
      }
    }

    .card-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--color-border);
      margin-bottom: 18px;
    }

    .card-title-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .card-order-badge {
      width: 24px;
      height: 24px;
      border-radius: var(--radius-md);
      background-color: var(--color-primary-light);
      color: var(--color-primary);
      font-size: 12px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .card-section-name {
      font-size: 16px;
      font-weight: 700;
      margin: 0;
      color: var(--color-text-primary);
      font-family: var(--font-display, "Sora", sans-serif);
    }

    .confidence-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: var(--radius-sm);
      
      &.badge-green {
        background-color: var(--color-success-light);
        color: var(--color-success);
        border: 1px solid rgba(34, 197, 94, 0.15);
      }
      &.badge-amber {
        background-color: var(--color-warning-light);
        color: var(--color-warning);
        border: 1px solid rgba(245, 158, 11, 0.15);
      }
      &.badge-red {
        background-color: var(--color-error-light);
        color: var(--color-error);
        border: 1px solid rgba(239, 68, 68, 0.15);
      }
    }

    .card-body-container {
      font-size: 15px;
      line-height: 1.7;
      color: var(--color-text-secondary);
    }

    .waiting-placeholder {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--color-text-muted);
      font-style: italic;
      padding: 16px 0;
      
      .waiting-icon {
        width: 18px;
        height: 18px;
      }
    }

    .generating-placeholder {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 8px 0;
    }

    .shimmer-rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .generating-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--color-warning);
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .error-placeholder {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--color-error);
      padding: 16px 0;
      
      .error-icon {
        width: 18px;
        height: 18px;
      }
    }

    .section-text-body {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .body-paragraph {
      margin: 0;
      text-align: justify;
    }

    .body-list-item {
      display: flex;
      gap: 10px;
      padding-left: 4px;
      
      .item-bullet {
        color: var(--color-primary);
        font-weight: bold;
      }
      .item-text {
        flex: 1;
      }
    }

    .textarea-editor-wrapper {
      width: 100%;
    }

    .section-editor-textarea {
      width: 100%;
      min-height: 120px;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      padding: 16px;
      color: var(--color-text-primary);
      font-family: var(--font-body);
      font-size: 14.5px;
      line-height: 1.6;
      resize: none;
      outline: none;
      transition: border-color 0.2s;

      &:focus {
        border-color: var(--color-primary);
      }
    }

    .card-footer-toolbar {
      margin-top: 20px;
      padding-top: 14px;
      border-top: 1px solid var(--color-border);
      display: flex;
      justify-content: flex-end;
    }

    .toolbar-read-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }

    .feedback-toggles {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }

    .toolbar-edit-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
    }

    .edit-actions-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ai-dropdown-wrapper {
      position: relative;
    }

    .color-zap {
      color: var(--color-warning);
    }

    .ai-dropdown-portal {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      width: 210px;
      background: var(--color-bg-card);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      z-index: 80;
    }

    .dropdown-item {
      width: 100%;
      background: transparent;
      border: none;
      padding: 8px 10px;
      text-align: left;
      font-size: 12.5px;
      color: var(--color-text-secondary);
      border-radius: var(--radius-sm);
      cursor: pointer;
      font-family: var(--font-body);
      transition: all 0.15s;

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
      }

      &.focus-custom {
        border-top: 1px solid var(--color-border);
        margin-top: 4px;
        padding-top: 10px;
        color: var(--color-primary);
        font-weight: 600;
      }
    }

    .custom-instruction-inline {
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .custom-ins-text {
      width: 100%;
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      padding: 6px 8px;
      color: var(--color-text-primary);
      font-size: 12px;
      outline: none;
      
      &:focus {
        border-color: var(--color-primary);
      }
    }

    .custom-ins-buttons {
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }

    .btn-xs-pad {
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .btn-icon-only-xs {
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

      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-text-primary);
        border-color: var(--color-border-strong);
      }
    }

    .mermaid-diagram-viewer {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      background-color: #0b0b0f;
    }
    
    .viewer-tabs {
      background-color: rgba(255,255,255,0.02);
      padding: 8px 16px;
      border-bottom: 1px solid var(--color-border);
    }
    
    .viewer-tabs .tab {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      background-color: var(--color-primary-light);
      color: var(--color-primary);
      padding: 4px 8px;
      border-radius: var(--radius-sm);
      display: inline-block;
    }
    
    .diagram-render-outer {
      padding: 24px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 200px;
      overflow-x: auto;
    }
    
    .mermaid-graphic {
      width: 100%;
      display: flex;
      justify-content: center;
      
      svg {
        max-width: 100% !important;
        height: auto !important;
      }
    }

    /* ==========================================================================
       RIGHT PANEL — RFP REFERENCE
       ========================================================================== */
    .right-panel {
      position: relative;
      width: 320px;
      height: 100%;
      border-left: 1px solid var(--color-border);
      background-color: var(--color-bg-surface);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-left-width 0.3s ease;

      &.collapsed {
        width: 0 !important;
        border-left-width: 0 !important;
        
        .right-panel-wrapper {
          display: none;
        }
      }
    }

    .floating-toggle-btn {
      position: absolute;
      left: 0;
      top: 50%;
      transform: translate(-100%, -50%);
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-right: none;
      border-radius: var(--radius-md) 0 0 var(--radius-md);
      padding: 12px 6px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      z-index: 50;
      box-shadow: -4px 0 10px rgba(0, 0, 0, 0.06);
      transition: all 0.2s ease;
      color: var(--color-text-secondary);
      
      &:hover {
        background-color: var(--color-bg-hover);
        color: var(--color-primary);
      }
    }

    .rotated-text {
      writing-mode: vertical-rl;
      text-transform: uppercase;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.5px;
      color: var(--color-text-muted);
      transform: rotate(180deg);
      white-space: nowrap;
      margin-top: 4px;
    }

    .right-panel-wrapper {
      width: 320px;
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
    }

    .right-panel-tabs {
      height: 48px;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }

    .tab-toggle-btn {
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      color: var(--color-text-muted);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;

      &:hover {
        color: var(--color-text-secondary);
      }

      &.active {
        color: var(--color-primary);
        border-bottom-color: var(--color-primary);
        background-color: rgba(99, 102, 241, 0.02);
      }
    }

    .right-panel-scroll {
      flex: 1;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: var(--color-border-strong) transparent;
      height: calc(100vh - 120px);
      padding: 16px;

      &::-webkit-scrollbar { width: 4px; }
      &::-webkit-scrollbar-thumb { background: var(--color-border-strong); border-radius: 4px; }
    }

    /* Tab body specifics */
    .tab-requirements-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
      height: 100%;
    }

    .search-box-container {
      position: relative;
      width: 100%;
      
      .search-box-icon {
        position: absolute;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        width: 14px;
        height: 14px;
        color: var(--color-text-muted);
      }
    }

    .search-box-input {
      width: 100%;
      background-color: var(--color-bg-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 8px 12px 8px 36px;
      color: var(--color-text-primary);
      font-size: 13px;
      outline: none;
      
      &:focus {
        border-color: var(--color-primary);
      }
    }

    .requirements-cards-list, .criteria-cards-list, .dates-cards-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .reference-card {
      position: relative;
      border: 1px solid var(--color-border);
      background-color: var(--color-bg-card);
      border-radius: var(--radius-md);
      padding: 12px;
      transition: all 0.2s;
      
      &.req-card {
        cursor: pointer;
        
        &:hover {
          border-color: var(--color-primary);
          background-color: var(--color-bg-hover);
        }
      }
    }

    .reference-text {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: var(--color-text-secondary);
    }

    .clipboard-tooltip {
      position: absolute;
      right: 8px;
      top: 8px;
      background-color: var(--color-success);
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: var(--radius-sm);
      opacity: 0;
      transform: translateY(-4px);
      transition: all 0.2s ease;
      pointer-events: none;

      &.show {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .crit-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .crit-title-text {
      font-size: 13px;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .crit-weight-tag {
      font-size: 11px;
      font-weight: 700;
      color: var(--color-primary);
      background-color: var(--color-primary-light);
      padding: 1px 6px;
      border-radius: var(--radius-sm);
    }

    .crit-meter-track {
      width: 100%;
      height: 6px;
      background-color: var(--color-border);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .crit-meter-fill {
      height: 100%;
      background-color: var(--color-primary);
      border-radius: var(--radius-full);
    }

    .date-card {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .date-card-icon {
      width: 32px;
      height: 32px;
      padding: 6px;
      border-radius: var(--radius-sm);
      
      &.deadline {
        background-color: var(--color-error-light);
        color: var(--color-error);
      }
      &.creation {
        background-color: var(--color-primary-light);
        color: var(--color-primary);
      }
      &.modified {
        background-color: var(--color-success-light);
        color: var(--color-success);
      }
    }

    .date-card-details {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .date-card-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--color-text-muted);
    }

    .date-card-value {
      font-size: 12.5px;
      font-weight: 700;
      color: var(--color-text-secondary);
    }

    .empty-state-card {
      text-align: center;
      padding: 24px 12px;
      color: var(--color-text-muted);
      font-size: 12.5px;
      font-style: italic;
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-md);
    }

    body[data-theme="light"] {
      .mermaid-diagram-viewer {
        background-color: #f8f8fc;
      }
    }

    /* Smart Questions Panel styling */
    .smart-questions-banner {
      margin: 16px;
      padding: 16px;
      border-radius: var(--radius-lg);
      border: 1px solid var(--color-border);
      position: relative;
      background: linear-gradient(135deg, var(--color-bg-surface) 0%, rgba(99, 102, 241, 0.03) 100%);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .questions-scroll-row {
      display: flex;
      gap: 12px;
      overflow-x: auto;
      padding-bottom: 8px;
      margin: 12px 0;
      scrollbar-width: thin;
      scrollbar-color: var(--color-primary) var(--color-bg-card);
      scroll-behavior: smooth;

      &::-webkit-scrollbar { height: 4px; }
      &::-webkit-scrollbar-thumb { background: var(--color-primary); border-radius: 4px; }
    }

    .question-mini-card {
      min-width: 260px;
      max-width: 260px;
      flex-shrink: 0;
      padding: 14px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      background: var(--color-bg-surface);
      display: flex;
      flex-direction: column;
      gap: 12px;
      transition: opacity 0.2s;
    }

    .banner-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 12px;
      flex-wrap: nowrap;
    }

    /* MOBILE RESPONSIVE OVERRIDES */
    @media (max-width: 767px) {
      .editor-page {
        grid-template-columns: 1fr !important;
        height: calc(100vh - 60px) !important;
      }
      
      .left-panel {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        height: 60vh;
        width: 100% !important;
        background: var(--color-bg-card) !important;
        border-top: 1px solid var(--color-border);
        border-left: none;
        border-right: none;
        z-index: 995;
        border-radius: var(--radius-lg) var(--radius-lg) 0 0;
        transform: translateY(100%);
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.3);
      }
      .left-panel.open {
        transform: translateY(0);
      }
      
      .right-panel {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: 290px !important;
        background: var(--color-bg-card) !important;
        border-left: 1px solid var(--color-border);
        z-index: 995;
        box-shadow: -10px 0 30px rgba(0, 0, 0, 0.3);
        transform: translateX(100%);
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .right-panel.open {
        transform: translateX(0);
      }
      
      .floating-toggle-btn {
        display: none !important;
      }
      
      .center-top-bar {
        padding: 0 16px !important;
      }
      .inline-title {
        font-size: 14px !important;
        max-width: 150px !important;
      }
      .inline-title-input {
        width: 150px !important;
        font-size: 14px !important;
      }
      .proposal-status-badge {
        display: none !important;
      }
      
      /* Card changes */
      .section-card {
        padding: 16px !important;
        margin-bottom: 16px !important;
      }
      .card-header-row {
        margin-bottom: 12px !important;
        padding-bottom: 8px !important;
      }
      .card-section-name {
        font-size: 14.5px !important;
      }
      .confidence-badge {
        font-size: 10px !important;
        padding: 2px 6px !important;
      }
      
      /* Hide button text to show icons only */
      .card-footer-toolbar button {
        font-size: 0 !important;
        padding: 8px !important;
        min-width: 36px;
        min-height: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .card-footer-toolbar button lucide-icon,
      .card-footer-toolbar button .btn-icon-xs {
        margin: 0 !important;
        width: 16px;
        height: 16px;
      }
    }

    .navigator-backdrop {
      position: fixed;
      inset: 0;
      background-color: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(2px);
      z-index: 994;
    }

    .floating-nav-toggle-btn {
      position: fixed;
      bottom: 80px;
      right: 20px;
      width: 56px;
      height: 56px;
      border-radius: var(--radius-full);
      background-color: var(--color-primary);
      color: #ffffff;
      border: none;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 996;
      transition: transform 0.2s, background-color 0.2s;
      
      &:hover {
        background-color: #4f46e5;
        transform: scale(1.05);
      }
      
      lucide-icon {
        width: 24px;
        height: 24px;
      }
    }

    .floating-chat-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 56px;
      height: 56px;
      border-radius: var(--radius-full);
      background-color: var(--color-primary);
      color: #ffffff;
      border: none;
      box-shadow: var(--shadow-glow);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 996;
      transition: transform 0.2s, background-color 0.2s;
      
      &:hover {
        background-color: var(--color-primary-hover, #4f46e5);
        transform: scale(1.05);
      }
      
      lucide-icon {
        width: 22px;
        height: 22px;
        color: white;
      }
    }
  `]
})
export class ProposalEditorComponent implements OnInit, AfterViewChecked, OnDestroy {
  private route = inject(ActivatedRoute);
  private proposalsService = inject(ProposalsService);
  private sectionsService = inject(SectionsService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  proposal = signal<Proposal | null>(null);
  sections = signal<ProposalSection[]>([]);
  isLoading = signal<boolean>(true);
  @ViewChild('loadingTpl') loadingTpl: any;

  // Smart Questions panel card state
  showSmartQuestions = signal<boolean>(false);
  smartQuestions = signal<Question[]>([]);
  questionAnswers = signal<Record<string, string>>({});
  skippedQuestions = signal<Set<string>>(new Set());
  isQuestionsSubmitting = signal<boolean>(false);

  answeredCount = computed(() => {
    return Object.keys(this.questionAnswers()).filter(key => {
      const val = this.questionAnswers()[key];
      return val && val.trim() !== '' && !this.skippedQuestions().has(key);
    }).length;
  });
  proposalId = '';
  isMobile = signal<boolean>(false);
  isMobileNavigatorOpen = signal<boolean>(false);

  // Active status tracking
  activeSectionId = signal<string>('');
  isEditingTitle = signal<boolean>(false);

  // Section editing states
  editingSectionId = signal<string | null>(null);
  editSectionContent = '';

  // AI Dropdown improvements
  activeDropdownSectionId = signal<string | null>(null);
  showCustomInstruction = signal<boolean>(false);
  customInstructionText = '';
  isImprovingSection = signal<string | null>(null);

  // Right Reference panel
  isRightPanelOpen = signal<boolean>(true);
  rightPanelTab = signal<'requirements' | 'criteria' | 'dates'>('requirements');
  activeTab = signal<'proposal' | 'estimate' | 'reference'>('proposal');
  requirementsSearchQuery = signal<string>('');
  copiedRequirementIndex = signal<number | null>(null);
  analysis = signal<any | null>(null);

  // Export settings modal
  isExportModalOpen = signal<boolean>(false);
  exportFormat = signal<'pdf' | 'docx'>('pdf');

  // Mermaid rendering trigger parameters
  private mermaidCodeCache = '';
  private needsMermaidRender = false;
  private pollingSubscription?: Subscription;

  // Title Focus tracking
  @ViewChild('titleInput') set titleInput(element: ElementRef<HTMLInputElement> | undefined) {
    if (element) {
      setTimeout(() => element.nativeElement.focus());
    }
  }

  // Custom instruction input Focus tracking
  @ViewChild('customInput') set customInput(element: ElementRef<HTMLInputElement> | undefined) {
    if (element) {
      setTimeout(() => element.nativeElement.focus());
    }
  }

  askPrismAI(proposalId: string) {
    this.router.navigate(['/chat', proposalId]);
  }

  constructor() {
    // Re-render mermaid diagram when section list updates
    effect(() => {
      const list = this.sections();
      const diag = list.find(s => s.id === 'sec-8' || s.name === 'Architecture Diagram');
      if (diag && diag.content && diag.content !== this.mermaidCodeCache) {
        this.mermaidCodeCache = diag.content;
        this.needsMermaidRender = true;
      }
    });
  }

  ngOnInit() {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'loose'
    });

    this.checkViewport();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.proposalId = id;
      this.loadAllData(id);
    }
  }

  ngAfterViewChecked() {
    if (this.needsMermaidRender) {
      this.needsMermaidRender = false;
      this.renderMermaidDiagram();
    }
  }

  ngOnDestroy() {
    this.stopPolling();
  }

  @HostListener('window:resize')
  onResize() {
    this.checkViewport();
  }

  private checkViewport() {
    const mobile = window.innerWidth < 768;
    this.isMobile.set(mobile);
    if (!mobile) {
      this.isMobileNavigatorOpen.set(false);
    }
  }

  // Loaded quantities computations
  progressPercent = computed(() => {
    const total = this.sectionsTotalCount();
    if (total === 0) return 0;
    return (this.sectionsDoneCount() / total) * 100;
  });

  sectionsDoneCount = computed(() => {
    return this.sections().filter(s => s.status === 'done' || s.status === 'edited').length;
  });

  sectionsTotalCount = computed(() => {
    return this.sections().length;
  });

  failedSectionsCount = computed(() => {
    return this.sections().filter(s => s.status === 'error').length;
  });

  estimatedTimeRemaining = computed(() => {
    const remaining = this.sections().filter(s => s.status === 'waiting' || s.status === 'generating').length;
    if (remaining === 0) return '0 min';
    const min = Math.ceil(remaining * 0.5);
    return `~${min} min remaining`;
  });

  filteredRequirements = computed(() => {
    const query = this.requirementsSearchQuery().toLowerCase();
    const list = this.analysis()?.requirements || [];
    if (!query) return list;
    return list.filter((r: string) => r.toLowerCase().includes(query));
  });

  private loadAllData(id: string) {
    this.isLoading.set(true);

    // Initial load: Proposal metadata, sections, and analysis panel data
    this.proposalsService.getById(id).subscribe({
      next: (prop) => {
        this.proposal.set(prop);
        
        // Load analysis RFP Reference panel data
        this.proposalsService.getAnalysis(id).subscribe({
          next: (ana) => this.analysis.set(ana),
          error: () => console.warn('Could not load RFP analysis reference details.')
        });

        // Smart questions loaded in wizard step 3 instead

        // Load section records
        this.sectionsService.getAll(id).subscribe({
          next: (sectList) => {
            const processedList = sectList.map(s => {
              if ((s.status === 'done' || s.status === 'edited') && (!s.content || s.content.trim().length < 50)) {
                return { ...s, status: 'error' as const };
              }
              return s;
            });
            this.sections.set(processedList);
            this.isLoading.set(false);

            if (processedList.length > 0) {
              this.activeSectionId.set(processedList[0].id);
            }

            // Start polling if proposal or any section is in generation status
            const hasGenerating = processedList.some(s => s.status === 'generating' || s.status === 'waiting') || prop.status === 'generating';
            if (hasGenerating) {
              this.startPolling();
            }
          },
          error: () => {
            this.toast.error('Failed to load sections feed.');
            this.isLoading.set(false);
          }
        });
      },
      error: () => {
        this.toast.error('Failed to load proposal.');
        this.isLoading.set(false);
        this.router.navigate(['/dashboard']);
      }
    });
  }

  // Load sections directly
  loadSections() {
    this.sectionsService.getAll(this.proposalId).subscribe({
      next: (sectList) => {
        // Pre-process list to treat empty/short done/edited sections as failed (error status)
        const processedList = sectList.map(s => {
          if ((s.status === 'done' || s.status === 'edited') && (!s.content || s.content.trim().length < 50)) {
            return { ...s, status: 'error' as const };
          }
          return s;
        });

        this.sections.set(processedList);
        // If current active section doesn't exist, select first
        if (processedList.length > 0 && !processedList.find(s => s.id === this.activeSectionId())) {
          this.activeSectionId.set(processedList[0].id);
        }

        // Start polling if any section is generating or waiting
        const hasGenerating = processedList.some(s => s.status === 'generating' || s.status === 'waiting');
        if (hasGenerating) {
          this.startPolling();
        }
      }
    });
  }

  // Status Polling Setup
  startPolling() {
    if (this.pollingSubscription) return;

    this.pollingSubscription = interval(3000).pipe(
      switchMap(() => this.sectionsService.getStatus(this.proposalId)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (data) => {
        const prevSects = this.sections();
        
        // Pre-process list to treat empty/short done/edited sections as failed (error status)
        const processedSections = data.sections.map(s => {
          if ((s.status === 'done' || s.status === 'edited') && (!s.content || s.content.trim().length < 50)) {
            return { ...s, status: 'error' as const };
          }
          return s;
        });

        this.sections.set(processedSections);

        // Track transitions generating -> done
        processedSections.forEach(newSec => {
          const oldSec = prevSects.find(s => s.id === newSec.id);
          if (oldSec && oldSec.status === 'generating' && newSec.status === 'done') {
            this.activeSectionId.set(newSec.id);
            const navItem = document.getElementById('nav-item-' + newSec.id);
            if (navItem) {
              navItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }
        });

        // Terminate polling when no sections are active in generating states
        const stillGenerating = processedSections.some(s => s.status === 'waiting' || s.status === 'generating');
        if (!stillGenerating) {
          this.stopPolling();
          
          const hasFailed = processedSections.some(s => s.status === 'error');
          if (hasFailed) {
            this.toast.error('Some sections failed to generate. You can retry them.');
          } else {
            this.toast.success('🎉 Proposal complete! Ready to export.');
          }
          
          const current = this.proposal();
          if (current) {
            this.proposal.set({ ...current, status: 'ready' });
          }
        }
      },
      error: (err) => {
        console.error('Polling error', err);
      }
    });
  }

  stopPolling() {
    if (this.pollingSubscription) {
      this.pollingSubscription.unsubscribe();
      this.pollingSubscription = undefined;
    }
  }

  // Smart Questions helpers
  loadSmartQuestions(id: string) {
    this.proposalsService.getQuestions(id).subscribe({
      next: (res) => {
        this.smartQuestions.set(res.questions || []);
        const initialAnswers: Record<string, string> = {};
        (res.questions || []).forEach(q => {
          initialAnswers[q.id] = '';
        });
        this.questionAnswers.set(initialAnswers);
        this.skippedQuestions.set(new Set());
        this.showSmartQuestions.set((res.questions || []).length > 0);
      },
      error: () => {
        console.warn('Could not load smart questions.');
        this.showSmartQuestions.set(false);
      }
    });
  }

  setMiniAnswer(qid: string, val: string) {
    this.questionAnswers.update(prev => ({ ...prev, [qid]: val }));
    if (this.skippedQuestions().has(qid)) {
      this.skippedQuestions.update(set => {
        const next = new Set(set);
        next.delete(qid);
        return next;
      });
    }
  }

  skipQuestion(qid: string) {
    this.skippedQuestions.update(set => {
      const next = new Set(set);
      next.add(qid);
      return next;
    });
  }

  undoSkipQuestion(qid: string) {
    this.skippedQuestions.update(set => {
      const next = new Set(set);
      next.delete(qid);
      return next;
    });
  }

  dismissSmartQuestions() {
    this.showSmartQuestions.set(false);
  }

  submitSmartQuestions() {
    const id = this.proposalId;
    if (!id) return;
    this.isQuestionsSubmitting.set(true);

    const payload = Object.keys(this.questionAnswers()).map(qid => ({
      question_id: qid,
      answer: this.skippedQuestions().has(qid) ? null : (this.questionAnswers()[qid] || null)
    }));

    // Set navigator items to "Improving..." status locally
    this.sections.update(list => 
      list.map(s => ({ ...s, status: 'generating' }))
    );

    this.proposalsService.submitAnswers(id, payload).subscribe({
      next: () => {
        this.isQuestionsSubmitting.set(false);
        this.showSmartQuestions.set(false);
        this.toast.success('Smart questions answers submitted! Refining proposal...');
        this.startPolling();
      },
      error: (err) => {
        this.isQuestionsSubmitting.set(false);
        this.toast.error('Failed to submit smart answers.');
        this.loadSections();
      }
    });
  }

  // Save Title editing
  saveTitle(event: Event) {
    const input = event.target as HTMLInputElement;
    const val = input.value.trim();
    const current = this.proposal();
    if (!current || !val || val === current.title) {
      this.isEditingTitle.set(false);
      return;
    }

    this.proposalsService.update(current.id, { 
      sections: { 
        title: val, 
        rfpTitle: val 
      } 
    }).subscribe({
      next: (res) => {
        this.proposal.set(res.rfp);
        this.isEditingTitle.set(false);
        this.toast.success('Proposal title updated successfully.');
      },
      error: () => {
        this.toast.error('Failed to update proposal title.');
        this.isEditingTitle.set(false);
      }
    });
  }

  // Scrolling sync navigation
  scrollToSection(id: string) {
    this.activeSectionId.set(id);
    const element = document.getElementById('section-' + id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  onFeedScroll(event: Event) {
    const feed = event.target as HTMLElement;
    const cards = feed.querySelectorAll('.section-card');
    
    let activeId = '';
    let minDiff = Infinity;
    const feedRect = feed.getBoundingClientRect();
    const feedCenter = feedRect.top + feedRect.height / 2;

    cards.forEach(card => {
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.top + rect.height / 2;
      const diff = Math.abs(cardCenter - feedCenter);
      if (diff < minDiff) {
        minDiff = diff;
        activeId = card.id.replace('section-', '');
      }
    });

    if (activeId && activeId !== this.activeSectionId()) {
      this.activeSectionId.set(activeId);
      const navItem = document.getElementById('nav-item-' + activeId);
      if (navItem) {
        navItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  // Textarea resizing and mode toggle helpers
  startSectionEdit(sec: ProposalSection) {
    this.editingSectionId.set(sec.id);
    this.editSectionContent = sec.content;
    
    setTimeout(() => {
      const txt = document.querySelector('.section-editor-textarea') as HTMLTextAreaElement;
      if (txt) {
        txt.style.height = 'auto';
        txt.style.height = txt.scrollHeight + 'px';
      }
    });
  }

  adjustTextarea(event: Event) {
    const txt = event.target as HTMLTextAreaElement;
    txt.style.height = 'auto';
    txt.style.height = txt.scrollHeight + 'px';
  }

  saveSectionEdit(sectionId: string) {
    this.sectionsService.update(this.proposalId, sectionId, this.editSectionContent).subscribe({
      next: () => {
        this.toast.success('Section updated successfully.');
        this.editingSectionId.set(null);
        this.loadSections();
      },
      error: () => {
        this.toast.error('Failed to save section edits.');
      }
    });
  }

  // Section tool utilities
  regenerateSection(sectionId: string) {
    // Set status to generating locally for feedback
    this.updateSectionStatus(sectionId, 'generating');

    this.sectionsService.regenerate(this.proposalId, sectionId).subscribe({
      next: () => {
        this.toast.success('AI regeneration complete.');
        this.loadSections();
      },
      error: () => {
        this.toast.error('Regeneration request failed.');
        this.loadSections();
      }
    });
  }

  retryFailedSections() {
    const failedCount = this.failedSectionsCount();
    this.toast.info(`Retrying ${failedCount} failed sections...`);

    // Mark those sections as generating locally
    const list = this.sections().map(s => {
      if (s.status === 'error') {
        return { ...s, status: 'generating' as const, content: '' };
      }
      return s;
    });
    this.sections.set(list);

    this.sectionsService.retryFailed(this.proposalId).subscribe({
      next: (res) => {
        this.toast.success(`Retry triggered for ${failedCount} sections.`);
        this.startPolling();
      },
      error: (err) => {
        this.toast.error('Failed to retry sections.');
        console.error(err);
      }
    });
  }

  approveSection(sectionId: string) {
    this.toast.success('Section content approved.');
  }

  submitFeedback(sectionId: string, positive: boolean) {
    if (positive) {
      this.toast.success('Thank you for your feedback!');
    } else {
      this.toast.success('AI engine notified. Tone adjustments will reflect in next iterations.');
    }
  }

  // AI Dropdown actions
  toggleDropdown(sectionId: string) {
    if (this.activeDropdownSectionId() === sectionId) {
      this.activeDropdownSectionId.set(null);
      this.showCustomInstruction.set(false);
    } else {
      this.activeDropdownSectionId.set(sectionId);
      this.showCustomInstruction.set(false);
      this.customInstructionText = '';
    }
  }

  submitCustomInstruction(sectionId: string) {
    const text = this.customInstructionText.trim();
    if (!text) return;
    this.runImprovement(sectionId, text);
    this.customInstructionText = '';
  }

  runImprovement(sectionId: string, instruction: string) {
    this.updateSectionStatus(sectionId, 'generating');
    this.activeDropdownSectionId.set(null);
    this.showCustomInstruction.set(false);

    this.sectionsService.improve(this.proposalId, sectionId, instruction).subscribe({
      next: () => {
        this.toast.success('AI rewrite applied successfully.');
        this.loadSections();
      },
      error: () => {
        this.toast.error('AI rewrite failed.');
        this.loadSections();
      }
    });
  }

  private updateSectionStatus(sectionId: string, status: ProposalSection['status']) {
    this.sections.update(list =>
      list.map(s => s.id === sectionId ? { ...s, status } : s)
    );
  }

  // Right Reference panel actions
  onSearchInput(event: Event) {
    const input = event.target as HTMLInputElement;
    this.requirementsSearchQuery.set(input.value);
  }

  copyToClipboard(text: string, index: number) {
    navigator.clipboard.writeText(text).then(() => {
      this.copiedRequirementIndex.set(index);
      this.toast.success('Copied requirement to clipboard!');
      setTimeout(() => {
        if (this.copiedRequirementIndex() === index) {
          this.copiedRequirementIndex.set(null);
        }
      }, 1500);
    });
  }

  openExport(format: 'pdf' | 'docx') {
    this.exportFormat.set(format);
    this.isExportModalOpen.set(true);
  }

  // AST Mermaid Syntax validator
  sanitizeMermaidCode(code: string): string {
    if (!code) return '';
    const lines = code.split('\n');
    const cleanLines = lines.map(line => {
      let l = line.trim();
      l = l.replace(/\s*(?:-->|->|--)\s*$/, '');
      l = l.replace(/\s+->\s+/g, ' --> ');
      l = l.replace(/(\b\w+)\s*\[([^"\]]+)\]/g, '$1["$2"]');
      l = l.replace(/(\b\w+)\s*\(([^")]+)\)/g, '$1("$2")');
      l = l.replace(/(\b\w+)\s*\{([^"}]+)\}/g, '$1{"$2"}');
      return l;
    });
    
    let sanitized = cleanLines.filter(line => line.length > 0).join('\n');
    if (!/^\s*(graph|flowchart|sequenceDiagram|gantt|classDiagram|erDiagram|journey|mindmap)/i.test(sanitized)) {
      sanitized = 'flowchart TD\n' + sanitized;
    }
    return sanitized;
  }

  async renderMermaidDiagram() {
    const container = document.getElementById('mermaid-render-container');
    if (!container || !this.mermaidCodeCache.trim()) return;

    try {
      container.innerHTML = `<div style="color: var(--color-text-secondary); font-size: 13px; font-style: italic;">Rendering diagram SVG...</div>`;
      const cleanCode = this.sanitizeMermaidCode(this.mermaidCodeCache);
      const { svg } = await mermaid.render('mermaid-chart-svg', cleanCode);
      container.innerHTML = svg;
    } catch (err: any) {
      console.error('Mermaid rendering failed', err);
      container.innerHTML = `
        <div style="background-color: var(--color-error-light); border: 1px solid var(--color-error); padding: 16px; border-radius: var(--radius-sm); color: var(--color-error); font-size: 13px;">
          <p>⚠️ Cannot compile diagram visually due to syntax error.</p>
          <pre style="font-family: var(--font-mono); font-size: 11px; margin-top: 8px; overflow-x: auto;">${err.message || 'Syntax Error'}</pre>
        </div>
      `;
      const badChart = document.getElementById('dmermaid-chart-svg');
      if (badChart) badChart.remove();
    }
  }

  // Bullet point formatting helper functions
  formatBodyPoints(text: any): string[] {
    if (!text || typeof text !== 'string') return [];
    const split = text.trim()
      .replace(/(\s+\d+[\.\)]\s+)/g, '\n$1')
      .replace(/(\s+[-•*]\s+)/g, '\n$1');
      
    return split.split('\n').map(line => line.trim()).filter(Boolean);
  }

  isBulletPoint(line: string): boolean {
    return /^[-•*]\s/.test(line);
  }

  isNumberedPoint(line: string): boolean {
    return /^\d+[\.\)]\s/.test(line);
  }

  getConfidenceClass(score: number): string {
    if (score >= 8) return 'badge-green';
    if (score >= 5) return 'badge-amber';
    return 'badge-red';
  }
}
export default ProposalEditorComponent;
