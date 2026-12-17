# AI Assistant Integration Guide

This guide explains how to integrate the Delivery AI Assistant module into your existing React Native logistics application.

## Quick Start

### 1. Install Dependencies

```bash
npm install @react-native-voice/voice react-native-tts react-native-vision-camera vision-camera-code-scanner
```

### 2. Basic Integration

```javascript
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { 
  AIAssistantProvider, 
  MainScreen as AIMainScreen,
  ChatScreen as AIChatScreen,
  createAIAssistantConfig 
} from './path/to/ai-assistant/src';

const Stack = createStackNavigator();

const config = createAIAssistantConfig({
  apiBaseUrl: 'https://your-api.com',
  apiKey: 'your-api-key',
  companies: [
    {
      id: 'amazon',
      name: 'Amazon',
      displayName: 'Amazon Logistics',
      supportPhone: '+1-800-AMAZON',
      supportHours: { start: '6:00', end: '22:00' },
    },
    // Add more companies...
  ],
});

function App() {
  return (
    <AIAssistantProvider config={config}>
      <NavigationContainer>
        <Stack.Navigator>
          {/* Your existing screens */}
          <Stack.Screen name="Home" component={HomeScreen} />
          
          {/* AI Assistant screens */}
          <Stack.Screen 
            name="AIAssistant" 
            component={AIMainScreen}
            options={{ title: 'AI Assistant' }}
          />
          <Stack.Screen 
            name="AIChat" 
            component={AIChatScreen}
            options={{ title: 'Chat Assistant' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </AIAssistantProvider>
  );
}
```

### 3. Add Navigation Button

```javascript
import { useNavigation } from '@react-navigation/native';

function YourDeliveryScreen() {
  const navigation = useNavigation();
  
  return (
    <TouchableOpacity 
      onPress={() => navigation.navigate('AIAssistant')}
      style={styles.aiButton}>
      <Text>🤖 AI Assistant</Text>
    </TouchableOpacity>
  );
}
```

## Advanced Integration

### Custom Voice Commands

```javascript
const customConfig = createAIAssistantConfig({
  // ... other config
  customIntents: {
    'mark_delivered': {
      patterns: ['delivered', 'complete', 'finished'],
      handler: async (context) => {
        // Your custom logic
        await yourAPI.markDelivered(context.orderId);
        return 'Order marked as delivered';
      }
    }
  }
});
```

### Direct Core Integration

```javascript
import { AIAssistant, VoiceHandler, ChatEngine } from './ai-assistant/src';

// For advanced users who want direct control
const aiAssistant = new AIAssistant(config);
await aiAssistant.initialize();

// Process voice input directly
const response = await aiAssistant.processInput('What is my next delivery?', 'voice');
```

### Component-Level Integration

```javascript
import { VoiceButton, ScannerOverlay, useAIAssistant } from './ai-assistant/src';

function YourCustomScreen() {
  const { openScanner, scannerVisible, handleScanResult } = useAIAssistant();
  
  return (
    <View>
      {/* Add voice button anywhere */}
      <VoiceButton />
      
      {/* Add scanner functionality */}
      <TouchableOpacity onPress={openScanner}>
        <Text>Scan Package</Text>
      </TouchableOpacity>
      
      <ScannerOverlay
        visible={scannerVisible}
        onScanResult={handleScanResult}
      />
    </View>
  );
}
```

## Configuration Options

### Complete Configuration

```javascript
const config = createAIAssistantConfig({
  // API Configuration
  apiBaseUrl: 'https://your-logistics-api.com',
  apiKey: 'your-secret-api-key',
  
  // Feature Toggles
  enableVoice: true,
  enableChat: true,
  enableScanning: true,
  enableCalling: true,
  
  // Company Support Configuration
  companies: [
    {
      id: 'amazon',
      name: 'Amazon',
      displayName: 'Amazon Logistics',
      supportPhone: '+1-800-AMAZON',
      supportHours: { start: '6:00', end: '22:00' },
      scanPatterns: ['AMZ', 'AMAZON'],
    },
    {
      id: 'fedex',
      name: 'FedEx',
      displayName: 'FedEx',
      supportPhone: '+1-800-FEDEX',
      supportHours: { start: '8:00', end: '20:00' },
      scanPatterns: [/^\d{12}$/], // 12-digit tracking numbers
    },
  ],
  
  // Emergency Configuration
  emergencyNumbers: ['911', '112', '999'],
  
  // Localization
  language: 'en-US',
  
  // UI Theme
  theme: 'dark', // 'dark' | 'light'
  
  // Custom Intent Handlers
  customIntents: {
    'custom_action': {
      patterns: ['custom', 'special'],
      handler: async (context) => {
        // Your logic here
        return 'Custom action completed';
      }
    }
  }
});
```

## Permissions Setup

### Android (android/app/src/main/AndroidManifest.xml)

```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.CALL_PHONE" />
<uses-permission android:name="android.permission.INTERNET" />
```

### iOS (ios/YourApp/Info.plist)

```xml
<key>NSMicrophoneUsageDescription</key>
<string>This app needs microphone access for voice commands</string>
<key>NSCameraUsageDescription</key>
<string>This app needs camera access to scan packages</string>
```

## API Integration

### Expected API Endpoints

Your backend should provide these endpoints:

```javascript
// GET /api/deliveries/current
// Response: { orderId, customerName, address, status, ... }

// POST /api/deliveries/{orderId}/status
// Body: { status: 'delivered' | 'failed' | 'delayed' }

// POST /api/messages/quick
// Body: { message, orderId, timestamp }

// GET /api/companies/{companyId}/support
// Response: { phone, hours, procedures }
```

### WebSocket Integration

```javascript
// Real-time updates
const config = createAIAssistantConfig({
  // ... other config
  websocketUrl: 'wss://your-api.com/ws',
  enableRealTimeUpdates: true,
});
```

## Customization

### Custom Styling

```javascript
// Override default colors
import { colors } from './ai-assistant/src/styles/colors';

const customColors = {
  ...colors,
  accent: '#your-brand-color',
  background: '#your-background',
};
```

### Custom Components

```javascript
// Replace default components
import { AIAssistantProvider } from './ai-assistant/src';

<AIAssistantProvider 
  config={config}
  customComponents={{
    VoiceButton: YourCustomVoiceButton,
    Scanner: YourCustomScanner,
  }}>
  {/* Your app */}
</AIAssistantProvider>
```

## Testing

### Unit Tests

```javascript
import { AIAssistant } from './ai-assistant/src';

test('processes voice commands correctly', async () => {
  const assistant = new AIAssistant(testConfig);
  await assistant.initialize();
  
  const response = await assistant.processInput('next delivery', 'voice');
  expect(response).toContain('delivery');
});
```

### Integration Tests

```javascript
import { render, fireEvent } from '@testing-library/react-native';
import { AIAssistantProvider, MainScreen } from './ai-assistant/src';

test('voice button works correctly', () => {
  const { getByTestId } = render(
    <AIAssistantProvider config={testConfig}>
      <MainScreen />
    </AIAssistantProvider>
  );
  
  const voiceButton = getByTestId('voice-button');
  fireEvent.press(voiceButton);
  // Assert expected behavior
});
```

## Troubleshooting

### Common Issues

1. **Voice recognition not working**
   - Check microphone permissions
   - Ensure device has speech recognition capability
   - Test with simple commands first

2. **Scanner not detecting codes**
   - Verify camera permissions
   - Check lighting conditions
   - Ensure barcode/QR code is clear and properly positioned

3. **API calls failing**
   - Verify API key and endpoints
   - Check network connectivity
   - Review API response format

### Debug Mode

```javascript
const config = createAIAssistantConfig({
  // ... other config
  debug: true, // Enables detailed logging
});
```

## Performance Optimization

### Memory Management

```javascript
// Cleanup when component unmounts
useEffect(() => {
  return () => {
    aiAssistant?.cleanup();
  };
}, []);
```

### Battery Optimization

```javascript
const config = createAIAssistantConfig({
  // ... other config
  optimizeBattery: true, // Reduces background processing
  voiceTimeout: 5000, // Auto-stop voice recognition
});
```

## Support

For integration support:
1. Check the troubleshooting section above
2. Review the example implementations in `/examples`
3. Contact the development team with specific integration questions

## Version Compatibility

- React Native: 0.70+
- iOS: 12.0+
- Android: API Level 21+
- Node.js: 16+