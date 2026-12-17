import 'react-native-gesture-handler/jestSetup';

// Mock react-native modules
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  Reanimated.default.call = () => {};
  return Reanimated;
});

jest.mock('@react-native-voice/voice', () => ({
  start: jest.fn(),
  stop: jest.fn(),
  cancel: jest.fn(),
  destroy: jest.fn(),
  removeAllListeners: jest.fn(),
  onSpeechStart: jest.fn(),
  onSpeechEnd: jest.fn(),
  onSpeechResults: jest.fn(),
  onSpeechError: jest.fn(),
}));

jest.mock('react-native-tts', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  setDefaultLanguage: jest.fn(),
  setDefaultRate: jest.fn(),
  setDefaultPitch: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}));

jest.mock('react-native-vision-camera', () => ({
  Camera: {
    getCameraDevice: jest.fn(),
    requestCameraPermission: jest.fn(),
  },
  useCameraDevices: jest.fn(() => ({ back: {} })),
  useFrameProcessor: jest.fn(),
}));

jest.mock('vision-camera-code-scanner', () => ({
  scanBarcodes: jest.fn(),
  BarcodeFormat: {
    QR_CODE: 'qr',
    CODE_128: 'code128',
  },
}));

jest.mock('react-native-permissions', () => ({
  PERMISSIONS: {
    ANDROID: {
      RECORD_AUDIO: 'android.permission.RECORD_AUDIO',
      CAMERA: 'android.permission.CAMERA',
      CALL_PHONE: 'android.permission.CALL_PHONE',
    },
    IOS: {
      MICROPHONE: 'ios.permission.MICROPHONE',
      CAMERA: 'ios.permission.CAMERA',
    },
  },
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    BLOCKED: 'blocked',
  },
  request: jest.fn(),
  check: jest.fn(),
}));

// Global test utilities
global.mockDelivery = {
  id: 'D001',
  orderId: 'ORD001',
  customerId: 'CUST001',
  customer: {
    id: 'CUST001',
    name: 'John Doe',
    phone: '+1234567890',
    isAvailable: true,
  },
  package: {
    id: 'PKG001',
    barcode: '123456789',
    weight: 2.5,
    dimensions: { length: 10, width: 8, height: 6 },
    type: 'electronics',
    value: 299.99,
    isDamaged: false,
    companyId: 'amazon',
  },
  pickupLocation: {
    latitude: 40.7128,
    longitude: -74.0060,
    address: '123 Pickup St',
    city: 'New York',
    state: 'NY',
    zipCode: '10001',
    country: 'US',
  },
  deliveryLocation: {
    latitude: 40.7589,
    longitude: -73.9851,
    address: '456 Delivery Ave',
    city: 'New York',
    state: 'NY',
    zipCode: '10002',
    country: 'US',
  },
  status: 'assigned',
  estimatedPickupTime: new Date('2024-02-04T14:00:00Z'),
  estimatedDeliveryTime: new Date('2024-02-04T15:30:00Z'),
  priority: 'normal',
  companyId: 'amazon',
};

global.mockCompany = {
  id: 'amazon',
  name: 'Amazon',
  displayName: 'Amazon Logistics',
  supportPhone: '+1-800-AMAZON',
  supportHours: {
    start: '08:00',
    end: '20:00',
    timezone: 'America/New_York',
  },
  protocols: {
    damageReporting: 'photo_required',
    deliveryConfirmation: 'photo',
    escalationProcedure: ['supervisor', 'manager', 'corporate'],
    supportCategories: ['delivery', 'damage', 'customer', 'technical'],
  },
  packageIdentifiers: ['AMZ', 'AMAZON'],
  apiEndpoints: {
    base: 'https://api.amazon.com',
    auth: '/auth',
    deliveries: '/deliveries',
    support: '/support',
  },
};

// Suppress console warnings in tests
const originalWarn = console.warn;
console.warn = (...args) => {
  if (args[0]?.includes?.('deprecated') || args[0]?.includes?.('Warning:')) {
    return;
  }
  originalWarn(...args);
};