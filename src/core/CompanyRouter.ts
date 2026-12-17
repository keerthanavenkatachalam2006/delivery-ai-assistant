import { Company, CallPurpose, Issue, Delivery } from '../types';

export interface CompanyRouterConfig {
  enableDynamicRouting: boolean;
  fallbackCompany: string;
  routingTimeout: number;
  enableLoadBalancing: boolean;
  maxRetries: number;
}

export interface RoutingResult {
  companyId: string;
  company: Company;
  supportNumber: string;
  escalationPath: string[];
  estimatedWaitTime?: number;
  supportHours: {
    isOpen: boolean;
    nextOpenTime?: Date;
    currentHours: string;
  };
  routingReason: string;
}

export interface CompanyRouterEvents {
  onCompanyIdentified: (companyId: string, confidence: number) => void;
  onRoutingComplete: (result: RoutingResult) => void;
  onRoutingFailed: (error: Error) => void;
  onFallbackUsed: (reason: string) => void;
}

export interface CompanyDataProvider {
  getCompany(companyId: string): Promise<Company>;
  getAllCompanies(): Promise<Company[]>;
  getSupportAvailability(companyId: string): Promise<{
    isAvailable: boolean;
    waitTime: number;
    nextAvailable?: Date;
  }>;
  updateCompanyConfig(companyId: string, config: Partial<Company>): Promise<void>;
}

export class CompanyRouter {
  private config: CompanyRouterConfig;
  private events: CompanyRouterEvents;
  private dataProvider: CompanyDataProvider;
  private companies: Map<string, Company> = new Map();
  private routingCache: Map<string, RoutingResult> = new Map();
  private lastCacheUpdate: Date = new Date();

  constructor(
    config: CompanyRouterConfig,
    events: CompanyRouterEvents,
    dataProvider: CompanyDataProvider
  ) {
    this.config = config;
    this.events = events;
    this.dataProvider = dataProvider;
    this.initializeCompanies();
  }

  private async initializeCompanies(): Promise<void> {
    try {
      const companies = await this.dataProvider.getAllCompanies();
      for (const company of companies) {
        this.companies.set(company.id, company);
      }
    } catch (error) {
      console.error('Failed to initialize companies:', error);
    }
  }

  public async identifyCompany(
    packageBarcode?: string,
    delivery?: Delivery,
    context?: any
  ): Promise<string | null> {
    try {
      let companyId: string | null = null;
      let confidence = 0;

      // Method 1: From delivery context (highest priority)
      if (delivery?.companyId) {
        companyId = delivery.companyId;
        confidence = 1.0;
        this.events.onCompanyIdentified(companyId, confidence);
        return companyId;
      }

      // Method 2: From package barcode
      if (packageBarcode) {
        const barcodeResult = await this.identifyFromBarcode(packageBarcode);
        if (barcodeResult.companyId) {
          companyId = barcodeResult.companyId;
          confidence = barcodeResult.confidence;
        }
      }

      // Method 3: From context clues
      if (!companyId && context) {
        const contextResult = this.identifyFromContext(context);
        if (contextResult.companyId) {
          companyId = contextResult.companyId;
          confidence = contextResult.confidence;
        }
      }

      // Method 4: Use fallback
      if (!companyId) {
        companyId = this.config.fallbackCompany;
        confidence = 0.1;
        this.events.onFallbackUsed('No company identification method succeeded');
      }

      if (companyId) {
        this.events.onCompanyIdentified(companyId, confidence);
      }

      return companyId;

    } catch (error) {
      console.error('Company identification failed:', error);
      this.events.onRoutingFailed(error as Error);
      return null;
    }
  }

  public async routeToSupport(
    companyId: string,
    purpose: CallPurpose,
    issue?: Issue,
    delivery?: Delivery
  ): Promise<RoutingResult> {
    try {
      // Check cache first
      const cacheKey = this.generateCacheKey(companyId, purpose);
      const cached = this.routingCache.get(cacheKey);
      
      if (cached && this.isCacheValid()) {
        return cached;
      }

      // Get company information
      const company = await this.getCompanyInfo(companyId);
      if (!company) {
        throw new Error(`Company not found: ${companyId}`);
      }

      // Determine support number based on purpose and issue severity
      const supportNumber = this.selectSupportNumber(company, purpose, issue);
      
      // Get escalation path
      const escalationPath = this.buildEscalationPath(company, purpose, issue);
      
      // Check support hours
      const supportHours = this.checkSupportHours(company);
      
      // Get estimated wait time if available
      let estimatedWaitTime: number | undefined;
      try {
        const availability = await this.dataProvider.getSupportAvailability(companyId);
        estimatedWaitTime = availability.waitTime;
      } catch (error) {
        console.warn('Could not get wait time:', error);
      }

      const result: RoutingResult = {
        companyId,
        company,
        supportNumber,
        escalationPath,
        estimatedWaitTime,
        supportHours,
        routingReason: this.generateRoutingReason(purpose, issue, supportHours),
      };

      // Cache the result
      this.routingCache.set(cacheKey, result);
      
      this.events.onRoutingComplete(result);
      return result;

    } catch (error) {
      console.error('Routing failed:', error);
      this.events.onRoutingFailed(error as Error);
      throw error;
    }
  }

  public async routeFromScan(
    scanResult: { data: string; companyId?: string },
    purpose: CallPurpose = 'general_support'
  ): Promise<RoutingResult> {
    let companyId = scanResult.companyId;
    
    if (!companyId) {
      companyId = await this.identifyCompany(scanResult.data);
    }
    
    if (!companyId) {
      throw new Error('Could not identify company from scan result');
    }
    
    return this.routeToSupport(companyId, purpose);
  }

  public async getEmergencyRouting(
    companyId?: string,
    location?: string
  ): Promise<RoutingResult> {
    // For emergencies, try to use company-specific emergency number first
    if (companyId) {
      const company = await this.getCompanyInfo(companyId);
      if (company?.emergencyPhone) {
        return {
          companyId,
          company,
          supportNumber: company.emergencyPhone,
          escalationPath: ['emergency_dispatch', 'management'],
          supportHours: { isOpen: true, currentHours: '24/7' },
          routingReason: 'Emergency routing to company-specific emergency line',
        };
      }
    }
    
    // Fallback to general emergency services
    return {
      companyId: 'emergency',
      company: this.createEmergencyCompany(),
      supportNumber: '911', // Or local emergency number
      escalationPath: ['emergency_services'],
      supportHours: { isOpen: true, currentHours: '24/7' },
      routingReason: 'Emergency routing to local emergency services',
    };
  }

  private async identifyFromBarcode(barcode: string): Promise<{
    companyId: string | null;
    confidence: number;
  }> {
    for (const [companyId, company] of this.companies.entries()) {
      for (const identifier of company.packageIdentifiers) {
        if (barcode.toUpperCase().includes(identifier.toUpperCase())) {
          return { companyId, confidence: 0.9 };
        }
      }
    }
    
    // Try pattern matching
    const patternResult = this.matchBarcodePatterns(barcode);
    return patternResult;
  }

  private matchBarcodePatterns(barcode: string): {
    companyId: string | null;
    confidence: number;
  } {
    const patterns: Record<string, RegExp[]> = {
      amazon: [
        /^AMZ/i,
        /^AMAZON/i,
        /^TBA\d{12}/i,
        /^1Z.*AMZ/i,
      ],
      flipkart: [
        /^FKT/i,
        /^FLIPKART/i,
        /^FK\d{10}/i,
      ],
      fedex: [
        /^\d{12}$/,
        /^96\d{20}$/,
        /^1Z.*FDX/i,
      ],
      ups: [
        /^1Z[0-9A-Z]{16}$/i,
        /^UPS/i,
      ],
      dhl: [
        /^\d{10}$/,
        /^DHL/i,
        /^\d{11}$/,
      ],
    };

    for (const [companyId, regexList] of Object.entries(patterns)) {
      for (const regex of regexList) {
        if (regex.test(barcode)) {
          return { companyId, confidence: 0.8 };
        }
      }
    }

    return { companyId: null, confidence: 0 };
  }

  private identifyFromContext(context: any): {
    companyId: string | null;
    confidence: number;
  } {
    // Extract company clues from context
    const contextStr = JSON.stringify(context).toLowerCase();
    
    for (const [companyId, company] of this.companies.entries()) {
      const companyName = company.name.toLowerCase();
      const displayName = company.displayName.toLowerCase();
      
      if (contextStr.includes(companyName) || contextStr.includes(displayName)) {
        return { companyId, confidence: 0.7 };
      }
    }

    return { companyId: null, confidence: 0 };
  }

  private async getCompanyInfo(companyId: string): Promise<Company | null> {
    // Check local cache first
    let company = this.companies.get(companyId);
    
    if (!company) {
      // Fetch from data provider
      try {
        company = await this.dataProvider.getCompany(companyId);
        if (company) {
          this.companies.set(companyId, company);
        }
      } catch (error) {
        console.error(`Failed to get company info for ${companyId}:`, error);
        return null;
      }
    }
    
    return company || null;
  }

  private selectSupportNumber(
    company: Company,
    purpose: CallPurpose,
    issue?: Issue
  ): string {
    // Use emergency number for critical issues
    if (issue?.severity === 'critical' && company.emergencyPhone) {
      return company.emergencyPhone;
    }
    
    // Use main support number for most cases
    return company.supportPhone;
  }

  private buildEscalationPath(
    company: Company,
    purpose: CallPurpose,
    issue?: Issue
  ): string[] {
    const basePath = [...company.protocols.escalationProcedure];
    
    // Modify escalation path based on issue severity
    if (issue?.severity === 'critical') {
      basePath.unshift('priority_support');
    }
    
    // Add purpose-specific escalation
    if (purpose === 'emergency') {
      basePath.unshift('emergency_dispatch');
    } else if (purpose === 'package_damage') {
      basePath.push('damage_claims');
    }
    
    return basePath;
  }

  private checkSupportHours(company: Company): {
    isOpen: boolean;
    nextOpenTime?: Date;
    currentHours: string;
  } {
    const now = new Date();
    const currentTime = now.toLocaleTimeString('en-US', { 
      hour12: false,
      timeZone: company.supportHours.timezone 
    });
    
    const startTime = company.supportHours.start;
    const endTime = company.supportHours.end;
    
    const isOpen = currentTime >= startTime && currentTime <= endTime;
    
    let nextOpenTime: Date | undefined;
    if (!isOpen) {
      // Calculate next opening time
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(parseInt(startTime.split(':')[0]), parseInt(startTime.split(':')[1]), 0, 0);
      nextOpenTime = tomorrow;
    }
    
    return {
      isOpen,
      nextOpenTime,
      currentHours: `${startTime}-${endTime} ${company.supportHours.timezone}`,
    };
  }

  private generateRoutingReason(
    purpose: CallPurpose,
    issue?: Issue,
    supportHours?: any
  ): string {
    let reason = `Routing for ${purpose.replace('_', ' ')}`;
    
    if (issue) {
      reason += ` (${issue.severity} severity)`;
    }
    
    if (supportHours && !supportHours.isOpen) {
      reason += '. Note: Support is currently closed';
    }
    
    return reason;
  }

  private createEmergencyCompany(): Company {
    return {
      id: 'emergency',
      name: 'Emergency Services',
      displayName: 'Emergency Services',
      supportPhone: '911',
      supportHours: {
        start: '00:00',
        end: '23:59',
        timezone: 'local',
      },
      protocols: {
        damageReporting: 'immediate',
        deliveryConfirmation: 'photo',
        escalationProcedure: ['emergency_dispatch'],
        supportCategories: ['emergency'],
      },
      packageIdentifiers: [],
      apiEndpoints: {
        base: '',
        auth: '',
        deliveries: '',
        support: '',
      },
    };
  }

  private generateCacheKey(companyId: string, purpose: CallPurpose): string {
    return `${companyId}_${purpose}`;
  }

  private isCacheValid(): boolean {
    const maxAge = 5 * 60 * 1000; // 5 minutes
    return Date.now() - this.lastCacheUpdate.getTime() < maxAge;
  }

  // Public methods
  public async updateCompanyConfig(
    companyId: string,
    config: Partial<Company>
  ): Promise<void> {
    try {
      await this.dataProvider.updateCompanyConfig(companyId, config);
      
      // Update local cache
      const existingCompany = this.companies.get(companyId);
      if (existingCompany) {
        this.companies.set(companyId, { ...existingCompany, ...config });
      }
      
      // Clear routing cache for this company
      this.clearCompanyCache(companyId);
      
    } catch (error) {
      console.error('Failed to update company config:', error);
      throw error;
    }
  }

  public getAvailableCompanies(): Company[] {
    return Array.from(this.companies.values());
  }

  public async refreshCompanyData(): Promise<void> {
    try {
      const companies = await this.dataProvider.getAllCompanies();
      this.companies.clear();
      
      for (const company of companies) {
        this.companies.set(company.id, company);
      }
      
      this.routingCache.clear();
      this.lastCacheUpdate = new Date();
      
    } catch (error) {
      console.error('Failed to refresh company data:', error);
      throw error;
    }
  }

  public clearCache(): void {
    this.routingCache.clear();
  }

  public clearCompanyCache(companyId: string): void {
    const keysToDelete = Array.from(this.routingCache.keys())
      .filter(key => key.startsWith(companyId));
    
    for (const key of keysToDelete) {
      this.routingCache.delete(key);
    }
  }

  public getRoutingStats(): {
    companiesLoaded: number;
    cacheSize: number;
    lastUpdate: Date;
  } {
    return {
      companiesLoaded: this.companies.size,
      cacheSize: this.routingCache.size,
      lastUpdate: this.lastCacheUpdate,
    };
  }

  public updateConfig(newConfig: Partial<CompanyRouterConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}