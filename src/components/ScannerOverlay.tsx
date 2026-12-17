import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Modal,
  Alert,
} from 'react-native';
import { Camera, useCameraDevices } from 'react-native-vision-camera';
import { scanBarcodes, BarcodeFormat } from 'vision-camera-code-scanner';
import { colors } from '../styles/colors';

const { width, height } = Dimensions.get('window');

interface ScannerOverlayProps {
  visible: boolean;
  onClose: () => void;
  onScanResult: (result: any) => void;
  onError: (error: Error) => void;
}

const ScannerOverlay: React.FC<ScannerOverlayProps> = ({
  visible,
  onClose,
  onScanResult,
  onError,
}) => {
  const [hasPermission, setHasPermission] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  
  const devices = useCameraDevices();
  const device = devices.back;
  
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      requestCameraPermission();
      startScanLineAnimation();
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, fadeAnim]);

  const requestCameraPermission = async () => {
    try {
      const permission = await Camera.requestCameraPermission();
      setHasPermission(permission === 'authorized');
      
      if (permission !== 'authorized') {
        onError(new Error('Camera permission denied'));
      }
    } catch (error) {
      onError(error as Error);
    }
  };

  const startScanLineAnimation = () => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
  };

  const handleBarcodesDetected = (barcodes: any[]) => {
    if (!isScanning && barcodes.length > 0) {
      setIsScanning(true);
      const barcode = barcodes[0];
      
      const result = {
        type: getCodeType(barcode.format),
        data: barcode.value || barcode.displayValue,
        confidence: 0.9, // Mock confidence
        timestamp: new Date(),
      };

      setScanResult(result);
      identifyCompany(result.data);
    }
  };

  const getCodeType = (format: string): 'barcode' | 'qr' | 'text' => {
    const qrFormats = ['QR_CODE', 'AZTEC', 'DATA_MATRIX'];
    if (qrFormats.includes(format)) return 'qr';
    return 'barcode';
  };

  const identifyCompany = (code: string) => {
    // Mock company identification
    let company = null;
    
    if (code.toUpperCase().includes('AMZ') || code.toUpperCase().includes('AMAZON')) {
      company = {
        id: 'amazon',
        name: 'Amazon',
        displayName: 'Amazon Logistics',
        supportPhone: '+1-800-AMAZON',
      };
    } else if (code.toUpperCase().includes('FKT') || code.toUpperCase().includes('FLIPKART')) {
      company = {
        id: 'flipkart',
        name: 'Flipkart',
        displayName: 'Flipkart',
        supportPhone: '+91-80-FLIPKART',
      };
    } else if (code.match(/^\d{12}$/)) {
      company = {
        id: 'fedex',
        name: 'FedEx',
        displayName: 'FedEx',
        supportPhone: '+1-800-FEDEX',
      };
    }
    
    setCompanyInfo(company);
    
    setTimeout(() => {
      onScanResult({
        ...scanResult,
        companyId: company?.id,
        company,
      });
    }, 1500); // Show result for 1.5 seconds
  };

  const handleManualCompanySelection = () => {
    Alert.alert(
      'Select Company',
      'Choose the delivery company:',
      [
        { text: 'Amazon', onPress: () => selectCompany('amazon') },
        { text: 'Flipkart', onPress: () => selectCompany('flipkart') },
        { text: 'FedEx', onPress: () => selectCompany('fedex') },
        { text: 'UPS', onPress: () => selectCompany('ups') },
        { text: 'DHL', onPress: () => selectCompany('dhl') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const selectCompany = (companyId: string) => {
    const companies: Record<string, any> = {
      amazon: { id: 'amazon', name: 'Amazon', displayName: 'Amazon Logistics', supportPhone: '+1-800-AMAZON' },
      flipkart: { id: 'flipkart', name: 'Flipkart', displayName: 'Flipkart', supportPhone: '+91-80-FLIPKART' },
      fedex: { id: 'fedex', name: 'FedEx', displayName: 'FedEx', supportPhone: '+1-800-FEDEX' },
      ups: { id: 'ups', name: 'UPS', displayName: 'UPS', supportPhone: '+1-800-PICK-UPS' },
      dhl: { id: 'dhl', name: 'DHL', displayName: 'DHL', supportPhone: '+1-800-CALL-DHL' },
    };
    
    const company = companies[companyId];
    onScanResult({
      type: 'manual',
      data: 'Manual selection',
      confidence: 1.0,
      timestamp: new Date(),
      companyId,
      company,
    });
  };

  const resetScan = () => {
    setIsScanning(false);
    setScanResult(null);
    setCompanyInfo(null);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        {hasPermission && device ? (
          <>
            <Camera
              style={styles.camera}
              device={device}
              isActive={visible && !scanResult}
              frameProcessor={scanBarcodes([BarcodeFormat.ALL_FORMATS], {
                checkInverted: true,
              })}
              onFrameProcessorPerformanceSuggestionAvailable={() => {}}
            />
            
            {/* Scan overlay */}
            <View style={styles.overlay}>
              {/* Header */}
              <View style={styles.header}>
                <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scan Package</Text>
                <TouchableOpacity 
                  style={styles.manualButton} 
                  onPress={handleManualCompanySelection}>
                  <Text style={styles.manualButtonText}>Manual</Text>
                </TouchableOpacity>
              </View>

              {/* Scanning area */}
              <View style={styles.scanArea}>
                <View style={styles.scanFrame}>
                  {/* Corner indicators */}
                  <View style={[styles.corner, styles.topLeft]} />
                  <View style={[styles.corner, styles.topRight]} />
                  <View style={[styles.corner, styles.bottomLeft]} />
                  <View style={[styles.corner, styles.bottomRight]} />
                  
                  {/* Animated scan line */}
                  {!scanResult && (
                    <Animated.View
                      style={[
                        styles.scanLine,
                        {
                          transform: [
                            {
                              translateY: scanLineAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 200],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  )}
                </View>
              </View>

              {/* Instructions or results */}
              <View style={styles.bottomSection}>
                {scanResult ? (
                  <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Package Scanned!</Text>
                    <Text style={styles.resultCode}>{scanResult.data}</Text>
                    
                    {companyInfo ? (
                      <View style={styles.companyInfo}>
                        <Text style={styles.companyName}>{companyInfo.displayName}</Text>
                        <Text style={styles.companyPhone}>{companyInfo.supportPhone}</Text>
                        <TouchableOpacity 
                          style={styles.callButton}
                          onPress={() => onScanResult({ ...scanResult, companyId: companyInfo.id, company: companyInfo })}>
                          <Text style={styles.callButtonText}>Call Support</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.unknownCompany}>
                        <Text style={styles.unknownText}>Company not identified</Text>
                        <TouchableOpacity 
                          style={styles.selectButton}
                          onPress={handleManualCompanySelection}>
                          <Text style={styles.selectButtonText}>Select Company</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    
                    <TouchableOpacity style={styles.rescanButton} onPress={resetScan}>
                      <Text style={styles.rescanButtonText}>Scan Another</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.instructionsContainer}>
                    <Text style={styles.instructionsTitle}>
                      {isScanning ? 'Processing...' : 'Position barcode or QR code in the frame'}
                    </Text>
                    <Text style={styles.instructionsText}>
                      The scanner will automatically identify the delivery company
                    </Text>
                    
                    <View style={styles.supportedFormats}>
                      <Text style={styles.formatsTitle}>Supported formats:</Text>
                      <Text style={styles.formatsText}>QR Code • Barcode • Data Matrix</Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          </>
        ) : (
          <View style={styles.permissionContainer}>
            <Text style={styles.permissionTitle}>Camera Access Required</Text>
            <Text style={styles.permissionText}>
              Please grant camera permission to scan packages
            </Text>
            <TouchableOpacity 
              style={styles.permissionButton}
              onPress={requestCameraPermission}>
              <Text style={styles.permissionButtonText}>Grant Permission</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  manualButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: colors.accent,
    borderRadius: 20,
  },
  manualButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  scanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: colors.accent,
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  bottomSection: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    minHeight: 200,
  },
  instructionsContainer: {
    alignItems: 'center',
  },
  instructionsTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
  },
  instructionsText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  supportedFormats: {
    alignItems: 'center',
  },
  formatsTitle: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
  },
  formatsText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  resultContainer: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 15,
    padding: 20,
  },
  resultTitle: {
    color: colors.success,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  resultCode: {
    color: colors.white,
    fontSize: 16,
    fontFamily: 'monospace',
    marginBottom: 20,
    textAlign: 'center',
  },
  companyInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  companyName: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  companyPhone: {
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: 15,
  },
  callButton: {
    backgroundColor: colors.success,
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  callButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  unknownCompany: {
    alignItems: 'center',
    marginBottom: 20,
  },
  unknownText: {
    color: colors.warning,
    fontSize: 16,
    marginBottom: 15,
  },
  selectButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 20,
  },
  selectButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  rescanButton: {
    borderWidth: 1,
    borderColor: colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  rescanButtonText: {
    color: colors.accent,
    fontSize: 14,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  permissionTitle: {
    color: colors.white,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  permissionText: {
    color: colors.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
  },
  permissionButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  permissionButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ScannerOverlay;