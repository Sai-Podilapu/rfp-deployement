import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './shared/components/app-shell/app-shell.component';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/landing/landing.component') },
  { path: 'login', loadComponent: () => import('./features/auth/auth.component') },
  { path: 'register', loadComponent: () => import('./features/auth/auth.component') },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component'), data: { title: 'Dashboard' } },
      { path: 'chat', loadComponent: () => import('./features/chat/chat.component'), data: { title: 'Prism AI' } },
      { path: 'chat/:proposalId', loadComponent: () => import('./features/chat/chat.component'), data: { title: 'Prism AI' } },
      { path: 'proposals/new', loadComponent: () => import('./features/proposal-new/proposal-new.component'), data: { title: 'New Proposal' } },
      { path: 'proposals/:id/editor', loadComponent: () => import('./features/proposal-editor/proposal-editor.component'), data: { title: 'Edit Proposal' } },
      { path: 'proposals/:id/cloud-estimate', loadComponent: () => import('./features/cloud-estimator/cloud-estimator.component'), data: { title: 'Cloud Estimate' } },
      { path: 'knowledge-base', loadComponent: () => import('./features/knowledge-base/knowledge-base.component'), data: { title: 'Knowledge Base' } },
      { 
        path: 'settings', 
        loadComponent: () => import('./features/settings/settings.component'), 
        data: { title: 'Settings' },
        children: [
          { path: '', redirectTo: 'company', pathMatch: 'full' },
          { path: 'company', loadComponent: () => import('./features/settings/company-settings.component') },
          { path: 'account', loadComponent: () => import('./features/settings/account-settings.component') },
          { path: 'knowledge', redirectTo: '/knowledge-base', pathMatch: 'full' }
        ]
      },
    ]
  },
  { path: '**', redirectTo: '' }
];
export default routes;
