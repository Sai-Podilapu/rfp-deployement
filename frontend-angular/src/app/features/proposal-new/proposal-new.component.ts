import { Component, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ProposalsService, Question } from '../../core/services/proposals.service';
import { CloudEstimatorService } from '../../core/services/cloud-estimator.service';
import { ToastService } from '../../core/services/toast.service';
import { Proposal, ProposalAnalysis } from '../../core/models/proposal.model';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import { Subscription, interval, forkJoin } from 'rxjs';
import { switchMap } from 'rxjs/operators';

@Component({
  selector: 'app-proposal-new',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, SpinnerComponent],
  template: `
    <div class="wizard-page animate-fade-in">
      
      <!-- STEP PROGRESS INDICATOR -->
      <div class="progress-indicator">
        <div class="progress-bar-track">
          <div class="progress-bar-fill" [style.width.%]="getProgressWidth()"></div>
        </div>
        
        <div class="progress-steps">
          <!-- Step 1 -->
          <div class="step-node" [class.completed]="currentStep() > 1" [class.active]="currentStep() === 1">
            <div class="step-circle">
              @if (currentStep() > 1) {
                <lucide-icon name="check" class="step-icon"></lucide-icon>
              } @else {
                <span>1</span>
              }
            </div>
            <span class="step-label">Upload</span>
          </div>
          
          <!-- Step 2 -->
          <div class="step-node" [class.completed]="currentStep() > 2" [class.active]="currentStep() === 2">
            <div class="step-circle">
              @if (currentStep() > 2) {
                <lucide-icon name="check" class="step-icon"></lucide-icon>
              } @else {
                <span>2</span>
              }
            </div>
            <span class="step-label">Analyze</span>
          </div>
          
          <!-- Step 3 -->
          <div class="step-node" [class.completed]="currentStep() > 3" [class.active]="currentStep() === 3">
            <div class="step-circle">
              @if (currentStep() > 3) {
                <lucide-icon name="check" class="step-icon"></lucide-icon>
              } @else {
                <span>3</span>
              }
            </div>
            <span class="step-label">Questions</span>
          </div>
          
          <!-- Step 4 -->
          <div class="step-node" [class.active]="currentStep() === 4">
            <div class="step-circle">
              <span>4</span>
            </div>
            <span class="step-label">Configure</span>
          </div>
        </div>
      </div>

      <!-- MAIN WIZARD CONTAINER -->
      <div class="wizard-card card">
        
        <!-- ==================== STEP 1: UPLOAD RFP ==================== -->
        @if (currentStep() === 1) {
          <div class="wizard-step-header">
            <h2 class="step-title">Upload Your RFP Document</h2>
            <p class="step-subtitle">We support PDF and DOCX files up to 50MB</p>
          </div>

          <div class="upload-zone-wrapper">
            <!-- UPLOAD ZONE -->
            @if (!selectedFile()) {
              <div class="upload-zone" 
                   [class.dragover]="dragOver()"
                   (dragover)="onDragOver($event)"
                   (dragleave)="onDragLeave($event)"
                   (drop)="onDrop($event)"
                   (click)="fileInput.click()"
                   id="rfp-upload-zone">
                <input type="file" #fileInput style="display:none" (change)="onFileSelected($event)" accept=".pdf,.docx">
                
                <div class="zone-content">
                  <lucide-icon name="upload-cloud" class="upload-icon"></lucide-icon>
                  <span class="upload-text">Drag & drop your RFP here</span>
                  <span class="or-text">or</span>
                  <button type="button" class="btn-ghost browse-btn">Browse Files</button>
                  <span class="limit-text">Supports PDF, DOCX &middot; Max 50MB</span>
                </div>
              </div>
            } @else {
              <!-- SELECTED FILE STATE -->
              <div class="selected-file-card">
                <button type="button" class="remove-file-btn" (click)="removeFile()" title="Remove File">×</button>
                
                <div class="file-info-container">
                  <div class="file-icon-wrapper">
                    <lucide-icon name="file-text"></lucide-icon>
                    <div class="file-check-badge">
                      <lucide-icon name="check"></lucide-icon>
                    </div>
                  </div>
                  <span class="file-name">{{ selectedFile()?.name }}</span>
                  <span class="file-size">{{ (selectedFile()!.size / (1024 * 1024)) | number:'1.1-1' }} MB</span>
                </div>
              </div>
            }

            <!-- FORM PARAMS BELOW UPLOAD -->
            <div class="form-fields-container">
              <div class="form-group">
                <label class="form-label" for="prop-name">Proposal Name</label>
                <input 
                  type="text" 
                  id="prop-name" 
                  class="input-field" 
                  [ngModel]="formTitle()" 
                  (ngModelChange)="formTitle.set($event)"
                  placeholder="Enter proposal workspace name..."
                  [disabled]="isUploading()">
              </div>

              <div class="form-group">
                <label class="form-label" for="client-name">Client / Organization</label>
                <input 
                  type="text" 
                  id="client-name" 
                  class="input-field" 
                  [ngModel]="formCompany()" 
                  (ngModelChange)="formCompany.set($event)"
                  placeholder="e.g. Dubai Telecom Authority (Optional)"
                  [disabled]="isUploading()">
              </div>
            </div>

            <!-- 6 PILLARS SLIDERS SECTION -->
            <div class="sliders-section-wrapper">
              <h3 class="sliders-section-title">Architectural Priorities & Well-Architected Pillars</h3>
              <p class="sliders-section-subtitle">Fine-tune the emphasis weighting for the AI generation engine</p>
              
              <div class="sliders-grid">
                <!-- Security -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon security">🛡️</span>
                      <span class="slider-title">Security</span>
                    </div>
                    <span class="slider-value">{{ prioritySecurity() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="prioritySecurity()" 
                         (ngModelChange)="prioritySecurity.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Data protection, threat detection, and IAM compliance.</span>
                </div>

                <!-- Reliability -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon reliability">⚙️</span>
                      <span class="slider-title">Reliability</span>
                    </div>
                    <span class="slider-value">{{ priorityReliability() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="priorityReliability()" 
                         (ngModelChange)="priorityReliability.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Fault tolerance, recovery planning, and high availability.</span>
                </div>

                <!-- Performance -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon performance">⚡</span>
                      <span class="slider-title">Performance Efficiency</span>
                    </div>
                    <span class="slider-value">{{ priorityPerformance() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="priorityPerformance()" 
                         (ngModelChange)="priorityPerformance.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Compute selection, network optimization, and response latency.</span>
                </div>

                <!-- Cost Optimization -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon cost">💰</span>
                      <span class="slider-title">Cost Optimization</span>
                    </div>
                    <span class="slider-value">{{ priorityCost() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="priorityCost()" 
                         (ngModelChange)="priorityCost.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Resource right-sizing, managed services, and license optimization.</span>
                </div>

                <!-- Operational Excellence -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon operational">📋</span>
                      <span class="slider-title">Operational Excellence</span>
                    </div>
                    <span class="slider-value">{{ priorityOperational() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="priorityOperational()" 
                         (ngModelChange)="priorityOperational.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Automation, infrastructure as code, monitoring, and telemetry.</span>
                </div>

                <!-- Sustainability -->
                <div class="slider-card">
                  <div class="slider-info">
                    <div class="slider-header-left">
                      <span class="pillar-icon sustainability">🌱</span>
                      <span class="slider-title">Sustainability</span>
                    </div>
                    <span class="slider-value">{{ prioritySustainability() }}%</span>
                  </div>
                  <input type="range" min="0" max="100" class="range-slider"
                         [ngModel]="prioritySustainability()" 
                         (ngModelChange)="prioritySustainability.set($event)"
                         [disabled]="isUploading()">
                  <span class="slider-desc">Energy footprint reduction and hardware efficiency patterns.</span>
                </div>
              </div>
            </div>

            <!-- UPLOAD PROGRESS BAR -->
            @if (isUploading()) {
              <div class="upload-progress-container animate-fade-in">
                <span class="upload-progress-label">Uploading RFP specs ({{ uploadProgress() }}%)...</span>
                <div class="progress-bar-track-large">
                  <div class="progress-bar-fill-large" [style.width.%]="uploadProgress()"></div>
                </div>
              </div>
            }

            <!-- ACTION FOOTER -->
            <div class="wizard-actions">
              <span></span>
              <button 
                type="button" 
                class="btn-primary" 
                [disabled]="!selectedFile() || isUploading()" 
                (click)="submitStep1()"
                id="btn-step1-next">
                <span>Next: Analyze &rarr;</span>
              </button>
            </div>
          </div>
        }

        <!-- ==================== STEP 2: RFP ANALYSIS ==================== -->
        @if (currentStep() === 2) {
          <div class="wizard-step-header">
            <h2 class="step-title">RFP Analysis Results</h2>
            <p class="step-subtitle">Extracting requirements, evaluation criteria, and key dates...</p>
          </div>

          <!-- LOADING STATE -->
          @if (isAnalyzing()) {
            <div class="analysis-loading-container animate-fade-in">
              <app-spinner size="lg"></app-spinner>
              <h3 class="loading-title">Analyzing your RFP with AI...</h3>
              
              <div class="analysis-checklist">
                <div class="checklist-item" [class.done]="ocrStatus() === 'done'" [class.active]="ocrStatus() === 'active'">
                  <div class="check-circle">
                    @if (ocrStatus() === 'done') {
                      <lucide-icon name="check" class="check-icon"></lucide-icon>
                    } @else if (ocrStatus() === 'active') {
                      <div class="pulse-dot"></div>
                    } @else {
                      <div class="dot"></div>
                    }
                  </div>
                  <span class="checklist-text">OCR Ingestion & Text Extraction</span>
                </div>

                <div class="checklist-item" [class.done]="reqStatus() === 'done'" [class.active]="reqStatus() === 'active'">
                  <div class="check-circle">
                    @if (reqStatus() === 'done') {
                      <lucide-icon name="check" class="check-icon"></lucide-icon>
                    } @else if (reqStatus() === 'active') {
                      <div class="pulse-dot"></div>
                    } @else {
                      <div class="dot"></div>
                    }
                  </div>
                  <span class="checklist-text">AI Requirement Identification</span>
                </div>

                <div class="checklist-item" [class.done]="critStatus() === 'done'" [class.active]="critStatus() === 'active'">
                  <div class="check-circle">
                    @if (critStatus() === 'done') {
                      <lucide-icon name="check" class="check-icon"></lucide-icon>
                    } @else if (critStatus() === 'active') {
                      <div class="pulse-dot"></div>
                    } @else {
                      <div class="dot"></div>
                    }
                  </div>
                  <span class="checklist-text">Evaluation Criteria Modeling</span>
                </div>

                <div class="checklist-item" [class.done]="healthStatus() === 'done'" [class.active]="healthStatus() === 'active'">
                  <div class="check-circle">
                    @if (healthStatus() === 'done') {
                      <lucide-icon name="check" class="check-icon"></lucide-icon>
                    } @else if (healthStatus() === 'active') {
                      <div class="pulse-dot"></div>
                    } @else {
                      <div class="dot"></div>
                    }
                  </div>
                  <span class="checklist-text">Red Flags & Health Assessment</span>
                </div>
              </div>
            </div>
          } @else if (analysisData()) {
            <!-- ANALYSIS RESULTS -->
            <div class="analysis-grid animate-fade-in" id="analysis-results">
              
              <!-- LEFT COLUMN -->
              <div class="analysis-col">
                <!-- Card 1 — RFP Summary -->
                <div class="analysis-card">
                  <h3 class="card-header-small">RFP Summary</h3>
                  <div class="summary-info-grid">
                    <div class="info-item">
                      <span class="label">Client / Organization</span>
                      <span class="value">{{ analysisData()?.summary?.client_name || 'Not identified' }}</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Document Statistics</span>
                      <span class="value">{{ analysisData()?.summary?.page_count ?? 0 }} pages &middot; {{ analysisData()?.summary?.word_count | number }} words</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Budget Target</span>
                      <span class="value">{{ analysisData()?.summary?.budget || 'Not specified' }}</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Submission Deadline</span>
                      <div class="deadline-row">
                        <lucide-icon name="calendar" class="calendar-icon"></lucide-icon>
                        <span class="value">{{ analysisData()?.summary?.deadline | date:'MMM d, y' }}</span>
                      </div>
                      @if (isDeadlineApproaching(analysisData()?.summary?.deadline)) {
                        <span class="badge badge-warning mt-1" style="align-self: flex-start;">⚠ Deadline approaching</span>
                      }
                    </div>
                  </div>
                </div>

                <!-- Card 2 — Key Requirements -->
                <div class="analysis-card">
                  <div class="flex-between">
                    <h3 class="card-header-small" style="border-bottom:none; padding-bottom:0; margin-bottom:0;">Key Requirements</h3>
                    <span class="req-count-label">{{ analysisData()?.requirements?.length ?? 0 }} identified</span>
                  </div>
                  <div class="requirements-scroller">
                    @for (req of analysisData()?.requirements; track $index) {
                      <span class="badge badge-primary req-pill" [title]="req">{{ req }}</span>
                    }
                  </div>
                </div>
              </div>

              <!-- RIGHT COLUMN -->
              <div class="analysis-col">
                <!-- Card 3 — Evaluation Criteria -->
                <div class="analysis-card">
                  <h3 class="card-header-small">Evaluation Criteria</h3>
                  <div class="criteria-list">
                    @for (crit of analysisData()?.evaluation_criteria; track $index) {
                      <div class="criterion-item">
                        <div class="criterion-meta">
                          <span>{{ crit.name }}</span>
                          <span>{{ crit.weight }}%</span>
                        </div>
                        <div class="progress-bar-bg">
                          <div class="progress-bar-fill" [style.width.%]="crit.weight"></div>
                        </div>
                      </div>
                    }
                  </div>
                </div>

                <!-- Card 4 — RFP Health Score -->
                <div class="analysis-card">
                  <h3 class="card-header-small">RFP Health Score</h3>
                  <div class="health-score-layout">
                    <div class="donut-wrapper" [style.background]="getDonutGradient(analysisData()?.health_score?.total || 0)">
                      <span class="score-text">{{ analysisData()?.health_score?.total || 0 }}</span>
                    </div>
                    
                    <div class="health-details">
                      <div class="sub-score-item">
                        <div class="label-row">
                          <span>Clarity</span>
                          <span>{{ analysisData()?.health_score?.clarity }}/100</span>
                        </div>
                        <div class="progress-bar-bg">
                          <div class="progress-bar-fill" [style.width.%]="analysisData()?.health_score?.clarity || 0"></div>
                        </div>
                      </div>
                      
                      <div class="sub-score-item">
                        <div class="label-row">
                          <span>Completeness</span>
                          <span>{{ analysisData()?.health_score?.completeness }}/100</span>
                        </div>
                        <div class="progress-bar-bg">
                          <div class="progress-bar-fill" [style.width.%]="analysisData()?.health_score?.completeness || 0"></div>
                        </div>
                      </div>

                      <div class="sub-score-item">
                        <div class="label-row">
                          <span>Specificity</span>
                          <span>{{ analysisData()?.health_score?.specificity }}/100</span>
                        </div>
                        <div class="progress-bar-bg">
                          <div class="progress-bar-fill" [style.width.%]="analysisData()?.health_score?.specificity || 0"></div>
                        </div>
                      </div>

                      <div class="sub-score-item">
                        <div class="label-row">
                          <span>Feasibility</span>
                          <span>{{ analysisData()?.health_score?.feasibility }}/100</span>
                        </div>
                        <div class="progress-bar-bg">
                          <div class="progress-bar-fill" [style.width.%]="analysisData()?.health_score?.feasibility || 0"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Card 5 — Red Flags -->
                @if (analysisData()?.red_flags && analysisData()!.red_flags!.length > 0) {
                  <div class="analysis-card red-flags-card">
                    <h3 class="card-header-red">
                      <lucide-icon name="alert-triangle" class="alert-icon"></lucide-icon> Red Flags Identified
                    </h3>
                    <ul class="flags-list">
                      @for (flag of analysisData()?.red_flags; track $index) {
                        <li>{{ flag }}</li>
                      }
                    </ul>
                  </div>
                }
              </div>

            </div>

            <!-- ACTION FOOTER -->
            <div class="wizard-actions">
              <button type="button" class="btn-ghost" (click)="currentStep.set(1)">
                &larr; Back
              </button>
              <button type="button" class="btn-primary" (click)="goToStep3()" id="btn-step2-next">
                <span>Next: Questions &rarr;</span>
              </button>
            </div>
          }
        }

        <!-- ==================== STEP 3: SMART QUESTIONS ==================== -->
        @if (currentStep() === 3) {
          <div class="step3-questions-container animate-fade-in" style="max-width: 800px; margin: 0 auto; width: 100%; display: flex; flex-direction: column; gap: 24px;">
            
            <!-- TOP ROW -->
            <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
              <div style="display: flex; flex-direction: column; gap: 6px; text-align: left;">
                <a (click)="currentStep.set(2)" style="display: flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 600; color: var(--color-text-muted); cursor: pointer; text-decoration: none; margin-bottom: 8px;">
                  <span>&larr; Back to Analysis</span>
                </a>
                <h2 style="font-family: 'Sora', var(--font-sans); font-size: 28px; font-weight: 700; color: var(--color-text-primary); margin: 0;">A Few Quick Questions</h2>
                <p style="font-size: 16px; color: var(--color-text-secondary); margin: 0; max-width: 600px;">
                  Answering these helps generate a stronger, more accurate proposal. All questions are optional — skip any you want.
                </p>
              </div>
              
              <a (click)="skipAllAndContinue()" class="skip-header-link" style="font-size: 13.5px; font-weight: 600; color: var(--color-text-muted); cursor: pointer; white-space: nowrap; margin-top: 24px;">
                Skip All & Continue &rarr;
              </a>
            </div>

            <!-- PROGRESS INDICATOR -->
            <div style="display: flex; flex-direction: column; gap: 8px; width: 100%;">
              <div style="display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 600; color: var(--color-text-secondary);">
                <span>Progress</span>
                <span>{{ answeredCount() }} of {{ questions().length }} answered</span>
              </div>
              <div class="progress-bar-track" style="position: relative; width: 100%; height: 6px; background-color: var(--color-border); border-radius: 3px; overflow: hidden; top: 0; left: 0; right: 0;">
                <div class="progress-bar-fill" [style.width.%]="percentAnswered()" style="height: 100%; background-color: var(--color-primary); transition: width 0.3s ease;"></div>
              </div>
            </div>

            <!-- SKELETON LOADER -->
            @if (isLoadingQuestions()) {
              <div style="display: flex; flex-direction: column; gap: 16px;">
                <div class="card skeleton-pulse" style="height: 180px; border-radius: var(--radius-lg); opacity: 0.15; background-color: var(--color-text-muted);"></div>
                <div class="card skeleton-pulse" style="height: 180px; border-radius: var(--radius-lg); opacity: 0.15; background-color: var(--color-text-muted);"></div>
                <div class="card skeleton-pulse" style="height: 180px; border-radius: var(--radius-lg); opacity: 0.15; background-color: var(--color-text-muted);"></div>
              </div>
            } @else {
              <!-- QUESTIONS STACK -->
              <div style="display: flex; flex-direction: column; gap: 20px;">
                @for (q of questions(); track q.id; let idx = $index) {
                  <div class="card" [class.skipped-card]="skippedQuestions().has(q.id)" style="padding: 24px; display: flex; flex-direction: column; position: relative; width: 100%; box-sizing: border-box; text-align: left;">
                    
                    <!-- CARD HEADER -->
                    <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 8px;">
                      <span style="font-size: 12px; font-weight: 700; color: var(--color-primary); text-transform: uppercase; letter-spacing: 0.5px;">Q{{ idx + 1 }}</span>
                      
                      @if (skippedQuestions().has(q.id)) {
                        <span class="badge badge-warning" style="font-size: 11px; padding: 4px 8px; border-radius: 4px; background-color: var(--color-border); color: var(--color-text-muted);">Skipped</span>
                      } @else {
                        <a (click)="skipQuestion(q.id)" style="font-size: 12.5px; font-weight: 600; color: var(--color-text-muted); cursor: pointer; text-decoration: none;">Skip</a>
                      }
                    </div>

                    <!-- QUESTION TEXT -->
                    <h3 style="font-family: 'Sora', var(--font-sans); font-size: 16px; font-weight: 600; color: var(--color-text-primary); margin: 12px 0 6px 0;">
                      {{ q.question }}
                    </h3>

                    <!-- HINT TEXT -->
                    @if (q.hint) {
                      <p style="font-size: 13px; font-style: italic; color: var(--color-text-muted); margin: 0 0 12px 0;">
                        {{ q.hint }}
                      </p>
                    }

                    <!-- INPUT FIELDS -->
                    @if (!skippedQuestions().has(q.id)) {
                      <div style="margin-top: 8px; width: 100%;">
                        
                        <!-- TEXT TYPE -->
                        @if (q.type === 'text') {
                          <div style="display: flex; flex-direction: column; gap: 6px; width: 100%;">
                            <textarea 
                              class="input-field" 
                              rows="4" 
                              [placeholder]="q.hint || 'Type your answer...'" 
                              [ngModel]="questionAnswers()[q.id]" 
                              (ngModelChange)="setAnswer(q.id, $event)"
                              style="width: 100%; box-sizing: border-box; min-height: 96px; resize: vertical;"></textarea>
                            <span style="align-self: flex-end; font-size: 12px; color: var(--color-text-muted); font-weight: 500;">
                              {{ (questionAnswers()[q.id] || '').length }} / 500
                            </span>
                          </div>
                        }

                        <!-- YES/NO TYPE -->
                        @else if (q.type === 'yesno') {
                          <div class="yesno-grid">
                            <div class="yesno-card" [class.selected]="questionAnswers()[q.id] === 'Yes'" (click)="setAnswer(q.id, 'Yes')">
                              <span>✓ Yes</span>
                            </div>
                            <div class="yesno-card" [class.selected]="questionAnswers()[q.id] === 'No'" (click)="setAnswer(q.id, 'No')">
                              <span>✗ No</span>
                            </div>
                          </div>
                        }

                        <!-- CHOICE TYPE -->
                        @else if (q.type === 'choice') {
                          <div class="choice-list">
                            @for (opt of q.options; track opt) {
                              <div class="choice-card" [class.selected]="questionAnswers()[q.id] === opt" (click)="setAnswer(q.id, opt)">
                                <div class="radio-circle" [class.checked]="questionAnswers()[q.id] === opt"></div>
                                <span>{{ opt }}</span>
                              </div>
                            }
                          </div>
                        }

                      </div>
                    } @else {
                      <a (click)="undoSkipQuestion(q.id)" class="undo-skip-link" style="margin-top: 8px;">Click to answer</a>
                    }

                  </div>
                }
              </div>
            }

            <!-- BOTTOM NAVIGATION BAR -->
            <div class="wizard-actions" style="position: sticky; bottom: 0; background-color: var(--color-bg-surface); padding: 20px 0; border-top: 1px solid var(--color-border); z-index: 10; display: flex; justify-content: space-between; align-items: center; width: 100%; box-sizing: border-box;">
              <button type="button" class="btn-ghost" (click)="currentStep.set(2)">
                &larr; Back to Analysis
              </button>
              
              <div style="display: flex; gap: 8px;">
                <span style="width: 8px; height: 8px; border-radius: 50%; background-color: var(--color-primary); opacity: 0.3;"></span>
                <span style="width: 8px; height: 8px; border-radius: 50%; background-color: var(--color-primary); opacity: 0.3;"></span>
                <span style="width: 8px; height: 8px; border-radius: 50%; background-color: var(--color-primary); opacity: 1;"></span>
                <span style="width: 8px; height: 8px; border-radius: 50%; background-color: var(--color-primary); opacity: 0.3;"></span>
              </div>

              <button 
                type="button" 
                class="btn-primary" 
                (click)="submitQuestionsStep()" 
                [disabled]="isQuestionsSubmitting()"
                style="min-width: 180px;">
                <app-spinner size="sm" color="#ffffff" *ngIf="isQuestionsSubmitting()"></app-spinner>
                <span *ngIf="!isQuestionsSubmitting()">
                  {{ answeredCount() === 0 ? 'Skip & Continue →' : 'Continue to Configure →' }}
                </span>
              </button>
            </div>

          </div>
        }

        <!-- ==================== STEP 4: CONFIGURE & GENERATE ==================== -->
        @if (currentStep() === 4) {
          <div class="wizard-step-header">
            <h2 class="step-title">Configure Your Proposal</h2>
            <p class="step-subtitle">Customize emphasis parameters and select specific proposal segments</p>
          </div>

          <div class="step3-layout animate-fade-in" style="display:flex; flex-direction:column; gap:24px;">
            
            <!-- TONE SELECTOR -->
            <div class="form-group">
              <label class="form-label">Tone Emphasis Mode</label>
              <div class="tone-grid">
                <!-- Card 1 -->
                <div class="tone-card" 
                     [class.selected]="selectedTone() === 'professional'"
                     (click)="selectedTone.set('professional')">
                  <div class="tone-header">
                     <span>💼</span>
                     <span>Professional & Formal</span>
                  </div>
                  <p class="tone-desc">Strategic executive formatting tailored for governance structures and authority boards.</p>
                </div>
                
                <!-- Card 2 -->
                <div class="tone-card" 
                     [class.selected]="selectedTone() === 'technical'"
                     (click)="selectedTone.set('technical')">
                  <div class="tone-header">
                     <span>🔧</span>
                     <span>Technical & Detailed</span>
                  </div>
                  <p class="tone-desc">Highly technical blueprints emphasizing configurations, topologies, and SLA standards.</p>
                </div>

                <!-- Card 3 -->
                <div class="tone-card" 
                     [class.selected]="selectedTone() === 'concise'"
                     (click)="selectedTone.set('concise')">
                  <div class="tone-header">
                     <span>📊</span>
                     <span>Concise & Executive</span>
                  </div>
                  <p class="tone-desc">Summarized value briefs highlighting timelines, costs, and strategic ROI indices.</p>
                </div>
              </div>
            </div>

            <!-- CLOUD ESTIMATE TOGGLE -->
            <div class="form-group toggle-card" style="padding: 16px; background-color: var(--color-bg-primary); border: 1px solid var(--color-border); border-radius: var(--radius-md); display: flex; flex-direction: row; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 8px;">
              <div style="display: flex; flex-direction: column; gap: 4px; text-align: left;">
                <label class="form-label" style="font-weight: 700; margin: 0; color: var(--color-text-primary);">Include Cloud Cost Estimate</label>
                <p style="font-size: 12px; color: var(--color-text-muted); margin: 0;">Automatically analyze the RFP for cloud requirements and generate AWS/Azure cost estimates.</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [ngModel]="includeCloudEstimate()" (ngModelChange)="includeCloudEstimate.set($event)">
                <span class="slider"></span>
              </label>
            </div>

            <!-- SECTIONS SELECTOR -->
            <div class="form-group">
              <div class="sections-header-row">
                <h3 class="section-heading">Select sections to include</h3>
                <div class="select-links">
                  <a class="select-link" (click)="selectAllSections(true)">Select All</a>
                  <a class="select-link" (click)="selectAllSections(false)">Deselect All</a>
                </div>
              </div>
              
              <div class="sections-groups-container">
                <!-- Core Group -->
                <div class="section-group-card">
                  <span class="group-title">Group A — Core</span>
                  <div class="group-list">
                    @for (s of getSectionsByGroup('core'); track s.id) {
                      <div class="section-toggle-item">
                        <span class="toggle-label">{{ s.label }}</span>
                        <label class="toggle-switch">
                          <input type="checkbox" [(ngModel)]="s.enabled">
                          <span class="slider"></span>
                        </label>
                      </div>
                    }
                  </div>
                </div>

                <!-- Delivery Group -->
                <div class="section-group-card">
                  <span class="group-title">Group B — Delivery</span>
                  <div class="group-list">
                    @for (s of getSectionsByGroup('delivery'); track s.id) {
                      <div class="section-toggle-item">
                        <span class="toggle-label">{{ s.label }}</span>
                        <label class="toggle-switch">
                          <input type="checkbox" [(ngModel)]="s.enabled">
                          <span class="slider"></span>
                        </label>
                      </div>
                    }
                  </div>
                </div>

                <!-- Value Group -->
                <div class="section-group-card">
                  <span class="group-title">Group C — Value</span>
                  <div class="group-list">
                    @for (s of getSectionsByGroup('value'); track s.id) {
                      <div class="section-toggle-item">
                        <span class="toggle-label">{{ s.label }}</span>
                        <label class="toggle-switch">
                          <input type="checkbox" [(ngModel)]="s.enabled">
                          <span class="slider"></span>
                        </label>
                      </div>
                    }
                  </div>
                </div>

                <!-- Compliance Group -->
                <div class="section-group-card">
                  <span class="group-title">Group D — Compliance</span>
                  <div class="group-list">
                    @for (s of getSectionsByGroup('compliance'); track s.id) {
                      <div class="section-toggle-item">
                        <span class="toggle-label">{{ s.label }}</span>
                        <label class="toggle-switch">
                          <input type="checkbox" [(ngModel)]="s.enabled">
                          <span class="slider"></span>
                        </label>
                      </div>
                    }
                  </div>
                </div>
              </div>
            </div>

            <!-- ADDITIONAL CONTEXT -->
            <div class="form-group">
              <label class="form-label" for="add-context">Additional Context & Core Emphases</label>
              <textarea 
                id="add-context" 
                class="input-field textarea" 
                rows="4" 
                [ngModel]="additionalContext()"
                (ngModelChange)="additionalContext.set($event.slice(0, 1000))"
                placeholder="Add company USPs, relevant experience, specific points to emphasize..."></textarea>
              <span class="context-counter">{{ additionalContext().length }} / 1000</span>
            </div>

            <!-- ACTION FOOTER -->
            <div class="wizard-actions">
              <button type="button" class="btn-ghost" [disabled]="isGenerating()" (click)="currentStep.set(3)">
                &larr; Back
              </button>
              
              <button 
                type="button" 
                class="btn-primary" 
                [disabled]="isGenerating() || sections.filter(isEnabledFilter).length === 0"
                (click)="generateProposal()"
                id="btn-generate-submit"
                style="min-width: 200px;">
                <div class="submit-btn-content">
                  <app-spinner size="sm" color="#ffffff" *ngIf="isGenerating()"></app-spinner>
                  <lucide-icon name="zap" class="btn-icon" *ngIf="!isGenerating()"></lucide-icon>
                  <span>{{ isGenerating() ? 'Initializing AI agents...' : 'Generate Proposal' }}</span>
                </div>
              </button>
            </div>

          </div>
        }

      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    .wizard-page {
      padding: 32px;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: calc(100vh - 60px);
      width: 100%;
      max-width: 1100px;
      margin: 0 auto;
      gap: 32px;
    }
    
    /* Progress Indicator */
    .progress-indicator {
      width: 100%;
      max-width: 600px;
      position: relative;
      margin-bottom: 8px;
    }
    
    .progress-bar-track {
      position: absolute;
      top: 20px;
      left: 30px;
      right: 30px;
      height: 2px;
      background-color: var(--color-border-strong);
      z-index: 1;
    }
    
    .progress-bar-fill {
      height: 100%;
      background-color: var(--color-primary);
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    
    .progress-steps {
      display: flex;
      justify-content: space-between;
      position: relative;
      z-index: 2;
    }
    
    .step-node {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      
      .step-circle {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background-color: var(--color-bg-primary);
        border: 2px solid var(--color-border-strong);
        color: var(--color-text-secondary);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        font-size: 14px;
        transition: all 0.3s ease;
        position: relative;
        
        .step-icon {
          width: 16px;
          height: 16px;
          color: white;
        }
      }
      
      .step-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--color-text-muted);
        transition: color 0.3s;
      }
      
      &.active {
        .step-circle {
          border-color: var(--color-primary);
          color: var(--color-primary);
          box-shadow: 0 0 0 4px var(--color-primary-light);
          animation: pulseRing 1.5s infinite;
        }
        .step-label {
          color: var(--color-primary);
        }
      }
      
      &.completed {
        .step-circle {
          background-color: var(--color-primary);
          border-color: var(--color-primary);
          color: white;
        }
        .step-label {
          color: var(--color-text-primary);
        }
      }
    }
    
    @keyframes pulseRing {
      0% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.4); }
      70% { box-shadow: 0 0 0 6px rgba(99, 102, 241, 0); }
      100% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0); }
    }
    
    .wizard-card {
      width: 100%;
      background-color: var(--color-bg-surface);
      padding: 40px;
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    
    .wizard-step-header {
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 20px;
      
      .step-title {
        font-family: 'Sora', var(--font-sans);
        font-size: 24px;
        font-weight: 700;
        color: var(--color-text-primary);
        margin: 0;
      }
      
      .step-subtitle {
        font-size: 14px;
        color: var(--color-text-secondary);
        margin: 0;
      }
    }
    
    /* Upload Zone */
    .upload-zone-wrapper {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    
    .upload-zone {
      border: 2px dashed var(--color-border-strong);
      border-radius: var(--radius-lg);
      height: 200px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      background-color: rgba(255, 255, 255, 0.01);
      transition: all 0.25s ease;
      
      &:hover, &.dragover {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
      
      .zone-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        
        .upload-icon {
          width: 48px;
          height: 48px;
          color: var(--color-primary);
        }
        
        .upload-text {
          font-size: 15px;
          font-weight: 600;
          color: var(--color-text-primary);
        }
        
        .or-text {
          font-size: 13px;
          color: var(--color-text-muted);
        }
        
        .browse-btn {
          font-size: 12.5px;
          padding: 6px 14px;
        }
        
        .limit-text {
          font-size: 12.5px;
          color: var(--color-text-muted);
        }
      }
    }
    
    .selected-file-card {
      border: 1px solid var(--color-border);
      background-color: rgba(255, 255, 255, 0.01);
      border-radius: var(--radius-lg);
      height: 200px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
      animation: scaleIn 0.2s ease-out;
      
      .remove-file-btn {
        position: absolute;
        top: 16px;
        right: 16px;
        background: transparent;
        border: none;
        color: var(--color-text-muted);
        font-size: 20px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        transition: background-color 0.2s;
        
        &:hover {
          background-color: var(--color-bg-hover);
          color: var(--color-error);
        }
      }
      
      .file-info-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        
        .file-icon-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background-color: var(--color-primary-light);
          color: var(--color-primary);
          position: relative;
          
          .file-check-badge {
            position: absolute;
            bottom: -2px;
            right: -2px;
            background-color: var(--color-success);
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 18px;
            height: 18px;
            border: 2px solid var(--color-bg-surface);
            
            lucide-icon {
              width: 10px;
              height: 10px;
            }
          }
          
          lucide-icon {
            width: 28px;
            height: 28px;
          }
        }
        
        .file-name {
          font-size: 15px;
          font-weight: 600;
          color: var(--color-text-primary);
          text-align: center;
          max-width: 300px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .file-size {
          font-size: 13px;
          color: var(--color-text-muted);
        }
      }
    }
    
    @keyframes scaleIn {
      from { transform: scale(0.97); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    
    .form-fields-container {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      
      @media (max-width: 576px) {
        grid-template-columns: 1fr;
      }
    }
    
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    
    .form-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--color-text-secondary);
    }
    
    /* Upload progress */
    .upload-progress-container {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: center;
      justify-content: center;
      height: 100px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 16px;
      background-color: var(--color-bg-primary);
      
      .upload-progress-label {
        font-size: 14px;
        font-weight: 600;
        color: var(--color-text-primary);
      }
      
      .progress-bar-track-large {
        width: 100%;
        max-width: 300px;
        height: 6px;
        background-color: var(--color-border-strong);
        border-radius: var(--radius-full);
        overflow: hidden;
      }
      
      .progress-bar-fill-large {
        height: 100%;
        background-color: var(--color-primary);
        transition: width 0.15s ease-out;
      }
    }
    
    /* Step 2 Loading */
    .analysis-loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      padding: 80px 0;
      
      .loading-title {
        font-family: 'Sora', var(--font-sans);
        font-size: 18px;
        font-weight: 600;
        color: var(--color-text-primary);
        margin: 0;
      }
      
      .loading-subtitle {
        font-size: 14px;
        color: var(--color-text-muted);
      }
    }
    
    /* Analysis results */
    .analysis-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      
      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }
    
    .analysis-col {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    
    .analysis-card {
      background-color: rgba(255, 255, 255, 0.01);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      
      .card-header-small {
        font-family: 'Sora', var(--font-sans);
        font-size: 15px;
        font-weight: 600;
        color: var(--color-text-secondary);
        border-bottom: 1px solid var(--color-border);
        padding-bottom: 12px;
        margin: 0;
      }
      
      .flex-between {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
    }
    
    /* RFP Summary Card */
    .summary-info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px 20px;
      
      .info-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
        
        .label {
          font-size: 12px;
          color: var(--color-text-muted);
          font-weight: 500;
        }
        
        .value {
          font-size: 14px;
          font-weight: 600;
          color: var(--color-text-primary);
        }
      }
    }
    
    .deadline-row {
      display: flex;
      align-items: center;
      gap: 8px;
      
      .calendar-icon {
        width: 16px;
        height: 16px;
        color: var(--color-primary);
      }
    }
    
    /* Requirements Card */
    .requirements-scroller {
      max-height: 200px;
      overflow-y: auto;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-right: 6px;
    }
    
    .req-pill {
      font-size: 12.5px;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 4px 12px;
    }
    
    .req-count-label {
      font-size: 12px;
      color: var(--color-text-muted);
      font-weight: 600;
    }
    
    /* Evaluation Criteria Card */
    .criteria-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    
    .criterion-item {
      display: flex;
      flex-direction: column;
      gap: 6px;
      
      .criterion-meta {
        display: flex;
        justify-content: space-between;
        font-size: 13.5px;
        font-weight: 600;
        color: var(--color-text-primary);
      }
      
      .progress-bar-bg {
        width: 100%;
        height: 6px;
        background-color: var(--color-border);
        border-radius: var(--radius-full);
      }
      
      .progress-bar-fill {
        height: 100%;
        background-color: var(--color-primary);
        border-radius: var(--radius-full);
      }
    }
    
    /* Health Score Card */
    .health-score-layout {
      display: flex;
      align-items: center;
      gap: 24px;
      
      @media (max-width: 480px) {
        flex-direction: column;
      }
    }
    
    .donut-wrapper {
      width: 90px;
      height: 90px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      flex-shrink: 0;
      
      &::after {
        content: '';
        position: absolute;
        width: 70px;
        height: 70px;
        border-radius: 50%;
        background-color: var(--color-bg-surface);
      }
      
      .score-text {
        position: relative;
        z-index: 2;
        font-family: 'Sora', var(--font-sans);
        font-size: 26px;
        font-weight: 700;
        color: var(--color-text-primary);
      }
    }
    
    .health-details {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
      
      .sub-score-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
        
        .label-row {
          display: flex;
          justify-content: space-between;
          font-size: 12px;
          font-weight: 500;
          color: var(--color-text-secondary);
        }
        
        .progress-bar-bg {
          width: 100%;
          height: 4px;
          background-color: var(--color-border);
          border-radius: var(--radius-full);
        }
        
        .progress-bar-fill {
          height: 100%;
          background-color: var(--color-primary);
          border-radius: var(--radius-full);
        }
      }
    }
    
    /* Red Flags Card */
    .red-flags-card {
      border: 1px solid rgba(245, 158, 11, 0.2);
      background-color: rgba(245, 158, 11, 0.02);
      
      .card-header-red {
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: 'Sora', var(--font-sans);
        font-size: 15px;
        font-weight: 600;
        color: #F59E0B;
        border-bottom: 1px solid rgba(245, 158, 11, 0.1);
        padding-bottom: 12px;
        margin: 0;
      }
      
      .alert-icon {
        width: 16px;
        height: 16px;
        color: #F59E0B;
      }
      
      .flags-list {
        margin: 0;
        padding-left: 20px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 13.5px;
        color: var(--color-text-secondary);
        line-height: 1.5;
      }
    }
    
    /* Step 3: Questions Layouts */
    .yesno-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 12px;
      max-width: 320px;
    }
    .yesno-card {
      background-color: var(--color-bg-primary);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14.5px;
      font-weight: 600;
      color: var(--color-text-primary);
      transition: all 0.2s ease;
      
      &:hover {
        border-color: var(--color-primary);
      }
      &.selected {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
    }
    
    .choice-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
    }
    
    .choice-card {
      background-color: var(--color-bg-primary);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      font-weight: 500;
      color: var(--color-text-primary);
      transition: all 0.2s ease;
      
      &:hover {
        border-color: var(--color-primary);
      }
      &.selected {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
      
      .radio-circle {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 2px solid var(--color-border-strong);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: all 0.2s ease;
        
        &::after {
          content: '';
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: var(--color-primary);
          transform: scale(0);
          transition: transform 0.15s ease;
        }
        
        &.checked {
          border-color: var(--color-primary);
          &::after {
            transform: scale(1);
          }
        }
      }
    }
    
    .skipped-card {
      opacity: 0.5;
      background-color: var(--color-bg-primary) !important;
      border-color: var(--color-border) !important;
      transition: opacity 0.3s ease;
    }
    
    .skip-header-link {
      font-size: 13px;
      color: var(--color-text-muted);
      cursor: pointer;
      font-weight: 500;
      text-decoration: none;
      
      &:hover {
        color: var(--color-error);
        text-decoration: underline;
      }
    }
    
    .undo-skip-link {
      font-size: 13px;
      color: var(--color-primary);
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
      display: inline-block;
      margin-top: 8px;
    }
    
    /* Step 4: Configure */
    .tone-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      
      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }
    
    .tone-card {
      background-color: rgba(255, 255, 255, 0.01);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 20px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: all 0.2s ease;
      
      &:hover {
        border-color: var(--color-primary);
        transform: translateY(-1px);
      }
      
      &.selected {
        border-color: var(--color-primary);
        background-color: var(--color-primary-light);
        box-shadow: 0 0 12px rgba(99, 102, 241, 0.1);
      }
      
      .tone-header {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 15px;
        font-weight: 600;
        color: var(--color-text-primary);
      }
      
      .tone-desc {
        font-size: 12.5px;
        color: var(--color-text-secondary);
        line-height: 1.4;
      }
    }
    
    /* Sections selector */
    .sections-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 10px;
      margin-bottom: 16px;
      
      .section-heading {
        font-size: 15px;
        font-weight: 600;
        color: var(--color-text-primary);
        margin: 0;
      }
      
      .select-links {
        display: flex;
        gap: 12px;
        
        .select-link {
          font-size: 12.5px;
          color: var(--color-primary);
          text-decoration: none;
          cursor: pointer;
          font-weight: 600;
          
          &:hover {
            text-decoration: underline;
          }
        }
      }
    }
    
    .sections-groups-container {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px 24px;
      
      @media (max-width: 768px) {
        grid-template-columns: 1fr;
      }
    }
    
    .section-group-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      
      .group-title {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--color-text-muted);
        font-weight: 700;
      }
      
      .group-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    }
    
    .section-toggle-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      background-color: var(--color-bg-primary);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      font-size: 13.5px;
      font-weight: 500;
      color: var(--color-text-primary);
      
      .toggle-label {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 80%;
      }
    }
    
    /* Toggle switch styles */
    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 40px;
      height: 20px;
      flex-shrink: 0;
      
      input {
        opacity: 0;
        width: 0;
        height: 0;
      }
      
      .slider {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: var(--color-border-strong);
        transition: .3s;
        border-radius: var(--radius-full);
        
        &:before {
          position: absolute;
          content: "";
          height: 14px;
          width: 14px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: .3s;
          border-radius: 50%;
        }
      }
      
      input:checked + .slider {
        background-color: var(--color-primary);
      }
      
      input:checked + .slider:before {
        transform: translateX(20px);
      }
    }
    
    .context-counter {
      align-self: flex-end;
      font-size: 12px;
      color: var(--color-text-muted);
      font-weight: 500;
      margin-top: 4px;
    }
    
    /* Footer actions */
    .wizard-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--color-border);
      padding-top: 24px;
      margin-top: 12px;
    }
    
    .submit-btn-content {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: center;
      width: 100%;
      height: 100%;
    }

    /* MOBILE RESPONSIVE OVERRIDES */
    @media (max-width: 767px) {
      .wizard-page {
        padding: 16px 12px 100px 12px !important;
        gap: 20px;
      }
      .progress-indicator {
        max-width: 100%;
        padding: 0 8px;
      }
      .progress-bar-track {
        left: 24px !important;
        right: 24px !important;
      }
      .step-label {
        display: none !important;
      }
      .wizard-card {
        padding: 20px 16px !important;
        gap: 20px;
      }
      .input-field, textarea.input-field {
        width: 100% !important;
        min-height: 48px !important;
        box-sizing: border-box;
      }
      textarea.input-field {
        min-height: 80px !important;
      }
      .btn-primary, .btn-ghost, .browse-btn {
        min-height: 48px !important;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .form-fields-container {
        grid-template-columns: 1fr !important;
        gap: 16px;
      }
      .yesno-grid {
        max-width: 100% !important;
        width: 100%;
      }
      .yesno-card {
        min-height: 48px !important;
      }
      .tone-grid {
        grid-template-columns: 1fr !important;
      }
      .sections-groups-container {
        grid-template-columns: 1fr !important;
      }
      .wizard-actions {
        flex-direction: column-reverse;
        gap: 12px;
        align-items: stretch;
        
        button {
          width: 100% !important;
        }
      }
      .sliders-grid {
        grid-template-columns: 1fr !important;
        gap: 12px;
      }
    }
    
    /* Sliders Section Styles */
    .sliders-section-wrapper {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 12px;
      width: 100%;
    }
    
    .sliders-section-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 16px;
      font-weight: 600;
      color: var(--color-text-primary);
      margin: 0;
    }
    
    .sliders-section-subtitle {
      font-size: 13px;
      color: var(--color-text-secondary);
      margin: 0 0 12px 0;
    }
    
    .sliders-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      width: 100%;
    }
    
    .slider-card {
      background-color: var(--color-bg-primary);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      transition: all 0.2s ease;
      
      &:hover {
        border-color: var(--color-border-strong);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
      }
    }
    
    .slider-info {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .slider-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .pillar-icon {
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: var(--radius-sm);
      background-color: var(--color-bg-surface);
    }
    
    .slider-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--color-text-primary);
    }
    
    .slider-value {
      font-family: 'Sora', var(--font-sans);
      font-size: 13px;
      font-weight: 700;
      color: var(--color-primary);
    }
    
    .slider-desc {
      font-size: 11.5px;
      color: var(--color-text-muted);
      line-height: 1.4;
    }

    /* Analysis checklist styles */
    .analysis-checklist {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 24px;
      width: 100%;
      max-width: 420px;
    }
    .checklist-item {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 16px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      background-color: var(--color-bg-primary);
      color: var(--color-text-secondary);
      transition: all 0.3s ease;
      text-align: left;
      
      &.active {
        border-color: var(--color-primary);
        color: var(--color-primary);
        background-color: var(--color-primary-light);
      }
      &.done {
        border-color: var(--color-success);
        color: var(--color-success);
        background-color: rgba(16, 185, 129, 0.05);
      }
    }
    .check-circle {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 2px solid var(--color-border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: inherit;
      
      .check-icon {
        width: 14px;
        height: 14px;
        color: currentColor;
      }
      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: var(--color-border-strong);
      }
      .pulse-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: var(--color-primary);
        animation: pulseRing 1.5s infinite;
      }
    }
    .checklist-text {
      font-size: 14px;
      font-weight: 600;
    }
  `]})
export class ProposalNewComponent implements OnDestroy {
  private proposalsService = inject(ProposalsService);
  private toast = inject(ToastService);
  private router = inject(Router);

  currentStep = signal<1 | 2 | 3 | 4>(1);
  
  // Smart Questions Signals
  questions = signal<Question[]>([]);
  questionAnswers = signal<Record<string, string>>({});
  skippedQuestions = signal<Set<string>>(new Set());
  isLoadingQuestions = signal<boolean>(false);
  isQuestionsSubmitting = signal<boolean>(false);

  answeredCount = computed(() => {
    return this.questions().filter(q => {
      const ans = this.questionAnswers()[q.id];
      return ans && ans.trim() !== '' && !this.skippedQuestions().has(q.id);
    }).length;
  });

  percentAnswered = computed(() => {
    const total = this.questions().length;
    return total > 0 ? (this.answeredCount() / total) * 100 : 0;
  });
  
  // File variables
  selectedFile = signal<File | null>(null);
  dragOver = signal<boolean>(false);
  proposalId = signal<string | null>(null);
  
  // Inputs
  formTitle = signal<string>('');
  formCompany = signal<string>('');

  // Polling / checklist states
  private analysisPollingSub?: Subscription;

  ocrStatus = signal<'pending' | 'active' | 'done'>('pending');
  reqStatus = signal<'pending' | 'active' | 'done'>('pending');
  critStatus = signal<'pending' | 'active' | 'done'>('pending');
  healthStatus = signal<'pending' | 'active' | 'done'>('pending');

  // Architectural Priorities (AWS Well-Architected Framework Pillars)
  prioritySecurity = signal<number>(80);
  priorityReliability = signal<number>(80);
  priorityPerformance = signal<number>(70);
  priorityCost = signal<number>(50);
  priorityOperational = signal<number>(60);
  prioritySustainability = signal<number>(40);
  
  // Progress states
  uploadProgress = signal<number>(0);
  isUploading = signal<boolean>(false);
  isAnalyzing = signal<boolean>(false);

  // Generation state
  isGenerating = signal<boolean>(false);

  // Analysis result state
  analysisData = signal<ProposalAnalysis | null>(null);

  // Configure parameters
  selectedTone = signal<string>('professional');
  additionalContext = signal<string>('');
  includeCloudEstimate = signal<boolean>(true);
  
  private estimatorService = inject(CloudEstimatorService);

  // 20 Sections definitions
  sections = [
    // Group A — Core
    { id: 'executive_summary', label: 'Executive Summary', group: 'core', enabled: true },
    { id: 'why_us', label: 'Why Us', group: 'core', enabled: true },
    { id: 'about_us', label: 'Company Profile', group: 'core', enabled: true },
    { id: 'case_studies', label: 'Case Studies', group: 'core', enabled: true },
    
    // Group B — Delivery
    { id: 'understanding_of_requirements', label: 'Understanding of Requirements', group: 'delivery', enabled: true },
    { id: 'proposed_solution', label: 'Proposed Solution', group: 'delivery', enabled: true },
    { id: 'architecture_overview', label: 'Architecture Overview', group: 'delivery', enabled: true },
    { id: 'scope_of_work', label: 'Scope of Work', group: 'delivery', enabled: true },
    
    // Group C — Value
    { id: 'project_plan_and_timeline', label: 'Project Plan & Timeline', group: 'value', enabled: true },
    { id: 'team_structure', label: 'Team Structure', group: 'value', enabled: true },
    { id: 'deliverables', label: 'Deliverables', group: 'value', enabled: true },
    { id: 'client_responsibilities', label: 'Client Responsibilities', group: 'value', enabled: true },
    { id: 'assumptions_and_dependencies', label: 'Assumptions & Dependencies', group: 'value', enabled: true },
    
    // Group D — Compliance
    { id: 'risk_register', label: 'Risk Register', group: 'compliance', enabled: true },
    { id: 'governance_and_reporting', label: 'Governance & Reporting', group: 'compliance', enabled: true },
    { id: 'investment_summary', label: 'Investment Summary', group: 'compliance', enabled: true },
    { id: 'terms_and_conditions', label: 'Terms & Conditions', group: 'compliance', enabled: true },
    { id: 'appendix', label: 'Appendix', group: 'compliance', enabled: true }
  ];

  // Helper check function for templates
  isEnabledFilter = (s: any) => s.enabled;

  // Drag & drop handlers
  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(false);
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      this.handleFile(file);
    }
  }

  onFileSelected(e: any) {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      this.handleFile(file);
    }
  }

  handleFile(file: File) {
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (ext !== '.pdf' && ext !== '.docx') {
      this.toast.error('Only PDF and DOCX files are supported.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      this.toast.error('Maximum file size is 50MB.');
      return;
    }
    this.selectedFile.set(file);
    
    // Auto-fill Proposal Name with filename minus extension
    const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
    this.formTitle.set(nameWithoutExt);
  }

  removeFile() {
    this.selectedFile.set(null);
    this.formTitle.set('');
  }

  submitStep1() {
    if (!this.selectedFile()) return;
    this.isUploading.set(true);
    this.uploadProgress.set(10);
    
    // Simulate upload progress
    const interval = setInterval(() => {
      if (this.uploadProgress() < 90) {
        this.uploadProgress.update(p => p + 10);
      }
    }, 120);

    const formData = new FormData();
    formData.append('file', this.selectedFile()!);
    formData.append('rfpTitle', this.formTitle());
    formData.append('companyName', this.formCompany());
    // Fallback descriptors for service compatibility
    formData.append('subject', 'General');
    formData.append('businessNeeds', '');
    formData.append('priorities', JSON.stringify({
      security: this.prioritySecurity(),
      reliability: this.priorityReliability(),
      performance: this.priorityPerformance(),
      cost: this.priorityCost(),
      operational_excellence: this.priorityOperational(),
      sustainability: this.prioritySustainability()
    }));

    this.proposalsService.create(formData).subscribe({
      next: (res) => {
        clearInterval(interval);
        this.uploadProgress.set(100);
        setTimeout(() => {
          this.isUploading.set(false);
          this.proposalId.set(res.proposal_id);
          this.goToStep2();
        }, 250);
      },
      error: (err) => {
        clearInterval(interval);
        this.isUploading.set(false);
        this.toast.error(err.error?.error || err.message || 'RFP upload and creation failed.');
      }
    });
  }

  goToStep2() {
    const id = this.proposalId();
    if (!id) return;
    
    this.currentStep.set(2);
    this.isAnalyzing.set(true);
    this.ocrStatus.set('active');
    this.reqStatus.set('pending');
    this.critStatus.set('pending');
    this.healthStatus.set('pending');

    // Visual animation steps for UI progress
    let step = 1;
    const visualTimer = setInterval(() => {
      if (step === 1) {
        this.ocrStatus.set('done');
        this.reqStatus.set('active');
        step = 2;
      } else if (step === 2) {
        this.reqStatus.set('done');
        this.critStatus.set('active');
        step = 3;
      } else if (step === 3) {
        this.critStatus.set('done');
        this.healthStatus.set('active');
        step = 4;
        clearInterval(visualTimer);
      }
    }, 3000);

    this.proposalsService.getAnalysis(id).subscribe({
      next: (analysis) => {
        clearInterval(visualTimer);
        this.ocrStatus.set('done');
        this.reqStatus.set('done');
        this.critStatus.set('done');
        this.healthStatus.set('done');
        
        this.analysisData.set(analysis);
        this.isAnalyzing.set(false);
      },
      error: (err) => {
        clearInterval(visualTimer);
        console.warn('RFP Analysis failed, falling back to final request.', err);
        this.ocrStatus.set('done');
        this.reqStatus.set('done');
        this.critStatus.set('done');
        this.healthStatus.set('done');
        
        this.proposalsService.getAnalysis(id).subscribe({
          next: (ana) => {
            this.analysisData.set(ana);
            this.isAnalyzing.set(false);
          },
          error: () => {
            this.toast.error('AI Analysis failed. Please try again.');
            this.isAnalyzing.set(false);
          }
        });
      }
    });
  }

  stopAnalysisPolling() {
    if (this.analysisPollingSub) {
      this.analysisPollingSub.unsubscribe();
      this.analysisPollingSub = undefined;
    }
  }

  ngOnDestroy() {
    this.stopAnalysisPolling();
  }

  goToStep3() {
    const id = this.proposalId();
    if (!id) return;
    this.currentStep.set(3);
    this.loadSmartQuestions(id);
  }

  loadSmartQuestions(id: string) {
    this.isLoadingQuestions.set(true);
    this.proposalsService.getQuestions(id).subscribe({
      next: (res) => {
        this.questions.set(res.questions || []);
        const initialAnswers: Record<string, string> = {};
        (res.questions || []).forEach(q => {
          initialAnswers[q.id] = '';
        });
        this.questionAnswers.set(initialAnswers);
        this.skippedQuestions.set(new Set());
        this.isLoadingQuestions.set(false);
      },
      error: (err) => {
        console.error('Could not load smart questions:', err);
        this.isLoadingQuestions.set(false);
        this.toast.error('Failed to load smart questions.');
      }
    });
  }

  setAnswer(qid: string, val: string) {
    const truncated = val.slice(0, 500);
    this.questionAnswers.update(prev => ({ ...prev, [qid]: truncated }));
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

  skipAllAndContinue() {
    const id = this.proposalId();
    if (!id) return;
    this.questions().forEach(q => {
      this.skippedQuestions().add(q.id);
    });
    this.submitQuestionsStep();
  }

  submitQuestionsStep() {
    const id = this.proposalId();
    if (!id) return;
    this.isQuestionsSubmitting.set(true);

    const payload = Object.keys(this.questionAnswers()).map(qid => ({
      question_id: qid,
      answer: this.skippedQuestions().has(qid) ? null : (this.questionAnswers()[qid] || null)
    }));

    this.proposalsService.submitAnswers(id, payload).subscribe({
      next: () => {
        this.isQuestionsSubmitting.set(false);
        this.currentStep.set(4);
      },
      error: (err) => {
        this.isQuestionsSubmitting.set(false);
        console.error('Failed to submit questions answers:', err);
        this.toast.error('Failed to save answers. Proceeding to configuration...');
        this.currentStep.set(4);
      }
    });
  }

  generateProposal() {
    const id = this.proposalId();
    if (!id) return;
    
    this.isGenerating.set(true);
    
    const config = {
      tone: this.selectedTone(),
      sections_enabled: this.sections.filter(s => s.enabled).map(s => s.id),
      additional_context: this.additionalContext()
    };

    const proceedWithNavigation = () => {
      // Parallel execution of Generate Proposal and Questions trigger using forkJoin
      forkJoin({
        gen: this.proposalsService.generate(id, config),
        questions: this.proposalsService.getQuestions(id)
      }).subscribe({
        next: (res) => {
          sessionStorage.setItem('active_proposal_id', id);
          this.isGenerating.set(false);
          this.toast.success('RFP proposal initialization complete!');
          this.router.navigate([`/proposals/${id}/editor`]);
        },
        error: (err) => {
          console.warn('Generate proposal or questions call failed. Navigating anyway.', err);
          sessionStorage.setItem('active_proposal_id', id);
          this.isGenerating.set(false);
          this.toast.success('RFP proposal initialization complete!');
          this.router.navigate([`/proposals/${id}/editor`]);
        }
      });
    };

    if (this.includeCloudEstimate()) {
      // Save placeholder cloud estimate configuration so it runs automatically in editor
      this.estimatorService.saveEstimate(id, {
        aws_services: [],
        azure_services: [],
        aws_total_monthly: 0,
        azure_total_monthly: 0,
        deployment_profile: 'production',
        recommendation: '',
        include_cloud_estimate: true
      }).subscribe({
        next: () => proceedWithNavigation(),
        error: () => proceedWithNavigation() // navigate even if estimate save fails
      });
    } else {
      proceedWithNavigation();
    }
  }

  // Progress UI Helpers
  getProgressWidth(): number {
    const step = this.currentStep();
    if (step === 1) return 0;
    if (step === 2) return 33;
    if (step === 3) return 66;
    return 100;
  }

  isDeadlineApproaching(dateStr?: string): boolean {
    if (!dateStr) return false;
    const deadline = new Date(dateStr);
    const now = new Date();
    const diffTime = deadline.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays < 7;
  }

  getDonutGradient(score: number): string {
    const color = score >= 75 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444';
    return `conic-gradient(${color} ${score}%, var(--color-border-strong) 0)`;
  }

  getSectionsByGroup(group: string) {
    return this.sections.filter(s => s.group === group);
  }

  selectAllSections(enabled: boolean) {
    this.sections.forEach(s => s.enabled = enabled);
  }
}
export default ProposalNewComponent;
