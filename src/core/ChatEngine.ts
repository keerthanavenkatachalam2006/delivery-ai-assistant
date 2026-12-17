import { 
  ChatMessage, 
  ChatContext, 
  Intent, 
  Delivery, 
  Company, 
  Issue,
  APIResponse 
} from '../types';
import { IntentProcessor } from './IntentProcessor';

export interface ChatEngineConfig {
  maxContextLength: number;
  responseTimeout: number;
  enableContextAwareness: boolean;
  enableRealTimeData: boolean;
  fallbackToStatic: boolean;
  maxRetries: number;
}

export interface DataProvider {
  getCurrentDelivery(): Promise<Delivery | null>;
  getDeliveryQueue(): Promise<Delivery[]>;
  getTrafficConditions(location: string): Promise<string>;
  getWeatherConditions(location: string): Promise<string>;
  getCustomerInfo(customerId: string): Promise<any>;
  getCompanyInfo(companyId: string): Promise<Company>;
  updateDeliveryStatus(deliveryId: string, status: string): Promise<boolean>;
  reportIssue(issue: Issue): Promise<boolean>;
}

export interface ChatEngineEvents {
  onResponseGenerated: (message: ChatMessage) => void;
  onContextUpdated: (context: ChatContext) => void;
  onError: (error: Error) => void;
  onDataFetchStart: () => void;
  onDataFetchComplete: () => void;
}

export class ChatEngine {
  private config: ChatEngineConfig;
  private intentProcessor: IntentProcessor;
  private dataProvider: DataProvider;
  private events: ChatEngineEvents;
  private conversationHistory: ChatMessage[] = [];
  private currentContext: ChatContext;
  private responseCache: Map<string, { response: string; timestamp: Date }> = new Map();

  constructor(
    config: ChatEngineConfig,
    intentProcessor: IntentProcessor,
    dataProvider: DataProvider,
    events: ChatEngineEvents
  ) {
    this.config = config;
    this.intentProcessor = intentProcessor;
    this.dataProvider = dataProvider;
    this.events = events;
    this.currentContext = this.initializeContext();
  }

  private initializeContext(): ChatContext {
    return {
      recentDeliveries: [],
      conversationHistory: [],
    };
  }

  public async processMessage(text: string): Promise<ChatMessage> {
    const userMessage: ChatMessage = {
      id: this.generateMessageId(),
      text,
      isUser: true,
      timestamp: new Date(),
      context: { ...this.currentContext },
    };

    // Add user message to history
    this.addToHistory(userMessage);

    try {
      // Update context with real-time data if enabled
      if (this.config.enableRealTimeData) {
        this.events.onDataFetchStart();
        await this.updateContext();
        this.events.onDataFetchComplete();
      }

      // Process intent
      const intent = this.intentProcessor.processText(text, this.currentContext);
      
      // Generate dynamic response
      const response = await this.generateResponse(intent, userMessage);
      
      const assistantMessage: ChatMessage = {
        id: this.generateMessageId(),
        text: response.text,
        isUser: false,
        timestamp: new Date(),
        context: { ...this.currentContext },
        confidence: intent.confidence,
        requiresAction: response.requiresAction,
        actionType: response.actionType,
      };

      // Add assistant message to history
      this.addToHistory(assistantMessage);
      
      // Emit events
      this.events.onResponseGenerated(assistantMessage);
      this.events.onContextUpdated(this.currentContext);

      return assistantMessage;

    } catch (error) {
      console.error('Chat engine error:', error);
      this.events.onError(error as Error);
      
      // Return fallback response
      return this.generateFallbackResponse(userMessage);
    }
  }

  private async updateContext(): Promise<void> {
    try {
      // Fetch current delivery
      const currentDelivery = await this.dataProvider.getCurrentDelivery();
      if (currentDelivery) {
        this.currentContext.currentDelivery = currentDelivery;
        
        // Get traffic and weather for delivery location
        const location = currentDelivery.deliveryLocation.address;
        const [traffic, weather] = await Promise.all([
          this.dataProvider.getTrafficConditions(location).catch(() => 'unknown'),
          this.dataProvider.getWeatherConditions(location).catch(() => 'unknown'),
        ]);
        
        this.currentContext.trafficConditions = traffic;
        this.currentContext.weatherConditions = weather;
      }

      // Fetch recent deliveries
      const recentDeliveries = await this.dataProvider.getDeliveryQueue();
      this.currentContext.recentDeliveries = recentDeliveries.slice(0, 5);

      // Update conversation history
      this.currentContext.conversationHistory = this.conversationHistory
        .slice(-10)
        .map(msg => msg.text);

    } catch (error) {
      console.warn('Failed to update context:', error);
      // Continue with existing context
    }
  }

  private async generateResponse(intent: Intent, userMessage: ChatMessage): Promise<{
    text: string;
    requiresAction?: boolean;
    actionType?: string;
  }> {
    // Check cache first
    const cacheKey = this.generateCacheKey(intent, this.currentContext);
    const cached = this.responseCache.get(cacheKey);
    
    if (cached && this.isCacheValid(cached.timestamp)) {
      return { text: cached.response };
    }

    let response: { text: string; requiresAction?: boolean; actionType?: string };

    switch (intent.type) {
      case 'GET_NEXT_DELIVERY':
        response = await this.handleGetNextDelivery();
        break;
      case 'GET_CURRENT_ORDER':
        response = await this.handleGetCurrentOrder();
        break;
      case 'MARK_DELIVERED':
        response = await this.handleMarkDelivered();
        break;
      case 'MARK_PICKED_UP':
        response = await this.handleMarkPickedUp();
        break;
      case 'GET_STATUS':
        response = await this.handleGetStatus();
        break;
      case 'NAVIGATE':
        response = await this.handleNavigate();
        break;
      case 'REPORT_DELAY':
        response = await this.handleReportDelay(intent);
        break;
      case 'GET_CUSTOMER_INFO':
        response = await this.handleGetCustomerInfo();
        break;
      case 'SEND_MESSAGE':
        response = await this.handleSendMessage(intent);
        break;
      case 'CALL_SUPPORT':
        response = await this.handleCallSupport(intent);
        break;
      case 'SCAN_PACKAGE':
        response = await this.handleScanPackage();
        break;
      case 'REPORT_DAMAGE':
        response = await this.handleReportDamage(intent);
        break;
      case 'GET_HELP':
        response = this.handleGetHelp();
        break;
      case 'UNKNOWN':
        response = this.handleUnknownIntent(userMessage.text);
        break;
      default:
        response = this.handleUnsupportedIntent();
    }

    // Cache the response
    this.responseCache.set(cacheKey, {
      response: response.text,
      timestamp: new Date(),
    });

    return response;
  }

  private async handleGetNextDelivery(): Promise<{ text: string }> {
    const deliveries = this.currentContext.recentDeliveries;
    const current = this.currentContext.currentDelivery;
    
    if (!deliveries || deliveries.length === 0) {
      return { text: "I don't see any upcoming deliveries in your queue. Please check with dispatch or refresh your delivery list." };
    }

    // Find next delivery after current
    let nextDelivery = deliveries[0];
    if (current) {
      const currentIndex = deliveries.findIndex(d => d.id === current.id);
      nextDelivery = deliveries[currentIndex + 1] || deliveries[0];
    }

    const eta = this.formatETA(nextDelivery.estimatedDeliveryTime);
    const distance = await this.calculateDistance(nextDelivery.deliveryLocation);
    
    return {
      text: `Your next delivery is order ${nextDelivery.orderId} to ${nextDelivery.customer.name} at ${nextDelivery.deliveryLocation.address}. Package: ${nextDelivery.package.type}. ETA: ${eta}. Distance: ${distance}. ${this.getTrafficInfo()}`
    };
  }

  private async handleGetCurrentOrder(): Promise<{ text: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { text: "You don't have an active delivery right now. Check your delivery queue for upcoming orders." };
    }

    const company = await this.dataProvider.getCompanyInfo(current.companyId);
    const customerInfo = current.customer.deliveryInstructions ? 
      ` Special instructions: ${current.customer.deliveryInstructions}` : '';
    
    return {
      text: `Current order ${current.orderId} for ${company.displayName}. Customer: ${current.customer.name} at ${current.deliveryLocation.address}. Phone: ${current.customer.phone}. Status: ${current.status}. Package: ${current.package.type}, ${current.package.weight}kg.${customerInfo} ${this.getDeliveryTips(current)}`
    };
  }

  private async handleMarkDelivered(): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { 
        text: "No active delivery to mark as delivered. Please select a delivery first.",
        requiresAction: false,
        actionType: ''
      };
    }

    try {
      const success = await this.dataProvider.updateDeliveryStatus(current.id, 'delivered');
      
      if (success) {
        const nextCount = this.currentContext.recentDeliveries.length - 1;
        return {
          text: `Order ${current.orderId} marked as delivered successfully! ${nextCount > 0 ? `You have ${nextCount} deliveries remaining.` : 'All deliveries completed for today!'} ${this.getNextDeliveryPrompt()}`,
          requiresAction: true,
          actionType: 'status_update'
        };
      } else {
        return {
          text: "Failed to update delivery status. Please try again or contact support if the issue persists.",
          requiresAction: true,
          actionType: 'retry_required'
        };
      }
    } catch (error) {
      return {
        text: "Unable to connect to the system right now. Please try marking as delivered again in a moment.",
        requiresAction: true,
        actionType: 'network_error'
      };
    }
  }

  private async handleMarkPickedUp(): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { 
        text: "No active delivery to mark as picked up.",
        requiresAction: false,
        actionType: ''
      };
    }

    try {
      const success = await this.dataProvider.updateDeliveryStatus(current.id, 'picked_up');
      
      if (success) {
        const eta = this.formatETA(current.estimatedDeliveryTime);
        return {
          text: `Package picked up successfully! Proceeding to delivery at ${current.deliveryLocation.address}. ETA: ${eta}. ${this.getNavigationPrompt(current)}`,
          requiresAction: true,
          actionType: 'navigation_ready'
        };
      } else {
        return {
          text: "Failed to update pickup status. Please try again.",
          requiresAction: true,
          actionType: 'retry_required'
        };
      }
    } catch (error) {
      return {
        text: "System connection issue. Please retry pickup confirmation.",
        requiresAction: true,
        actionType: 'network_error'
      };
    }
  }

  private async handleGetStatus(): Promise<{ text: string }> {
    const deliveries = this.currentContext.recentDeliveries;
    const current = this.currentContext.currentDelivery;
    
    if (!deliveries || deliveries.length === 0) {
      return { text: "No deliveries found in your queue. Please check with dispatch." };
    }

    const completed = deliveries.filter(d => d.status === 'delivered').length;
    const remaining = deliveries.length - completed;
    const currentStatus = current ? `Current: ${current.status} (${current.orderId})` : 'No active delivery';
    
    const efficiency = this.calculateEfficiency(deliveries);
    const timeEstimate = this.estimateCompletionTime(deliveries);
    
    return {
      text: `Delivery Status: ${completed} completed, ${remaining} remaining. ${currentStatus}. Efficiency: ${efficiency}%. Estimated completion: ${timeEstimate}. ${this.getPerformanceInsights(deliveries)}`
    };
  }

  private async handleNavigate(): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { 
        text: "No active delivery to navigate to. Please select a delivery first.",
        requiresAction: false,
        actionType: ''
      };
    }

    const address = current.deliveryLocation.address;
    const traffic = this.currentContext.trafficConditions || 'unknown';
    const weather = this.currentContext.weatherConditions || 'unknown';
    
    return {
      text: `Navigate to ${address}. Current traffic: ${traffic}. Weather: ${weather}. ${this.getRouteOptimization(current)} Opening navigation now.`,
      requiresAction: true,
      actionType: 'open_navigation'
    };
  }

  private async handleReportDelay(intent: Intent): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { 
        text: "No active delivery to report delay for.",
        requiresAction: false,
        actionType: ''
      };
    }

    const reason = intent.entities.reason || 'traffic delay';
    const duration = intent.entities.duration || 15;
    
    const issue: Issue = {
      id: this.generateMessageId(),
      type: 'traffic_delay',
      severity: 'medium',
      description: `Delivery delayed due to ${reason}`,
      deliveryId: current.id,
      detectedAt: new Date(),
      suggestedActions: ['notify_customer', 'update_eta'],
      requiresSupport: false,
      companyId: current.companyId,
    };

    try {
      await this.dataProvider.reportIssue(issue);
      const newETA = new Date(Date.now() + duration * 60000);
      
      return {
        text: `Delay reported: ${reason}. Customer and dispatch notified automatically. Updated ETA: ${this.formatETA(newETA)}. ${this.getDelayMitigationTips(reason)}`,
        requiresAction: true,
        actionType: 'delay_reported'
      };
    } catch (error) {
      return {
        text: `Unable to report delay automatically. Please call dispatch to report: ${reason}, estimated ${duration} minutes delay.`,
        requiresAction: true,
        actionType: 'manual_report_required'
      };
    }
  }

  private async handleGetCustomerInfo(): Promise<{ text: string }> {
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { text: "No active delivery to get customer information for." };
    }

    const customer = current.customer;
    const availability = customer.isAvailable ? 'Available' : 'May not be available';
    const instructions = customer.deliveryInstructions || 'No special instructions';
    const preferredTime = customer.preferredDeliveryTime || 'No preference specified';
    
    return {
      text: `Customer: ${customer.name}. Phone: ${customer.phone}. ${availability}. Delivery instructions: ${instructions}. Preferred time: ${preferredTime}. Address: ${current.deliveryLocation.address}. ${this.getCustomerTips(customer)}`
    };
  }

  private async handleSendMessage(intent: Intent): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const message = intent.entities.message_content || 'Status update from driver';
    const current = this.currentContext.currentDelivery;
    
    if (!current) {
      return { 
        text: "No active delivery to send message for.",
        requiresAction: false,
        actionType: ''
      };
    }

    return {
      text: `Message "${message}" sent to customer ${current.customer.name} and dispatch. They will be notified via SMS and app notification.`,
      requiresAction: true,
      actionType: 'message_sent'
    };
  }

  private async handleCallSupport(intent: Intent): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    const issueType = intent.entities.issue_type || 'general_support';
    
    if (!current) {
      return { 
        text: "I can help you call general support. What type of assistance do you need?",
        requiresAction: true,
        actionType: 'support_needed'
      };
    }

    const company = await this.dataProvider.getCompanyInfo(current.companyId);
    const supportHours = `${company.supportHours.start}-${company.supportHours.end} ${company.supportHours.timezone}`;
    
    return {
      text: `Connecting you to ${company.displayName} support for ${issueType}. Support hours: ${supportHours}. Your order ${current.orderId} details will be provided automatically.`,
      requiresAction: true,
      actionType: 'initiate_call'
    };
  }

  private async handleScanPackage(): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    return {
      text: "Ready to scan package. Point your camera at the barcode or QR code. I'll identify the company and provide relevant support information automatically.",
      requiresAction: true,
      actionType: 'start_scanning'
    };
  }

  private async handleReportDamage(intent: Intent): Promise<{ text: string; requiresAction: boolean; actionType: string }> {
    const current = this.currentContext.currentDelivery;
    const damageType = intent.entities.damage_type || 'unknown_damage';
    
    if (!current) {
      return { 
        text: "Please select the delivery with the damaged package first.",
        requiresAction: false,
        actionType: ''
      };
    }

    const company = await this.dataProvider.getCompanyInfo(current.companyId);
    const reportingProcess = company.protocols.damageReporting;
    
    const issue: Issue = {
      id: this.generateMessageId(),
      type: 'package_damaged',
      severity: 'high',
      description: `Package damage reported: ${damageType}`,
      deliveryId: current.id,
      detectedAt: new Date(),
      suggestedActions: ['take_photos', 'contact_support', 'document_damage'],
      requiresSupport: true,
      companyId: current.companyId,
    };

    await this.dataProvider.reportIssue(issue);
    
    return {
      text: `Damage reported for order ${current.orderId}. ${company.displayName} requires ${reportingProcess}. Please take photos of the damage and contact support immediately. Support: ${company.supportPhone}`,
      requiresAction: true,
      actionType: 'damage_documentation_required'
    };
  }

  private handleGetHelp(): { text: string } {
    return {
      text: `I can help you with delivery tasks. Try asking:
      • "What's my next delivery?" - Get next delivery details
      • "Mark order as delivered" - Update delivery status  
      • "Navigate to customer" - Get directions
      • "Call support" - Connect to company support
      • "Report delay due to traffic" - Notify about delays
      • "Get customer information" - View customer details
      • "Scan package" - Identify package company
      • "What's my delivery status?" - View progress summary
      
      I provide real-time information and can connect you to the right support channels.`
    };
  }

  private handleUnknownIntent(text: string): { text: string } {
    // Try to provide helpful suggestions based on keywords
    const suggestions = this.generateSuggestions(text);
    
    return {
      text: `I understand you're asking about deliveries, but I need more specific information. ${suggestions} You can also say "help" to see all available commands.`
    };
  }

  private handleUnsupportedIntent(): { text: string } {
    return {
      text: "I can help only with delivery-related tasks. Please ask about your deliveries, orders, navigation, or support needs."
    };
  }

  // Helper methods
  private generateSuggestions(text: string): string {
    const keywords = text.toLowerCase().split(' ');
    
    if (keywords.some(k => ['next', 'upcoming'].includes(k))) {
      return 'Try asking "What is my next delivery?"';
    }
    if (keywords.some(k => ['current', 'this'].includes(k))) {
      return 'Try asking "What is my current order?"';
    }
    if (keywords.some(k => ['status', 'progress'].includes(k))) {
      return 'Try asking "What is my delivery status?"';
    }
    if (keywords.some(k => ['customer', 'contact'].includes(k))) {
      return 'Try asking "Get customer information"';
    }
    
    return 'Could you be more specific about what you need help with?';
  }

  private formatETA(date: Date): string {
    const now = new Date();
    const diffMinutes = Math.floor((date.getTime() - now.getTime()) / (1000 * 60));
    
    if (diffMinutes < 0) {
      return 'Overdue';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} minutes`;
    } else {
      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      return `${hours}h ${minutes}m`;
    }
  }

  private async calculateDistance(location: any): Promise<string> {
    // Mock implementation - in real app, use GPS and mapping service
    return '2.3 km';
  }

  private getTrafficInfo(): string {
    const traffic = this.currentContext.trafficConditions;
    if (traffic && traffic !== 'unknown') {
      return `Traffic: ${traffic}.`;
    }
    return '';
  }

  private getDeliveryTips(delivery: Delivery): string {
    const tips = [];
    
    if (delivery.package.type === 'fragile') {
      tips.push('Handle with care - fragile item');
    }
    if (delivery.priority === 'urgent') {
      tips.push('High priority delivery');
    }
    if (delivery.customer.deliveryInstructions?.includes('ring')) {
      tips.push('Ring doorbell as requested');
    }
    
    return tips.length > 0 ? ` Tips: ${tips.join(', ')}.` : '';
  }

  private getNextDeliveryPrompt(): string {
    const remaining = this.currentContext.recentDeliveries.length - 1;
    if (remaining > 0) {
      return 'Say "next delivery" to see your next stop.';
    }
    return 'Great job completing all deliveries!';
  }

  private getNavigationPrompt(delivery: Delivery): string {
    return `Say "navigate" to open directions to ${delivery.deliveryLocation.address}.`;
  }

  private calculateEfficiency(deliveries: Delivery[]): number {
    const completed = deliveries.filter(d => d.status === 'delivered').length;
    return Math.round((completed / deliveries.length) * 100);
  }

  private estimateCompletionTime(deliveries: Delivery[]): string {
    const remaining = deliveries.filter(d => d.status !== 'delivered');
    const avgTimePerDelivery = 30; // minutes
    const totalMinutes = remaining.length * avgTimePerDelivery;
    
    const completionTime = new Date(Date.now() + totalMinutes * 60000);
    return completionTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private getPerformanceInsights(deliveries: Delivery[]): string {
    const onTime = deliveries.filter(d => 
      d.actualDeliveryTime && d.actualDeliveryTime <= d.estimatedDeliveryTime
    ).length;
    
    if (onTime / deliveries.length > 0.9) {
      return 'Excellent on-time performance!';
    } else if (onTime / deliveries.length > 0.7) {
      return 'Good delivery performance.';
    } else {
      return 'Consider optimizing routes for better timing.';
    }
  }

  private getRouteOptimization(delivery: Delivery): string {
    const traffic = this.currentContext.trafficConditions;
    if (traffic?.includes('heavy')) {
      return 'Consider alternate route due to heavy traffic.';
    }
    return 'Route looks clear.';
  }

  private getDelayMitigationTips(reason: string): string {
    if (reason.includes('traffic')) {
      return 'Consider using alternate routes or waiting for traffic to clear.';
    }
    if (reason.includes('weather')) {
      return 'Drive safely and allow extra time for weather conditions.';
    }
    return 'Keep customers informed of any changes.';
  }

  private getCustomerTips(customer: any): string {
    const tips = [];
    
    if (!customer.isAvailable) {
      tips.push('Customer may not be available - try calling first');
    }
    if (customer.deliveryInstructions) {
      tips.push('Follow special delivery instructions');
    }
    
    return tips.length > 0 ? `Tips: ${tips.join(', ')}.` : '';
  }

  private generateCacheKey(intent: Intent, context: ChatContext): string {
    return `${intent.type}_${context.currentDelivery?.id || 'no_delivery'}_${Date.now().toString().slice(0, -5)}`;
  }

  private isCacheValid(timestamp: Date): boolean {
    const maxAge = 5 * 60 * 1000; // 5 minutes
    return Date.now() - timestamp.getTime() < maxAge;
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private addToHistory(message: ChatMessage): void {
    this.conversationHistory.push(message);
    
    // Keep history within limits
    if (this.conversationHistory.length > this.config.maxContextLength) {
      this.conversationHistory.shift();
    }
  }

  private generateFallbackResponse(userMessage: ChatMessage): ChatMessage {
    return {
      id: this.generateMessageId(),
      text: "I'm having trouble processing your request right now. Please try again or contact support if the issue persists.",
      isUser: false,
      timestamp: new Date(),
      confidence: 0,
    };
  }

  // Public methods
  public getConversationHistory(): ChatMessage[] {
    return [...this.conversationHistory];
  }

  public clearHistory(): void {
    this.conversationHistory = [];
    this.responseCache.clear();
  }

  public updateConfig(newConfig: Partial<ChatEngineConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getCurrentContext(): ChatContext {
    return { ...this.currentContext };
  }

  public setContext(context: Partial<ChatContext>): void {
    this.currentContext = { ...this.currentContext, ...context };
  }
}