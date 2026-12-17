import Voice from '@react-native-voice/voice';
import { PermissionsAndroid, Platform } from 'react-native';
import { VoiceInput, ComponentEvent } from '../types';

export interface VoiceHandlerConfig {
  language: string;
  timeout: number;
  confidenceThreshold: number;
  maxRetries: number;
  noiseReduction: boolean;
}

export interface VoiceHandlerEvents {
  onVoiceStart: () => void;
  onVoiceEnd: () => void;
  onVoiceResult: (input: VoiceInput) => void;
  onVoiceError: (error: Error) => void;
  onPermissionDenied: () => void;
}

export class VoiceHandler {
  private config: VoiceHandlerConfig;
  private events: VoiceHandlerEvents;
  private isListening: boolean = false;
  private startTime: number = 0;
  private retryCount: number = 0;
  private permissionGranted: boolean = false;

  constructor(config: VoiceHandlerConfig, events: VoiceHandlerEvents) {
    this.config = config;
    this.events = events;
    this.initializeVoice();
  }

  private async initializeVoice(): Promise<void> {
    try {
      // Request microphone permission
      await this.requestPermissions();
      
      if (!this.permissionGranted) {
        this.events.onPermissionDenied();
        return;
      }

      // Set up voice recognition event handlers
      Voice.onSpeechStart = this.handleSpeechStart.bind(this);
      Voice.onSpeechEnd = this.handleSpeechEnd.bind(this);
      Voice.onSpeechResults = this.handleSpeechResults.bind(this);
      Voice.onSpeechError = this.handleSpeechError.bind(this);
      Voice.onSpeechPartialResults = this.handlePartialResults.bind(this);
      Voice.onSpeechVolumeChanged = this.handleVolumeChanged.bind(this);

    } catch (error) {
      console.error('Failed to initialize voice handler:', error);
      this.events.onVoiceError(error as Error);
    }
  }

  private async requestPermissions(): Promise<void> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'This app needs access to your microphone for voice commands.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        this.permissionGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // iOS permissions are handled automatically by the library
        this.permissionGranted = true;
      }
    } catch (error) {
      console.error('Permission request failed:', error);
      this.permissionGranted = false;
    }
  }

  public async startListening(): Promise<void> {
    if (this.isListening) {
      console.warn('Voice handler is already listening');
      return;
    }

    if (!this.permissionGranted) {
      await this.requestPermissions();
      if (!this.permissionGranted) {
        this.events.onPermissionDenied();
        return;
      }
    }

    try {
      this.startTime = Date.now();
      this.retryCount = 0;
      await Voice.start(this.config.language);
      this.isListening = true;
    } catch (error) {
      console.error('Failed to start voice recognition:', error);
      this.events.onVoiceError(error as Error);
    }
  }

  public async stopListening(): Promise<void> {
    if (!this.isListening) {
      return;
    }

    try {
      await Voice.stop();
      this.isListening = false;
    } catch (error) {
      console.error('Failed to stop voice recognition:', error);
      this.events.onVoiceError(error as Error);
    }
  }

  public async cancelListening(): Promise<void> {
    if (!this.isListening) {
      return;
    }

    try {
      await Voice.cancel();
      this.isListening = false;
    } catch (error) {
      console.error('Failed to cancel voice recognition:', error);
      this.events.onVoiceError(error as Error);
    }
  }

  private handleSpeechStart(): void {
    this.isListening = true;
    this.events.onVoiceStart();
  }

  private handleSpeechEnd(): void {
    this.isListening = false;
    this.events.onVoiceEnd();
  }

  private handleSpeechResults(event: any): void {
    const results = event.value;
    if (!results || results.length === 0) {
      this.handleNoResults();
      return;
    }

    const bestResult = results[0];
    const confidence = this.calculateConfidence(results);
    const duration = (Date.now() - this.startTime) / 1000;

    if (confidence < this.config.confidenceThreshold) {
      this.handleLowConfidence(bestResult, confidence);
      return;
    }

    const voiceInput: VoiceInput = {
      text: bestResult,
      confidence,
      duration,
      timestamp: new Date(),
      audioQuality: this.assessAudioQuality(confidence, duration),
    };

    this.events.onVoiceResult(voiceInput);
  }

  private handleSpeechError(event: any): void {
    console.error('Speech recognition error:', event.error);
    this.isListening = false;

    // Handle specific error types
    if (event.error?.code === 'network_timeout' && this.retryCount < this.config.maxRetries) {
      this.retryCount++;
      setTimeout(() => {
        this.startListening();
      }, 1000 * this.retryCount); // Exponential backoff
      return;
    }

    const error = new Error(`Speech recognition failed: ${event.error?.message || 'Unknown error'}`);
    this.events.onVoiceError(error);
  }

  private handlePartialResults(event: any): void {
    // Optional: Handle partial results for real-time feedback
    // This can be used to show live transcription
  }

  private handleVolumeChanged(event: any): void {
    // Optional: Handle volume changes for audio level indicators
  }

  private handleNoResults(): void {
    if (this.retryCount < this.config.maxRetries) {
      this.retryCount++;
      // Automatically retry for no results
      setTimeout(() => {
        this.startListening();
      }, 500);
    } else {
      const error = new Error('No speech detected after maximum retries');
      this.events.onVoiceError(error);
    }
  }

  private handleLowConfidence(text: string, confidence: number): void {
    if (this.retryCount < this.config.maxRetries) {
      this.retryCount++;
      // Ask user to repeat for low confidence
      const error = new Error(`Low confidence (${confidence.toFixed(2)}). Please repeat your command.`);
      this.events.onVoiceError(error);
    } else {
      // Accept low confidence result after retries
      const voiceInput: VoiceInput = {
        text,
        confidence,
        duration: (Date.now() - this.startTime) / 1000,
        timestamp: new Date(),
        audioQuality: 'poor',
      };
      this.events.onVoiceResult(voiceInput);
    }
  }

  private calculateConfidence(results: string[]): number {
    // Simple confidence calculation based on result consistency
    if (results.length === 1) {
      return 0.8; // Single result gets moderate confidence
    }

    // Check similarity between top results
    const topResult = results[0].toLowerCase();
    const similarResults = results.filter(result => 
      this.calculateSimilarity(topResult, result.toLowerCase()) > 0.7
    );

    return Math.min(0.95, 0.5 + (similarResults.length / results.length) * 0.5);
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple Levenshtein distance-based similarity
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) {
      return 1.0;
    }
    
    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  private assessAudioQuality(confidence: number, duration: number): 'excellent' | 'good' | 'fair' | 'poor' {
    if (confidence > 0.9 && duration > 0.5 && duration < 10) {
      return 'excellent';
    } else if (confidence > 0.7 && duration > 0.3 && duration < 15) {
      return 'good';
    } else if (confidence > 0.5 && duration > 0.2 && duration < 20) {
      return 'fair';
    } else {
      return 'poor';
    }
  }

  public getStatus(): {
    isListening: boolean;
    permissionGranted: boolean;
    retryCount: number;
  } {
    return {
      isListening: this.isListening,
      permissionGranted: this.permissionGranted,
      retryCount: this.retryCount,
    };
  }

  public updateConfig(newConfig: Partial<VoiceHandlerConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public async cleanup(): Promise<void> {
    try {
      if (this.isListening) {
        await this.stopListening();
      }
      await Voice.destroy();
      Voice.removeAllListeners();
    } catch (error) {
      console.error('Failed to cleanup voice handler:', error);
    }
  }
}