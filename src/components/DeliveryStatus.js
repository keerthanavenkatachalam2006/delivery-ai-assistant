import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useAIAssistant} from '../context/AIAssistantContext';
import {colors} from '../styles/colors';

const DeliveryStatus = () => {
  const {deliveryContext} = useAIAssistant();

  // Mock data - replace with actual API data
  const mockData = {
    currentOrder: 'D001',
    customerName: 'John Doe',
    address: '123 Main Street',
    remainingDeliveries: 3,
    status: 'In Transit',
    eta: '15 min',
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Current Delivery</Text>
        <View style={[styles.statusBadge, styles.inTransitBadge]}>
          <Text style={styles.statusText}>{mockData.status}</Text>
        </View>
      </View>

      <View style={styles.orderInfo}>
        <Text style={styles.orderNumber}>Order #{mockData.currentOrder}</Text>
        <Text style={styles.customerName}>{mockData.customerName}</Text>
        <Text style={styles.address}>{mockData.address}</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{mockData.remainingDeliveries}</Text>
          <Text style={styles.statLabel}>Remaining</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{mockData.eta}</Text>
          <Text style={styles.statLabel}>ETA</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>🚚</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  inTransitBadge: {
    backgroundColor: colors.accent,
  },
  statusText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  orderInfo: {
    marginBottom: 20,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.accent,
    marginBottom: 5,
  },
  customerName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 5,
  },
  address: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

export default DeliveryStatus;