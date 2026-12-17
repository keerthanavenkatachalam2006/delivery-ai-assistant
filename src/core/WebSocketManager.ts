import { WebSocketMessage } from '../types';

export interface WebSocketConfig {
  url: string;
  reconnectInterval: number;
  maxReconnectAttempts: number;
  heartbeatInterval: number;
  connectionTimeout: number;
  enableCompression: boolean;
  protocols?: string[];
}

export interface WebSocketEvents {
  onConnect: () => void;
  onDisconnect: (reason: string) => void;
  onMessage: (message: WebSocketMessage) => void;
  onError: (error: Error) => void;
  onReconnecting: (attempt: number) => void;
  onReconnectFailed: () => void;
}

export interface Subscription {
  id: string;
  topic: string;
  callback: (data: any) => void;
  filter?: (data: any) => boolean;
}

export class WebSocketManager {
  private config: WebSocketConfig;
  private events: WebSocketEvents;
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private subscriptions: Map<string, Subscription> = new Map();
  private messageQueue: any[] = [];
  private lastHeartbeat: Date = new Date();
  private connectionId: string | null = null;

  constructor(config: WebSocketConfig, events: WebSocketEvents) {
    this.config = config;
    this.events = events;
  }

  public async connect(): Promise<void> {
    if (this.isConnected || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }

    try {
      this.ws = new WebSocket(this.config.url, this.config.protocols);
      
      // Set up event handlers
      this.ws.onopen = this.handleOpen.bind(this);
      this.ws.onclose = this.handleClose.bind(this);
      this.ws.onmessage = this.handleMessage.bind(this);
      this.ws.onerror = this.handleError.bind(this);

      // Set connection timeout
      setTimeout(() => {
        if (this.ws?.readyState === WebSocket.CONNECTING) {
          this.ws.close();
          this.events.onError(new Error('Connection timeout'));
        }
      }, this.config.connectionTimeout);

    } catch (error) {
      console.error('WebSocket connection failed:', error);
      this.events.onError(error as Error);
      this.scheduleReconnect();
    }
  }

  public disconnect(): void {
    this.clearTimers();
    this.reconnectAttempts = 0;
    
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    
    this.isConnected = false;
    this.connectionId = null;
  }

  public send(data: any): boolean {
    if (!this.isConnected || !this.ws) {
      // Queue message for later sending
      this.messageQueue.push(data);
      return false;
    }

    try {
      const message = JSON.stringify(data);
      this.ws.send(message);
      return true;
    } catch (error) {
      console.error('Failed to send WebSocket message:', error);
      this.events.onError(error as Error);
      return false;
    }
  }

  public subscribe(topic: string, callback: (data: any) => void, filter?: (data: any) => boolean): string {
    const subscription: Subscription = {
      id: this.generateSubscriptionId(),
      topic,
      callback,
      filter,
    };

    this.subscriptions.set(subscription.id, subscription);

    // Send subscription message to server
    this.send({
      type: 'subscribe',
      topic,
      subscriptionId: subscription.id,
    });

    return subscription.id;
  }

  public unsubscribe(subscriptionId: string): void {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      // Send unsubscribe message to server
      this.send({
        type: 'unsubscribe',
        topic: subscription.topic,
        subscriptionId,
      });

      this.subscriptions.delete(subscriptionId);
    }
  }

  public subscribeToDeliveryUpdates(callback: (delivery: any) => void): string {
    return this.subscribe('delivery_updates', callback, (data) => {
      return data.type === 'delivery_update';
    });
  }

  public subscribeToTrafficUpdates(callback: (traffic: any) => void): string {
    return this.subscribe('traffic_updates', callback, (data) => {
      return data.type === 'traffic_update';
    });
  }

  public subscribeToWeatherUpdates(callback: (weather: any) => void): string {
    return this.subscribe('weather_updates', callback, (data) => {
      return data.type === 'weather_update';
    });
  }

  public subscribeToSystemAlerts(callback: (alert: any) => void): string {
    return this.subscribe('system_alerts', callback, (data) => {
      return data.type === 'system_alert' && data.priority === 'high';
    });
  }

  private handleOpen(): void {
    console.log('WebSocket connected');
    this.isConnected = true;
    this.reconnectAttempts = 0;
    this.connectionId = this.generateConnectionId();
    
    // Send authentication/identification
    this.send({
      type: 'auth',
      connectionId: this.connectionId,
      timestamp: new Date().toISOString(),
    });

    // Process queued messages
    this.processMessageQueue();
    
    // Start heartbeat
    this.startHeartbeat();
    
    // Resubscribe to all topics
    this.resubscribeAll();
    
    this.events.onConnect();
  }

  private handleClose(event: CloseEvent): void {
    console.log('WebSocket disconnected:', event.code, event.reason);
    this.isConnected = false;
    this.clearTimers();
    
    const reason = this.getCloseReason(event.code);
    this.events.onDisconnect(reason);
    
    // Schedule reconnect if not a clean close
    if (event.code !== 1000) {
      this.scheduleReconnect();
    }
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      
      // Handle system messages
      if (data.type === 'pong') {
        this.lastHeartbeat = new Date();
        return;
      }
      
      if (data.type === 'auth_success') {
        console.log('WebSocket authentication successful');
        return;
      }
      
      if (data.type === 'error') {
        this.events.onError(new Error(data.message));
        return;
      }

      // Create WebSocket message
      const message: WebSocketMessage = {
        type: data.type,
        payload: data.payload || data,
        timestamp: new Date(data.timestamp || Date.now()),
        priority: data.priority || 'normal',
      };

      // Notify subscribers
      this.notifySubscribers(message);
      
      // Emit general message event
      this.events.onMessage(message);

    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
      this.events.onError(error as Error);
    }
  }

  private handleError(event: Event): void {
    console.error('WebSocket error:', event);
    const error = new Error('WebSocket connection error');
    this.events.onError(error);
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      this.events.onReconnectFailed();
      return;
    }

    this.reconnectAttempts++;
    const delay = this.calculateReconnectDelay();
    
    console.log(`Scheduling reconnect attempt ${this.reconnectAttempts} in ${delay}ms`);
    this.events.onReconnecting(this.reconnectAttempts);
    
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private calculateReconnectDelay(): number {
    // Exponential backoff with jitter
    const baseDelay = this.config.reconnectInterval;
    const exponentialDelay = baseDelay * Math.pow(2, this.reconnectAttempts - 1);
    const maxDelay = 30000; // 30 seconds max
    const jitter = Math.random() * 1000; // Add up to 1 second jitter
    
    return Math.min(exponentialDelay + jitter, maxDelay);
  }

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected && this.ws) {
        this.send({ type: 'ping', timestamp: new Date().toISOString() });
        
        // Check if we've received a recent pong
        const timeSinceLastHeartbeat = Date.now() - this.lastHeartbeat.getTime();
        if (timeSinceLastHeartbeat > this.config.heartbeatInterval * 2) {
          console.warn('Heartbeat timeout, closing connection');
          this.ws.close();
        }
      }
    }, this.config.heartbeatInterval);
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private processMessageQueue(): void {
    while (this.messageQueue.length > 0 && this.isConnected) {
      const message = this.messageQueue.shift();
      this.send(message);
    }
  }

  private resubscribeAll(): void {
    for (const subscription of this.subscriptions.values()) {
      this.send({
        type: 'subscribe',
        topic: subscription.topic,
        subscriptionId: subscription.id,
      });
    }
  }

  private notifySubscribers(message: WebSocketMessage): void {
    for (const subscription of this.subscriptions.values()) {
      // Check if message matches subscription topic
      if (message.type === subscription.topic || 
          message.payload?.topic === subscription.topic) {
        
        // Apply filter if present
        if (subscription.filter && !subscription.filter(message.payload)) {
          continue;
        }
        
        try {
          subscription.callback(message.payload);
        } catch (error) {
          console.error('Subscription callback error:', error);
        }
      }
    }
  }

  private getCloseReason(code: number): string {
    const reasons: Record<number, string> = {
      1000: 'Normal closure',
      1001: 'Going away',
      1002: 'Protocol error',
      1003: 'Unsupported data',
      1006: 'Abnormal closure',
      1007: 'Invalid frame payload data',
      1008: 'Policy violation',
      1009: 'Message too big',
      1010: 'Mandatory extension',
      1011: 'Internal server error',
      1015: 'TLS handshake failure',
    };
    
    return reasons[code] || `Unknown error (${code})`;
  }

  private generateSubscriptionId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateConnectionId(): string {
    return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public getters
  public getConnectionStatus(): {
    isConnected: boolean;
    reconnectAttempts: number;
    connectionId: string | null;
    subscriptionCount: number;
    queuedMessages: number;
  } {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      connectionId: this.connectionId,
      subscriptionCount: this.subscriptions.size,
      queuedMessages: this.messageQueue.length,
    };
  }

  public getSubscriptions(): Subscription[] {
    return Array.from(this.subscriptions.values());
  }

  public updateConfig(newConfig: Partial<WebSocketConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Restart heartbeat if interval changed
    if (newConfig.heartbeatInterval && this.isConnected) {
      this.clearTimers();
      this.startHeartbeat();
    }
  }

  public clearMessageQueue(): void {
    this.messageQueue = [];
  }

  public getLastHeartbeat(): Date {
    return this.lastHeartbeat;
  }

  public forceReconnect(): void {
    if (this.ws) {
      this.ws.close();
    }
    this.reconnectAttempts = 0;
    this.connect();
  }
}