import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useAIAssistant} from '../context/AIAssistantContext';
import VoiceButton from '../components/VoiceButton';
import QuickMessages from '../components/QuickMessages';
import DeliveryStatus from '../components/DeliveryStatus';
import ScannerOverlay from '../components/ScannerOverlay';
import CallInterface from '../components/CallInterface';
import {colors} from '../styles/colors';

const {width} = Dimensions.get('window');

const MainScreen = () => {
  const navigation = useNavigation();
  const {
    isListening,
    isProcessing,
    isSpeaking,
    scannerVisible,
    callInterfaceVisible,
    companies,
    openScanner,
    closeScanner,
    handleScanResult,
    openCallInterface,
    closeCallInterface,
    handleCallInitiated,
  } = useAIAssistant();

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Status Header */}
        <DeliveryStatus />
        
        {/* Voice Assistant Section */}
        <View style={styles.voiceSection}>
          <Text style={styles.sectionTitle}>Voice Assistant</Text>
          <Text style={styles.subtitle}>
            Tap and speak for hands-free delivery assistance
          </Text>
          
          <VoiceButton />
          
          {(isListening || isProcessing || isSpeaking) && (
            <View style={styles.statusContainer}>
              {isListening && (
                <Text style={styles.statusText}>🎤 Listening...</Text>
              )}
              {isProcessing && (
                <Text style={styles.statusText}>🤔 Processing...</Text>
              )}
              {isSpeaking && (
                <Text style={styles.statusText}>🔊 Speaking...</Text>
              )}
            </View>
          )}
        </View>

        {/* Quick Messages */}
        <View style={styles.quickSection}>
          <Text style={styles.sectionTitle}>Quick Messages</Text>
          <QuickMessages />
        </View>

        {/* Chat Option */}
        <TouchableOpacity
          style={styles.chatButton}
          onPress={() => navigation.navigate('Chat')}>
          <Text style={styles.chatButtonText}>💬 Open Chat Assistant</Text>
        </TouchableOpacity>

        {/* Scanner and Call Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={openScanner}>
              <Text style={styles.actionButtonIcon}>📱</Text>
              <Text style={styles.actionButtonText}>Scan Package</Text>
              <Text style={styles.actionButtonSubtext}>Identify company</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.actionButton}
              onPress={openCallInterface}>
              <Text style={styles.actionButtonIcon}>📞</Text>
              <Text style={styles.actionButtonText}>Call Support</Text>
              <Text style={styles.actionButtonSubtext}>Get help</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Voice Commands Help */}
        <View style={styles.helpSection}>
          <Text style={styles.helpTitle}>Voice Commands</Text>
          <Text style={styles.helpText}>• "What is my next delivery?"</Text>
          <Text style={styles.helpText}>• "Mark order as delivered"</Text>
          <Text style={styles.helpText}>• "Send message: delayed due to traffic"</Text>
          <Text style={styles.helpText}>• "Navigate to next stop"</Text>
          <Text style={styles.helpText}>• "What is my delivery status?"</Text>
          <Text style={styles.helpText}>• "Scan package"</Text>
          <Text style={styles.helpText}>• "Call support"</Text>
        </View>
      </ScrollView>

      {/* Scanner Overlay */}
      <ScannerOverlay
        visible={scannerVisible}
        onClose={closeScanner}
        onScanResult={handleScanResult}
        onError={(error) => console.error('Scanner error:', error)}
      />

      {/* Call Interface */}
      <CallInterface
        visible={callInterfaceVisible}
        onClose={closeCallInterface}
        onCallInitiated={handleCallInitiated}
        companies={companies}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  voiceSection: {
    alignItems: 'center',
    marginBottom: 30,
    padding: 20,
    backgroundColor: colors.surface,
    borderRadius: 15,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  statusContainer: {
    marginTop: 15,
    padding: 10,
    backgroundColor: colors.primary,
    borderRadius: 10,
  },
  statusText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  quickSection: {
    marginBottom: 30,
  },
  actionsSection: {
    marginBottom: 30,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  actionButtonIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  actionButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  actionButtonSubtext: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
  },
  chatButton: {
    backgroundColor: colors.accent,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },
  chatButtonText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '600',
  },
  helpSection: {
    backgroundColor: colors.surface,
    padding: 20,
    borderRadius: 15,
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 15,
  },
  helpText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
    paddingLeft: 10,
  },
});

export default MainScreen;