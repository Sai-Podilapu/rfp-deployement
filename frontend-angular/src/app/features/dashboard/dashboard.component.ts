import { Component, inject, signal, computed, effect, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ProposalsService } from '../../core/services/proposals.service';
import { ExportService } from '../../core/services/export.service';
import { ToastService } from '../../core/services/toast.service';
import { Proposal } from '../../core/models/proposal.model';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, 
    RouterLink, 
    FormsModule, 
    LucideAngularModule, 
    SkeletonComponent, 
    ConfirmDialogComponent
  ],
  template: `
    <div class="dashboard-container animate-fade-in">
      <!-- PAGE HEADER ROW -->
      <div class="page-header-row">
        <h1 class="page-title">My Proposals</h1>
        <a routerLink="/proposals/new" class="btn-primary" id="btn-create-proposal">
          <lucide-icon name="plus" class="btn-icon"></lucide-icon> New Proposal
        </a>
      </div>

      <!-- STATS ROW (4 metric cards) -->
      <section class="stats-grid">
        @if (isLoading()) {
          <app-skeleton type="card"></app-skeleton>
          <app-skeleton type="card"></app-skeleton>
          <app-skeleton type="card"></app-skeleton>
          <app-skeleton type="card"></app-skeleton>
        } @else {
          <!-- Card 1: Total Proposals -->
          <div class="card metric-card" id="stat-total">
            <div class="metric-icon-wrapper">
              <lucide-icon name="file-text" class="metric-icon"></lucide-icon>
            </div>
            <div class="metric-content">
              <span class="metric-label">Total Proposals</span>
              <span class="metric-value">{{ totalProposalsCount() }}</span>
            </div>
          </div>
          
          <!-- Card 2: In Progress -->
          <div class="card metric-card" id="stat-in-progress">
            <div class="metric-icon-wrapper">
              <lucide-icon name="refresh-cw" class="metric-icon"></lucide-icon>
            </div>
            <div class="metric-content">
              <span class="metric-label">In Progress</span>
              <span class="metric-value">{{ inProgressCount() }}</span>
            </div>
          </div>
          
          <!-- Card 3: Completed -->
          <div class="card metric-card" id="stat-completed">
            <div class="metric-icon-wrapper">
              <lucide-icon name="check-circle" class="metric-icon"></lucide-icon>
            </div>
            <div class="metric-content">
              <span class="metric-label">Completed</span>
              <span class="metric-value">{{ completedCount() }}</span>
            </div>
          </div>
          
          <!-- Card 4: This Month -->
          <div class="card metric-card" id="stat-this-month">
            <div class="metric-icon-wrapper">
              <lucide-icon name="calendar" class="metric-icon"></lucide-icon>
            </div>
            <div class="metric-content">
              <span class="metric-label">This Month</span>
              <span class="metric-value">{{ thisMonthCount() }}</span>
            </div>
          </div>
        }
      </section>

      <!-- FILTER + SEARCH BAR -->
      <div class="controls-bar">
        <div class="search-box-wrapper">
          <lucide-icon name="search" class="search-icon"></lucide-icon>
          <input 
            type="text" 
            class="input-field search-input" 
            [ngModel]="searchQuery()" 
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Search proposals..."
            id="input-search">
        </div>
        
        <div class="filter-select-group">
          <!-- Status Filter -->
          <select 
            class="input-field status-select" 
            [ngModel]="statusFilter()" 
            (ngModelChange)="statusFilter.set($event)"
            id="select-status-filter">
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="generating">Generating</option>
            <option value="ready">Ready</option>
            <option value="exported">Exported</option>
          </select>
          
          <!-- Sort Order -->
          <select 
            class="input-field sort-select" 
            [ngModel]="sortOrder()" 
            (ngModelChange)="sortOrder.set($event)"
            id="select-sort-order">
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name-asc">Name A-Z</option>
          </select>
        </div>

        <!-- View Mode Toggle -->
        <div class="view-toggle-group">
          <button 
            type="button" 
            class="toggle-btn" 
            [class.active]="viewMode() === 'table'" 
            (click)="viewMode.set('table')"
            title="Table View"
            id="btn-view-table">
            <lucide-icon name="list" class="toggle-icon"></lucide-icon>
          </button>
          <button 
            type="button" 
            class="toggle-btn" 
            [class.active]="viewMode() === 'grid'" 
            (click)="viewMode.set('grid')"
            title="Card Grid View"
            id="btn-view-grid">
            <lucide-icon name="layout-grid" class="toggle-icon"></lucide-icon>
          </button>
        </div>
      </div>

      <!-- SKELETON LOADING CONTAINER -->
      @if (isLoading()) {
        <div class="loading-state-container">
          @if (viewMode() === 'table') {
            <app-skeleton type="table" [rows]="5"></app-skeleton>
          } @else {
            <div class="skeleton-grid">
              <app-skeleton type="card"></app-skeleton>
              <app-skeleton type="card"></app-skeleton>
              <app-skeleton type="card"></app-skeleton>
            </div>
          }
        </div>
      }

      <!-- EMPTY STATE -->
      @if (!isLoading() && filteredProposals().length === 0) {
        <div class="empty-state-container card" id="empty-state">
          <svg class="empty-illustration" width="120" height="120" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="var(--color-primary)" stroke-width="1.5" stroke-linejoin="round" fill="rgba(99, 102, 241, 0.03)"/>
            <path d="M14 2v6h6" stroke="var(--color-primary)" stroke-width="1.5" stroke-linejoin="round"/>
            <path d="M8 13h8M8 17h6" stroke="var(--color-primary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <!-- Sparkle drawing -->
            <path d="M18 10l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="var(--color-accent)"/>
          </svg>
          <h3 class="empty-title">No proposals found</h3>
          <p class="empty-description">Upload your first RFP and generate a proposal in minutes.</p>
          <a routerLink="/proposals/new" class="btn-primary" id="btn-empty-cta">Create First Proposal &rarr;</a>
        </div>
      }

      <!-- TABLE VIEW -->
      @if (!isLoading() && filteredProposals().length > 0 && viewMode() === 'table') {
        <div class="table-card card animate-fade-in" id="proposals-table-view">
          <div class="table-responsive">
            <table class="proposals-table">
              <thead>
                <tr>
                  <th style="width: 25%;">Proposal Name</th>
                  <th style="width: 22%;">Client</th>
                  <th style="width: 12%;">Status</th>
                  <th style="width: 18%;">Progress</th>
                  <th style="width: 13%;">Created</th>
                  <th style="width: 10%; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (rfp of paginatedProposals(); track rfp.id) {
                  <tr>
                    <td class="col-name">
                      <div style="display: flex; align-items: center; gap: 8px; max-width: 100%;">
                        <span class="proposal-title-text" (click)="openProposal(rfp.id)" [title]="rfp.title || rfp.rfpTitle || 'Untitled Proposal'">
                          {{ rfp.title || rfp.rfpTitle || 'Untitled Proposal' }}
                        </span>
                        <lucide-icon 
                          *ngIf="rfp.cloud_estimate" 
                          name="cloud" 
                          style="width: 14px; height: 14px; color: var(--color-primary); flex-shrink: 0;" 
                          title="Cloud estimate available">
                        </lucide-icon>
                      </div>
                    </td>
                    <td class="col-client">{{ rfp.client || rfp.companyName || 'Unknown Client' }}</td>
                    <td class="col-status">
                      <span [class]="'badge badge-' + getStatusBadgeClass(rfp.status)">
                        @if (rfp.status === 'generating') {
                          <span class="pulsing-dot"></span>
                        }
                        {{ getStatusLabel(rfp.status) }}
                      </span>
                    </td>
                    <td class="col-progress">
                      <div class="progress-info">
                        <span class="progress-text">{{ rfp.sections_done ?? 0 }} / {{ rfp.sections_total ?? 20 }}</span>
                      </div>
                      <div class="progress-bar-bg">
                        <div class="progress-bar-fill" [style.width.%]="getProgressPercent(rfp)"></div>
                      </div>
                    </td>
                    <td class="col-date">{{ rfp.created_at | date:'MMM d, y' }}</td>
                    <td class="col-actions">
                      <div class="actions-group">
                        <button class="action-icon-btn" (click)="openProposal(rfp.id)" title="View Workspace">
                          <lucide-icon name="eye" class="action-icon"></lucide-icon>
                        </button>
                        <button 
                          class="action-icon-btn" 
                          (click)="exportProposal(rfp, $event)" 
                          [disabled]="rfp.status !== 'ready' && rfp.status !== 'exported'"
                          title="Export Proposal">
                          <lucide-icon name="download" class="action-icon"></lucide-icon>
                        </button>
                        <button class="action-icon-btn delete" (click)="deleteProposal(rfp, $event)" title="Delete Proposal">
                          <lucide-icon name="trash-2" class="action-icon"></lucide-icon>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination inside the table card -->
          @if (filteredProposals().length > 0) {
            <div class="pagination-container">
              <span class="pagination-info">
                Showing {{ startIndex() }} to {{ endIndex() }} of {{ filteredProposals().length }} proposals
              </span>
              <div class="pagination-buttons">
                <button 
                  class="pagination-btn" 
                  [disabled]="currentPage() === 1" 
                  (click)="currentPage.set(currentPage() - 1)"
                  title="Previous Page">
                  <lucide-icon name="chevron-left" class="page-icon"></lucide-icon>
                </button>
                
                @for (page of pageNumbers(); track page) {
                  <button 
                    class="pagination-btn" 
                    [class.active]="currentPage() === page" 
                    (click)="currentPage.set(page)">
                    {{ page }}
                  </button>
                }
                
                <button 
                  class="pagination-btn" 
                  [disabled]="currentPage() === totalPages() || totalPages() === 0" 
                  (click)="currentPage.set(currentPage() + 1)"
                  title="Next Page">
                  <lucide-icon name="chevron-right" class="page-icon"></lucide-icon>
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- CARD GRID VIEW -->
      @if (!isLoading() && filteredProposals().length > 0 && viewMode() === 'grid') {
        <div class="grid-view-wrapper">
          <div class="cards-grid animate-fade-in" id="proposals-grid-view">
            @for (rfp of paginatedProposals(); track rfp.id) {
              <div class="card proposal-card" (click)="openProposal(rfp.id)">
                <div class="card-header">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <lucide-icon name="file-text" class="card-file-icon"></lucide-icon>
                    <lucide-icon 
                      *ngIf="rfp.cloud_estimate" 
                      name="cloud" 
                      style="width: 15px; height: 15px; color: var(--color-primary); flex-shrink: 0;" 
                      title="Cloud estimate available">
                    </lucide-icon>
                  </div>
                  <span [class]="'badge badge-' + getStatusBadgeClass(rfp.status)">
                    @if (rfp.status === 'generating') {
                      <span class="pulsing-dot"></span>
                    }
                    {{ getStatusLabel(rfp.status) }}
                  </span>
                </div>
                
                <h3 class="card-title">{{ rfp.title || rfp.rfpTitle || 'Untitled Proposal' }}</h3>
                <p class="card-client">{{ rfp.client || rfp.companyName || 'Unknown Client' }}</p>
                
                <div class="card-progress-section">
                  <div class="card-progress-meta">
                    <span class="progress-label">Progress</span>
                    <span class="progress-value">{{ rfp.sections_done ?? 0 }}/{{ rfp.sections_total ?? 20 }} sections</span>
                  </div>
                  <div class="progress-bar-bg">
                    <div class="progress-bar-fill" [style.width.%]="getProgressPercent(rfp)"></div>
                  </div>
                </div>
                
                <div class="card-footer" (click)="$event.stopPropagation()">
                  <span class="card-date">{{ rfp.created_at | date:'MMM d, y' }}</span>
                  <div class="actions-group">
                    <button class="action-icon-btn" (click)="openProposal(rfp.id)" title="View Workspace">
                      <lucide-icon name="eye" class="action-icon"></lucide-icon>
                    </button>
                    <button 
                      class="action-icon-btn" 
                      (click)="exportProposal(rfp, $event)" 
                      [disabled]="rfp.status !== 'ready' && rfp.status !== 'exported'"
                      title="Export Proposal">
                      <lucide-icon name="download" class="action-icon"></lucide-icon>
                    </button>
                    <button class="action-icon-btn delete" (click)="deleteProposal(rfp, $event)" title="Delete Proposal">
                      <lucide-icon name="trash-2" class="action-icon"></lucide-icon>
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Pagination for grid view -->
          @if (filteredProposals().length > 0) {
            <div class="pagination-container grid-pagination animate-fade-in">
              <span class="pagination-info">
                Showing {{ startIndex() }} to {{ endIndex() }} of {{ filteredProposals().length }} proposals
              </span>
              <div class="pagination-buttons">
                <button 
                  class="pagination-btn" 
                  [disabled]="currentPage() === 1" 
                  (click)="currentPage.set(currentPage() - 1)"
                  title="Previous Page">
                  <lucide-icon name="chevron-left" class="page-icon"></lucide-icon>
                </button>
                
                @for (page of pageNumbers(); track page) {
                  <button 
                    class="pagination-btn" 
                    [class.active]="currentPage() === page" 
                    (click)="currentPage.set(page)">
                    {{ page }}
                  </button>
                }
                
                <button 
                  class="pagination-btn" 
                  [disabled]="currentPage() === totalPages() || totalPages() === 0" 
                  (click)="currentPage.set(currentPage() + 1)"
                  title="Next Page">
                  <lucide-icon name="chevron-right" class="page-icon"></lucide-icon>
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- MODAL CONFIRM DIALOG -->
    <app-confirm-dialog
      [isOpen]="showDeleteConfirm()"
      title="Delete Proposal"
      [message]="'Are you sure you want to permanently delete proposal \\'' + (proposalToDelete()?.title || proposalToDelete()?.rfpTitle || 'Untitled') + '\\'? This action cannot be undone.'"
      confirmLabel="Delete"
      [confirmDanger]="true"
      (confirmed)="onConfirmDelete()"
      (cancelled)="onCancelDelete()">
    </app-confirm-dialog>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    .dashboard-container {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 28px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      overflow: hidden;
      box-sizing: border-box;
    }
    
    .page-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      box-sizing: border-box;
      gap: 16px;
    }

    .page-header-row .btn-primary {
      flex-shrink: 0;
    }
    
    .page-title {
      font-family: 'Sora', var(--font-sans);
      font-size: 28px;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0;
    }
    
    /* Stats row */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 8px;
      
      @media (max-width: 1300px) {
        grid-template-columns: repeat(2, 1fr);
      }
      @media (max-width: 576px) {
        grid-template-columns: 1fr;
      }
    }
    
    .metric-card {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 18px 20px;
      border-radius: var(--radius-lg);
      background: linear-gradient(135deg, rgba(26, 26, 36, 0.4) 0%, rgba(34, 34, 58, 0.2) 100%);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--color-border);
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      position: relative;
      overflow: hidden;
      
      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 4px;
        height: 100%;
        background-color: var(--color-primary);
        transition: width 0.2s ease;
      }
      
      &:hover {
        transform: translateY(-4px);
        box-shadow: var(--shadow-md);
        border-color: rgba(99, 102, 241, 0.3);
        background: linear-gradient(135deg, rgba(26, 26, 36, 0.6) 0%, rgba(34, 34, 58, 0.4) 100%);
        
        &::before {
          width: 6px;
        }

        .metric-icon-wrapper {
          transform: scale(1.1);
          background-color: var(--color-primary-light);
        }
      }
      
      /* Distinct Card Colors */
      &#stat-total {
        &::before { background-color: var(--color-primary); }
        &:hover { border-color: rgba(99, 102, 241, 0.4); }
        .metric-icon-wrapper {
          color: var(--color-primary);
          background-color: rgba(99, 102, 241, 0.08);
        }
      }
      
      &#stat-in-progress {
        &::before { background-color: var(--color-warning); }
        &:hover { border-color: rgba(245, 158, 11, 0.4); }
        .metric-icon-wrapper {
          color: var(--color-warning);
          background-color: rgba(245, 158, 11, 0.08);
        }
      }
      
      &#stat-completed {
        &::before { background-color: var(--color-success); }
        &:hover { border-color: rgba(16, 185, 129, 0.4); }
        .metric-icon-wrapper {
          color: var(--color-success);
          background-color: rgba(16, 185, 129, 0.08);
        }
      }
      
      &#stat-this-month {
        &::before { background-color: var(--color-info); }
        &:hover { border-color: rgba(59, 130, 246, 0.4); }
        .metric-icon-wrapper {
          color: var(--color-info);
          background-color: rgba(59, 130, 246, 0.08);
        }
      }
      
      .metric-icon-wrapper {
        width: 48px;
        height: 48px;
        border-radius: var(--radius-md);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      }
      
      .metric-icon {
        width: 22px;
        height: 22px;
      }
      
      .metric-content {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      
      .metric-label {
        font-size: 11px;
        color: var(--color-text-secondary);
        text-transform: uppercase;
        letter-spacing: 1px;
        font-weight: 700;
        white-space: normal;
        word-break: break-word;
      }
      
      .metric-value {
        font-family: 'Sora', var(--font-sans);
        font-size: 32px;
        font-weight: 700;
        color: var(--color-text-primary);
        line-height: 1.1;
      }
    }
    
    /* Controls bar */
    .controls-bar {
      display: flex;
      gap: 12px;
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 12px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      
      @media (max-width: 767px) {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
      }
    }
    
    .search-box-wrapper {
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      box-sizing: border-box;
      
      .search-icon {
        position: absolute;
        left: 14px;
        width: 16px;
        height: 16px;
        color: var(--color-text-muted);
        pointer-events: none;
      }
      
      .search-input {
        padding-left: 40px;
        width: 100%;
        height: 42px;
      }
      
      @media (max-width: 767px) {
        width: 100%;
      }
    }
    
    .filter-select-group {
      display: flex;
      gap: 12px;
      flex-shrink: 0;
      box-sizing: border-box;
      
      .status-select, .sort-select {
        height: 42px;
        width: auto;
        flex-shrink: 0;
        cursor: pointer;
        padding-right: 32px;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%238888AA'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 12px center;
        background-size: 14px;
        appearance: none;
        box-sizing: border-box;
      }
      
      @media (max-width: 767px) {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        
        .status-select, .sort-select {
          width: 100%;
        }
      }
    }
    
    .view-toggle-group {
      display: flex;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      background-color: var(--color-bg-surface);
      height: 42px;
      flex-shrink: 0;
      
      @media (max-width: 767px) {
        display: none !important;
      }
      
      .toggle-btn {
        background: transparent;
        border: none;
        padding: 0 14px;
        color: var(--color-text-muted);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
        
        &:hover {
          color: var(--color-text-primary);
          background-color: var(--color-bg-hover);
        }
        
        &.active {
          color: var(--color-primary);
          background-color: var(--color-primary-light);
        }
      }
      
      .toggle-icon {
        width: 18px;
        height: 18px;
      }
    }
    
    /* Loading & skeletons */
    .loading-state-container {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    
    .skeleton-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      
      @media (max-width: 992px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      @media (max-width: 576px) {
        grid-template-columns: 1fr;
      }
    }
    
    /* Table View */
    .table-card {
      padding: 0;
      overflow: hidden;
      background-color: var(--color-bg-surface);
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    
    .table-responsive {
      width: 100%;
      overflow-x: auto;
      box-sizing: border-box;
    }
    
    .proposals-table {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      text-align: left;
      font-size: 14.5px;
      box-sizing: border-box;
      
      th {
        padding: 16px 20px;
        background-color: rgba(0, 0, 0, 0.1);
        color: var(--color-text-secondary);
        font-weight: 600;
        border-bottom: 1px solid var(--color-border);
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      td {
        padding: 16px 20px;
        border-bottom: 1px solid var(--color-border);
        color: var(--color-text-primary);
        vertical-align: middle;
      }
      
      tr:last-child td {
        border-bottom: none;
      }
      
      tbody tr {
        transition: background-color 0.15s ease;
        
        &:hover {
          background-color: var(--color-bg-hover);
        }
      }
    }
    
    .proposal-title-text {
      font-weight: 600;
      cursor: pointer;
      color: var(--color-text-primary);
      transition: color 0.15s;
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      
      &:hover {
        color: var(--color-primary);
        text-decoration: underline;
      }
    }
    
    .col-client {
      color: var(--color-text-secondary);
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    
    .col-status {
      .pulsing-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: var(--color-warning);
        margin-right: 6px;
        animation: pulseDot 1.2s infinite ease-in-out;
      }
    }
    
    @keyframes pulseDot {
      0% { transform: scale(0.8); opacity: 0.5; }
      50% { transform: scale(1.2); opacity: 1; }
      100% { transform: scale(0.8); opacity: 0.5; }
    }
    
    .col-progress {
      display: flex;
      flex-direction: column;
      gap: 6px;
      
      .progress-info {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--color-text-secondary);
      }
    }
    
    .progress-bar-bg {
      width: 100%;
      height: 4px;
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
    
    .col-date {
      color: var(--color-text-muted);
      font-size: 13.5px;
    }
    
    .actions-group {
      display: flex;
      gap: 6px;
      justify-content: flex-end;
      align-items: center;
    }
    
    .action-icon-btn {
      background: transparent;
      border: 1px solid var(--color-border);
      color: var(--color-text-secondary);
      width: 34px;
      height: 34px;
      border-radius: var(--radius-md);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      
      &:hover:not([disabled]) {
        border-color: var(--color-primary);
        color: var(--color-primary);
        background-color: var(--color-primary-light);
        transform: translateY(-1.5px);
        box-shadow: 0 4px 10px rgba(99, 102, 241, 0.15);
      }
      
      &[disabled] {
        opacity: 0.25;
        cursor: not-allowed;
      }
      
      &.delete:hover:not([disabled]) {
        border-color: var(--color-error);
        color: var(--color-error);
        background-color: var(--color-error-light);
        box-shadow: 0 4px 10px rgba(239, 68, 68, 0.15);
      }
      
      .action-icon {
        width: 16px;
        height: 16px;
      }
    }
    
    /* Card Grid View */
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      
      @media (max-width: 1024px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      @media (max-width: 767px) {
        grid-template-columns: 1fr;
      }
    }
    
    .proposal-card {
      background-color: var(--color-bg-surface);
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      cursor: pointer;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      
      &:hover {
        transform: translateY(-2px) scale(1.01);
        box-shadow: var(--shadow-md);
        border-color: var(--color-primary);
      }
      
      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        
        .card-file-icon {
          width: 20px;
          height: 20px;
          color: var(--color-primary);
        }
      }
      
      .card-title {
        font-family: 'Sora', var(--font-sans);
        font-size: 16px;
        font-weight: 600;
        color: var(--color-text-primary);
        margin: 0;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
        height: 44px;
      }
      
      .card-client {
        font-size: 14px;
        color: var(--color-text-secondary);
        margin: 0;
        font-weight: 500;
      }
      
      .card-progress-section {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 4px;
        
        .card-progress-meta {
          display: flex;
          justify-content: space-between;
          font-size: 12.5px;
          font-weight: 600;
          
          .progress-label {
            color: var(--color-text-muted);
          }
          .progress-value {
            color: var(--color-text-secondary);
          }
        }
      }
      
      .card-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 10px;
        padding-top: 14px;
        border-top: 1px solid var(--color-border);
        
        .card-date {
          font-size: 12.5px;
          color: var(--color-text-muted);
        }
      }
    }
    
    /* Empty State */
    .empty-state-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 64px 32px;
      text-align: center;
      background-color: var(--color-bg-surface);
      
      .empty-illustration {
        margin-bottom: 20px;
        filter: drop-shadow(0 4px 12px rgba(99, 102, 241, 0.15));
      }
      
      .empty-title {
        font-family: 'Sora', var(--font-sans);
        font-size: 20px;
        font-weight: 700;
        color: var(--color-text-primary);
        margin: 0 0 8px 0;
      }
      
      .empty-description {
        font-size: 14.5px;
        color: var(--color-text-secondary);
        margin: 0 0 24px 0;
        max-width: 380px;
        line-height: 1.5;
      }
    }

    /* Pagination Styles */
    .pagination-container {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      border-top: 1px solid var(--color-border);
      background-color: var(--color-bg-surface);
      gap: 16px;
      
      @media (max-width: 600px) {
        flex-direction: column;
        gap: 12px;
        align-items: center;
        text-align: center;
      }
    }
    
    .grid-pagination {
      margin-top: 20px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    
    .pagination-info {
      font-size: 13.5px;
      color: var(--color-text-secondary);
      font-weight: 500;
    }
    
    .pagination-buttons {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    .pagination-btn {
      background: transparent;
      border: 1px solid var(--color-border);
      color: var(--color-text-secondary);
      min-width: 34px;
      height: 34px;
      border-radius: var(--radius-md);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13.5px;
      font-weight: 600;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      padding: 0 6px;
      
      &:hover:not([disabled]) {
        border-color: var(--color-primary);
        color: var(--color-primary);
        background-color: var(--color-primary-light);
        transform: translateY(-1px);
      }
      
      &.active {
        background: var(--color-primary);
        color: #ffffff;
        border-color: var(--color-primary);
        box-shadow: var(--shadow-glow);
      }
      
      &[disabled] {
        opacity: 0.3;
        cursor: not-allowed;
      }
      
      .page-icon {
        width: 16px;
        height: 16px;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private proposalsService = inject(ProposalsService);
  private exportService = inject(ExportService);
  private toast = inject(ToastService);
  private router = inject(Router);

  proposals = signal<Proposal[]>([]);
  isLoading = signal<boolean>(true);
  
  searchQuery = signal<string>('');
  statusFilter = signal<string>('all');
  sortOrder = signal<'newest' | 'oldest' | 'name-asc'>('newest');
  viewMode = signal<'table' | 'grid'>('table');

  // Pagination state signals
  currentPage = signal<number>(1);
  pageSize = signal<number>(5);

  constructor() {
    effect(() => {
      // Access signals to track as dependencies
      this.searchQuery();
      this.statusFilter();
      this.sortOrder();
      
      // Reset page back to 1 on filter/search change
      this.currentPage.set(1);
    }, { allowSignalWrites: true });
  }

  @HostListener('window:resize')
  onResize() {
    this.checkViewMode();
  }

  private checkViewMode() {
    if (window.innerWidth < 768) {
      this.viewMode.set('grid');
    }
  }

  // Deletion Modal state signals
  proposalToDelete = signal<Proposal | null>(null);
  showDeleteConfirm = signal<boolean>(false);

  // Stats Card computeds
  totalProposalsCount = computed(() => this.proposals().length);
  
  inProgressCount = computed(() => {
    return this.proposals().filter(p => {
      const status = p.status || 'draft';
      return status === 'generating' || status === 'draft';
    }).length;
  });

  completedCount = computed(() => {
    return this.proposals().filter(p => {
      const status = p.status || 'draft';
      return status === 'ready' || status === 'exported';
    }).length;
  });

  thisMonthCount = computed(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    return this.proposals().filter(p => {
      if (!p.created_at) return false;
      const d = new Date(p.created_at);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    }).length;
  });

  // Filtered and sorted proposals
  filteredProposals = computed(() => {
    let list = [...this.proposals()];
    
    // 1. Search Query Filter
    const query = this.searchQuery().toLowerCase().trim();
    if (query) {
      list = list.filter(p => {
        const title = (p.title || p.rfpTitle || '').toLowerCase();
        const client = (p.client || p.companyName || '').toLowerCase();
        return title.includes(query) || client.includes(query);
      });
    }
    
    // 2. Status Filter
    const status = this.statusFilter().toLowerCase();
    if (status !== 'all') {
      list = list.filter(p => (p.status || 'draft').toLowerCase() === status);
    }
    
    // 3. Sort Order
    const sort = this.sortOrder();
    if (sort === 'newest') {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (sort === 'oldest') {
      list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    } else if (sort === 'name-asc') {
      list.sort((a, b) => {
        const titleA = (a.title || a.rfpTitle || '').toLowerCase();
        const titleB = (b.title || b.rfpTitle || '').toLowerCase();
        return titleA.localeCompare(titleB);
      });
    }
    
    return list;
  });

  // Paginated computeds
  totalPages = computed(() => Math.ceil(this.filteredProposals().length / this.pageSize()));
  
  pageNumbers = computed(() => {
    const pages: number[] = [];
    for (let i = 1; i <= this.totalPages(); i++) {
      pages.push(i);
    }
    return pages;
  });

  startIndex = computed(() => {
    if (this.filteredProposals().length === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  endIndex = computed(() => {
    return Math.min(this.currentPage() * this.pageSize(), this.filteredProposals().length);
  });

  paginatedProposals = computed(() => {
    const list = this.filteredProposals();
    const start = (this.currentPage() - 1) * this.pageSize();
    return list.slice(start, start + this.pageSize());
  });

  ngOnInit() {
    this.loadProposals();
    this.checkViewMode();
  }

  loadProposals() {
    this.isLoading.set(true);
    this.proposalsService.getAll().subscribe({
      next: (data) => {
        this.proposals.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.toast.error('Failed to load proposals database.');
        this.isLoading.set(false);
      }
    });
  }

  openProposal(id: string) {
    this.router.navigate([`/proposals/${id}/editor`]);
  }

  exportProposal(rfp: Proposal, event: Event) {
    event.stopPropagation();
    this.toast.info('Generating PDF export, please wait...');
    this.exportService.exportProposal(rfp.id, { format: 'pdf' }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${rfp.title || rfp.rfpTitle || 'proposal'}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.toast.success('Proposal exported successfully.');
      },
      error: () => {
        this.toast.error('Failed to export proposal.');
      }
    });
  }

  deleteProposal(rfp: Proposal, event: Event) {
    event.stopPropagation();
    this.proposalToDelete.set(rfp);
    this.showDeleteConfirm.set(true);
  }

  onConfirmDelete() {
    const rfp = this.proposalToDelete();
    if (!rfp) return;
    
    this.showDeleteConfirm.set(false);
    this.proposalsService.delete(rfp.id).subscribe({
      next: () => {
        this.toast.success('Proposal deleted successfully.');
        this.proposals.update(current => current.filter(p => p.id !== rfp.id));
        this.proposalToDelete.set(null);
      },
      error: () => {
        this.toast.error('Could not delete proposal.');
        this.proposalToDelete.set(null);
      }
    });
  }

  onCancelDelete() {
    this.showDeleteConfirm.set(false);
    this.proposalToDelete.set(null);
  }

  // UI Helpers
  getStatusBadgeClass(status?: string): string {
    switch (status) {
      case 'generating': return 'warning';
      case 'ready': return 'success';
      case 'exported': return 'primary';
      case 'draft':
      default:
        return 'muted';
    }
  }

  getStatusLabel(status?: string): string {
    if (!status) return 'Draft';
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  getProgressPercent(rfp: Proposal): number {
    const done = rfp.sections_done ?? 0;
    const total = rfp.sections_total ?? 20;
    if (total === 0) return 0;
    return Math.round((done / total) * 100);
  }
}
export default DashboardComponent;
