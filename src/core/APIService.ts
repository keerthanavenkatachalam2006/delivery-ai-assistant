import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { 
  APIResponse, 
  Delivery, 
  DeliveryQueue, 
  Company, 
  Issue, 
  SecurityContext,
  CallRecord 
} from '../types';

export interface APIServiceConfig {
  baseURL: string;
  timeout: number;
  maxRetries: number;
  retryDelay: number;
  enableRequestLogging: boolean;
  enableResponseCaching: boolean;
  cacheTimeout: number;
}

export interface APIServiceEvents {
  onRequestStart: (url: string, method: string) => void;
  onRequestComplete: (url: string, method: string, duration: number) => void;
  onRequestError: (url: string, method: string, error: Error) => void;
  onAuthenticationRequired: () => void;
  onAuthenticationSuccess: (context: SecurityContext) => void;
  onAuthenticationFailed: (error: Error) => void;
}

export class APIService {
  private config: APIServiceConfig;
  private events: APIServiceEvents;
  private client: AxiosInstance;
  private securityContext: SecurityContext | null = null;
  private responseCache: Map<string, { data: any; timestamp: Date }> = new Map();
  private requestQueue: Array<() => Promise<any>> = [];
  private isProcessingQueue: boolean = false;

  constructor(config: APIServiceConfig, events: APIServiceEvents) {
    this.config = config;
    this.events = events;
    this.initializeClient();
  }

  private initializeClient(): void {
    this.client = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        const startTime = Date.now();
        config.metadata = { startTime };

        // Add authentication token
        if (this.securityContext?.sessionToken) {
          config.headers.Authorization = `Bearer ${this.securityContext.sessionToken}`;
        }

        // Add device and driver identification
        if (this.securityContext) {
          config.headers['X-Device-ID'] = this.securityContext.deviceId;
          config.headers['X-Driver-ID'] = this.securityContext.driverId;
        }

        // Log request
        if (this.config.enableRequestLogging) {
          this.events.onRequestStart(config.url || '', config.method?.toUpperCase() || '');
        }

        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        const duration = Date.now() - (response.config.metadata?.startTime || 0);
        
        if (this.config.enableRequestLogging) {
          this.events.onRequestComplete(
            response.config.url || '',
            response.config.method?.toUpperCase() || '',
            duration
          );
        }

        return response;
      },
      async (error) => {
        const duration = Date.now() - (error.config?.metadata?.startTime || 0);
        
        if (this.config.enableRequestLogging) {
          this.events.onRequestError(
            error.config?.url || '',
            error.config?.method?.toUpperCase() || '',
            error
          );
        }

        // Handle authentication errors
        if (error.response?.status === 401) {
          this.events.onAuthenticationRequired();
          // Try to refresh token or re-authenticate
          const refreshed = await this.refreshAuthentication();
          if (refreshed && error.config) {
            // Retry the original request
            return this.client.request(error.config);
          }
        }

        // Handle network errors with retry logic
        if (this.shouldRetry(error)) {
          return this.retryRequest(error.config);
        }

        return Promise.reject(error);
      }
    );
  }

  public async authenticate(driverId: string, deviceId: string, credentials?: any): Promise<SecurityContext> {
    try {
      const response = await this.client.post('/auth/login', {
        driverId,
        deviceId,
        credentials,
        timestamp: new Date().toISOString(),
      });

      const securityContext: SecurityContext = {
        driverId,
        deviceId,
        sessionToken: response.data.token,
        permissions: response.data.permissions || [],
        lastAuthenticated: new Date(),
        encryptionKey: response.data.encryptionKey,
      };

      this.securityContext = securityContext;
      this.events.onAuthenticationSuccess(securityContext);
      
      return securityContext;

    } catch (error) {
      console.error('Authentication failed:', error);
      this.events.onAuthenticationFailed(error as Error);
      throw error;
    }
  }

  private async refreshAuthentication(): Promise<boolean> {
    if (!this.securityContext) {
      return false;
    }

    try {
      const response = await this.client.post('/auth/refresh', {
        driverId: this.securityContext.driverId,
        deviceId: this.securityContext.deviceId,
        currentToken: this.securityContext.sessionToken,
      });

      this.securityContext.sessionToken = response.data.token;
      this.securityContext.lastAuthenticated = new Date();
      
      return true;
    } catch (error) {
      console.error('Token refresh failed:', error);
      this.securityContext = null;
      return false;
    }
  }

  // Delivery Operations
  public async getCurrentDelivery(): Promise<APIResponse<Delivery>> {
    return this.makeRequest<Delivery>('GET', '/deliveries/current');
  }

  public async getDeliveryQueue(): Promise<APIResponse<DeliveryQueue>> {
    return this.makeRequest<DeliveryQueue>('GET', '/deliveries/queue');
  }

  public async getDeliveryById(deliveryId: string): Promise<APIResponse<Delivery>> {
    return this.makeRequest<Delivery>('GET', `/deliveries/${deliveryId}`);
  }

  public async updateDeliveryStatus(
    deliveryId: string, 
    status: string, 
    notes?: string,
    location?: { latitude: number; longitude: number }
  ): Promise<APIResponse<any>> {
    return this.makeRequest('PUT', `/deliveries/${deliveryId}/status`, {
      status,
      notes,
      location,
      timestamp: new Date().toISOString(),
    });
  }

  public async reportDelay(
    deliveryId: string,
    reason: string,
    estimatedDelay: number,
    location?: { latitude: number; longitude: number }
  ): Promise<APIResponse<any>> {
    return this.makeRequest('POST', `/deliveries/${deliveryId}/delay`, {
      reason,
      estimatedDelay,
      location,
      timestamp: new Date().toISOString(),
    });
  }

  // Real-time Data Operations
  public async getTrafficConditions(location: string): Promise<APIResponse<any>> {
    const cacheKey = `traffic_${location}`;
    const cached = this.getFromCache(cacheKey);
    
    if (cached) {
      return { success: true, data: cached, timestamp: new Date(), requestId: 'cached' };
    }

    const response = await this.makeRequest('GET', '/data/traffic', { location });
    
    if (response.success && response.data) {
      this.setCache(cacheKey, response.data);
    }
    
    return response;
  }

  public async getWeatherConditions(location: string): Promise<APIResponse<any>> {
    const cacheKey = `weather_${location}`;
    const cached = this.getFromCache(cacheKey);
    
    if (cached) {
      return { success: true, data: cached, timestamp: new Date(), requestId: 'cached' };
    }

    const response = await this.makeRequest('GET', '/data/weather', { location });
    
    if (response.success && response.data) {
      this.setCache(cacheKey, response.data);
    }
    
    return response;
  }

  public async getCustomerInfo(customerId: string): Promise<APIResponse<any>> {
    return this.makeRequest('GET', `/customers/${customerId}`);
  }

  // Company Operations
  public async getCompany(companyId: string): Promise<APIResponse<Company>> {
    const cacheKey = `company_${companyId}`;
    const cached = this.getFromCache(cacheKey);
    
    if (cached) {
      return { success: true, data: cached, timestamp: new Date(), requestId: 'cached' };
    }

    const response = await this.makeRequest<Company>('GET', `/companies/${companyId}`);
    
    if (response.success && response.data) {
      this.setCache(cacheKey, response.data);
    }
    
    return response;
  }

  public async getAllCompanies(): Promise<APIResponse<Company[]>> {
    const cacheKey = 'all_companies';
    const cached = this.getFromCache(cacheKey);
    
    if (cached) {
      return { success: true, data: cached, timestamp: new Date(), requestId: 'cached' };
    }

    const response = await this.makeRequest<Company[]>('GET', '/companies');
    
    if (response.success && response.data) {
      this.setCache(cacheKey, response.data);
    }
    
    return response;
  }

  public async getSupportAvailability(companyId: string): Promise<APIResponse<any>> {
    return this.makeRequest('GET', `/companies/${companyId}/support/availability`);
  }

  // Issue Management
  public async reportIssue(issue: Issue): Promise<APIResponse<any>> {
    return this.makeRequest('POST', '/issues', issue);
  }

  public async getIssueHistory(deliveryId?: string): Promise<APIResponse<Issue[]>> {
    const params = deliveryId ? { deliveryId } : {};
    return this.makeRequest<Issue[]>('GET', '/issues', params);
  }

  public async updateIssueStatus(issueId: string, status: string, notes?: string): Promise<APIResponse<any>> {
    return this.makeRequest('PUT', `/issues/${issueId}`, {
      status,
      notes,
      timestamp: new Date().toISOString(),
    });
  }

  // Communication
  public async sendMessage(
    deliveryId: string,
    message: string,
    type: 'customer' | 'dispatch' | 'support' = 'customer'
  ): Promise<APIResponse<any>> {
    return this.makeRequest('POST', '/messages', {
      deliveryId,
      message,
      type,
      timestamp: new Date().toISOString(),
    });
  }

  public async logCall(callRecord: CallRecord): Promise<APIResponse<any>> {
    return this.makeRequest('POST', '/calls/log', callRecord);
  }

  // Driver Operations
  public async updateDriverLocation(
    latitude: number,
    longitude: number
  ): Promise<APIResponse<any>> {
    return this.makeRequest('POST', '/driver/location', {
      latitude,
      longitude,
      timestamp: new Date().toISOString(),
    });
  }

  public async setDriverStatus(status: string): Promise<APIResponse<any>> {
    return this.makeRequest('PUT', '/driver/status', {
      status,
      timestamp: new Date().toISOString(),
    });
  }

  // Generic request method
  private async makeRequest<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    endpoint: string,
    data?: any
  ): Promise<APIResponse<T>> {
    try {
      const config: AxiosRequestConfig = {
        method,
        url: endpoint,
      };

      if (method === 'GET' && data) {
        config.params = data;
      } else if (data) {
        config.data = data;
      }

      const response: AxiosResponse = await this.client.request(config);
      
      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
        requestId: response.headers['x-request-id'] || this.generateRequestId(),
      };

    } catch (error: any) {
      console.error(`API request failed: ${method} ${endpoint}`, error);
      
      return {
        success: false,
        error: {
          code: error.response?.status?.toString() || 'NETWORK_ERROR',
          message: error.response?.data?.message || error.message || 'Request failed',
          details: error.response?.data,
        },
        timestamp: new Date(),
        requestId: this.generateRequestId(),
      };
    }
  }

  private shouldRetry(error: any): boolean {
    // Retry on network errors or 5xx server errors
    return !error.response || (error.response.status >= 500 && error.response.status < 600);
  }

  private async retryRequest(config: AxiosRequestConfig, attempt: number = 1): Promise<any> {
    if (attempt > this.config.maxRetries) {
      throw new Error(`Max retries (${this.config.maxRetries}) exceeded`);
    }

    // Wait before retrying (exponential backoff)
    const delay = this.config.retryDelay * Math.pow(2, attempt - 1);
    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      return await this.client.request(config);
    } catch (error) {
      if (this.shouldRetry(error)) {
        return this.retryRequest(config, attempt + 1);
      }
      throw error;
    }
  }

  // Cache management
  private getFromCache(key: string): any | null {
    if (!this.config.enableResponseCaching) {
      return null;
    }

    const cached = this.responseCache.get(key);
    if (!cached) {
      return null;
    }

    const age = Date.now() - cached.timestamp.getTime();
    if (age > this.config.cacheTimeout) {
      this.responseCache.delete(key);
      return null;
    }

    return cached.data;
  }

  private setCache(key: string, data: any): void {
    if (!this.config.enableResponseCaching) {
      return;
    }

    this.responseCache.set(key, {
      data,
      timestamp: new Date(),
    });

    // Clean up old cache entries
    this.cleanupCache();
  }

  private cleanupCache(): void {
    const now = Date.now();
    for (const [key, cached] of this.responseCache.entries()) {
      const age = now - cached.timestamp.getTime();
      if (age > this.config.cacheTimeout) {
        this.responseCache.delete(key);
      }
    }
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods
  public getSecurityContext(): SecurityContext | null {
    return this.securityContext;
  }

  public clearCache(): void {
    this.responseCache.clear();
  }

  public getCacheStats(): {
    size: number;
    keys: string[];
  } {
    return {
      size: this.responseCache.size,
      keys: Array.from(this.responseCache.keys()),
    };
  }

  public updateConfig(newConfig: Partial<APIServiceConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Update client timeout if changed
    if (newConfig.timeout) {
      this.client.defaults.timeout = newConfig.timeout;
    }
    
    // Update base URL if changed
    if (newConfig.baseURL) {
      this.client.defaults.baseURL = newConfig.baseURL;
    }
  }

  public isAuthenticated(): boolean {
    return this.securityContext !== null && 
           this.securityContext.sessionToken !== null &&
           this.securityContext.sessionToken !== '';
  }

  public async logout(): Promise<void> {
    if (this.securityContext) {
      try {
        await this.makeRequest('POST', '/auth/logout', {
          sessionToken: this.securityContext.sessionToken,
        });
      } catch (error) {
        console.warn('Logout request failed:', error);
      }
    }
    
    this.securityContext = null;
    this.clearCache();
  }

  public getRequestStats(): {
    cacheHits: number;
    totalRequests: number;
    failedRequests: number;
  } {
    // This would be implemented with proper metrics tracking
    return {
      cacheHits: 0,
      totalRequests: 0,
      failedRequests: 0,
    };
  }
}