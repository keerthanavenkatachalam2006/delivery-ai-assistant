import { Linking, PermissionsAndroid, Platform, Alert } from 'react-native';
import { CallRecord, CallPurpose, CallOutcome, Company } from '../types';

export interface CallInterfaceConfig {
  enableCallLogging: boolean;
  maxCallDuration: number; // in seconds
  enableVoiceActivation: boolean;
  confirmBeforeCall: boolean;
  emergencyBypassConfirmation: boolean;
  callTimeout: number;
}

export interface CallInterfaceEvents {
  onCallInitiated: (record: CallRecord) => void;
  onCallConnected: (record: CallRecord) => void;
  onCallEnded: (record: CallRecord) => void;
  onCallFailed: (record: CallRecord, error: Error) => void;
  onPermissionDenied: () => void;
  onEmergencyCall: (number: string) => void;
}

export interface CallHistoryManager {
  saveCall(record: CallRecord): Promise<void>;
  getCallHistory(limit?: number): Promise<CallRecord[]>;
  getCallsByCompany(companyId: string): Promise<CallRecord[]>;
  getCallsByPurpose(purpose: CallPurpose): Promise<CallRecord[]>;
  clearHistory(): Promise<void>;
}

export class CallInterface {
  private config: CallInterfaceConfig;
  private events: CallInterfaceEvents;
  private historyManager: CallHistoryManager;
  private activeCall: CallRecord | null = null;
  private hasPhonePermission: boolean = false;
  private callStartTime: Date | null = null;

  constructor(
    config: CallInterfaceConfig,
    events: CallInterfaceEvents,
    historyManager: CallHistoryManager
  ) {
    this.config = config;
    this.events = events;
    this.historyManager = historyManager;
    this.initializePermissions();
  }

  private async initializePermissions(): Promise<void> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CALL_PHONE,
          {
            title: 'Phone Permission',
            message: 'This app needs permission to make phone calls for support.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        this.hasPhonePermission = granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // iOS doesn't require explicit permission for making calls
        this.hasPhonePermission = true;
      }
    } catch (error) {
      console.error('Failed to request phone permission:', error);
      this.hasPhonePermission = false;
    }
  }

  public async makeCall(
    phoneNumber: string,
    company: Company,
    purpose: CallPurpose,
    deliveryId?: string,
    context?: any
  ): Promise<CallRecord> {
    // Validate phone number
    const cleanNumber = this.cleanPhoneNumber(phoneNumber);
    if (!this.isValidPhoneNumber(cleanNumber)) {
      throw new Error('Invalid phone number format');
    }

    // Check permissions
    if (!this.hasPhonePermission) {
      await this.initializePermissions();
      if (!this.hasPhonePermission) {
        this.events.onPermissionDenied();
        throw new Error('Phone permission denied');
      }
    }

    // Create call record
    const callRecord: CallRecord = {
      id: this.generateCallId(),
      companyId: company.id,
      phoneNumber: cleanNumber,
      startTime: new Date(),
      purpose,
      deliveryId,
      notes: context?.notes,
    };

    try {
      // Check if confirmation is needed
      const isEmergency = this.isEmergencyNumber(cleanNumber);
      if (isEmergency) {
        this.events.onEmergencyCall(cleanNumber);
      }

      const needsConfirmation = this.config.confirmBeforeCall && 
        !(isEmergency && this.config.emergencyBypassConfirmation);

      if (needsConfirmation) {
        const confirmed = await this.showCallConfirmation(company, purpose, cleanNumber);
        if (!confirmed) {
          throw new Error('Call cancelled by user');
        }
      }

      // Initiate the call
      await this.initiateCall(cleanNumber, callRecord);
      
      return callRecord;

    } catch (error) {
      callRecord.outcome = 'failed';
      callRecord.endTime = new Date();
      callRecord.notes = `Call failed: ${error.message}`;
      
      this.events.onCallFailed(callRecord, error as Error);
      
      if (this.config.enableCallLogging) {
        await this.historyManager.saveCall(callRecord);
      }
      
      throw error;
    }
  }

  public async makeVoiceActivatedCall(
    voiceCommand: string,
    company: Company,
    purpose: CallPurpose = 'general_support'
  ): Promise<CallRecord> {
    if (!this.config.enableVoiceActivation) {
      throw new Error('Voice activation is disabled');
    }

    // Extract phone number from voice command or use company default
    const phoneNumber = this.extractPhoneFromVoice(voiceCommand) || company.supportPhone;
    
    return this.makeCall(phoneNumber, company, purpose);
  }

  public async makeEmergencyCall(location?: string): Promise<CallRecord> {
    const emergencyNumber = this.getEmergencyNumber(location);
    const emergencyCompany: Company = {
      id: 'emergency',
      name: 'Emergency Services',
      displayName: 'Emergency Services',
      supportPhone: emergencyNumber,
      supportHours: { start: '00:00', end: '23:59', timezone: 'local' },
      protocols: {
        damageReporting: 'immediate',
        deliveryConfirmation: 'photo',
        escalationProcedure: ['emergency_dispatch'],
        supportCategories: ['emergency'],
      },
      packageIdentifiers: [],
      apiEndpoints: { base: '', auth: '', deliveries: '', support: '' },
    };

    return this.makeCall(emergencyNumber, emergencyCompany, 'emergency');
  }

  private async initiateCall(phoneNumber: string, callRecord: CallRecord): Promise<void> {
    try {
      this.activeCall = callRecord;
      this.callStartTime = new Date();
      
      // Use tel: scheme to initiate call
      const telUrl = `tel:${phoneNumber}`;
      const canOpen = await Linking.canOpenURL(telUrl);
      
      if (!canOpen) {
        throw new Error('Device cannot make phone calls');
      }

      this.events.onCallInitiated(callRecord);
      
      // Open the dialer
      await Linking.openURL(telUrl);
      
      // Note: We can't detect when the call actually connects or ends
      // This would require additional native modules or platform-specific APIs
      
      // Simulate call connection for logging purposes
      setTimeout(() => {
        if (this.activeCall?.id === callRecord.id) {
          this.handleCallConnected(callRecord);
        }
      }, 2000);
      
      // Set up call timeout
      setTimeout(() => {
        if (this.activeCall?.id === callRecord.id) {
          this.handleCallTimeout(callRecord);
        }
      }, this.config.callTimeout);

    } catch (error) {
      this.activeCall = null;
      throw error;
    }
  }

  private handleCallConnected(callRecord: CallRecord): void {
    callRecord.startTime = new Date();
    this.events.onCallConnected(callRecord);
  }

  private handleCallTimeout(callRecord: CallRecord): void {
    if (this.activeCall?.id === callRecord.id) {
      this.endCall('no_answer');
    }
  }

  public endCall(outcome: CallOutcome = 'resolved', notes?: string): void {
    if (!this.activeCall) {
      return;
    }

    const callRecord = this.activeCall;
    callRecord.endTime = new Date();
    callRecord.outcome = outcome;
    
    if (this.callStartTime) {
      callRecord.duration = Math.floor(
        (callRecord.endTime.getTime() - this.callStartTime.getTime()) / 1000
      );
    }
    
    if (notes) {
      callRecord.notes = notes;
    }

    this.events.onCallEnded(callRecord);
    
    // Save to history
    if (this.config.enableCallLogging) {
      this.historyManager.saveCall(callRecord).catch(error => {
        console.error('Failed to save call record:', error);
      });
    }
    
    this.activeCall = null;
    this.callStartTime = null;
  }

  private cleanPhoneNumber(phoneNumber: string): string {
    // Remove all non-digit characters except + at the beginning
    return phoneNumber.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  }

  private isValidPhoneNumber(phoneNumber: string): boolean {
    // Basic phone number validation
    const phoneRegex = /^(\+?1?)?[2-9]\d{2}[2-9]\d{2}\d{4}$|^\+?[1-9]\d{1,14}$/;
    return phoneRegex.test(phoneNumber);
  }

  private isEmergencyNumber(phoneNumber: string): boolean {
    const emergencyNumbers = ['911', '112', '999', '000', '108', '119'];
    const cleanNumber = phoneNumber.replace(/[^\d]/g, '');
    return emergencyNumbers.includes(cleanNumber);
  }

  private getEmergencyNumber(location?: string): string {
    // Return appropriate emergency number based on location
    // This is a simplified implementation
    if (location?.toLowerCase().includes('uk')) return '999';
    if (location?.toLowerCase().includes('australia')) return '000';
    if (location?.toLowerCase().includes('india')) return '108';
    if (location?.toLowerCase().includes('japan')) return '119';
    
    return '911'; // Default to US emergency number
  }

  private async showCallConfirmation(
    company: Company,
    purpose: CallPurpose,
    phoneNumber: string
  ): Promise<boolean> {
    return new Promise((resolve) => {
      const purposeText = purpose.replace('_', ' ').toLowerCase();
      
      Alert.alert(
        'Confirm Call',
        `Call ${company.displayName} support for ${purposeText}?\n\nNumber: ${phoneNumber}`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: 'Call',
            onPress: () => resolve(true),
          },
        ]
      );
    });
  }

  private extractPhoneFromVoice(voiceCommand: string): string | null {
    // Simple phone number extraction from voice command
    const phoneMatch = voiceCommand.match(/(\+?1?)?[2-9]\d{2}[2-9]\d{2}\d{4}/);
    return phoneMatch ? phoneMatch[0] : null;
  }

  private generateCallId(): string {
    return `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods
  public getActiveCall(): CallRecord | null {
    return this.activeCall;
  }

  public async getCallHistory(limit?: number): Promise<CallRecord[]> {
    return this.historyManager.getCallHistory(limit);
  }

  public async getCallsByCompany(companyId: string): Promise<CallRecord[]> {
    return this.historyManager.getCallsByCompany(companyId);
  }

  public async getCallsByPurpose(purpose: CallPurpose): Promise<CallRecord[]> {
    return this.historyManager.getCallsByPurpose(purpose);
  }

  public getCallStatus(): {
    hasPermission: boolean;
    activeCall: CallRecord | null;
    callDuration: number | null;
  } {
    let callDuration: number | null = null;
    
    if (this.activeCall && this.callStartTime) {
      callDuration = Math.floor((Date.now() - this.callStartTime.getTime()) / 1000);
    }

    return {
      hasPermission: this.hasPhonePermission,
      activeCall: this.activeCall,
      callDuration,
    };
  }

  public updateConfig(newConfig: Partial<CallInterfaceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public async clearCallHistory(): Promise<void> {
    await this.historyManager.clearHistory();
  }

  public async requestPhonePermission(): Promise<boolean> {
    await this.initializePermissions();
    return this.hasPhonePermission;
  }
}

// Default call history manager implementation
export class DefaultCallHistoryManager implements CallHistoryManager {
  private calls: CallRecord[] = [];
  private maxHistorySize: number = 1000;

  public async saveCall(record: CallRecord): Promise<void> {
    this.calls.unshift(record);
    
    // Keep history within limits
    if (this.calls.length > this.maxHistorySize) {
      this.calls = this.calls.slice(0, this.maxHistorySize);
    }
  }

  public async getCallHistory(limit: number = 50): Promise<CallRecord[]> {
    return this.calls.slice(0, limit);
  }

  public async getCallsByCompany(companyId: string): Promise<CallRecord[]> {
    return this.calls.filter(call => call.companyId === companyId);
  }

  public async getCallsByPurpose(purpose: CallPurpose): Promise<CallRecord[]> {
    return this.calls.filter(call => call.purpose === purpose);
  }

  public async clearHistory(): Promise<void> {
    this.calls = [];
  }

  public getHistorySize(): number {
    return this.calls.length;
  }

  public getCallStats(): {
    totalCalls: number;
    successfulCalls: number;
    failedCalls: number;
    averageDuration: number;
  } {
    const totalCalls = this.calls.length;
    const successfulCalls = this.calls.filter(call => call.outcome === 'resolved').length;
    const failedCalls = this.calls.filter(call => call.outcome === 'failed').length;
    
    const callsWithDuration = this.calls.filter(call => call.duration !== undefined);
    const averageDuration = callsWithDuration.length > 0 
      ? callsWithDuration.reduce((sum, call) => sum + (call.duration || 0), 0) / callsWithDuration.length
      : 0;

    return {
      totalCalls,
      successfulCalls,
      failedCalls,
      averageDuration,
    };
  }
}