import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { 
  LucideAngularModule,
  Check, 
  X, 
  CheckCircle,
  XCircle,
  LogOut, 
  LayoutDashboard, 
  PlusCircle, 
  BookOpen, 
  Settings, 
  Sun, 
  Moon, 
  Search, 
  FileText, 
  Trash2, 
  Edit3, 
  ChevronRight, 
  ChevronLeft,
  Clock,
  ThumbsUp,
  ThumbsDown,
  UploadCloud, 
  RefreshCw, 
  AlertTriangle, 
  Info, 
  ArrowRight, 
  Shield, 
  Zap, 
  Database, 
  Download, 
  Save, 
  Plus, 
  HelpCircle,
  Briefcase,
  Menu,
  Bell,
  BarChart2,
  Book,
  Brain,
  Cpu,
  Eye,
  EyeOff,
  List,
  LayoutGrid,
  Calendar,
  Cloud,
  Scale,
  AlertCircle,
  RotateCcw,
  MessageSquare,
  MessageCircle,
  PanelLeft,
  Send,
  BarChart
} from 'lucide-angular';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideAnimations(),
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor])
    ),
    {
      provide: APP_INITIALIZER,
      useFactory: (auth: AuthService, theme: ThemeService) => () => {
        theme.init();
        return auth.loadFromStorage();
      },
      deps: [AuthService, ThemeService],
      multi: true
    },
    importProvidersFrom(
      LucideAngularModule.pick({ 
        Check, 
        X, 
        CheckCircle,
        XCircle,
        LogOut, 
        LayoutDashboard, 
        PlusCircle, 
        BookOpen, 
        Settings, 
        Sun, 
        Moon, 
        Search, 
        FileText, 
        Trash2, 
        Edit3, 
        ChevronRight, 
        ChevronLeft,
        Clock,
        ThumbsUp,
        ThumbsDown,
        UploadCloud, 
        RefreshCw, 
        AlertTriangle, 
        Info, 
        ArrowRight, 
        Shield, 
        Zap, 
        Database, 
        Download, 
        Save, 
        Plus, 
        HelpCircle,
        Briefcase,
        Menu,
        Bell,
        BarChart2,
        Book,
        Brain,
        Cpu,
        Eye,
        EyeOff,
        List,
        LayoutGrid,
        Calendar,
        Cloud,
        Scale,
        AlertCircle,
        RotateCcw,
        MessageSquare,
        MessageCircle,
        PanelLeft,
        Send,
        BarChart
      })
    )
  ]
};
