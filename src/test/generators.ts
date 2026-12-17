import * as fc from 'fast-check';
import { 
  Delivery, 
  Package, 
  Customer, 
  Location, 
  Company, 
  Intent, 
  VoiceInput,
  ChatMessage,
  ScanResult,
  CallRecord,
  Issue,
  DeliveryStatus,
  IntentType,
  CallPurpose,
  IssueType
} from '../types';

// Basic generators
export const locationGenerator = (): fc.Arbitrary<Location> =>
  fc.record({
    latitude: fc.double({ min: -90, max: 90 }),
    longitude: fc.double({ min: -180, max: 180 }),
    address: fc.string({ minLength: 10, maxLength: 100 }),
    city: fc.string({ minLength: 2, maxLength: 50 }),
    state: fc.string({ minLength: 2, maxLength: 2 }),
    zipCode: fc.string({ minLength: 5, maxLength: 10 }),
    country: fc.constantFrom('US', 'CA', 'UK', 'AU'),
  });

export const customerGenerator = (): fc.Arbitrary<Customer> =>
  fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 2, maxLength: 50 }),
    phone: fc.string({ minLength: 10, maxLength: 15 }),
    email: fc.option(fc.emailAddress()),
    deliveryInstructions: fc.option(fc.string({ maxLength: 200 })),
    preferredDeliveryTime: fc.option(fc.string()),
    isAvailable: fc.boolean(),
  });

export const packageGenerator = (): fc.Arbitrary<Package> =>
  fc.record({
    id: fc.uuid(),
    barcode: fc.option(fc.string({ minLength: 8, maxLength: 20 })),
    qrCode: fc.option(fc.string({ minLength: 10, maxLength: 100 })),
    weight: fc.double({ min: 0.1, max: 50 }),
    dimensions: fc.record({
      length: fc.double({ min: 1, max: 100 }),
      width: fc.double({ min: 1, max: 100 }),
      height: fc.double({ min: 1, max: 100 }),
    }),
    type: fc.constantFrom('electronics', 'documents', 'food', 'clothing', 'fragile', 'other'),
    value: fc.double({ min: 1, max: 10000 }),
    isDamaged: fc.boolean(),
    specialHandling: fc.option(fc.array(fc.string(), { maxLength: 5 })),
    companyId: fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl'),
  });

export const deliveryStatusGenerator = (): fc.Arbitrary<DeliveryStatus> =>
  fc.constantFrom(
    'pending',
    'assigned',
    'en_route_to_pickup',
    'at_pickup',
    'picked_up',
    'en_route_to_delivery',
    'at_delivery',
    'delivered',
    'failed',
    'cancelled',
    'returned'
  );

export const deliveryGenerator = (): fc.Arbitrary<Delivery> =>
  fc.record({
    id: fc.uuid(),
    orderId: fc.string({ minLength: 5, maxLength: 20 }),
    customerId: fc.uuid(),
    customer: customerGenerator(),
    package: packageGenerator(),
    pickupLocation: locationGenerator(),
    deliveryLocation: locationGenerator(),
    status: deliveryStatusGenerator(),
    estimatedPickupTime: fc.date(),
    estimatedDeliveryTime: fc.date(),
    actualPickupTime: fc.option(fc.date()),
    actualDeliveryTime: fc.option(fc.date()),
    priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
    notes: fc.option(fc.string({ maxLength: 500 })),
    companyId: fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl'),
  });

export const intentTypeGenerator = (): fc.Arbitrary<IntentType> =>
  fc.constantFrom(
    'GET_NEXT_DELIVERY',
    'GET_CURRENT_ORDER',
    'MARK_DELIVERED',
    'MARK_PICKED_UP',
    'GET_STATUS',
    'NAVIGATE',
    'REPORT_DELAY',
    'GET_CUSTOMER_INFO',
    'SEND_MESSAGE',
    'CALL_SUPPORT',
    'SCAN_PACKAGE',
    'REPORT_DAMAGE',
    'GET_HELP',
    'UNKNOWN'
  );

export const intentGenerator = (): fc.Arbitrary<Intent> =>
  fc.record({
    type: intentTypeGenerator(),
    confidence: fc.double({ min: 0, max: 1 }),
    entities: fc.dictionary(fc.string(), fc.anything()),
    originalText: fc.string({ minLength: 1, maxLength: 200 }),
    timestamp: fc.date(),
  });

export const voiceInputGenerator = (): fc.Arbitrary<VoiceInput> =>
  fc.record({
    text: fc.string({ minLength: 1, maxLength: 500 }),
    confidence: fc.double({ min: 0, max: 1 }),
    duration: fc.double({ min: 0.1, max: 30 }),
    timestamp: fc.date(),
    audioQuality: fc.constantFrom('excellent', 'good', 'fair', 'poor'),
  });

export const chatMessageGenerator = (): fc.Arbitrary<ChatMessage> =>
  fc.record({
    id: fc.uuid(),
    text: fc.string({ minLength: 1, maxLength: 1000 }),
    isUser: fc.boolean(),
    timestamp: fc.date(),
    confidence: fc.option(fc.double({ min: 0, max: 1 })),
    requiresAction: fc.option(fc.boolean()),
    actionType: fc.option(fc.string()),
  });

export const scanResultGenerator = (): fc.Arbitrary<ScanResult> =>
  fc.record({
    type: fc.constantFrom('barcode', 'qr', 'text'),
    data: fc.string({ minLength: 5, maxLength: 100 }),
    confidence: fc.double({ min: 0, max: 1 }),
    timestamp: fc.date(),
    companyId: fc.option(fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl')),
  });

export const callPurposeGenerator = (): fc.Arbitrary<CallPurpose> =>
  fc.constantFrom(
    'delivery_issue',
    'customer_unavailable',
    'package_damage',
    'address_problem',
    'emergency',
    'general_support'
  );

export const callRecordGenerator = (): fc.Arbitrary<CallRecord> =>
  fc.record({
    id: fc.uuid(),
    companyId: fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl'),
    phoneNumber: fc.string({ minLength: 10, maxLength: 15 }),
    startTime: fc.date(),
    endTime: fc.option(fc.date()),
    duration: fc.option(fc.integer({ min: 1, max: 3600 })),
    purpose: callPurposeGenerator(),
    outcome: fc.option(fc.constantFrom('resolved', 'escalated', 'callback_required', 'no_answer', 'busy', 'failed')),
    notes: fc.option(fc.string({ maxLength: 500 })),
    deliveryId: fc.option(fc.uuid()),
  });

export const issueTypeGenerator = (): fc.Arbitrary<IssueType> =>
  fc.constantFrom(
    'delivery_failed',
    'customer_unavailable',
    'address_not_found',
    'package_damaged',
    'traffic_delay',
    'vehicle_problem',
    'weather_delay',
    'security_concern',
    'system_error'
  );

export const issueGenerator = (): fc.Arbitrary<Issue> =>
  fc.record({
    id: fc.uuid(),
    type: issueTypeGenerator(),
    severity: fc.constantFrom('low', 'medium', 'high', 'critical'),
    description: fc.string({ minLength: 10, maxLength: 500 }),
    deliveryId: fc.uuid(),
    detectedAt: fc.date(),
    resolvedAt: fc.option(fc.date()),
    suggestedActions: fc.array(fc.string({ maxLength: 100 }), { maxLength: 5 }),
    requiresSupport: fc.boolean(),
    companyId: fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl'),
  });

export const companyGenerator = (): fc.Arbitrary<Company> =>
  fc.record({
    id: fc.constantFrom('amazon', 'flipkart', 'fedex', 'ups', 'dhl'),
    name: fc.string({ minLength: 2, maxLength: 50 }),
    displayName: fc.string({ minLength: 2, maxLength: 100 }),
    supportPhone: fc.string({ minLength: 10, maxLength: 15 }),
    emergencyPhone: fc.option(fc.string({ minLength: 10, maxLength: 15 })),
    supportHours: fc.record({
      start: fc.string(),
      end: fc.string(),
      timezone: fc.string(),
    }),
    protocols: fc.record({
      damageReporting: fc.constantFrom('immediate', 'end_of_day', 'photo_required'),
      deliveryConfirmation: fc.constantFrom('signature', 'photo', 'code', 'contactless'),
      escalationProcedure: fc.array(fc.string(), { minLength: 1, maxLength: 5 }),
      supportCategories: fc.array(fc.string(), { minLength: 1, maxLength: 10 }),
    }),
    packageIdentifiers: fc.array(fc.string({ minLength: 2, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
    apiEndpoints: fc.record({
      base: fc.webUrl(),
      auth: fc.string(),
      deliveries: fc.string(),
      support: fc.string(),
    }),
  });

// Delivery-specific text generators for testing voice commands
export const deliveryVoiceCommandGenerator = (): fc.Arbitrary<string> =>
  fc.oneof(
    fc.constantFrom(
      "What is my next delivery?",
      "Mark order as delivered",
      "Navigate to next stop",
      "What is my delivery status?",
      "Call support for this package",
      "Report package damage",
      "Customer is not available",
      "I'm delayed due to traffic",
      "Scan this package",
      "Get customer information"
    ),
    fc.string({ minLength: 5, maxLength: 100 }).filter(s => 
      s.toLowerCase().includes('delivery') || 
      s.toLowerCase().includes('package') || 
      s.toLowerCase().includes('order')
    )
  );

// Non-delivery text generator for domain restriction testing
export const nonDeliveryTextGenerator = (): fc.Arbitrary<string> =>
  fc.oneof(
    fc.constantFrom(
      "Tell me a joke",
      "What's the weather like?",
      "Play some music",
      "What's 2 + 2?",
      "Tell me about history",
      "How do I cook pasta?",
      "What's the latest news?",
      "Set a timer for 5 minutes"
    ),
    fc.string({ minLength: 5, maxLength: 100 }).filter(s => 
      !s.toLowerCase().includes('delivery') && 
      !s.toLowerCase().includes('package') && 
      !s.toLowerCase().includes('order') &&
      !s.toLowerCase().includes('customer') &&
      !s.toLowerCase().includes('pickup')
    )
  );

// Performance-related generators
export const responseTimeGenerator = (): fc.Arbitrary<number> =>
  fc.double({ min: 0.1, max: 10 });

export const memoryUsageGenerator = (): fc.Arbitrary<number> =>
  fc.integer({ min: 10, max: 1000 }); // MB

export const batteryUsageGenerator = (): fc.Arbitrary<number> =>
  fc.double({ min: 0.1, max: 100 }); // percentage per hour