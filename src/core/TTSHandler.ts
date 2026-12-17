import Tts from 'react-native-tts';
import { VoiceOutput } from '../types';

export interface TTSConfig {
  language: string;
  rate: number;
  pitch: number;
  volume: number;
  maxTextLength: number;
  queueMode: 'replace' | 'add';
}

export interface TTSEvents {
  onSpeechStart: (output: VoiceOutput) => void;
  onSpeechFinish: (output: VoiceOutput) => void;
  onSpeechCancel: () => void;
  onSpeechError: (error: Error) => void;
}

export class TTSHandler {
  private config: TTSConfig;
  private events: TTSEvents;
  private isSpeaking: boolean = false;
  private currentOutput: VoiceOutput | null = null;
  private speechQueue: VoiceOutput[] = [];

  constructor(config: TTSConfig, events: TTSEvents) {
    this.config = config;
    this.events = events;
    this.initializeTTS();
  }

  private initializeTTS(): void {
    try {
      // Set default TTS configuration
      Tts.setDefaultLanguage(this.config.language);
      Tts.setDefaultRate(this.config.rate);
      Tts.setDefaultPitch(this.config.pitch);

      // Set up event listeners
      Tts.addEventListener('tts-start', this.handleSpeechStart.bind(this));
      Tts.addEventListener('tts-finish', this.handleSpeechFinish.bind(this));
      Tts.addEventListener('tts-cancel', this.handleSpeechCancel.bind(this));
      Tts.addEventListener('tts-error', this.handleSpeechError.bind(this));

      // Get available voices and set the best one
      this.setupVoice();
    } catch (error) {
      console.error('Failed to initialize TTS:', error);
      this.events.onSpeechError(error as Error);
    }
  }

  private async setupVoice(): Promise<void> {
    try {
      const voices = await Tts.voices();
      const preferredVoice = this.findBestVoice(voices);
      
      if (preferredVoice) {
        await Tts.setDefaultVoice(preferredVoice.id);
      }
    } catch (error) {
      console.warn('Could not set preferred voice:', error);
      // Continue with default voice
    }
  }

  private findBestVoice(voices: any[]): any | null {
    // Priority: Neural > Enhanced > Standard
    // Prefer female voices for better clarity in noisy environments
    const languageVoices = voices.filter(voice => 
      voice.language.startsWith(this.config.language.split('-')[0])
    );

    if (languageVoices.length === 0) {
      return null;
    }

    // Look for neural voices first
    let bestVoice = languageVoices.find(voice => 
      voice.quality === 'Enhanced' && voice.name.toLowerCase().includes('female')
    );

    if (!bestVoice) {
      bestVoice = languageVoices.find(voice => voice.quality === 'Enhanced');
    }

    if (!bestVoice) {
      bestVoice = languageVoices[0];
    }

    return bestVoice;
  }

  public async speak(text: string, priority: 'low' | 'normal' | 'high' = 'normal'): Promise<void> {
    if (!text || text.trim().length === 0) {
      return;
    }

    // Validate and sanitize text
    const sanitizedText = this.sanitizeText(text);
    if (sanitizedText.length > this.config.maxTextLength) {
      const truncatedText = this.truncateText(sanitizedText);
      console.warn(`Text truncated from ${sanitizedText.length} to ${truncatedText.length} characters`);
    }

    const output: VoiceOutput = {
      text: sanitizedText,
      duration: this.estimateDuration(sanitizedText),
      timestamp: new Date(),
      language: this.config.language,
      rate: this.config.rate,
      pitch: this.config.pitch,
    };

    if (priority === 'high' || this.config.queueMode === 'replace') {
      // Stop current speech and clear queue for high priority
      await this.stop();
      this.speechQueue = [];
    }

    if (this.isSpeaking && this.config.queueMode === 'add') {
      // Add to queue
      this.speechQueue.push(output);
      return;
    }

    await this.speakOutput(output);
  }

  private async speakOutput(output: VoiceOutput): Promise<void> {
    try {
      this.currentOutput = output;
      this.isSpeaking = true;
      
      // Apply dynamic rate adjustment based on text complexity
      const adjustedRate = this.calculateOptimalRate(output.text);
      await Tts.setDefaultRate(adjustedRate);
      
      await Tts.speak(output.text);
    } catch (error) {
      console.error('Failed to speak text:', error);
      this.isSpeaking = false;
      this.currentOutput = null;
      this.events.onSpeechError(error as Error);
      
      // Try to continue with queue
      this.processQueue();
    }
  }

  private sanitizeText(text: string): string {
    // Remove or replace problematic characters
    return text
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/&/g, 'and') // Replace ampersand
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private truncateText(text: string): string {
    if (text.length <= this.config.maxTextLength) {
      return text;
    }

    // Try to truncate at sentence boundary
    const sentences = text.split(/[.!?]+/);
    let truncated = '';
    
    for (const sentence of sentences) {
      if ((truncated + sentence).length > this.config.maxTextLength - 20) {
        break;
      }
      truncated += sentence + '. ';
    }

    if (truncated.length === 0) {
      // Fallback to word boundary
      const words = text.split(' ');
      for (const word of words) {
        if ((truncated + word).length > this.config.maxTextLength - 20) {
          break;
        }
        truncated += word + ' ';
      }
    }

    return truncated.trim() + '...';
  }

  private estimateDuration(text: string): number {
    // Estimate based on average speaking rate
    const wordsPerMinute = 150; // Average speaking rate
    const words = text.split(' ').length;
    const baseMinutes = words / wordsPerMinute;
    
    // Adjust for rate setting
    const adjustedMinutes = baseMinutes / this.config.rate;
    
    return Math.max(1, adjustedMinutes * 60); // Return seconds, minimum 1 second
  }

  private calculateOptimalRate(text: string): number {
    // Adjust rate based on text complexity and length
    const baseRate = this.config.rate;
    
    // Slow down for complex text (numbers, technical terms)
    const hasNumbers = /\d/.test(text);
    const hasComplexWords = text.split(' ').some(word => word.length > 8);
    const isLongText = text.length > 100;
    
    let adjustment = 1.0;
    
    if (hasNumbers) adjustment *= 0.9;
    if (hasComplexWords) adjustment *= 0.95;
    if (isLongText) adjustment *= 0.9;
    
    return Math.max(0.3, Math.min(1.0, baseRate * adjustment));
  }

  private handleSpeechStart(): void {
    if (this.currentOutput) {
      this.events.onSpeechStart(this.currentOutput);
    }
  }

  private handleSpeechFinish(): void {
    const finishedOutput = this.currentOutput;
    this.isSpeaking = false;
    this.currentOutput = null;
    
    if (finishedOutput) {
      this.events.onSpeechFinish(finishedOutput);
    }
    
    // Process next item in queue
    this.processQueue();
  }

  private handleSpeechCancel(): void {
    this.isSpeaking = false;
    this.currentOutput = null;
    this.events.onSpeechCancel();
    
    // Process next item in queue
    this.processQueue();
  }

  private handleSpeechError(error: any): void {
    console.error('TTS Error:', error);
    this.isSpeaking = false;
    this.currentOutput = null;
    
    const ttsError = new Error(`Text-to-speech failed: ${error.message || 'Unknown error'}`);
    this.events.onSpeechError(ttsError);
    
    // Try to continue with queue
    this.processQueue();
  }

  private async processQueue(): Promise<void> {
    if (this.speechQueue.length > 0 && !this.isSpeaking) {
      const nextOutput = this.speechQueue.shift();
      if (nextOutput) {
        await this.speakOutput(nextOutput);
      }
    }
  }

  public async stop(): Promise<void> {
    try {
      if (this.isSpeaking) {
        await Tts.stop();
      }
    } catch (error) {
      console.error('Failed to stop TTS:', error);
    }
  }

  public async pause(): Promise<void> {
    try {
      if (this.isSpeaking) {
        await Tts.stop();
        // Note: React Native TTS doesn't support pause/resume
        // This is a stop operation
      }
    } catch (error) {
      console.error('Failed to pause TTS:', error);
    }
  }

  public clearQueue(): void {
    this.speechQueue = [];
  }

  public getStatus(): {
    isSpeaking: boolean;
    queueLength: number;
    currentText: string | null;
  } {
    return {
      isSpeaking: this.isSpeaking,
      queueLength: this.speechQueue.length,
      currentText: this.currentOutput?.text || null,
    };
  }

  public updateConfig(newConfig: Partial<TTSConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Apply new settings
    if (newConfig.language) {
      Tts.setDefaultLanguage(newConfig.language);
      this.setupVoice(); // Re-setup voice for new language
    }
    if (newConfig.rate !== undefined) {
      Tts.setDefaultRate(newConfig.rate);
    }
    if (newConfig.pitch !== undefined) {
      Tts.setDefaultPitch(newConfig.pitch);
    }
  }

  public async getAvailableVoices(): Promise<any[]> {
    try {
      return await Tts.voices();
    } catch (error) {
      console.error('Failed to get available voices:', error);
      return [];
    }
  }

  public cleanup(): void {
    try {
      this.stop();
      this.clearQueue();
      
      // Remove event listeners
      Tts.removeEventListener('tts-start', this.handleSpeechStart);
      Tts.removeEventListener('tts-finish', this.handleSpeechFinish);
      Tts.removeEventListener('tts-cancel', this.handleSpeechCancel);
      Tts.removeEventListener('tts-error', this.handleSpeechError);
    } catch (error) {
      console.error('Failed to cleanup TTS handler:', error);
    }
  }
}