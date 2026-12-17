import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { 
  AIAssistantProvider, 
  MainScreen as AIMainScreen,
  ChatScreen as AIChatScreen,
  createAIAssistantConfig,
  useAIAssistant,
} from '../src';

const Stack = createStackNavigator();

// Example configuration for a logistics app
const aiConfig = createAIAssistantConfig({
  apiBaseUrl: 'https://api.your-logistics-platform.com',
  apiKey: 'your-api-key-here',
  companies: [
    {
      id: 'amazon',
      name: 'Amazon',
      displayName: 'Amazon Logistics',
      supportPhone: '+1-800-AMAZON',
      supportHours: { start: '6:00', end: '22:00' },
      scanPatterns: ['AMZ', 'AMAZON'],
    },
    {
      id: 'flipkart',
      name: 'Flipkart',
      displayName: 'Flipkart',
      supportPhone: '+91-80-FLIPKART',
      supportHours: { start: '9:00', end: '21:00' },
      scanPatterns: ['FKT', 'FLIPKART'],
    },
    {
      id: 'fedex',
      name: 'FedEx',
      displayName: 'FedEx',
      supportPhone: '+1-800-FEDEX',
      supportHours: { start: '8:00', end: '20:00' },
      scanPatterns: [/^\d{12}$/], // 12-digit tracking numbers
    },
  ],
  emergencyNumbers: ['911', '112'],
  customIntents: {
    'mark_delivered': {
      patterns: ['delivered', 'complete', 'finished delivery'],
      handler: async (context) => {
        // Custom logic to mark delivery as complete
        try {
          await fetch(`${aiConfig.apiBaseUrl}/deliveries/${context.orderId}/complete`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${aiConfig.apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              timestamp: new Date().toISOString(),
              location: context.location,
            }),
          });
          return 'Delivery marked as completed successfully!';
        } catch (error) {
          return 'Failed to mark delivery as completed. Please try again.';
        }
      }
    },
    'get_route_info': {
      patterns: ['route', 'navigation', 'directions', 'next stop'],
      handler: async (context) => {
        // Custom logic to get route information
        try {
          const response = await fetch(`${aiConfig.apiBaseUrl}/routes/current`, {
            headers: {
              'Authorization': `Bearer ${aiConfig.apiKey}`,
            },
          });
          const route = await response.json();
          return `Next stop: ${route.nextStop.address}. ETA: ${route.nextStop.eta} minutes.`;
        } catch (error) {
          return 'Unable to get route information at the moment.';
        }
      }
    }
  }
});

// Example home screen of your logistics app
function HomeScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Logistics App</Text>
        <Text style={styles.subtitle}>Delivery Management System</Text>
        
        {/* Your existing app content */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today's Deliveries</Text>
          <Text style={styles.deliveryCount}>5 deliveries remaining</Text>
        </View>
        
        {/* AI Assistant Integration Button */}
        <TouchableOpacity
          style={styles.aiButton}
          onPress={() => navigation.navigate('AIAssistant')}>
          <Text style={styles.aiButtonText}>🤖 AI Assistant</Text>
          <Text style={styles.aiButtonSubtext}>Voice & Chat Support</Text>
        </TouchableOpacity>
        
        {/* Quick AI Actions */}
        <AIQuickActions />
      </View>
    </SafeAreaView>
  );
}

// Example component showing how to use AI Assistant hooks in your existing screens
function AIQuickActions() {
  const { openScanner, openCallInterface, startListening } = useAIAssistant();
  
  return (
    <View style={styles.quickActions}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.quickButton} onPress={startListening}>
          <Text style={styles.quickButtonText}>🎤 Voice</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickButton} onPress={openScanner}>
          <Text style={styles.quickButtonText}>📱 Scan</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickButton} onPress={openCallInterface}>
          <Text style={styles.quickButtonText}>📞 Call</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Main App Component
function App() {
  return (
    <AIAssistantProvider config={aiConfig}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerStyle: { backgroundColor: '#1a1a1a' },
            headerTintColor: '#ffffff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}>
          
          {/* Your existing app screens */}
          <Stack.Screen 
            name="Home" 
            component={HomeScreen}
            options={{ title: 'Logistics Dashboard' }}
          />
          
          {/* AI Assistant screens */}
          <Stack.Screen 
            name="AIAssistant" 
            component={AIMainScreen}
            options={{ 
              title: 'AI Assistant',
              headerBackTitle: 'Back'
            }}
          />
          <Stack.Screen 
            name="AIChat" 
            component={AIChatScreen}
            options={{ 
              title: 'Chat Assistant',
              headerBackTitle: 'Back'
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </AIAssistantProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#b3b3b3',
    marginBottom: 30,
  },
  section: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 10,
  },
  deliveryCount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#00d4aa',
  },
  aiButton: {
    backgroundColor: '#00d4aa',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  aiButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  aiButtonSubtext: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.8,
  },
  quickActions: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 20,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickButton: {
    flex: 1,
    backgroundColor: '#2d2d2d',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  quickButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default App;