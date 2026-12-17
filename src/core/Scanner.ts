import { Camera, useCameraDevices } from 'react-native-vision-camera';
import { scanBarcodes, BarcodeFormat } from 'vision-camera-code-scanner';
import { PermissionsAndroid, Platform } from 'react-native';
import { ScanResult, Package, Company } from '../types';

export interface ScannerConfig {
  timeout: number;
  formats: BarcodeFormat[];
  enableMultipleScans: boolean;
  confidenceThreshold: number;
  enableOfflineDatabase: boolean;
  maxRetries: number;
}

export interface ScannerEvents {
  onScanStart: () => void;
  onScanResult: (result: ScanResult) => void;
  onScanError: (error: Error) => void;
  onScanTimeout: () => void;
  onPermissionDenied: () => void;
  onCameraReady: () => void;
}

export interface PackageDatabase {
  identifyCompany(barcode: string): Promise<string | null>;
  getPackageInfo(barcode: string): Promise<Partial<Package> | null>;
  updateDatabase(): Promise<void>;
  isOfflineAvailable(): boolean;
}

export class Scanner {
  private config: ScannerConfig;
  private events: ScannerEvents;
  private packageDatabase: PackageDatabase;
  private isScanning: boolean = false;
  private hasPermission: boolean = false;
  private scanTimeout: NodeJS.Timeout | null = null;
  private retryCount: number = 0;
  private lastScanResult: ScanResult | null = null;

  constructor(
    config: ScannerConfig,
    events: ScannerEvents,
    packageDatabase: PackageDatabase
  ) {
    this.config = config;
    this.events = events;
    this.packageDatabase = packageDatabase;
    this.initializeCamera();
  }

  private async initializeCamera(): Promise<void> {
    try {
      await this.requestCameraPermission();
      
      if (this.hasPermission) {
        this.events.onCameraReady();
      } else {
        this.events.onPermissionDenied();
      }
    } catch (error) {
      console.error('Failed to initialize camera:', error);
      this.events.onScanError(error as Error);
    }
  }

  private async requestCameraPermission(): Promise<void> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'This app needs camera access to scan barcodes and QR codes.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        this.hasPermission = granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // iOS - use react-native-vision-camera permission system
        const permission = await Camera.requestCameraPermission();
        this.hasPermission = permission === 'authorized';
      }
    } catch (error) {
      console.error('Camera permission request failed:', error);
      this.hasPermission = false;
    }
  }

  public async startScanning(): Promise<void> {
    if (this.isScanning) {
      console.warn('Scanner is already active');
      return;
    }

    if (!this.hasPermission) {
      await this.requestCameraPermission();
      if (!this.hasPermission) {
        this.events.onPermissionDenied();
        return;
      }
    }

    try {
      this.isScanning = true;
      this.retryCount = 0;
      this.events.onScanStart();
      
      // Set scan timeout
      this.scanTimeout = setTimeout(() => {
        this.handleScanTimeout();
      }, this.config.timeout);

    } catch (error) {
      console.error('Failed to start scanning:', error);
      this.isScanning = false;
      this.events.onScanError(error as Error);
    }
  }

  public stopScanning(): void {
    if (!this.isScanning) {
      return;
    }

    this.isScanning = false;
    this.clearScanTimeout();
  }

  public async processScanResult(barcodes: any[]): Promise<void> {
    if (!this.isScanning || !barcodes || barcodes.length === 0) {
      return;
    }

    try {
      // Process the best barcode result
      const bestBarcode = this.selectBestBarcode(barcodes);
      if (!bestBarcode) {
        return;
      }

      const scanResult = await this.createScanResult(bestBarcode);
      
      // Check confidence threshold
      if (scanResult.confidence < this.config.confidenceThreshold) {
        if (this.retryCount < this.config.maxRetries) {
          this.retryCount++;
          return; // Continue scanning
        } else {
          // Accept low confidence result after retries
          console.warn(`Accepting low confidence scan result: ${scanResult.confidence}`);
        }
      }

      // Check for duplicate scans
      if (this.isDuplicateScan(scanResult)) {
        return;
      }

      this.lastScanResult = scanResult;
      
      // Enhance with package information
      await this.enhanceScanResult(scanResult);
      
      // Stop scanning if not in multiple scan mode
      if (!this.config.enableMultipleScans) {
        this.stopScanning();
      }
      
      this.events.onScanResult(scanResult);

    } catch (error) {
      console.error('Failed to process scan result:', error);
      this.events.onScanError(error as Error);
    }
  }

  private selectBestBarcode(barcodes: any[]): any | null {
    if (barcodes.length === 0) {
      return null;
    }

    // Sort by confidence/quality and select the best one
    const sortedBarcodes = barcodes.sort((a, b) => {
      // Prefer supported formats
      const aSupported = this.config.formats.includes(a.format);
      const bSupported = this.config.formats.includes(b.format);
      
      if (aSupported && !bSupported) return -1;
      if (!aSupported && bSupported) return 1;
      
      // Then by size (larger barcodes are usually better quality)
      const aSize = (a.bounds?.width || 0) * (a.bounds?.height || 0);
      const bSize = (b.bounds?.width || 0) * (b.bounds?.height || 0);
      
      return bSize - aSize;
    });

    return sortedBarcodes[0];
  }

  private async createScanResult(barcode: any): Promise<ScanResult> {
    const scanResult: ScanResult = {
      type: this.mapBarcodeType(barcode.format),
      data: barcode.value || barcode.displayValue,
      confidence: this.calculateConfidence(barcode),
      timestamp: new Date(),
    };

    return scanResult;
  }

  private mapBarcodeType(format: string): 'barcode' | 'qr' | 'text' {
    const qrFormats = ['QR_CODE', 'AZTEC', 'DATA_MATRIX'];
    const barcodeFormats = ['CODE_128', 'CODE_39', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'];
    
    if (qrFormats.includes(format)) {
      return 'qr';
    } else if (barcodeFormats.includes(format)) {
      return 'barcode';
    } else {
      return 'text';
    }
  }

  private calculateConfidence(barcode: any): number {
    let confidence = 0.5; // Base confidence
    
    // Increase confidence based on barcode quality indicators
    if (barcode.bounds) {
      const size = barcode.bounds.width * barcode.bounds.height;
      if (size > 10000) confidence += 0.3; // Large barcode
      else if (size > 5000) confidence += 0.2; // Medium barcode
      else confidence += 0.1; // Small barcode
    }
    
    // Increase confidence for known formats
    if (this.config.formats.includes(barcode.format)) {
      confidence += 0.2;
    }
    
    // Increase confidence for longer codes (usually more reliable)
    const dataLength = barcode.value?.length || 0;
    if (dataLength > 15) confidence += 0.2;
    else if (dataLength > 8) confidence += 0.1;
    
    return Math.min(1.0, confidence);
  }

  private isDuplicateScan(scanResult: ScanResult): boolean {
    if (!this.lastScanResult) {
      return false;
    }
    
    const timeDiff = scanResult.timestamp.getTime() - this.lastScanResult.timestamp.getTime();
    const isSameData = scanResult.data === this.lastScanResult.data;
    const isRecent = timeDiff < 2000; // Within 2 seconds
    
    return isSameData && isRecent;
  }

  private async enhanceScanResult(scanResult: ScanResult): Promise<void> {
    try {
      // Try to identify company from barcode
      const companyId = await this.packageDatabase.identifyCompany(scanResult.data);
      if (companyId) {
        scanResult.companyId = companyId;
      }
      
      // Try to get package information
      const packageInfo = await this.packageDatabase.getPackageInfo(scanResult.data);
      if (packageInfo) {
        scanResult.packageInfo = packageInfo;
      }
      
    } catch (error) {
      console.warn('Failed to enhance scan result:', error);
      // Continue without enhancement
    }
  }

  private handleScanTimeout(): void {
    if (this.isScanning) {
      this.stopScanning();
      this.events.onScanTimeout();
    }
  }

  private clearScanTimeout(): void {
    if (this.scanTimeout) {
      clearTimeout(this.scanTimeout);
      this.scanTimeout = null;
    }
  }

  // Public methods
  public getStatus(): {
    isScanning: boolean;
    hasPermission: boolean;
    retryCount: number;
    lastScanTime: Date | null;
  } {
    return {
      isScanning: this.isScanning,
      hasPermission: this.hasPermission,
      retryCount: this.retryCount,
      lastScanTime: this.lastScanResult?.timestamp || null,
    };
  }

  public updateConfig(newConfig: Partial<ScannerConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getLastScanResult(): ScanResult | null {
    return this.lastScanResult;
  }

  public clearLastScanResult(): void {
    this.lastScanResult = null;
  }

  public async updatePackageDatabase(): Promise<void> {
    try {
      await this.packageDatabase.updateDatabase();
    } catch (error) {
      console.error('Failed to update package database:', error);
      throw error;
    }
  }

  public isOfflineDatabaseAvailable(): boolean {
    return this.packageDatabase.isOfflineAvailable();
  }
}

// Default package database implementation
export class DefaultPackageDatabase implements PackageDatabase {
  private companyPatterns: Map<string, RegExp[]> = new Map();
  private packageCache: Map<string, Partial<Package>> = new Map();
  private lastUpdate: Date | null = null;

  constructor() {
    this.initializePatterns();
  }

  private initializePatterns(): void {
    // Amazon patterns
    this.companyPatterns.set('amazon', [
      /^AMZ/i,
      /^AMAZON/i,
      /^1Z.*AMZ/i, // Amazon tracking numbers
      /^TBA\d{12}/i, // Amazon TBA numbers
    ]);

    // Flipkart patterns
    this.companyPatterns.set('flipkart', [
      /^FKT/i,
      /^FLIPKART/i,
      /^FK\d{10}/i,
    ]);

    // FedEx patterns
    this.companyPatterns.set('fedex', [
      /^1Z.*FDX/i,
      /^\d{12}$/i, // FedEx tracking numbers
      /^96\d{20}$/i,
    ]);

    // UPS patterns
    this.companyPatterns.set('ups', [
      /^1Z[0-9A-Z]{16}$/i,
      /^UPS/i,
    ]);

    // DHL patterns
    this.companyPatterns.set('dhl', [
      /^\d{10}$/i,
      /^DHL/i,
      /^\d{11}$/i,
    ]);
  }

  public async identifyCompany(barcode: string): Promise<string | null> {
    for (const [companyId, patterns] of this.companyPatterns.entries()) {
      for (const pattern of patterns) {
        if (pattern.test(barcode)) {
          return companyId;
        }
      }
    }
    
    // Try to identify from barcode structure
    return this.identifyFromStructure(barcode);
  }

  private identifyFromStructure(barcode: string): string | null {
    // Common barcode structure patterns
    if (barcode.length === 12 && /^\d+$/.test(barcode)) {
      return 'fedex'; // Likely FedEx
    }
    
    if (barcode.length === 18 && barcode.startsWith('1Z')) {
      return 'ups'; // UPS tracking number
    }
    
    if (barcode.length === 10 && /^\d+$/.test(barcode)) {
      return 'dhl'; // Likely DHL
    }
    
    return null;
  }

  public async getPackageInfo(barcode: string): Promise<Partial<Package> | null> {
    // Check cache first
    const cached = this.packageCache.get(barcode);
    if (cached) {
      return cached;
    }

    // Try to extract package info from barcode
    const packageInfo = this.extractPackageInfo(barcode);
    
    if (packageInfo) {
      this.packageCache.set(barcode, packageInfo);
    }
    
    return packageInfo;
  }

  private extractPackageInfo(barcode: string): Partial<Package> | null {
    // Basic package info extraction based on barcode patterns
    const companyId = this.identifyCompany(barcode);
    
    if (!companyId) {
      return null;
    }

    return {
      id: barcode,
      barcode: barcode,
      companyId: companyId,
      // Additional info would come from API calls in real implementation
    };
  }

  public async updateDatabase(): Promise<void> {
    try {
      // In real implementation, this would fetch latest patterns from server
      console.log('Updating package database...');
      this.lastUpdate = new Date();
      
      // Clear cache to force fresh lookups
      this.packageCache.clear();
      
    } catch (error) {
      console.error('Failed to update package database:', error);
      throw error;
    }
  }

  public isOfflineAvailable(): boolean {
    return true; // Pattern-based identification works offline
  }

  public getLastUpdateTime(): Date | null {
    return this.lastUpdate;
  }

  public getCacheSize(): number {
    return this.packageCache.size;
  }

  public clearCache(): void {
    this.packageCache.clear();
  }
}