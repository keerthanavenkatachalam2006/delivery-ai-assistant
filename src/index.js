// Main module export for host application integration
export { AIAssistantProvider, useAIAssistant } from './context/AIAssistantContext';
export { default as MainScreen } from './screens/MainScreen';
export { default as ChatScreen } from './screens/ChatScreen';
export { default as VoiceButton } from './components/VoiceButton';
export { default as ScannerOverlay } from './components/ScannerOverlay';
export { default as CallInterface } from './components/CallInterface';
export { default as QuickMessages } from './components/QuickMessages';
export { default as DeliveryStatus } from './components/DeliveryStatus';

// Core classes for advanced integration
export { AIAssistant } from './core/AIAssistant';
export { VoiceHandler } from './core/VoiceHandler';
export { ChatEngine } from './core/ChatEngine';
export { Scanner } from './core/Scanner';
export { CallInterface as CallInterfaceCore } from './core/CallInterface';
export { CompanyRouter } from './core/CompanyRouter';
export { IssueDetector } from './core/IssueDetector';

// Types
export * from './types/index';

// Configuration interface for host applications
export const createAIAssistantConfig = (config) => ({
  apiBaseUrl: config.apiBaseUrl || 'https://api.delivery-platform.com',
  apiKey: config.apiKey,
  enableVoice: config.enableVoice !== false,
  enableChat: config.enableChat !== false,
  enableScanning: config.enableScanning !== false,
  enableCalling: config.enableCalling !== false,
  companies: config.companies || [],
  emergencyNumbers: config.emergencyNumbers || ['911', '112'],
  customIntents: config.customIntents || {},
  theme: config.theme || 'dark',
  language: config.language || 'en-US',
});

// Integration helper for React Native apps
export const integrateAIAssistant = (navigation, config) => {
  // Add screens to navigation stack
  navigation.addScreen('AIAssistantMain', MainScreen);
  navigation.addScreen('AIAssistantChat', ChatScreen);
  
  return {
    navigateToAssistant: () => navigation.navigate('AIAssistantMain'),
    navigateToChat: () => navigation.navigate('AIAssistantChat'),
  };
};