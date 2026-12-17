// Core data model interfaces for the Delivery AI Assistant

export interface Location {
  latitude: number;
  longitude: number;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  deliveryInstructions?: string;
  preferredDeliveryTime?: string;
  isAvailable: boolean;
}

export interface Package {
  id: string;
  barcode?: string;
  qrCode?: string;
  weight: number;
  dimensions: {
    length: number;
    width: number;
    height: number;
  };
  type: 'electronics' | 'documents' | 'food' | 'clothing' | 'fragile' | 'other';
  value: number;
  isDamaged: boolean;
  specialHandling?: string[];
  companyId: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  customerId: string;
  customer: Customer;
  package: Package;
  pickupLocation: Location;
  deliveryLocation: Location;
  status: DeliveryStatus;
  estimatedPickupTime: Date;
  estimatedDeliveryTime: Date;
  actualPickupTime?: Date;
  actualDeliveryTime?: Date;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  notes?: string;
  companyId: string;
}

export type DeliveryStatus = 
  | 'pending'
  | 'assigned'
  | 'en_route_to_pickup'
  | 'at_pickup'
  | 'picked_up'
  | 'en_route_to_delivery'
  | 'at_delivery'
  | 'delivered'
  | 'failed'
  | 'cancelled'
  | 'returned';

export interface DeliveryQueue {
  total: number;
  completed: number;
  remaining: number;
  current?: Delivery;
  next?: Delivery;
  deliveries: Delivery[];
}

export interface Intent {
  type: IntentType;
  confidence: number;
  entities: Record<string, any>;
  originalText: string;
  timestamp: Date;
}

export type IntentType =
  | 'GET_NEXT_DELIVERY'
  | 'GET_CURRENT_ORDER'
  | 'MARK_DELIVERED'
  | 'MARK_PICKED_UP'
  | 'GET_STATUS'
  | 'NAVIGATE'
  | 'REPORT_DELAY'
  | 'GET_CUSTOMER_INFO'
  | 'SEND_MESSAGE'
  | 'CALL_SUPPORT'
  | 'SCAN_PACKAGE'
  | 'REPORT_DAMAGE'
  | 'GET_HELP'
  | 'UNKNOWN';

export interface Company {
  id: string;
  name: string;
  displayName: string;
  supportPhone: string;
  emergencyPhone?: string;
  supportHours: {
    start: string;
    end: string;
    timezone: string;
  };
  protocols: CompanyProtocol;
  packageIdentifiers: string[];
  apiEndpoints: {
    base: string;
    auth: string;
    deliveries: string;
    support: string;
  };
}

export interface CompanyProtocol {
  damageReporting: 'immediate' | 'end_of_day' | 'photo_required';
  deliveryConfirmation: 'signature' | 'photo' | 'code' | 'contactless';
  escalationProcedure: string[];
  supportCategories: string[];
}

export interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  context?: ChatContext;
  confidence?: number;
  requiresAction?: boolean;
  actionType?: string;
}

export interface ChatContext {
  currentDelivery?: Delivery;
  recentDeliveries: Delivery[];
  userLocation?: Location;
  trafficConditions?: string;
  weatherConditions?: string;
  conversationHistory: string[];
}

export interface VoiceInput {
  text: string;
  confidence: number;
  duration: number;
  timestamp: Date;
  audioQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

export interface VoiceOutput {
  text: string;
  audioUrl?: string;
  duration: number;
  timestamp: Date;
  language: string;
  rate: number;
  pitch: number;
}

export interface ScanResult {
  type: 'barcode' | 'qr' | 'text';
  data: string;
  confidence: number;
  timestamp: Date;
  companyId?: string;
  packageInfo?: Partial<Package>;
}

export interface CallRecord {
  id: string;
  companyId: string;
  phoneNumber: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  purpose: CallPurpose;
  outcome?: CallOutcome;
  notes?: string;
  deliveryId?: string;
}

export type CallPurpose =
  | 'delivery_issue'
  | 'customer_unavailable'
  | 'package_damage'
  | 'address_problem'
  | 'emergency'
  | 'general_support';

export type CallOutcome =
  | 'resolved'
  | 'escalated'
  | 'callback_required'
  | 'no_answer'
  | 'busy'
  | 'failed';

export interface Issue {
  id: string;
  type: IssueType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  deliveryId: string;
  detectedAt: Date;
  resolvedAt?: Date;
  suggestedActions: string[];
  requiresSupport: boolean;
  companyId: string;
}

export type IssueType =
  | 'delivery_failed'
  | 'customer_unavailable'
  | 'address_not_found'
  | 'package_damaged'
  | 'traffic_delay'
  | 'vehicle_problem'
  | 'weather_delay'
  | 'security_concern'
  | 'system_error';

export interface QuickMessage {
  id: string;
  text: string;
  category: 'status' | 'delay' | 'completion' | 'issue';
  isContextual: boolean;
  conditions?: {
    deliveryStatus?: DeliveryStatus[];
    timeOfDay?: string[];
    weatherConditions?: string[];
  };
}

export interface Configuration {
  companies: Company[];
  intents: {
    [key in IntentType]: {
      patterns: string[];
      confidence: number;
      enabled: boolean;
    };
  };
  features: {
    voiceEnabled: boolean;
    chatEnabled: boolean;
    scanningEnabled: boolean;
    callingEnabled: boolean;
    realTimeDataEnabled: boolean;
  };
  performance: {
    voiceResponseTimeout: number;
    chatResponseTimeout: number;
    scanTimeout: number;
    callTimeout: number;
  };
  safety: {
    emergencyNumbers: string[];
    maxConcurrentCalls: number;
    requireConfirmationFor: string[];
  };
}

export interface WebSocketMessage {
  type: 'delivery_update' | 'traffic_update' | 'weather_update' | 'system_alert';
  payload: any;
  timestamp: Date;
  priority: 'low' | 'normal' | 'high';
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: Date;
  requestId: string;
}

export interface PerformanceMetrics {
  voiceResponseTime: number;
  chatResponseTime: number;
  scanningTime: number;
  callConnectionTime: number;
  memoryUsage: number;
  batteryUsage: number;
  networkLatency: number;
}

export interface SecurityContext {
  driverId: string;
  deviceId: string;
  sessionToken: string;
  permissions: string[];
  lastAuthenticated: Date;
  encryptionKey?: string;
}

// Event types for component communication
export interface ComponentEvent {
  type: string;
  source: string;
  target?: string;
  payload: any;
  timestamp: Date;
}

// Integration interfaces for host applications
export interface HostAppConfig {
  apiBaseUrl: string;
  authToken: string;
  companyId: string;
  driverId: string;
  features: Partial<Configuration['features']>;
  customization: {
    theme: 'light' | 'dark' | 'auto';
    language: string;
    voiceSettings: {
      rate: number;
      pitch: number;
      volume: number;
    };
  };
}

export interface ModuleExports {
  AIAssistant: any;
  initialize: (config: HostAppConfig) => Promise<void>;
  cleanup: () => Promise<void>;
  getVersion: () => string;
  getCapabilities: () => string[];
}