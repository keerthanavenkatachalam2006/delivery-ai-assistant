import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StatusBar, StyleSheet} from 'react-native';

import MainScreen from './screens/MainScreen';
import ChatScreen from './screens/ChatScreen';
import {AIAssistantProvider} from './context/AIAssistantContext';
import {colors} from './styles/colors';

const Stack = createStackNavigator();

const App = () => {
  return (
    <SafeAreaProvider>
      <AIAssistantProvider>
        <NavigationContainer>
          <StatusBar barStyle="light-content" backgroundColor={colors.primary} />
          <Stack.Navigator
            initialRouteName="Main"
            screenOptions={{
              headerStyle: {
                backgroundColor: colors.primary,
              },
              headerTintColor: colors.white,
              headerTitleStyle: {
                fontWeight: 'bold',
              },
            }}>
            <Stack.Screen
              name="Main"
              component={MainScreen}
              options={{title: 'Delivery Assistant'}}
            />
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={{title: 'Chat Assistant'}}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </AIAssistantProvider>
    </SafeAreaProvider>
  );
};

export default App;