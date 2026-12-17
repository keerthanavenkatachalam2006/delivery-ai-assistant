import { 
  VoiceHandler, 
  VoiceHandlerConfig, 
  VoiceHandlerEvents 
} from './VoiceHandler';
import { 
  TTSHandler, 
  TTSConfig, 
  TTSEvents 
} from './TTSHandler';
import { 
  ChatEngine, 
  ChatEngineConfig, 
  DataProvider as ChatDataProvider,
  ChatEngineEvents 
} from './ChatEngine';
import { 
  IntentProcessor, 
  IntentProcessorConfig 
} from './IntentProcessor';
import { 
  Scanner, 
  ScannerConfig, 
  ScannerEvents, 
  PackageDatabase 
} from './Scanner';
import { 
  CompanyRouter, 
  CompanyRouterConfig, 
  CompanyRouterEvents, 
  CompanyDataProvider 
} from './CompanyRouter';
import { 
  CallInterface, 
  CallInterfaceConfig, 
  CallInterfaceEvents, 
  CallHistoryManager 
} from './CallInterface';
import { 
  IssueDetector, 
  IssueDetectorConfig, 
  IssueDetectorEvents, 
  DeliveryDataProvider 
} from './IssueDetector';
import { 
  APIService, 
  APIServiceConfig, 
  APIServiceEvents 
} from './APIService';
import { 
  WebSocketManager, 
  WebSocketConfig, 
  WebSocketEvents 
} from './WebSocketManager';

import {
  VoiceInput,
  VoiceOutput,
  ChatMessage,
  ChatContext,
  Intent,
  ScanResult,
  CallRecord,
  Issue,
  Delivery,
  Company,
  Configuration,
  HostAppConfig,
  ComponentEvent,
  PerformanceMetrics,
  SecurityContext
} from '../types';

export interface AIAssistantConfig {
  voice: VoiceHandlerConfig;
  tts: TTSConfig;
  chat: ChatEngineConfig;
  intent: IntentProcessorConfig;
  scanner: ScannerConfig;
  companyRouter: CompanyRouterConfig;
  callInterface: CallInterfaceConfig;
  issueDetector: IssueDetectorConfig;
  apiService: APIServiceConfig;
  webSocket: WebSocketConfig;
  performance: {
    enableMetrics: boolean;
    metricsInterval: number;
    maxMemoryUsage: number;
    maxResponseTime: number;
  };
}

export interface AIAssistantEvents {
  onInitialized: () => void;
  onError: (error: Error) => void;
  onVoiceInput: (input: VoiceInput) => void;
  onVoiceOutput: (output: VoiceOutput) => void;
  onChatMessage: (message: ChatMessage) => void;
  onScanResult: (result: ScanResult) => void;
  onCallInitiated: (record: CallRecord) => void;
  onIssueDetected: (issue: Issue) => void;
  onPerformanceAlert: (metrics: PerformanceMetrics) => void;
  onComponentEvent: (event: ComponentEvent) => void;
}

export class AIAssistant {
  private config: AIAssistantConfig;
  private events: AIAssistantEvents;
  private hostConfig: HostAppConfig | null = null;

  // Core components
  private voiceHandler: VoiceHandler | null = null;
  private ttsHandler: TTSHandler | null = null;
  private chatEngine: ChatEngine | null = null;
  private intentProcessor: IntentProcessor | null = null;
  private scanner: Scanner | null = null;
  private companyRouter: CompanyRouter | null = null;
  private callInterface: CallInterface | null = null;
  private issueDetector: IssueDetector | null = null;
  private apiService: APIService | null = null;
  private webSocketManager: WebSocketManager | null = null;

  // State management
  private isInitialized: boolean = false;
  private currentContext: ChatContext;
  private performanceMetrics: PerformanceMetrics;
  private metricsTimer: NodeJS.Timeout | null = null;

  constructor(config: AIAssistantConfig, events: AIAssistantEvents) {
    this.config = config;
    this.events = events;
    this.currentContext = this.initializeContext();
    this.performanceMetrics = this.initializeMetrics();
  }

  public async initialize(hostConfig?: HostAppConfig): Promise<void> {
    try {
      if (hostConfig) {
        this.hostConfig = hostConfig;
        this.mergeHostConfig(hostConfig);
      }

      // Initialize components in dependency order
      await this.initializeAPIService();
      await this.initializeWebSocket();
      await this.initializeIntentProcessor();
      await this.initializeTTSHandler();
      await this.initializeVoiceHandler();
      await this.initializeChatEngine();
      await this.initializeScanner();
      await this.initializeCompanyRouter();
      await this.initializeCallInterface();
      await this.initializeIssueDetector();

      // Start performance monitoring
      if (this.config.performance.enableMetrics) {
        this.startPerformanceMonitoring();
      }

      this.isInitialized = true;
      this.events.onInitialized();

    } catch (error) {
      console.error('AI Assistant initialization failed:', error);
      this.events.onError(error as Error);
      throw error;
    }
  }

  private mergeHostConfig(hostConfig: HostAppConfig): void {
    // Merge host configuration with default config
    this.config.apiService.baseURL = hostConfig.apiBaseUrl;
    
    if (hostConfig.features.voiceEnabled !== undefined) {
      // Voice configuration would be updated here
    }
    
    if (hostConfig.customization) {
      this.config.tts.language = hostConfig.customization.language;
      this.config.tts.rate = hostConfig.customization.voiceSettings.rate;
      this.config.tts.pitch = hostConfig.customization.voiceSettings.pitch;
    }
  }

  private async initializeAPIService(): Promise<void> {
    const apiEvents: APIServiceEvents = {
      onRequestStart: (url, method) => {
        this.emitComponentEvent('api_service', 'request_start', { url, method });
      },
      onRequestComplete: (url, method, duration) => {
        this.updatePerformanceMetrics('apiResponseTime', duration);
        this.emitComponentEvent('api_service', 'request_complete', { url, method, duration });
      },
      onRequestError: (url, method, error) => {
        this.emitComponentEvent('api_service', 'request_error', { url, method, error: error.message });
      },
      onAuthenticationRequired: () => {
        this.emitComponentEvent('api_service', 'auth_required', {});
      },
      onAuthenticationSuccess: (context) => {
        this.emitComponentEvent('api_service', 'auth_success', { driverId: context.driverId });
      },
      onAuthenticationFailed: (error) => {
        this.events.onError(error);
      },
    };

    this.apiService = new APIService(this.config.apiService, apiEvents);

    // Authenticate if host config provides credentials
    if (this.hostConfig?.authToken) {
      // Use existing token
    } else if (this.hostConfig?.driverId) {
      await this.apiService.authenticate(this.hostConfig.driverId, this.hostConfig.companyId);
    }
  }

  private async initializeWebSocket(): Promise<void> {
    const wsEvents: WebSocketEvents = {
      onConnect: () => {
        this.emitComponentEvent('websocket', 'connected', {});
      },
      onDisconnect: (reason) => {
        this.emitComponentEvent('websocket', 'disconnected', { reason });
      },
      onMessage: (message) => {
        this.handleWebSocketMessage(message);
      },
      onError: (error) => {
        this.events.onError(error);
      },
      onReconnecting: (attempt) => {
        this.emitComponentEvent('websocket', 'reconnecting', { attempt });
      },
      onReconnectFailed: () => {
        this.emitComponentEvent('websocket', 'reconnect_failed', {});
      },
    };

    this.webSocketManager = new WebSocketManager(this.config.webSocket, wsEvents);
    await this.webSocketManager.connect();
  }

  private initializeIntentProcessor(): void {
    this.intentProcessor = new IntentProcessor(this.config.intent);
  }

  private initializeTTSHandler(): void {
    const ttsEvents: TTSEvents = {
      onSpeechStart: (output) => {
        this.events.onVoiceOutput(output);
        this.emitComponentEvent('tts', 'speech_start', { text: output.text });
      },
      onSpeechFinish: (output) => {
        this.emitComponentEvent('tts', 'speech_finish', { duration: output.duration });
      },
      onSpeechCancel: () => {
        this.emitComponentEvent('tts', 'speech_cancel', {});
      },
      onSpeechError: (error) => {
        this.events.onError(error);
      },
    };

    this.ttsHandler = new TTSHandler(this.config.tts, ttsEvents);
  }

  private initializeVoiceHandler(): void {
    const voiceEvents: VoiceHandlerEvents = {
      onVoiceStart: () => {
        this.emitComponentEvent('voice', 'listening_start', {});
      },
      onVoiceEnd: () => {
        this.emitComponentEvent('voice', 'listening_end', {});
      },
      onVoiceResult: async (input) => {
        this.events.onVoiceInput(input);
        await this.processVoiceInput(input);
      },
      onVoiceError: (error) => {
        this.events.onError(error);
      },
      onPermissionDenied: () => {
        this.emitComponentEvent('voice', 'permission_denied', {});
      },
    };

    this.voiceHandler = new VoiceHandler(this.config.voice, voiceEvents);
  }

  private initializeChatEngine(): void {
    const chatDataProvider: ChatDataProvider = {
      getCurrentDelivery: () => this.apiService!.getCurrentDelivery().then(r => r.data || null),
      getDeliveryQueue: () => this.apiService!.getDeliveryQueue().then(r => r.data?.deliveries || []),
      getTrafficConditions: (location) => this.apiService!.getTrafficConditions(location).then(r => r.data),
      getWeatherConditions: (location) => this.apiService!.getWeatherConditions(location).then(r => r.data),
      getCustomerInfo: (customerId) => this.apiService!.getCustomerInfo(customerId).then(r => r.data),
      getCompanyInfo: (companyId) => this.apiService!.getCompany(companyId).then(r => r.data!),
      updateDeliveryStatus: (deliveryId, status) => this.apiService!.updateDeliveryStatus(deliveryId, status).then(r => r.success),
      reportIssue: (issue) => this.apiService!.reportIssue(issue).then(r => r.success),
    };

    const chatEvents: ChatEngineEvents = {
      onResponseGenerated: (message) => {
        this.events.onChatMessage(message);
        this.updatePerformanceMetrics('chatResponseTime', Date.now() - message.timestamp.getTime());
      },
      onContextUpdated: (context) => {
        this.currentContext = context;
      },
      onError: (error) => {
        this.events.onError(error);
      },
      onDataFetchStart: () => {
        this.emitComponentEvent('chat', 'data_fetch_start', {});
      },
      onDataFetchComplete: () => {
        this.emitComponentEvent('chat', 'data_fetch_complete', {});
      },
    };

    this.chatEngine = new ChatEngine(
      this.config.chat,
      this.intentProcessor!,
      chatDataProvider,
      chatEvents
    );
  }

  private initializeScanner(): void {
    const packageDatabase: PackageDatabase = {
      identifyCompany: async (barcode) => {
        // Use company router for identification
        return this.companyRouter?.identifyCompany(barcode) || null;
      },
      getPackageInfo: async (barcode) => {
        // Mock implementation - would integrate with package database
        return { barcode, id: barcode };
      },
      updateDatabase: async () => {
        // Mock implementation
      },
      isOfflineAvailable: () => true,
    };

    const scannerEvents: ScannerEvents = {
      onScanStart: () => {
        this.emitComponentEvent('scanner', 'scan_start', {});
      },
      onScanResult: (result) => {
        this.events.onScanResult(result);
        this.handleScanResult(result);
      },
      onScanError: (error) => {
        this.events.onError(error);
      },
      onScanTimeout: () => {
        this.emitComponentEvent('scanner', 'scan_timeout', {});
      },
      onPermissionDenied: () => {
        this.emitComponentEvent('scanner', 'permission_denied', {});
      },
      onCameraReady: () => {
        this.emitComponentEvent('scanner', 'camera_ready', {});
      },
    };

    this.scanner = new Scanner(this.config.scanner, scannerEvents, packageDatabase);
  }

  private initializeCompanyRouter(): void {
    const companyDataProvider: CompanyDataProvider = {
      getCompany: (companyId) => this.apiService!.getCompany(companyId).then(r => r.data!),
      getAllCompanies: () => this.apiService!.getAllCompanies().then(r => r.data || []),
      getSupportAvailability: (companyId) => this.apiService!.getSupportAvailability(companyId).then(r => r.data),
      updateCompanyConfig: async (companyId, config) => {
        // Mock implementation
      },
    };

    const routerEvents: CompanyRouterEvents = {
      onCompanyIdentified: (companyId, confidence) => {
        this.emitComponentEvent('company_router', 'company_identified', { companyId, confidence });
      },
      onRoutingComplete: (result) => {
        this.emitComponentEvent('company_router', 'routing_complete', { companyId: result.companyId });
      },
      onRoutingFailed: (error) => {
        this.events.onError(error);
      },
      onFallbackUsed: (reason) => {
        this.emitComponentEvent('company_router', 'fallback_used', { reason });
      },
    };

    this.companyRouter = new CompanyRouter(this.config.companyRouter, routerEvents, companyDataProvider);
  }

  private initializeCallInterface(): void {
    const callHistoryManager: CallHistoryManager = {
      saveCall: async (record) => {
        await this.apiService!.logCall(record);
      },
      getCallHistory: async (limit) => {
        // Mock implementation
        return [];
      },
      getCallsByCompany: async (companyId) => {
        // Mock implementation
        return [];
      },
      getCallsByPurpose: async (purpose) => {
        // Mock implementation
        return [];
      },
      clearHistory: async () => {
        // Mock implementation
      },
    };

    const callEvents: CallInterfaceEvents = {
      onCallInitiated: (record) => {
        this.events.onCallInitiated(record);
        this.emitComponentEvent('call', 'call_initiated', { companyId: record.companyId });
      },
      onCallConnected: (record) => {
        this.emitComponentEvent('call', 'call_connected', { duration: record.duration });
      },
      onCallEnded: (record) => {
        this.emitComponentEvent('call', 'call_ended', { outcome: record.outcome });
      },
      onCallFailed: (record, error) => {
        this.events.onError(error);
      },
      onPermissionDenied: () => {
        this.emitComponentEvent('call', 'permission_denied', {});
      },
      onEmergencyCall: (number) => {
        this.emitComponentEvent('call', 'emergency_call', { number });
      },
    };

    this.callInterface = new CallInterface(this.config.callInterface, callEvents, callHistoryManager);
  }

  private initializeIssueDetector(): void {
    const deliveryDataProvider: DeliveryDataProvider = {
      getCurrentDelivery: () => this.apiService!.getCurrentDelivery().then(r => r.data || null),
      getDeliveryHistory: (days) => this.apiService!.getDeliveryQueue().then(r => r.data?.deliveries || []),
      getTrafficData: (location) => this.apiService!.getTrafficConditions(location).then(r => r.data),
      getWeatherData: (location) => this.apiService!.getWeatherConditions(location).then(r => r.data),
      getCustomerFeedback: async (deliveryId) => {
        // Mock implementation
        return {};
      },
    };

    const issueEvents: IssueDetectorEvents = {
      onIssueDetected: (result) => {
        this.events.onIssueDetected(result.issue);
        this.handleIssueDetected(result);
      },
      onIssueResolved: (issueId) => {
        this.emitComponentEvent('issue_detector', 'issue_resolved', { issueId });
      },
      onEscalationRequired: (issue) => {
        this.handleEscalationRequired(issue);
      },
      onPatternLearned: (pattern) => {
        this.emitComponentEvent('issue_detector', 'pattern_learned', { type: pattern.type });
      },
    };

    this.issueDetector = new IssueDetector(this.config.issueDetector, issueEvents, deliveryDataProvider);
  }

  // Core processing methods
  private async processVoiceInput(input: VoiceInput): Promise<void> {
    try {
      const startTime = Date.now();
      
      // Process through chat engine
      const response = await this.chatEngine!.processMessage(input.text);
      
      // Speak the response
      if (this.ttsHandler && response.text) {
        await this.ttsHandler.speak(response.text);
      }
      
      this.updatePerformanceMetrics('voiceResponseTime', Date.now() - startTime);
      
    } catch (error) {
      console.error('Voice input processing failed:', error);
      this.events.onError(error as Error);
    }
  }

  private async handleScanResult(result: ScanResult): Promise<void> {
    try {
      if (result.companyId) {
        // Route to company support if needed
        const routing = await this.companyRouter!.routeFromScan(result);
        
        // Suggest calling support
        const message = `Package identified as ${routing.company.displayName}. Would you like to call support?`;
        if (this.ttsHandler) {
          await this.ttsHandler.speak(message);
        }
      }
    } catch (error) {
      console.error('Scan result handling failed:', error);
      this.events.onError(error as Error);
    }
  }

  private async handleIssueDetected(result: any): Promise<void> {
    try {
      const issue = result.issue;
      
      if (result.recommendedAction === 'call_support') {
        const companyId = issue.companyId;
        const company = await this.apiService!.getCompany(companyId);
        
        if (company.success && company.data) {
          const message = `Issue detected: ${issue.description}. Would you like to call ${company.data.displayName} support?`;
          if (this.ttsHandler) {
            await this.ttsHandler.speak(message);
          }
        }
      }
    } catch (error) {
      console.error('Issue handling failed:', error);
      this.events.onError(error as Error);
    }
  }

  private async handleEscalationRequired(issue: Issue): Promise<void> {
    try {
      const company = await this.apiService!.getCompany(issue.companyId);
      
      if (company.success && company.data) {
        const message = `Urgent: ${issue.description}. Connecting to ${company.data.displayName} support now.`;
        if (this.ttsHandler) {
          await this.ttsHandler.speak(message);
        }
        
        // Automatically initiate call for critical issues
        if (issue.severity === 'critical') {
          await this.callInterface!.makeCall(
            company.data.supportPhone,
            company.data,
            'emergency',
            issue.deliveryId
          );
        }
      }
    } catch (error) {
      console.error('Escalation handling failed:', error);
      this.events.onError(error as Error);
    }
  }

  private handleWebSocketMessage(message: any): void {
    // Handle real-time updates
    switch (message.type) {
      case 'delivery_update':
        this.currentContext.currentDelivery = message.payload;
        break;
      case 'traffic_update':
        this.currentContext.trafficConditions = message.payload.conditions;
        break;
      case 'weather_update':
        this.currentContext.weatherConditions = message.payload.conditions;
        break;
      case 'system_alert':
        if (this.ttsHandler) {
          this.ttsHandler.speak(message.payload.message);
        }
        break;
    }
  }

  // Performance monitoring
  private startPerformanceMonitoring(): void {
    this.metricsTimer = setInterval(() => {
      this.collectPerformanceMetrics();
      this.checkPerformanceThresholds();
    }, this.config.performance.metricsInterval);
  }

  private collectPerformanceMetrics(): void {
    // Collect memory usage
    if (global.gc) {
      global.gc();
    }
    
    // Update metrics (mock implementation)
    this.performanceMetrics.memoryUsage = Math.random() * 100; // MB
    this.performanceMetrics.batteryUsage = Math.random() * 10; // %/hour
    this.performanceMetrics.networkLatency = Math.random() * 100; // ms
  }

  private checkPerformanceThresholds(): void {
    if (this.performanceMetrics.memoryUsage > this.config.performance.maxMemoryUsage) {
      this.events.onPerformanceAlert(this.performanceMetrics);
    }
    
    if (this.performanceMetrics.voiceResponseTime > this.config.performance.maxResponseTime) {
      this.events.onPerformanceAlert(this.performanceMetrics);
    }
  }

  private updatePerformanceMetrics(metric: keyof PerformanceMetrics, value: number): void {
    (this.performanceMetrics as any)[metric] = value;
  }

  private emitComponentEvent(source: string, type: string, payload: any): void {
    const event: ComponentEvent = {
      type,
      source,
      payload,
      timestamp: new Date(),
    };
    
    this.events.onComponentEvent(event);
  }

  private initializeContext(): ChatContext {
    return {
      recentDeliveries: [],
      conversationHistory: [],
    };
  }

  private initializeMetrics(): PerformanceMetrics {
    return {
      voiceResponseTime: 0,
      chatResponseTime: 0,
      scanningTime: 0,
      callConnectionTime: 0,
      memoryUsage: 0,
      batteryUsage: 0,
      networkLatency: 0,
    };
  }

  // Public API methods
  public async startVoiceListening(): Promise<void> {
    if (!this.isInitialized || !this.voiceHandler) {
      throw new Error('AI Assistant not initialized');
    }
    
    await this.voiceHandler.startListening();
  }

  public async stopVoiceListening(): Promise<void> {
    if (this.voiceHandler) {
      await this.voiceHandler.stopListening();
    }
  }

  public async sendChatMessage(text: string): Promise<ChatMessage> {
    if (!this.isInitialized || !this.chatEngine) {
      throw new Error('AI Assistant not initialized');
    }
    
    return await this.chatEngine.processMessage(text);
  }

  public async startScanning(): Promise<void> {
    if (!this.isInitialized || !this.scanner) {
      throw new Error('AI Assistant not initialized');
    }
    
    await this.scanner.startScanning();
  }

  public async makeCall(phoneNumber: string, companyId: string, purpose: any): Promise<CallRecord> {
    if (!this.isInitialized || !this.callInterface || !this.companyRouter) {
      throw new Error('AI Assistant not initialized');
    }
    
    const company = await this.apiService!.getCompany(companyId);
    if (!company.success || !company.data) {
      throw new Error('Company not found');
    }
    
    return await this.callInterface.makeCall(phoneNumber, company.data, purpose);
  }

  public getStatus(): {
    isInitialized: boolean;
    components: Record<string, boolean>;
    performance: PerformanceMetrics;
    context: ChatContext;
  } {
    return {
      isInitialized: this.isInitialized,
      components: {
        voice: !!this.voiceHandler,
        tts: !!this.ttsHandler,
        chat: !!this.chatEngine,
        scanner: !!this.scanner,
        call: !!this.callInterface,
        api: !!this.apiService,
        websocket: !!this.webSocketManager,
      },
      performance: this.performanceMetrics,
      context: this.currentContext,
    };
  }

  public updateConfiguration(updates: Partial<AIAssistantConfig>): void {
    this.config = { ...this.config, ...updates };
    
    // Update individual components
    if (updates.voice && this.voiceHandler) {
      this.voiceHandler.updateConfig(updates.voice);
    }
    if (updates.tts && this.ttsHandler) {
      this.ttsHandler.updateConfig(updates.tts);
    }
    // ... other components
  }

  public async cleanup(): Promise<void> {
    try {
      if (this.metricsTimer) {
        clearInterval(this.metricsTimer);
      }
      
      if (this.voiceHandler) {
        await this.voiceHandler.cleanup();
      }
      
      if (this.ttsHandler) {
        this.ttsHandler.cleanup();
      }
      
      if (this.webSocketManager) {
        this.webSocketManager.disconnect();
      }
      
      if (this.issueDetector) {
        this.issueDetector.stop();
      }
      
      if (this.apiService) {
        await this.apiService.logout();
      }
      
      this.isInitialized = false;
      
    } catch (error) {
      console.error('Cleanup failed:', error);
      throw error;
    }
  }
}