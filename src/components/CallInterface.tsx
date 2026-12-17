import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  Alert,
  Linking,
  Dimensions,
} from 'react-native';
import { colors } from '../styles/colors';

const { width } = Dimensions.get('window');

interface CallInterfaceProps {
  visible: boolean;
  onClose: () => void;
  onCallInitiated: (phoneNumber: string, company: any) => void;
  companies?: any[];
  emergencyNumbers?: string[];
}

interface CallRecord {
  id: string;
  companyName: string;
  phoneNumber: string;
  timestamp: Date;
  duration?: number;
  outcome?: string;
}

const CallInterface: React.FC<CallInterfaceProps> = ({
  visible,
  onClose,
  onCallInitiated,
  companies = [],
  emergencyNumbers = ['911', '112'],
}) => {
  const [activeTab, setActiveTab] = useState<'companies' | 'emergency' | 'history'>('companies');
  const [callHistory, setCallHistory] = useState<CallRecord[]>([]);
  const [isDialing, setIsDialing] = useState(false);

  // Mock call history
  useEffect(() => {
    setCallHistory([
      {
        id: '1',
        companyName: 'Amazon Support',
        phoneNumber: '+1-800-AMAZON',
        timestamp: new Date(Date.now() - 3600000),
        duration: 180,
        outcome: 'resolved',
      },
      {
        id: '2',
        companyName: 'FedEx Support',
        phoneNumber: '+1-800-FEDEX',
        timestamp: new Date(Date.now() - 7200000),
        duration: 120,
        outcome: 'escalated',
      },
    ]);
  }, []);

  const handleCall = async (phoneNumber: string, company?: any) => {
    try {
      setIsDialing(true);
      
      // Show confirmation dialog
      const confirmed = await showCallConfirmation(phoneNumber, company?.displayName || 'Support');
      
      if (confirmed) {
        // Use React Native Linking to make the call
        const telUrl = `tel:${phoneNumber}`;
        const canOpen = await Linking.canOpenURL(telUrl);
        
        if (canOpen) {
          await Linking.openURL(telUrl);
          onCallInitiated(phoneNumber, company);
          
          // Add to call history
          const newCall: CallRecord = {
            id: Date.now().toString(),
            companyName: company?.displayName || 'Unknown',
            phoneNumber,
            timestamp: new Date(),
          };
          setCallHistory(prev => [newCall, ...prev]);
          
          onClose();
        } else {
          Alert.alert('Error', 'Unable to make phone calls on this device');
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to initiate call');
    } finally {
      setIsDialing(false);
    }
  };

  const showCallConfirmation = (phoneNumber: string, companyName: string): Promise<boolean> => {
    return new Promise((resolve) => {
      Alert.alert(
        'Confirm Call',
        `Call ${companyName}?\n\n${phoneNumber}`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Call', onPress: () => resolve(true) },
        ]
      );
    });
  };

  const handleEmergencyCall = (number: string) => {
    Alert.alert(
      'Emergency Call',
      `Call emergency services (${number})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Call Now', 
          style: 'destructive',
          onPress: () => handleCall(number, { displayName: 'Emergency Services' })
        },
      ]
    );
  };

  const formatDuration = (seconds?: number): string => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimestamp = (timestamp: Date): string => {
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - timestamp.getTime()) / (1000 * 60 * 60));
    
    if (diffHours < 1) {
      const diffMins = Math.floor((now.getTime() - timestamp.getTime()) / (1000 * 60));
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else {
      return timestamp.toLocaleDateString();
    }
  };

  const renderCompanyItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.companyItem}
      onPress={() => handleCall(item.supportPhone, item)}
      disabled={isDialing}>
      <View style={styles.companyInfo}>
        <Text style={styles.companyName}>{item.displayName}</Text>
        <Text style={styles.companyPhone}>{item.supportPhone}</Text>
        <Text style={styles.companyHours}>
          Support: {item.supportHours?.start}-{item.supportHours?.end}
        </Text>
      </View>
      <View style={styles.callButton}>
        <Text style={styles.callButtonText}>📞</Text>
      </View>
    </TouchableOpacity>
  );

  const renderHistoryItem = ({ item }: { item: CallRecord }) => (
    <TouchableOpacity
      style={styles.historyItem}
      onPress={() => handleCall(item.phoneNumber, { displayName: item.companyName })}>
      <View style={styles.historyInfo}>
        <Text style={styles.historyCompany}>{item.companyName}</Text>
        <Text style={styles.historyPhone}>{item.phoneNumber}</Text>
        <View style={styles.historyMeta}>
          <Text style={styles.historyTime}>{formatTimestamp(item.timestamp)}</Text>
          <Text style={styles.historyDuration}>{formatDuration(item.duration)}</Text>
          {item.outcome && (
            <View style={[
              styles.outcomeTag,
              item.outcome === 'resolved' ? styles.resolvedTag : styles.escalatedTag
            ]}>
              <Text style={styles.outcomeText}>{item.outcome}</Text>
            </View>
          )}
        </View>
      </View>
      <TouchableOpacity
        style={styles.redialButton}
        onPress={() => handleCall(item.phoneNumber, { displayName: item.companyName })}>
        <Text style={styles.redialButtonText}>📞</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Call Support</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'companies' && styles.activeTab]}
            onPress={() => setActiveTab('companies')}>
            <Text style={[styles.tabText, activeTab === 'companies' && styles.activeTabText]}>
              Companies
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'emergency' && styles.activeTab]}
            onPress={() => setActiveTab('emergency')}>
            <Text style={[styles.tabText, activeTab === 'emergency' && styles.activeTabText]}>
              Emergency
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'history' && styles.activeTab]}
            onPress={() => setActiveTab('history')}>
            <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>
              History
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {activeTab === 'companies' && (
            <View style={styles.tabContent}>
              <Text style={styles.sectionTitle}>Delivery Company Support</Text>
              {companies.length > 0 ? (
                <FlatList
                  data={companies}
                  renderItem={renderCompanyItem}
                  keyExtractor={(item) => item.id}
                  showsVerticalScrollIndicator={false}
                />
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No companies available</Text>
                  <Text style={styles.emptyStateSubtext}>
                    Scan a package to identify the delivery company
                  </Text>
                </View>
              )}
            </View>
          )}

          {activeTab === 'emergency' && (
            <View style={styles.tabContent}>
              <Text style={styles.sectionTitle}>Emergency Services</Text>
              <Text style={styles.emergencyWarning}>
                ⚠️ Only use for genuine emergencies
              </Text>
              
              <View style={styles.emergencyContainer}>
                {emergencyNumbers.map((number) => (
                  <TouchableOpacity
                    key={number}
                    style={styles.emergencyButton}
                    onPress={() => handleEmergencyCall(number)}>
                    <Text style={styles.emergencyNumber}>{number}</Text>
                    <Text style={styles.emergencyLabel}>Emergency Services</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.emergencyInfo}>
                <Text style={styles.emergencyInfoTitle}>When to call emergency services:</Text>
                <Text style={styles.emergencyInfoText}>• Medical emergency</Text>
                <Text style={styles.emergencyInfoText}>• Vehicle accident</Text>
                <Text style={styles.emergencyInfoText}>• Security threat</Text>
                <Text style={styles.emergencyInfoText}>• Fire or hazardous situation</Text>
              </View>
            </View>
          )}

          {activeTab === 'history' && (
            <View style={styles.tabContent}>
              <Text style={styles.sectionTitle}>Recent Calls</Text>
              {callHistory.length > 0 ? (
                <FlatList
                  data={callHistory}
                  renderItem={renderHistoryItem}
                  keyExtractor={(item) => item.id}
                  showsVerticalScrollIndicator={false}
                />
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No call history</Text>
                  <Text style={styles.emptyStateSubtext}>
                    Your recent support calls will appear here
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Voice Command Hint */}
        <View style={styles.voiceHint}>
          <Text style={styles.voiceHintText}>
            💡 You can also say "Call [company] support" using voice commands
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  placeholder: {
    width: 32,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: colors.accent,
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: colors.white,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  tabContent: {
    flex: 1,
    paddingTop: 20,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  companyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  companyInfo: {
    flex: 1,
  },
  companyName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  companyPhone: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  companyHours: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  callButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callButtonText: {
    fontSize: 20,
  },
  emergencyWarning: {
    color: colors.warning,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  emergencyContainer: {
    marginBottom: 30,
  },
  emergencyButton: {
    backgroundColor: colors.error,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  emergencyNumber: {
    color: colors.white,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  emergencyLabel: {
    color: colors.white,
    fontSize: 14,
  },
  emergencyInfo: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
  },
  emergencyInfoTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  emergencyInfoText: {
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: 4,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyCompany: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  historyPhone: {
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: 8,
  },
  historyMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  historyTime: {
    color: colors.textSecondary,
    fontSize: 12,
    marginRight: 12,
  },
  historyDuration: {
    color: colors.textSecondary,
    fontSize: 12,
    marginRight: 12,
  },
  outcomeTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  resolvedTag: {
    backgroundColor: colors.success,
  },
  escalatedTag: {
    backgroundColor: colors.warning,
  },
  outcomeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '600',
  },
  redialButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  redialButtonText: {
    fontSize: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyStateText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  voiceHint: {
    backgroundColor: colors.surface,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
  },
  voiceHintText: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
});

export default CallInterface;