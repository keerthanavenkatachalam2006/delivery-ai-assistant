import { Intent, IntentType, Delivery, ChatContext } from '../types';

export interface IntentProcessorConfig {
  confidenceThreshold: number;
  domainRestrictionEnabled: boolean;
  contextWindowSize: number;
  enableLearning: boolean;
}

export interface IntentPattern {
  type: IntentType;
  patterns: string[];
  keywords: string[];
  entities: string[];
  confidence: number;
  contextRequired?: string[];
}

export class IntentProcessor {
  private config: IntentProcessorConfig;
  private patterns: IntentPattern[];
  private deliveryKeywords: string[];
  private contextHistory: string[] = [];

  constructor(config: IntentProcessorConfig) {
    this.config = config;
    this.initializePatterns();
    this.initializeDeliveryKeywords();
  }

  private initializePatterns(): void {
    this.patterns = [
      {
        type: 'GET_NEXT_DELIVERY',
        patterns: [
          'what is my next delivery',
          'next delivery',
          'what\'s next',
          'next order',
          'next stop',
          'where am i going next',
          'next destination'
        ],
        keywords: ['next', 'delivery', 'order', 'destination', 'stop'],
        entities: [],
        confidence: 0.9
      },
      {
        type: 'GET_CURRENT_ORDER',
        patterns: [
          'current order',
          'current delivery',
          'this order',
          'this delivery',
          'what am i delivering',
          'current package',
          'this package'
        ],
        keywords: ['current', 'this', 'order', 'delivery', 'package'],
        entities: [],
        confidence: 0.9
      },
      {
        type: 'MARK_DELIVERED',
        patterns: [
          'mark as delivered',
          'delivered',
          'package delivered',
          'order delivered',
          'delivery complete',
          'finished delivery',
          'completed'
        ],
        keywords: ['mark', 'delivered', 'complete', 'finished'],
        entities: [],
        confidence: 0.95
      },
      {
        type: 'MARK_PICKED_UP',
        patterns: [
          'picked up',
          'pickup complete',
          'collected',
          'package collected',
          'mark picked up'
        ],
        keywords: ['picked', 'pickup', 'collected', 'complete'],
        entities: [],
        confidence: 0.95
      },
      {
        type: 'GET_STATUS',
        patterns: [
          'delivery status',
          'how many deliveries',
          'remaining deliveries',
          'deliveries left',
          'status',
          'progress'
        ],
        keywords: ['status', 'how many', 'remaining', 'left', 'progress'],
        entities: [],
        confidence: 0.8
      },
      {
        type: 'NAVIGATE',
        patterns: [
          'navigate',
          'directions',
          'route',
          'go to',
          'drive to',
          'navigation',
          'how to get there'
        ],
        keywords: ['navigate', 'directions', 'route', 'drive', 'go'],
        entities: ['location'],
        confidence: 0.9
      },
      {
        type: 'REPORT_DELAY',
        patterns: [
          'delayed',
          'running late',
          'traffic',
          'stuck in traffic',
          'delay',
          'behind schedule'
        ],
        keywords: ['delayed', 'late', 'traffic', 'stuck', 'behind'],
        entities: ['reason', 'duration'],
        confidence: 0.85
      },
      {
        type: 'GET_CUSTOMER_INFO',
        patterns: [
          'customer information',
          'customer details',
          'customer phone',
          'customer address',
          'contact customer',
          'customer name'
        ],
        keywords: ['customer', 'contact', 'phone', 'address', 'information'],
        entities: [],
        confidence: 0.8
      },
      {
        type: 'SEND_MESSAGE',
        patterns: [
          'send message',
          'notify',
          'tell',
          'inform',
          'message',
          'update customer'
        ],
        keywords: ['send', 'message', 'notify', 'tell', 'inform'],
        entities: ['message_content'],
        confidence: 0.8
      },
      {
        type: 'CALL_SUPPORT',
        patterns: [
          'call support',
          'contact support',
          'help',
          'need assistance',
          'support',
          'call help'
        ],
        keywords: ['call', 'support', 'help', 'assistance', 'contact'],
        entities: ['issue_type'],
        confidence: 0.9
      },
      {
        type: 'SCAN_PACKAGE',
        patterns: [
          'scan package',
          'scan barcode',
          'scan qr code',
          'identify package',
          'check package'
        ],
        keywords: ['scan', 'barcode', 'qr', 'identify', 'check'],
        entities: [],
        confidence: 0.95
      },
      {
        type: 'REPORT_DAMAGE',
        patterns: [
          'package damaged',
          'damaged',
          'broken',
          'report damage',
          'package broken'
        ],
        keywords: ['damaged', 'broken', 'damage', 'report'],
        entities: ['damage_type'],
        confidence: 0.9
      },
      {
        type: 'GET_HELP',
        patterns: [
          'help',
          'what can you do',
          'commands',
          'how to use',
          'instructions'
        ],
        keywords: ['help', 'commands', 'instructions', 'how'],
        entities: [],
        confidence: 0.7
      }
    ];
  }

  private initializeDeliveryKeywords(): void {
    this.deliveryKeywords = [
      'delivery', 'deliver', 'package', 'order', 'pickup', 'drop',
      'customer', 'address', 'navigate', 'route', 'status', 'delivered',
      'delayed', 'traffic', 'location', 'next', 'current', 'complete',
      'finish', 'eta', 'time', 'phone', 'contact', 'call', 'message',
      'update', 'scan', 'barcode', 'qr', 'damaged', 'broken', 'support',
      'help', 'assistance', 'issue', 'problem'
    ];
  }

  public processText(text: string, context?: ChatContext): Intent {
    const normalizedText = this.normalizeText(text);
    
    // Check domain restriction first
    if (this.config.domainRestrictionEnabled && !this.isDeliveryRelated(normalizedText)) {
      return {
        type: 'UNKNOWN',
        confidence: 0,
        entities: {},
        originalText: text,
        timestamp: new Date()
      };
    }

    // Update context history
    this.updateContextHistory(normalizedText);

    // Find best matching intent
    const matchResults = this.patterns.map(pattern => ({
      pattern,
      score: this.calculateMatchScore(normalizedText, pattern, context)
    }));

    // Sort by score and get best match
    matchResults.sort((a, b) => b.score - a.score);
    const bestMatch = matchResults[0];

    if (bestMatch.score < this.config.confidenceThreshold) {
      return {
        type: 'UNKNOWN',
        confidence: bestMatch.score,
        entities: {},
        originalText: text,
        timestamp: new Date()
      };
    }

    // Extract entities
    const entities = this.extractEntities(normalizedText, bestMatch.pattern, context);

    return {
      type: bestMatch.pattern.type,
      confidence: bestMatch.score,
      entities,
      originalText: text,
      timestamp: new Date()
    };
  }

  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove punctuation
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private isDeliveryRelated(text: string): boolean {
    const words = text.split(' ');
    const deliveryWordCount = words.filter(word => 
      this.deliveryKeywords.some(keyword => 
        word.includes(keyword) || keyword.includes(word)
      )
    ).length;

    // At least 20% of words should be delivery-related, or contain key delivery terms
    const threshold = Math.max(1, Math.floor(words.length * 0.2));
    return deliveryWordCount >= threshold;
  }

  private calculateMatchScore(text: string, pattern: IntentPattern, context?: ChatContext): number {
    let score = 0;
    const words = text.split(' ');

    // Direct pattern matching (highest weight)
    const directMatch = pattern.patterns.find(p => text.includes(p));
    if (directMatch) {
      score += 0.8 * (directMatch.length / text.length); // Longer matches get higher scores
    }

    // Keyword matching
    const keywordMatches = pattern.keywords.filter(keyword =>
      words.some(word => word.includes(keyword) || keyword.includes(word))
    );
    score += (keywordMatches.length / pattern.keywords.length) * 0.6;

    // Context relevance
    if (context && pattern.contextRequired) {
      const contextScore = this.calculateContextRelevance(pattern, context);
      score += contextScore * 0.3;
    }

    // Semantic similarity (simple word overlap)
    const semanticScore = this.calculateSemanticSimilarity(words, pattern);
    score += semanticScore * 0.4;

    // Penalize if required entities are missing
    if (pattern.entities.length > 0) {
      const entityScore = this.calculateEntityPresence(text, pattern.entities);
      score *= (0.5 + entityScore * 0.5); // Reduce score if entities are missing
    }

    // Apply pattern confidence
    score *= pattern.confidence;

    return Math.min(1.0, score);
  }

  private calculateContextRelevance(pattern: IntentPattern, context: ChatContext): number {
    if (!pattern.contextRequired || !context) {
      return 0;
    }

    let relevance = 0;
    const contextStr = JSON.stringify(context).toLowerCase();

    for (const requirement of pattern.contextRequired) {
      if (contextStr.includes(requirement.toLowerCase())) {
        relevance += 1;
      }
    }

    return relevance / pattern.contextRequired.length;
  }

  private calculateSemanticSimilarity(words: string[], pattern: IntentPattern): number {
    const allPatternWords = pattern.patterns.join(' ').split(' ');
    const uniquePatternWords = [...new Set(allPatternWords)];
    
    const commonWords = words.filter(word => 
      uniquePatternWords.some(pWord => 
        word.includes(pWord) || pWord.includes(word)
      )
    );

    return commonWords.length / Math.max(words.length, uniquePatternWords.length);
  }

  private calculateEntityPresence(text: string, requiredEntities: string[]): number {
    if (requiredEntities.length === 0) {
      return 1;
    }

    let foundEntities = 0;
    
    for (const entity of requiredEntities) {
      if (this.hasEntityIndicators(text, entity)) {
        foundEntities++;
      }
    }

    return foundEntities / requiredEntities.length;
  }

  private hasEntityIndicators(text: string, entityType: string): boolean {
    const indicators: Record<string, string[]> = {
      'location': ['to', 'at', 'address', 'street', 'avenue', 'road'],
      'reason': ['because', 'due to', 'caused by', 'reason'],
      'duration': ['minutes', 'hours', 'time', 'long'],
      'message_content': [':', 'that', 'saying', 'message'],
      'issue_type': ['problem', 'issue', 'trouble', 'error'],
      'damage_type': ['broken', 'cracked', 'torn', 'wet']
    };

    const entityIndicators = indicators[entityType] || [];
    return entityIndicators.some(indicator => text.includes(indicator));
  }

  private extractEntities(text: string, pattern: IntentPattern, context?: ChatContext): Record<string, any> {
    const entities: Record<string, any> = {};

    for (const entityType of pattern.entities) {
      const value = this.extractEntity(text, entityType, context);
      if (value) {
        entities[entityType] = value;
      }
    }

    return entities;
  }

  private extractEntity(text: string, entityType: string, context?: ChatContext): any {
    switch (entityType) {
      case 'location':
        return this.extractLocation(text, context);
      case 'reason':
        return this.extractReason(text);
      case 'duration':
        return this.extractDuration(text);
      case 'message_content':
        return this.extractMessageContent(text);
      case 'issue_type':
        return this.extractIssueType(text);
      case 'damage_type':
        return this.extractDamageType(text);
      default:
        return null;
    }
  }

  private extractLocation(text: string, context?: ChatContext): string | null {
    // Look for address patterns
    const addressPattern = /\d+\s+[\w\s]+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd)/i;
    const match = text.match(addressPattern);
    
    if (match) {
      return match[0];
    }

    // Fallback to context
    if (context?.currentDelivery?.deliveryLocation) {
      return context.currentDelivery.deliveryLocation.address;
    }

    return null;
  }

  private extractReason(text: string): string | null {
    const reasonPatterns = [
      /due to (.+)/i,
      /because of (.+)/i,
      /caused by (.+)/i,
      /(traffic|weather|accident|construction|emergency)/i
    ];

    for (const pattern of reasonPatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1] || match[0];
      }
    }

    return null;
  }

  private extractDuration(text: string): number | null {
    const durationPattern = /(\d+)\s*(minutes?|mins?|hours?|hrs?)/i;
    const match = text.match(durationPattern);
    
    if (match) {
      const value = parseInt(match[1]);
      const unit = match[2].toLowerCase();
      
      if (unit.startsWith('hour') || unit.startsWith('hr')) {
        return value * 60; // Convert to minutes
      }
      return value;
    }

    return null;
  }

  private extractMessageContent(text: string): string | null {
    // Look for message content after colons or keywords
    const patterns = [
      /message[:\s]+(.+)/i,
      /tell them[:\s]+(.+)/i,
      /say[:\s]+(.+)/i,
      /notify[:\s]+(.+)/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return null;
  }

  private extractIssueType(text: string): string | null {
    const issueTypes = [
      'delivery_failed', 'customer_unavailable', 'address_not_found',
      'package_damaged', 'traffic_delay', 'vehicle_problem',
      'weather_delay', 'security_concern', 'system_error'
    ];

    for (const issueType of issueTypes) {
      const keywords = issueType.split('_');
      if (keywords.every(keyword => text.includes(keyword))) {
        return issueType;
      }
    }

    // Fallback to general categorization
    if (text.includes('customer')) return 'customer_unavailable';
    if (text.includes('address')) return 'address_not_found';
    if (text.includes('damage')) return 'package_damaged';
    if (text.includes('traffic')) return 'traffic_delay';
    if (text.includes('vehicle')) return 'vehicle_problem';

    return 'general_support';
  }

  private extractDamageType(text: string): string | null {
    const damageTypes = ['broken', 'cracked', 'torn', 'wet', 'crushed', 'opened'];
    
    for (const damageType of damageTypes) {
      if (text.includes(damageType)) {
        return damageType;
      }
    }

    return 'unknown_damage';
  }

  private updateContextHistory(text: string): void {
    this.contextHistory.push(text);
    
    // Keep only recent context
    if (this.contextHistory.length > this.config.contextWindowSize) {
      this.contextHistory.shift();
    }
  }

  public addCustomPattern(pattern: IntentPattern): void {
    this.patterns.push(pattern);
  }

  public updatePattern(intentType: IntentType, updates: Partial<IntentPattern>): void {
    const patternIndex = this.patterns.findIndex(p => p.type === intentType);
    if (patternIndex !== -1) {
      this.patterns[patternIndex] = { ...this.patterns[patternIndex], ...updates };
    }
  }

  public getPatterns(): IntentPattern[] {
    return [...this.patterns];
  }

  public updateConfig(newConfig: Partial<IntentProcessorConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getContextHistory(): string[] {
    return [...this.contextHistory];
  }

  public clearContextHistory(): void {
    this.contextHistory = [];
  }
}