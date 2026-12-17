import React, {createContext, useContext, useReducer, useEffect} from 'react';
import Voice from '@react-native-voice/voice';
import Tts from 'react-native-tts';
import {PermissionsAndroid, Platform} from 'react-native';
import { AIAssistant } from '../core/AIAssistant';

const AIAssistantContext = createContext();

const initialState = {
  isListening: false,
  isProcessing: false,
  isSpeaking: false,
  voiceText: '',
  chatMessages: [],
  quickMessages: [
    'Reached pickup location',
    'Reached delivery location',
    'Delayed due to traffic',
    'Unable to contact customer',
    'Package delivered successfully',
    'Need assistance',
  ],
  deliveryContext: {
    currentOrder: null,
    nextDelivery: null,
    status: 'idle',
  },
  scannerVisible: false,
  callInterfaceVisible: false,
  companies: [],
  aiAssistant: null,
};

const aiAssistantReducer = (state, action) => {
  switch (action.type) {
    case 'SET_LISTENING':
      return {...state, isListening: action.payload};
    case 'SET_PROCESSING':
      return {...state, isProcessing: action.payload};
    case 'SET_SPEAKING':
      return {...state, isSpeaking: action.payload};
    case 'SET_VOICE_TEXT':
      return {...state, voiceText: action.payload};
    case 'ADD_CHAT_MESSAGE':
      return {
        ...state,
        chatMessages: [...state.chatMessages, action.payload],
      };
    case 'CLEAR_CHAT':
      return {...state, chatMessages: []};
    case 'UPDATE_DELIVERY_CONTEXT':
      return {
        ...state,
        deliveryContext: {...state.deliveryContext, ...action.payload},
      };
    case 'SET_SCANNER_VISIBLE':
      return {...state, scannerVisible: action.payload};
    case 'SET_CALL_INTERFACE_VISIBLE':
      return {...state, callInterfaceVisible: action.payload};
    case 'SET_COMPANIES':
      return {...state, companies: action.payload};
    case 'SET_AI_ASSISTANT':
      return {...state, aiAssistant: action.payload};
    default:
      return state;
  }
};

export const AIAssistantProvider = ({children}) => {
  const [state, dispatch] = useReducer(aiAssistantReducer, initialState);

  useEffect(() => {
    initializeAIAssistant();
    initializeVoice();
    initializeTTS();
    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
      if (state.aiAssistant) {
        state.aiAssistant.cleanup();
      }
    };
  }, []);

  const initializeAIAssistant = async () => {
    try {
      const aiAssistant = new AIAssistant({
        apiBaseUrl: 'https://api.delivery-platform.com',
        apiKey: 'your-api-key',
        enableVoice: true,
        enableChat: true,
        enableScanning: true,
        enableCalling: true,
        companies: [
          {
            id: 'amazon',
            name: 'Amazon',
            displayName: 'Amazon Logistics',
            supportPhone: '+1-800-AMAZON',
            supportHours: { start: '6:00', end: '22:00' },
          },
          {
            id: 'flipkart',
            name: 'Flipkart',
            displayName: 'Flipkart',
            supportPhone: '+91-80-FLIPKART',
            supportHours: { start: '9:00', end: '21:00' },
          },
          {
            id: 'fedex',
            name: 'FedEx',
            displayName: 'FedEx',
            supportPhone: '+1-800-FEDEX',
            supportHours: { start: '8:00', end: '20:00' },
          },
        ],
      });

      await aiAssistant.initialize();
      dispatch({ type: 'SET_AI_ASSISTANT', payload: aiAssistant });
      dispatch({ type: 'SET_COMPANIES', payload: aiAssistant.getCompanies() });
    } catch (error) {
      console.error('Failed to initialize AI Assistant:', error);
    }
  };

  const initializeVoice = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        console.log('Audio permission denied');
        return;
      }
    }

    Voice.onSpeechStart = () => dispatch({type: 'SET_LISTENING', payload: true});
    Voice.onSpeechEnd = () => dispatch({type: 'SET_LISTENING', payload: false});
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechError = onSpeechError;
  };

  const initializeTTS = () => {
    Tts.setDefaultLanguage('en-US');
    Tts.setDefaultRate(0.5);
    Tts.addEventListener('tts-start', () =>
      dispatch({type: 'SET_SPEAKING', payload: true}),
    );
    Tts.addEventListener('tts-finish', () =>
      dispatch({type: 'SET_SPEAKING', payload: false}),
    );
  };

  const onSpeechResults = event => {
    const text = event.value[0];
    dispatch({type: 'SET_VOICE_TEXT', payload: text});
    processVoiceCommand(text);
  };

  const onSpeechError = error => {
    console.log('Speech error:', error);
    dispatch({type: 'SET_LISTENING', payload: false});
  };

  const startListening = async () => {
    try {
      await Voice.start('en-US');
    } catch (error) {
      console.log('Error starting voice recognition:', error);
    }
  };

  const stopListening = async () => {
    try {
      await Voice.stop();
    } catch (error) {
      console.log('Error stopping voice recognition:', error);
    }
  };

  const speak = text => {
    Tts.speak(text);
  };

  const processVoiceCommand = async text => {
    dispatch({type: 'SET_PROCESSING', payload: true});
    
    try {
      let response;
      if (state.aiAssistant) {
        // Use the core AI Assistant for processing
        response = await state.aiAssistant.processInput(text, 'voice');
      } else {
        // Fallback to basic processing
        response = await processDeliveryIntent(text);
      }
      
      dispatch({
        type: 'ADD_CHAT_MESSAGE',
        payload: {
          id: Date.now(),
          text: text,
          isUser: true,
          timestamp: new Date(),
        },
      });
      
      dispatch({
        type: 'ADD_CHAT_MESSAGE',
        payload: {
          id: Date.now() + 1,
          text: response,
          isUser: false,
          timestamp: new Date(),
        },
      });
      
      speak(response);
    } catch (error) {
      console.error('Error processing voice command:', error);
      const errorResponse = "I'm having trouble processing that request. Please try again.";
      dispatch({
        type: 'ADD_CHAT_MESSAGE',
        payload: {
          id: Date.now() + 1,
          text: errorResponse,
          isUser: false,
          timestamp: new Date(),
        },
      });
      speak(errorResponse);
    } finally {
      dispatch({type: 'SET_PROCESSING', payload: false});
    }
  };

  const processDeliveryIntent = async text => {
    const lowerText = text.toLowerCase();
    
    // Domain restriction - only delivery-related queries
    if (!isDeliveryRelated(lowerText)) {
      return "I can help only with delivery-related tasks. Please ask about your deliveries, orders, or delivery status.";
    }
    
    // Intent processing
    if (lowerText.includes('next delivery') || lowerText.includes('next order')) {
      return getNextDeliveryInfo();
    }
    
    if (lowerText.includes('current order') || lowerText.includes('current delivery')) {
      return getCurrentOrderInfo();
    }
    
    if (lowerText.includes('mark') && lowerText.includes('delivered')) {
      return markAsDelivered();
    }
    
    if (lowerText.includes('status')) {
      return getDeliveryStatus();
    }
    
    if (lowerText.includes('navigate') || lowerText.includes('directions')) {
      return getNavigationInfo();
    }
    
    if (lowerText.includes('delayed') || lowerText.includes('traffic')) {
      return handleDelayReport();
    }
    
    return "I understand you're asking about deliveries. Could you be more specific? You can ask about your next delivery, current order status, or navigation.";
  };

  const isDeliveryRelated = text => {
    const deliveryKeywords = [
      'delivery', 'order', 'package', 'pickup', 'drop', 'customer',
      'address', 'navigate', 'route', 'status', 'delivered', 'delayed',
      'traffic', 'location', 'next', 'current', 'complete', 'finish'
    ];
    
    return deliveryKeywords.some(keyword => text.includes(keyword));
  };

  const getNextDeliveryInfo = () => {
    // Mock response - integrate with actual API
    return "Your next delivery is to 123 Main Street, order #D001. Customer: John Doe. ETA: 15 minutes.";
  };

  const getCurrentOrderInfo = () => {
    return "Current order #D001 to John Doe at 123 Main Street. Status: In transit. Package: Electronics.";
  };

  const markAsDelivered = () => {
    // API call to update status
    return "Order marked as delivered successfully. Moving to next delivery.";
  };

  const getDeliveryStatus = () => {
    return "You have 3 deliveries remaining today. Current: In transit. Next pickup in 20 minutes.";
  };

  const getNavigationInfo = () => {
    return "Navigate to 123 Main Street. Opening navigation app now.";
  };

  const handleDelayReport = () => {
    return "Delay reported due to traffic. Customer and dispatch have been notified. Updated ETA: 25 minutes.";
  };

  const sendQuickMessage = async message => {
    try {
      if (state.aiAssistant) {
        await state.aiAssistant.sendQuickMessage(message);
      }
      
      dispatch({
        type: 'ADD_CHAT_MESSAGE',
        payload: {
          id: Date.now(),
          text: `Quick message sent: ${message}`,
          isUser: false,
          timestamp: new Date(),
        },
      });
      
      speak(`Message sent: ${message}`);
    } catch (error) {
      console.error('Error sending quick message:', error);
    }
  };

  const openScanner = () => {
    dispatch({ type: 'SET_SCANNER_VISIBLE', payload: true });
  };

  const closeScanner = () => {
    dispatch({ type: 'SET_SCANNER_VISIBLE', payload: false });
  };

  const handleScanResult = async (result) => {
    try {
      if (state.aiAssistant) {
        const processedResult = await state.aiAssistant.processScanResult(result);
        
        // If a company was identified, show call interface
        if (processedResult.company) {
          dispatch({ type: 'SET_COMPANIES', payload: [processedResult.company] });
          dispatch({ type: 'SET_CALL_INTERFACE_VISIBLE', payload: true });
        }
        
        dispatch({
          type: 'ADD_CHAT_MESSAGE',
          payload: {
            id: Date.now(),
            text: `Package scanned: ${processedResult.company?.displayName || 'Unknown company'}`,
            isUser: false,
            timestamp: new Date(),
          },
        });
      }
    } catch (error) {
      console.error('Error processing scan result:', error);
    } finally {
      closeScanner();
    }
  };

  const openCallInterface = () => {
    dispatch({ type: 'SET_CALL_INTERFACE_VISIBLE', payload: true });
  };

  const closeCallInterface = () => {
    dispatch({ type: 'SET_CALL_INTERFACE_VISIBLE', payload: false });
  };

  const handleCallInitiated = async (phoneNumber, company) => {
    try {
      if (state.aiAssistant) {
        await state.aiAssistant.initiateCall(phoneNumber, company);
      }
      
      dispatch({
        type: 'ADD_CHAT_MESSAGE',
        payload: {
          id: Date.now(),
          text: `Calling ${company?.displayName || 'support'}: ${phoneNumber}`,
          isUser: false,
          timestamp: new Date(),
        },
      });
    } catch (error) {
      console.error('Error initiating call:', error);
    }
  };

  const value = {
    ...state,
    startListening,
    stopListening,
    speak,
    processVoiceCommand,
    sendQuickMessage,
    openScanner,
    closeScanner,
    handleScanResult,
    openCallInterface,
    closeCallInterface,
    handleCallInitiated,
    dispatch,
  };

  return (
    <AIAssistantContext.Provider value={value}>
      {children}
    </AIAssistantContext.Provider>
  );
};

export const useAIAssistant = () => {
  const context = useContext(AIAssistantContext);
  if (!context) {
    throw new Error('useAIAssistant must be used within AIAssistantProvider');
  }
  return context;
};