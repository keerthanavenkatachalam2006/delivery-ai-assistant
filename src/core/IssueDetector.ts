import { 
  Issue, 
  IssueType, 
  Delivery, 
  DeliveryStatus, 
  Company,
  CallPurpose 
} from '../types';

export interface IssueDetectorConfig {
  enableProactiveDetection: boolean;
  detectionInterval: number; // milliseconds
  confidenceThreshold: number;
  maxIssuesPerDelivery: number;
  enableMachineLearning: boolean;
  historicalDataWindow: number; // days
}

export interface IssuePattern {
  type: IssueType;
  triggers: IssueTrigger[];
  severity: 'low' | 'medium' | 'high' | 'critical';
  suggestedActions: string[];
  requiresSupport: boolean;
  escalationThreshold: number; // minutes
}

export interface IssueTrigger {
  condition: string;
  threshold?: number;
  timeWindow?: number; // minutes
  weight: number; // 0-1
}

export interface DetectionResult {
  issue: Issue;
  confidence: number;
  triggers: string[];
  recommendedAction: 'monitor' | 'notify' | 'escalate' | 'call_support';
  estimatedResolutionTime: number; // minutes
}

export interface IssueDetectorEvents {
  onIssueDetected: (result: DetectionResult) => void;
  onIssueResolved: (issueId: string) => void;
  onEscalationRequired: (issue: Issue) => void;
  onPatternLearned: (pattern: IssuePattern) => void;
}

export interface DeliveryDataProvider {
  getCurrentDelivery(): Promise<Delivery | null>;
  getDeliveryHistory(days: number): Promise<Delivery[]>;
  getTrafficData(location: string): Promise<any>;
  getWeatherData(location: string): Promise<any>;
  getCustomerFeedback(deliveryId: string): Promise<any>;
}

export class IssueDetector {
  private config: IssueDetectorConfig;
  private events: IssueDetectorEvents;
  private dataProvider: DeliveryDataProvider;
  private patterns: Map<IssueType, IssuePattern> = new Map();
  private activeIssues: Map<string, Issue> = new Map();
  private detectionTimer: NodeJS.Timeout | null = null;
  private historicalData: Map<string, any[]> = new Map();
  private learningData: Array<{ input: any; output: IssueType }> = [];

  constructor(
    config: IssueDetectorConfig,
    events: IssueDetectorEvents,
    dataProvider: DeliveryDataProvider
  ) {
    this.config = config;
    this.events = events;
    this.dataProvider = dataProvider;
    this.initializePatterns();
    this.startDetection();
  }

  private initializePatterns(): void {
    // Delivery failure patterns
    this.patterns.set('delivery_failed', {
      type: 'delivery_failed',
      triggers: [
        { condition: 'multiple_delivery_attempts', threshold: 2, weight: 0.8 },
        { condition: 'customer_unavailable_time', threshold: 30, timeWindow: 60, weight: 0.7 },
        { condition: 'delivery_overdue', threshold: 60, weight: 0.9 },
        { condition: 'address_access_issues', weight: 0.6 },
      ],
      severity: 'high',
      suggestedActions: [
        'Contact customer',
        'Verify delivery address',
        'Check access instructions',
        'Consider alternative delivery time',
      ],
      requiresSupport: true,
      escalationThreshold: 30,
    });

    // Customer unavailable patterns
    this.patterns.set('customer_unavailable', {
      type: 'customer_unavailable',
      triggers: [
        { condition: 'no_answer_calls', threshold: 3, weight: 0.8 },
        { condition: 'delivery_time_exceeded', threshold: 15, weight: 0.7 },
        { condition: 'previous_unavailable_pattern', weight: 0.6 },
      ],
      severity: 'medium',
      suggestedActions: [
        'Leave delivery notice',
        'Try alternative contact method',
        'Schedule redelivery',
        'Contact dispatch',
      ],
      requiresSupport: false,
      escalationThreshold: 45,
    });

    // Address not found patterns
    this.patterns.set('address_not_found', {
      type: 'address_not_found',
      triggers: [
        { condition: 'gps_location_mismatch', weight: 0.9 },
        { condition: 'address_validation_failed', weight: 0.8 },
        { condition: 'driver_location_stationary', threshold: 10, weight: 0.6 },
        { condition: 'multiple_address_searches', threshold: 3, weight: 0.7 },
      ],
      severity: 'high',
      suggestedActions: [
        'Verify address with customer',
        'Use alternative navigation',
        'Contact customer for directions',
        'Report address issue',
      ],
      requiresSupport: true,
      escalationThreshold: 20,
    });

    // Package damage patterns
    this.patterns.set('package_damaged', {
      type: 'package_damaged',
      triggers: [
        { condition: 'damage_report_submitted', weight: 1.0 },
        { condition: 'fragile_package_handling_time', threshold: 5, weight: 0.7 },
        { condition: 'weather_conditions_adverse', weight: 0.5 },
        { condition: 'vehicle_incident_reported', weight: 0.8 },
      ],
      severity: 'critical',
      suggestedActions: [
        'Document damage with photos',
        'Contact company immediately',
        'Secure package',
        'Fill damage report',
      ],
      requiresSupport: true,
      escalationThreshold: 5,
    });

    // Traffic delay patterns
    this.patterns.set('traffic_delay', {
      type: 'traffic_delay',
      triggers: [
        { condition: 'route_time_exceeded', threshold: 20, weight: 0.8 },
        { condition: 'traffic_congestion_detected', weight: 0.9 },
        { condition: 'multiple_deliveries_delayed', threshold: 2, weight: 0.7 },
        { condition: 'average_speed_below_threshold', threshold: 15, weight: 0.6 },
      ],
      severity: 'medium',
      suggestedActions: [
        'Notify customers of delay',
        'Find alternative route',
        'Update delivery ETAs',
        'Contact dispatch',
      ],
      requiresSupport: false,
      escalationThreshold: 60,
    });

    // Vehicle problem patterns
    this.patterns.set('vehicle_problem', {
      type: 'vehicle_problem',
      triggers: [
        { condition: 'vehicle_breakdown_reported', weight: 1.0 },
        { condition: 'fuel_level_critical', threshold: 10, weight: 0.8 },
        { condition: 'maintenance_overdue', weight: 0.6 },
        { condition: 'driver_location_stationary_extended', threshold: 30, weight: 0.7 },
      ],
      severity: 'critical',
      suggestedActions: [
        'Contact emergency services if needed',
        'Report vehicle issue',
        'Request backup vehicle',
        'Ensure driver safety',
      ],
      requiresSupport: true,
      escalationThreshold: 10,
    });

    // Weather delay patterns
    this.patterns.set('weather_delay', {
      type: 'weather_delay',
      triggers: [
        { condition: 'severe_weather_alert', weight: 0.9 },
        { condition: 'visibility_conditions_poor', weight: 0.8 },
        { condition: 'road_conditions_hazardous', weight: 0.8 },
        { condition: 'delivery_speed_reduced', threshold: 50, weight: 0.6 },
      ],
      severity: 'medium',
      suggestedActions: [
        'Prioritize driver safety',
        'Adjust delivery schedule',
        'Notify customers',
        'Consider postponing non-urgent deliveries',
      ],
      requiresSupport: false,
      escalationThreshold: 90,
    });

    // Security concern patterns
    this.patterns.set('security_concern', {
      type: 'security_concern',
      triggers: [
        { condition: 'unsafe_area_detected', weight: 0.8 },
        { condition: 'driver_panic_button', weight: 1.0 },
        { condition: 'suspicious_activity_reported', weight: 0.7 },
        { condition: 'after_hours_delivery_risk', weight: 0.5 },
      ],
      severity: 'critical',
      suggestedActions: [
        'Contact emergency services',
        'Move to safe location',
        'Report incident',
        'Request security escort',
      ],
      requiresSupport: true,
      escalationThreshold: 2,
    });

    // System error patterns
    this.patterns.set('system_error', {
      type: 'system_error',
      triggers: [
        { condition: 'app_crash_detected', weight: 1.0 },
        { condition: 'network_connectivity_issues', weight: 0.8 },
        { condition: 'data_sync_failures', threshold: 3, weight: 0.7 },
        { condition: 'gps_signal_lost', threshold: 10, weight: 0.6 },
      ],
      severity: 'high',
      suggestedActions: [
        'Restart application',
        'Check network connection',
        'Contact technical support',
        'Use backup procedures',
      ],
      requiresSupport: true,
      escalationThreshold: 15,
    });
  }

  private startDetection(): void {
    if (!this.config.enableProactiveDetection) {
      return;
    }

    this.detectionTimer = setInterval(async () => {
      await this.runDetectionCycle();
    }, this.config.detectionInterval);
  }

  private async runDetectionCycle(): Promise<void> {
    try {
      const currentDelivery = await this.dataProvider.getCurrentDelivery();
      if (!currentDelivery) {
        return;
      }

      // Collect current context data
      const context = await this.collectContextData(currentDelivery);
      
      // Run pattern matching
      const detectionResults = await this.analyzePatterns(currentDelivery, context);
      
      // Process results
      for (const result of detectionResults) {
        await this.processDetectionResult(result);
      }

      // Update historical data
      this.updateHistoricalData(currentDelivery, context);

    } catch (error) {
      console.error('Detection cycle failed:', error);
    }
  }

  private async collectContextData(delivery: Delivery): Promise<any> {
    const context: any = {
      delivery,
      timestamp: new Date(),
      location: null,
      traffic: null,
      weather: null,
    };

    try {
      // Get traffic data
      const trafficData = await this.dataProvider.getTrafficData(
        delivery.deliveryLocation.address
      );
      context.traffic = trafficData;

      // Get weather data
      const weatherData = await this.dataProvider.getWeatherData(
        delivery.deliveryLocation.address
      );
      context.weather = weatherData;

    } catch (error) {
      console.warn('Failed to collect context data:', error);
    }

    return context;
  }

  private async analyzePatterns(delivery: Delivery, context: any): Promise<DetectionResult[]> {
    const results: DetectionResult[] = [];

    for (const [issueType, pattern] of this.patterns.entries()) {
      const confidence = await this.calculatePatternConfidence(pattern, delivery, context);
      
      if (confidence >= this.config.confidenceThreshold) {
        const triggeredConditions = await this.getTriggeredConditions(pattern, delivery, context);
        
        const issue: Issue = {
          id: this.generateIssueId(),
          type: issueType,
          severity: pattern.severity,
          description: this.generateIssueDescription(issueType, triggeredConditions),
          deliveryId: delivery.id,
          detectedAt: new Date(),
          suggestedActions: [...pattern.suggestedActions],
          requiresSupport: pattern.requiresSupport,
          companyId: delivery.companyId,
        };

        const result: DetectionResult = {
          issue,
          confidence,
          triggers: triggeredConditions,
          recommendedAction: this.determineRecommendedAction(pattern, confidence),
          estimatedResolutionTime: this.estimateResolutionTime(issueType, pattern.severity),
        };

        results.push(result);
      }
    }

    return results;
  }

  private async calculatePatternConfidence(
    pattern: IssuePattern,
    delivery: Delivery,
    context: any
  ): Promise<number> {
    let totalWeight = 0;
    let matchedWeight = 0;

    for (const trigger of pattern.triggers) {
      totalWeight += trigger.weight;
      
      const matches = await this.evaluateTrigger(trigger, delivery, context);
      if (matches) {
        matchedWeight += trigger.weight;
      }
    }

    return totalWeight > 0 ? matchedWeight / totalWeight : 0;
  }

  private async evaluateTrigger(
    trigger: IssueTrigger,
    delivery: Delivery,
    context: any
  ): Promise<boolean> {
    const now = new Date();
    
    switch (trigger.condition) {
      case 'multiple_delivery_attempts':
        return this.countDeliveryAttempts(delivery.id) >= (trigger.threshold || 2);
        
      case 'customer_unavailable_time':
        return this.getCustomerUnavailableTime(delivery.id) >= (trigger.threshold || 30);
        
      case 'delivery_overdue':
        const overdueMinutes = (now.getTime() - delivery.estimatedDeliveryTime.getTime()) / (1000 * 60);
        return overdueMinutes >= (trigger.threshold || 60);
        
      case 'no_answer_calls':
        return this.countNoAnswerCalls(delivery.id) >= (trigger.threshold || 3);
        
      case 'gps_location_mismatch':
        return this.checkGPSLocationMismatch(delivery);
        
      case 'route_time_exceeded':
        return this.checkRouteTimeExceeded(delivery, trigger.threshold || 20);
        
      case 'traffic_congestion_detected':
        return context.traffic?.congestionLevel === 'heavy';
        
      case 'severe_weather_alert':
        return context.weather?.severity === 'severe';
        
      case 'damage_report_submitted':
        return this.hasDamageReport(delivery.id);
        
      case 'vehicle_breakdown_reported':
        return this.hasVehicleBreakdown();
        
      case 'driver_panic_button':
        return this.isPanicButtonPressed();
        
      default:
        return false;
    }
  }

  private async getTriggeredConditions(
    pattern: IssuePattern,
    delivery: Delivery,
    context: any
  ): Promise<string[]> {
    const triggered: string[] = [];
    
    for (const trigger of pattern.triggers) {
      const matches = await this.evaluateTrigger(trigger, delivery, context);
      if (matches) {
        triggered.push(trigger.condition);
      }
    }
    
    return triggered;
  }

  private determineRecommendedAction(
    pattern: IssuePattern,
    confidence: number
  ): 'monitor' | 'notify' | 'escalate' | 'call_support' {
    if (pattern.severity === 'critical' || confidence > 0.9) {
      return pattern.requiresSupport ? 'call_support' : 'escalate';
    } else if (pattern.severity === 'high' || confidence > 0.7) {
      return 'escalate';
    } else if (confidence > 0.5) {
      return 'notify';
    } else {
      return 'monitor';
    }
  }

  private estimateResolutionTime(issueType: IssueType, severity: string): number {
    const baseTime: Record<IssueType, number> = {
      delivery_failed: 45,
      customer_unavailable: 30,
      address_not_found: 20,
      package_damaged: 60,
      traffic_delay: 30,
      vehicle_problem: 90,
      weather_delay: 120,
      security_concern: 15,
      system_error: 25,
    };

    const severityMultiplier: Record<string, number> = {
      low: 0.5,
      medium: 1.0,
      high: 1.5,
      critical: 2.0,
    };

    return (baseTime[issueType] || 30) * (severityMultiplier[severity] || 1.0);
  }

  private async processDetectionResult(result: DetectionResult): Promise<void> {
    const existingIssue = this.findExistingIssue(result.issue.deliveryId, result.issue.type);
    
    if (existingIssue) {
      // Update existing issue
      existingIssue.detectedAt = new Date();
      return;
    }

    // Check if we've exceeded max issues per delivery
    const deliveryIssues = Array.from(this.activeIssues.values())
      .filter(issue => issue.deliveryId === result.issue.deliveryId);
    
    if (deliveryIssues.length >= this.config.maxIssuesPerDelivery) {
      return;
    }

    // Add new issue
    this.activeIssues.set(result.issue.id, result.issue);
    
    // Emit detection event
    this.events.onIssueDetected(result);
    
    // Check if escalation is needed
    if (result.recommendedAction === 'escalate' || result.recommendedAction === 'call_support') {
      setTimeout(() => {
        if (this.activeIssues.has(result.issue.id)) {
          this.events.onEscalationRequired(result.issue);
        }
      }, this.patterns.get(result.issue.type)?.escalationThreshold || 30 * 60 * 1000);
    }
  }

  private findExistingIssue(deliveryId: string, issueType: IssueType): Issue | null {
    for (const issue of this.activeIssues.values()) {
      if (issue.deliveryId === deliveryId && issue.type === issueType) {
        return issue;
      }
    }
    return null;
  }

  private generateIssueDescription(issueType: IssueType, triggers: string[]): string {
    const descriptions: Record<IssueType, string> = {
      delivery_failed: 'Delivery attempt has failed',
      customer_unavailable: 'Customer is not available for delivery',
      address_not_found: 'Delivery address could not be located',
      package_damaged: 'Package damage has been detected',
      traffic_delay: 'Delivery is delayed due to traffic conditions',
      vehicle_problem: 'Vehicle issue is affecting delivery',
      weather_delay: 'Weather conditions are causing delays',
      security_concern: 'Security issue detected during delivery',
      system_error: 'System error is affecting delivery operations',
    };

    let description = descriptions[issueType] || 'Issue detected';
    
    if (triggers.length > 0) {
      description += ` (Triggers: ${triggers.join(', ')})`;
    }
    
    return description;
  }

  private updateHistoricalData(delivery: Delivery, context: any): void {
    const key = `${delivery.id}_${new Date().toDateString()}`;
    
    if (!this.historicalData.has(key)) {
      this.historicalData.set(key, []);
    }
    
    this.historicalData.get(key)?.push({
      timestamp: new Date(),
      delivery,
      context,
    });
    
    // Clean up old data
    this.cleanupHistoricalData();
  }

  private cleanupHistoricalData(): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.historicalDataWindow);
    
    for (const [key, data] of this.historicalData.entries()) {
      const keyDate = new Date(key.split('_')[1]);
      if (keyDate < cutoffDate) {
        this.historicalData.delete(key);
      }
    }
  }

  // Helper methods for trigger evaluation
  private countDeliveryAttempts(deliveryId: string): number {
    // Implementation would check historical delivery attempts
    return 1; // Mock implementation
  }

  private getCustomerUnavailableTime(deliveryId: string): number {
    // Implementation would calculate time customer has been unavailable
    return 0; // Mock implementation
  }

  private countNoAnswerCalls(deliveryId: string): number {
    // Implementation would count unanswered calls
    return 0; // Mock implementation
  }

  private checkGPSLocationMismatch(delivery: Delivery): boolean {
    // Implementation would check if GPS location matches delivery address
    return false; // Mock implementation
  }

  private checkRouteTimeExceeded(delivery: Delivery, threshold: number): boolean {
    // Implementation would check if route time exceeds expected time
    return false; // Mock implementation
  }

  private hasDamageReport(deliveryId: string): boolean {
    // Implementation would check for damage reports
    return false; // Mock implementation
  }

  private hasVehicleBreakdown(): boolean {
    // Implementation would check vehicle status
    return false; // Mock implementation
  }

  private isPanicButtonPressed(): boolean {
    // Implementation would check panic button status
    return false; // Mock implementation
  }

  private generateIssueId(): string {
    return `issue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods
  public async resolveIssue(issueId: string, resolution?: string): Promise<void> {
    const issue = this.activeIssues.get(issueId);
    if (issue) {
      issue.resolvedAt = new Date();
      if (resolution) {
        issue.description += ` - Resolved: ${resolution}`;
      }
      
      this.activeIssues.delete(issueId);
      this.events.onIssueResolved(issueId);
    }
  }

  public getActiveIssues(): Issue[] {
    return Array.from(this.activeIssues.values());
  }

  public getIssuesByDelivery(deliveryId: string): Issue[] {
    return Array.from(this.activeIssues.values())
      .filter(issue => issue.deliveryId === deliveryId);
  }

  public addCustomPattern(pattern: IssuePattern): void {
    this.patterns.set(pattern.type, pattern);
  }

  public updatePattern(issueType: IssueType, updates: Partial<IssuePattern>): void {
    const existing = this.patterns.get(issueType);
    if (existing) {
      this.patterns.set(issueType, { ...existing, ...updates });
    }
  }

  public updateConfig(newConfig: Partial<IssueDetectorConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Restart detection if interval changed
    if (newConfig.detectionInterval && this.detectionTimer) {
      clearInterval(this.detectionTimer);
      this.startDetection();
    }
  }

  public getDetectionStats(): {
    activeIssues: number;
    patternsLoaded: number;
    historicalDataPoints: number;
    detectionAccuracy: number;
  } {
    return {
      activeIssues: this.activeIssues.size,
      patternsLoaded: this.patterns.size,
      historicalDataPoints: Array.from(this.historicalData.values())
        .reduce((sum, data) => sum + data.length, 0),
      detectionAccuracy: 0.85, // Mock value - would be calculated from historical data
    };
  }

  public stop(): void {
    if (this.detectionTimer) {
      clearInterval(this.detectionTimer);
      this.detectionTimer = null;
    }
  }
}