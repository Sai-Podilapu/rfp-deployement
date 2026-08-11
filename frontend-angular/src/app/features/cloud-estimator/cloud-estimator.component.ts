import { Component, OnInit, OnDestroy, inject, signal, computed, input, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { CloudEstimatorService } from '../../core/services/cloud-estimator.service';
import { ToastService } from '../../core/services/toast.service';
import { SERVICE_CATALOG, CatalogService } from './service-catalog';

export interface CloudService {
  id: string;
  service_name: string;
  category: 'Compute' | 'Database' | 'Storage' | 'Network' | 'AI/ML' | 'Security' | 'DevOps';
  purpose: string;
  recommended_tier: string;
  quantity: number;
  unit: string;
  adjustable: boolean;
  min: number;
  max: number;
  unit_price?: number;
  monthly_cost?: number;
  pricing_url?: string;
  price_source?: 'api' | 'cached';
  isRemoved?: boolean;
  removeTimeout?: any;
}

export interface PricingData {
  aws_total_monthly: number;
  azure_total_monthly: number;
  aws_services: CloudService[];
  azure_services: CloudService[];
  recommendation: string;
  last_updated: string;
}

export interface EstimateConfig {
  application_type: string;
  description: string;
  deployment_profile: 'development' | 'staging' | 'production';
  recommended_services: {
    aws: CloudService[];
    azure: CloudService[];
  };
}

@Component({
  selector: 'app-cloud-estimator',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './cloud-estimator.component.html',
  styleUrls: ['./cloud-estimator.component.css']
})
export class CloudEstimatorComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private estimatorService = inject(CloudEstimatorService);
  private toastService = inject(ToastService);

  @Input() proposalId?: string;

  // Signals
  estimateConfig = signal<EstimateConfig | null>(null);
  pricingData = signal<PricingData | null>(null);
  activeProvider = signal<'aws' | 'azure' | 'compare'>('compare');
  deploymentProfile = signal<'development' | 'staging' | 'production'>('production');
  isDetecting = signal<boolean>(false);
  isFetchingPrices = signal<boolean>(false);
  isLoading = computed(() => this.isDetecting() || this.isFetchingPrices());
  isPricingLoading = signal(false);
  hasApiError = signal(false);
  error = signal<string | null>(null);

  // Mutable copies of services
  awsServices = signal<CloudService[]>([]);
  azureServices = signal<CloudService[]>([]);

  // Catalog for additions
  catalog = SERVICE_CATALOG;
  isAddModalOpen = false;
  searchQuery = '';
  addModalProvider: 'aws' | 'azure' = 'aws';

  // Dropdowns for tiers
  activeTierDropdown = signal<{ serviceId: string; provider: 'aws' | 'azure' } | null>(null);

  // Computed totals (update instantly when quantities/tiers change)
  awsTotal = computed(() =>
    this.awsServices()
      .filter(s => !s.isRemoved)
      .reduce((sum, s) => sum + (s.unit_price ?? 0) * s.quantity, 0)
  );

  azureTotal = computed(() =>
    this.azureServices()
      .filter(s => !s.isRemoved)
      .reduce((sum, s) => sum + (s.unit_price ?? 0) * s.quantity, 0)
  );

  awsAnnual = computed(() => this.awsTotal() * 12);
  azureAnnual = computed(() => this.azureTotal() * 12);
  cheaperProvider = computed(() => this.awsTotal() <= this.azureTotal() ? 'aws' : 'azure');
  savingsAmount = computed(() => Math.abs(this.awsTotal() - this.azureTotal()));
  savingsAnnual = computed(() => this.savingsAmount() * 12);

  winnerBannerText = computed(() => {
    const aws = this.awsTotal();
    const azure = this.azureTotal();
    const diff = Math.abs(aws - azure);
    const diffPct = aws > 0 ? (diff / aws) : 0;
    if (diffPct < 0.05) {
      return '≈ Similar pricing';
    }
    const savings = diff.toFixed(2);
    const savingsAnn = (diff * 12).toFixed(0);
    if (aws < azure) {
      return `☁ AWS saves you $${savings}/month ($${savingsAnn}/year)`;
    } else {
      return `🔷 Azure saves you $${savings}/month ($${savingsAnn}/year)`;
    }
  });

  winnerBannerClass = computed(() => {
    const aws = this.awsTotal();
    const azure = this.azureTotal();
    const diff = Math.abs(aws - azure);
    const diffPct = aws > 0 ? (diff / aws) : 0;
    if (diffPct < 0.05) {
      return 'neutral-win';
    }
    return aws < azure ? 'aws-win' : 'azure-win';
  });

  // Category breakdown for horizontal CSS bar chart
  categoryCosts = computed(() => {
    const categories: ('Compute' | 'Database' | 'Storage' | 'Network' | 'AI/ML' | 'Security' | 'DevOps')[] =
      ['Compute', 'Database', 'Storage', 'Network', 'AI/ML', 'Security', 'DevOps'];

    return categories.map(cat => {
      const awsCost = this.awsServices()
        .filter(s => s.category === cat && !s.isRemoved)
        .reduce((sum, s) => sum + (s.unit_price ?? 0) * s.quantity, 0);

      const azureCost = this.azureServices()
        .filter(s => s.category === cat && !s.isRemoved)
        .reduce((sum, s) => sum + (s.unit_price ?? 0) * s.quantity, 0);

      return { category: cat, awsCost, azureCost };
    });
  });

  maxCategoryCost = computed(() => {
    const costs = this.categoryCosts();
    let max = 0;
    for (const c of costs) {
      if (c.awsCost > max) max = c.awsCost;
      if (c.azureCost > max) max = c.azureCost;
    }
    return max > 0 ? max : 1;
  });

  // Equivalent service pairs for the Comparison Table
  comparisonPairs = computed(() => {
    const awsList = this.awsServices().filter(s => !s.isRemoved);
    const azureList = this.azureServices().filter(s => !s.isRemoved);
    const pairs: {
      category: string;
      awsName: string;
      awsCost: number;
      azureName: string;
      azureCost: number;
      winner: 'aws' | 'azure' | 'equal';
    }[] = [];

    // Group by category to build pairs
    const categories: ('Compute' | 'Database' | 'Storage' | 'Network' | 'AI/ML' | 'Security' | 'DevOps')[] =
      ['Compute', 'Database', 'Storage', 'Network', 'AI/ML', 'Security', 'DevOps'];

    categories.forEach(cat => {
      const catAws = awsList.filter(s => s.category === cat);
      const catAzure = azureList.filter(s => s.category === cat);
      const maxLen = Math.max(catAws.length, catAzure.length);

      for (let i = 0; i < maxLen; i++) {
        const awsService = catAws[i];
        const azureService = catAzure[i];

        if (awsService || azureService) {
          const awsCost = awsService ? (awsService.unit_price ?? 0) * awsService.quantity : 0;
          const azureCost = azureService ? (azureService.unit_price ?? 0) * azureService.quantity : 0;
          let winner: 'aws' | 'azure' | 'equal' = 'equal';
          if (awsService && azureService) {
            winner = awsCost < azureCost ? 'aws' : (awsCost > azureCost ? 'azure' : 'equal');
          } else if (awsService) {
            winner = 'aws';
          } else {
            winner = 'azure';
          }

          pairs.push({
            category: cat,
            awsName: awsService ? `${awsService.service_name} (${awsService.recommended_tier} x${awsService.quantity})` : '—',
            awsCost,
            azureName: azureService ? `${azureService.service_name} (${azureService.recommended_tier} x${azureService.quantity})` : '—',
            azureCost,
            winner
          });
        }
      }
    });

    return pairs;
  });

  ngOnInit() {
    if (!this.proposalId) {
      const routeId = this.route.snapshot.paramMap.get('id');
      if (routeId) {
        this.proposalId = routeId;
      }
    }

    if (this.proposalId) {
      this.loadEstimate();
    } else {
      this.toastService.error('Proposal ID not provided');
    }
  }

  ngOnDestroy() {
    // Clear any active timeouts
    this.awsServices().forEach(s => {
      if (s.removeTimeout) clearTimeout(s.removeTimeout);
    });
    this.azureServices().forEach(s => {
      if (s.removeTimeout) clearTimeout(s.removeTimeout);
    });
  }

  loadEstimate() {
    if (!this.proposalId) return;
    this.isDetecting.set(true);
    this.isFetchingPrices.set(false);
    this.error.set(null);
    this.hasApiError.set(false);

    this.estimatorService.getEstimate(this.proposalId).subscribe({
      next: (res) => {
        if (res.success && res.estimate) {
          // Found saved estimate
          const est = res.estimate;
          this.deploymentProfile.set(est.deployment_profile || 'production');
          this.awsServices.set(est.aws_services || []);
          this.azureServices.set(est.azure_services || []);
          this.pricingData.set({
            aws_total_monthly: est.aws_total_monthly || 0,
            azure_total_monthly: est.azure_total_monthly || 0,
            aws_services: est.aws_services || [],
            azure_services: est.azure_services || [],
            recommendation: est.recommendation || '',
            last_updated: est.last_updated || new Date().toISOString()
          });
          this.estimateConfig.set({
            application_type: est.application_type || 'Custom Workload',
            description: est.description || '',
            deployment_profile: est.deployment_profile || 'production',
            recommended_services: {
              aws: est.aws_services || [],
              azure: est.azure_services || []
            }
          });
          this.isDetecting.set(false);
        } else {
          // No saved estimate, trigger AI analysis
          this.runAiAnalysis();
        }
      },
      error: (err) => {
        console.error('Failed to load saved estimate, running AI detection', err);
        this.runAiAnalysis();
      }
    });
  }

  runAiAnalysis() {
    if (!this.proposalId) return;
    this.isDetecting.set(true);
    this.isFetchingPrices.set(false);
    this.error.set(null);
    this.hasApiError.set(false);

    this.estimatorService.analyzeRfp(this.proposalId).subscribe({
      next: (res) => {
        if (res.success) {
          const config: EstimateConfig = {
            application_type: res.application_type,
            description: res.description,
            deployment_profile: res.deployment_profile || 'production',
            recommended_services: res.recommended_services
          };
          this.estimateConfig.set(config);
          this.deploymentProfile.set(config.deployment_profile);
          
          // Set initial mutable arrays
          this.awsServices.set(JSON.parse(JSON.stringify(config.recommended_services.aws)));
          this.azureServices.set(JSON.parse(JSON.stringify(config.recommended_services.azure)));

          // Now fetch pricing
          this.isDetecting.set(false);
          this.fetchPrices();
        } else {
          this.isDetecting.set(false);
          this.error.set('AI Analysis failed. Reverting to manual adding.');
          this.toastService.error('AI Analysis failed. Reverting to manual adding.');
        }
      },
      error: (err) => {
        console.error(err);
        this.isDetecting.set(false);
        this.error.set('Failed to analyze RFP requirements.');
        this.toastService.error('Failed to analyze RFP requirements.');
      }
    });
  }

  fetchPrices() {
    if (!this.proposalId || !this.estimateConfig()) return;
    this.isFetchingPrices.set(true);
    this.error.set(null);
    this.hasApiError.set(false);

    const payload = {
      application_type: this.estimateConfig()!.application_type,
      aws: this.awsServices().map(s => ({ id: s.id, recommended_tier: s.recommended_tier, quantity: s.quantity })),
      azure: this.azureServices().map(s => ({ id: s.id, recommended_tier: s.recommended_tier, quantity: s.quantity }))
    };

    this.estimatorService.fetchPrices(this.proposalId, payload).subscribe({
      next: (res) => {
        this.pricingData.set(res);
        
        // Merge pricing info into our local mutable lists
        const awsPricing = res.aws_services || [];
        this.awsServices.update(list => 
          list.map(s => {
            const match = awsPricing.find((ap: any) => ap.id === s.id);
            return match ? { ...s, unit_price: match.unit_price, monthly_cost: match.monthly_cost, price_source: match.price_source } : s;
          })
        );

        const azurePricing = res.azure_services || [];
        this.azureServices.update(list => 
          list.map(s => {
            const match = azurePricing.find((ap: any) => ap.id === s.id);
            return match ? { ...s, unit_price: match.unit_price, monthly_cost: match.monthly_cost, price_source: match.price_source } : s;
          })
        );

        // Check if any service used cached price
        const hasCached = res.aws_services?.some((s: any) => s.price_source === 'cached') || 
                          res.azure_services?.some((s: any) => s.price_source === 'cached');
        if (hasCached) {
          this.hasApiError.set(true);
        }

        this.isFetchingPrices.set(false);
        this.isPricingLoading.set(false);
      },
      error: (err) => {
        console.error('Pricing API failed', err);
        this.isFetchingPrices.set(false);
        this.isPricingLoading.set(false);
        this.hasApiError.set(true);
        this.toastService.warning('Using cached catalog fallback prices.');
      }
    });
  }

  recalculate() {
    this.isPricingLoading.set(true);
    this.fetchPrices();
  }

  saveEstimate() {
    if (!this.proposalId) return;
    this.isDetecting.set(true);

    const payload = {
      application_type: this.estimateConfig()?.application_type || 'Custom Workload',
      description: this.estimateConfig()?.description || '',
      deployment_profile: this.deploymentProfile(),
      aws_services: this.awsServices().filter(s => !s.isRemoved),
      azure_services: this.azureServices().filter(s => !s.isRemoved),
      aws_total_monthly: this.awsTotal(),
      azure_total_monthly: this.azureTotal(),
      recommendation: this.pricingData()?.recommendation || ''
    };

    this.estimatorService.saveEstimate(this.proposalId, payload).subscribe({
      next: (res) => {
        this.isDetecting.set(false);
        this.toastService.success('Cloud Cost Estimate saved successfully!');
      },
      error: (err) => {
        console.error(err);
        this.isDetecting.set(false);
        this.toastService.error('Failed to save estimate configuration.');
      }
    });
  }

  // Adjustments & Steppers
  changeQuantity(service: CloudService, amount: number, provider: 'aws' | 'azure') {
    const list = provider === 'aws' ? this.awsServices : this.azureServices;
    list.update(items =>
      items.map(item => {
        if (item.id === service.id) {
          const newQty = Math.max(item.min, Math.min(item.max, item.quantity + amount));
          return { ...item, quantity: newQty, monthly_cost: (item.unit_price ?? 0) * newQty };
        }
        return item;
      })
    );
  }

  toggleProvider(provider: 'aws' | 'azure' | 'compare') {
    this.activeProvider.set(provider);
  }

  // Environment Profile Preset Toggle
  setProfile(profile: 'development' | 'staging' | 'production') {
    this.deploymentProfile.set(profile);
    const config = this.estimateConfig();
    if (!config) return;

    const adjustServices = (services: CloudService[], provider: 'aws' | 'azure') => {
      const originalServices = config.recommended_services[provider];
      
      return services.map(s => {
        // Find corresponding original service definition
        const original = originalServices.find(orig => orig.id === s.id) || s;
        const catalogItem = this.catalog[provider].find(c => c.id === (s.id.split('_')[0]));

        let qty = original.quantity;
        let tier = original.recommended_tier;

        if (profile === 'development') {
          // Half quantity, choose smaller tier (index 0 or 1)
          qty = Math.max(s.min, Math.floor(original.quantity / 2));
          if (catalogItem && catalogItem.tiers.length > 0) {
            tier = catalogItem.tiers[0].name;
          }
        } else if (profile === 'staging') {
          // Medium tier
          if (catalogItem && catalogItem.tiers.length > 1) {
            tier = catalogItem.tiers[Math.floor(catalogItem.tiers.length / 2)].name;
          }
        }

        // Get matching unit price from catalog
        const newUnitPrice = catalogItem?.tiers.find(t => t.name === tier)?.price_per_month ?? s.unit_price ?? 0;
        
        return {
          ...s,
          quantity: qty,
          recommended_tier: tier,
          unit_price: newUnitPrice,
          monthly_cost: newUnitPrice * qty,
          price_source: 'cached' as const
        };
      });
    };

    this.awsServices.update(list => adjustServices(list, 'aws'));
    this.azureServices.update(list => adjustServices(list, 'azure'));
    
    // Trigger live prices update for newly set tiers
    this.fetchPrices();
  }

  // Tier Selector Gear Dropdown
  openTierDropdown(event: Event, service: CloudService, provider: 'aws' | 'azure') {
    event.stopPropagation();
    const current = this.activeTierDropdown();
    if (current?.serviceId === service.id && current?.provider === provider) {
      this.activeTierDropdown.set(null);
    } else {
      this.activeTierDropdown.set({ serviceId: service.id, provider });
    }
  }

  selectTier(service: CloudService, tierName: string, price: number, provider: 'aws' | 'azure') {
    const list = provider === 'aws' ? this.awsServices : this.azureServices;
    list.update(items =>
      items.map(item => {
        if (item.id === service.id) {
          return {
            ...item,
            recommended_tier: tierName,
            unit_price: price,
            monthly_cost: price * item.quantity
          };
        }
        return item;
      })
    );
    this.activeTierDropdown.set(null);

    // Call fetch prices to refresh live price for the newly selected tier
    this.fetchPrices();
  }

  getTiersList(service: CloudService, provider: 'aws' | 'azure') {
    const serviceBaseId = service.id.split('_')[0];
    const catalogItem = this.catalog[provider].find(c => c.id === serviceBaseId);
    return catalogItem?.tiers || [];
  }

  // Remove service with 5s undo
  removeService(service: CloudService, provider: 'aws' | 'azure') {
    const list = provider === 'aws' ? this.awsServices : this.azureServices;

    // Set a timeout to delete after 5s
    const timeoutId = setTimeout(() => {
      list.update(items => items.filter(item => item.id !== service.id));
    }, 5000);

    list.update(items =>
      items.map(item => {
        if (item.id === service.id) {
          return { ...item, isRemoved: true, removeTimeout: timeoutId };
        }
        return item;
      })
    );

    this.toastService.info(`Removed ${service.service_name}.`, {
      label: 'Undo',
      fn: () => this.undoRemove(service, provider)
    });
  }

  undoRemove(service: CloudService, provider: 'aws' | 'azure') {
    const list = provider === 'aws' ? this.awsServices : this.azureServices;
    list.update(items =>
      items.map(item => {
        if (item.id === service.id) {
          if (item.removeTimeout) {
            clearTimeout(item.removeTimeout);
          }
          return { ...item, isRemoved: false, removeTimeout: null };
        }
        return item;
      })
    );
  }

  // Custom Service Add Drawer
  openAddModal(provider: 'aws' | 'azure') {
    this.addModalProvider = provider;
    this.searchQuery = '';
    this.isAddModalOpen = true;
  }

  closeAddModal() {
    this.isAddModalOpen = false;
  }

  getFilteredCatalog() {
    const items = this.catalog[this.addModalProvider] || [];
    if (!this.searchQuery.trim()) return items;
    const q = this.searchQuery.toLowerCase();
    return items.filter(c => 
      c.service_name.toLowerCase().includes(q) || 
      c.category.toLowerCase().includes(q) ||
      c.purpose.toLowerCase().includes(q)
    );
  }

  addCustomService(service: CatalogService) {
    const provider = this.addModalProvider;
    const list = provider === 'aws' ? this.awsServices : this.azureServices;
    
    const defaultTierPrice = service.tiers.find(t => t.name === service.default_tier)?.price_per_month ?? 0;
    const newId = `${service.id}_${Date.now()}`;

    const newService: CloudService = {
      id: newId,
      service_name: service.service_name,
      category: service.category,
      purpose: service.purpose,
      recommended_tier: service.default_tier,
      quantity: 1,
      unit: service.unit,
      adjustable: service.adjustable,
      min: service.min,
      max: service.max,
      unit_price: defaultTierPrice,
      monthly_cost: defaultTierPrice,
      pricing_url: service.pricing_url,
      price_source: 'cached'
    };

    list.update(items => [...items, newService]);
    this.closeAddModal();
    this.toastService.success(`Added ${service.service_name}`);

    // Fetch live prices for new service
    this.fetchPrices();
  }

  // Category badges class styling helper
  getCategoryBadgeClass(category: string): string {
    switch (category) {
      case 'Compute': return 'badge-compute';
      case 'Database': return 'badge-database';
      case 'Storage': return 'badge-storage';
      case 'Network': return 'badge-network';
      case 'AI/ML': return 'badge-aiml';
      case 'Security': return 'badge-security';
      case 'DevOps': return 'badge-devops';
      default: return 'badge-neutral';
    }
  }

  // Back to editor view helper
  goBackToProposal() {
    if (this.proposalId) {
      this.router.navigate([`/proposals/${this.proposalId}/editor`]);
    }
  }
}
export default CloudEstimatorComponent;
