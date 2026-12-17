import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import {useAIAssistant} from '../context/AIAssistantContext';
import {colors} from '../styles/colors';

const QuickMessages = () => {
  const {quickMessages, sendQuickMessage} = useAIAssistant();

  const handleQuickMessage = message => {
    sendQuickMessage(message);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {quickMessages.map((message, index) => (
          <TouchableOpacity
            key={index}
            style={styles.messageButton}
            onPress={() => handleQuickMessage(message)}
            activeOpacity={0.7}>
            <Text style={styles.messageText}>{message}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      
      <Text style={styles.helpText}>
        Tap any message to send instantly
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  scrollContent: {
    paddingHorizontal: 5,
  },
  messageButton: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: colors.accent,
    minWidth: 120,
    alignItems: 'center',
  },
  messageText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  helpText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 10,
  },
});

export default QuickMessages;