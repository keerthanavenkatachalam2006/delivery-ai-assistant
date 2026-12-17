# Delivery AI Assistant

A comprehensive React Native module providing voice and chat AI assistance for delivery partners in logistics applications.

## Features

### 🎙️ Voice Assistant
- Push-to-talk voice commands
- Speech-to-text processing
- Text-to-speech responses
- Hands-free operation for driver safety

### 💬 Dynamic Chat Assistant
- Context-aware responses
- Real-time delivery data integration
- Conversation history
- No static replies - all responses are dynamically generated

### 📱 Package Scanner
- Barcode and QR code scanning
- Automatic company identification
- Manual company selection fallback
- Camera overlay with visual feedback

### 📞 Call Interface
- Built-in phone calling functionality
- Multi-company support routing
- Call history tracking
- Emergency calling options

### 🔍 Intelligent Issue Detection
- Proactive problem identification
- Automatic support suggestions
- Pattern recognition for common issues
- Escalation procedures

### 🏢 Multi-Company Support
- Amazon, Flipkart, FedEx, UPS, DHL support
- Dynamic company configuration
- Company-specific protocols
- Automatic routing based on package scanning

## Installation

```bash
npm install @react-native-voice/voice react-native-tts react-native-vision-camera vision-camera-code-scanner
```

## Quick Start

```javascript
import React from 'react';
import { 
  AIAssistantProvider, 
  MainScreen,
  createAIAssistantConfig 
} from './src/delivery-ai-assistant';

const config = createAIAssistantConfig({
  apiBaseUrl: 'https://your-api.com',
  apiKey: 'your-api-key',
  companies: [
    {
      id: 'amazon',
      name: 'Amazon',
      displayName: 'Amazon Logistics',
      supportPhone: '+1-800-AMAZON',
    },
  ],
});

function App() {
  return (
    <AIAssistantProvider config={config}>
      <MainScreen />
    </AIAssistantProvider>
  );
}
```

## Architecture

### Core Components

- **AIAssistant**: Main orchestration class
- **VoiceHandler**: Speech recognition and TTS
- **ChatEngine**: Dynamic response generation
- **Scanner**: Barcode/QR code processing
- **CallInterface**: Phone calling functionality
- **CompanyRouter**: Multi-company support
- **IssueDetector**: Intelligent problem detection

### UI Components

- **MainScreen**: Primary interface with voice, scanner, and call actions
- **ChatScreen**: Dynamic chat interface
- **VoiceButton**: Animated voice input button
- **ScannerOverlay**: Camera scanning interface
- **CallInterface**: Phone calling modal

## Voice Commands

- "What is my next delivery?"
- "Mark order as delivered"
- "Send message: delayed due to traffic"
- "Navigate to next stop"
- "Scan package"
- "Call support"
- "What is my delivery status?"

## Integration

This module is designed for easy integration into existing logistics applications. See `INTEGRATION_GUIDE.md` for detailed instructions.

### Basic Integration

1. Wrap your app with `AIAssistantProvider`
2. Add AI Assistant screens to your navigation
3. Configure company support information
4. Set up API endpoints for real-time data

### Advanced Integration

- Custom intent handlers
- Direct core component usage
- Component-level integration
- Custom styling and theming

## Configuration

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
  
  // Company Configuration
  companies: [...],
  
  // Custom Intents
  customIntents: {...},
});
```

## Permissions

### Android
```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.CALL_PHONE" />
```

### iOS
```xml
<key>NSMicrophoneUsageDescription</key>
<string>Voice commands for delivery assistance</string>
<key>NSCameraUsageDescription</key>
<string>Package scanning for company identification</string>
```

## API Integration

Expected backend endpoints:
- `GET /api/deliveries/current` - Current delivery information
- `POST /api/deliveries/{id}/status` - Update delivery status
- `POST /api/messages/quick` - Send quick messages
- `GET /api/companies/{id}/support` - Company support information

## Testing

```bash
npm test
```

Property-based testing is included for core functionality validation.

## Examples

See the `examples/` directory for complete integration examples:
- `BasicIntegration.js` - Simple app integration
- `AdvancedIntegration.js` - Custom configuration and handlers

## Development

### Project Structure

```
src/
├── components/          # React Native UI components
├── core/               # Core business logic classes
├── context/            # React context providers
├── screens/            # Main screen components
├── styles/             # Styling and themes
├── types/              # TypeScript type definitions
├── test/               # Test utilities and generators
└── index.js            # Main module exports
```

### Building

```bash
npm run build
```

### Linting

```bash
npm run lint
```

## Requirements

- React Native 0.70+
- iOS 12.0+
- Android API Level 21+
- Node.js 16+

## License

MIT License - see LICENSE file for details.

## Support

For integration support and questions, please refer to:
1. `INTEGRATION_GUIDE.md` for detailed integration instructions
2. `examples/` directory for implementation examples
3. Issue tracker for bug reports and feature requests

## Roadmap

- [ ] Multi-language support
- [ ] Offline functionality
- [ ] Advanced analytics
- [ ] Custom UI themes
- [ ] Voice training for better recognition
- [ ] Integration with more delivery platforms