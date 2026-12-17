import { AIAssistant } from '../core/AIAssistant';

// Mock the dependencies
jest.mock('@react-native-voice/voice', () => ({
  start: jest.fn(),
  stop: jest.fn(),
  destroy: jest.fn(),
  removeAllListeners: jest.fn(),
  onSpeechStart: null,
  onSpeechEnd: null,
  onSpeechResults: null,
  onSpeechError: null,
}));

jest.mock('react-native-tts', () => ({
  speak: jest.fn(),
  setDefaultLanguage: jest.fn(),
  setDefaultRate: jest.fn(),
  addEventListener: jest.fn(),
}));

describe('AIAssistant', () => {
  let aiAssistant;
  
  beforeEach(() => {
    const config = {
      apiBaseUrl: 'https://test-api.com',
      apiKey: 'test-key',
      enableVoice: true,
      enableChat: true,
      companies: [
        {
          id: 'test-company',
          name: 'Test Company',
          displayName: 'Test Company',
          supportPhone: '+1-800-TEST',
        }
      ],
    };
    
    aiAssistant = new AIAssistant(config);
  });

  test('should initialize correctly', async () => {
    await aiAssistant.initialize();
    expect(aiAssistant.isInitialized()).toBe(true);
  });

  test('should process voice input', async () => {
    await aiAssistant.initialize();
    const response = await aiAssistant.processInput('what is my next delivery', 'voice');
    expect(typeof response).toBe('string');
    expect(response.length).toBeGreaterThan(0);
  });

  test('should process chat input', async () => {
    await aiAssistant.initialize();
    const response = await aiAssistant.processInput('show delivery status', 'chat');
    expect(typeof response).toBe('string');
    expect(response.length).toBeGreaterThan(0);
  });

  test('should get companies list', () => {
    const companies = aiAssistant.getCompanies();
    expect(Array.isArray(companies)).toBe(true);
    expect(companies.length).toBeGreaterThan(0);
    expect(companies[0]).toHaveProperty('id');
    expect(companies[0]).toHaveProperty('name');
  });

  test('should handle scan results', async () => {
    await aiAssistant.initialize();
    const scanResult = {
      type: 'barcode',
      data: 'TEST123456',
      confidence: 0.9,
      timestamp: new Date(),
    };
    
    const result = await aiAssistant.processScanResult(scanResult);
    expect(result).toHaveProperty('type');
    expect(result).toHaveProperty('data');
  });

  test('should cleanup properly', () => {
    expect(() => aiAssistant.cleanup()).not.toThrow();
  });
});