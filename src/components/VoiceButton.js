import React, { useState, useRef, useEffect } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  View,
  Dimensions,
} from 'react-native';
import { colors } from '../styles/colors';

const { width } = Dimensions.get('window');

interface VoiceButtonProps {
  onPress: () => void;
  isListening: boolean;
  isProcessing: boolean;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
}

const VoiceButton: React.FC<VoiceButtonProps> = ({
  onPress,
  isListening,
  isProcessing,
  disabled = false,
  size = 'large',
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  const sizes = {
    small: { button: 60, outer: 80, icon: 24 },
    medium: { button: 80, outer: 100, icon: 32 },
    large: { button: 120, outer: 140, icon: 48 },
  };

  const currentSize = sizes[size];

  useEffect(() => {
    if (isListening) {
      // Start pulsing animation
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isListening, pulseAnim]);

  useEffect(() => {
    if (isProcessing) {
      // Gentle breathing animation while processing
      const breathe = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      );
      breathe.start();
      return () => breathe.stop();
    } else {
      scaleAnim.setValue(1);
    }
  }, [isProcessing, scaleAnim]);

  useEffect(() => {
    Animated.timing(opacityAnim, {
      toValue: disabled ? 0.5 : 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [disabled, opacityAnim]);

  const handlePress = () => {
    if (!disabled) {
      // Haptic feedback would go here
      onPress();
    }
  };

  const getButtonColor = () => {
    if (disabled) return colors.darkGray;
    if (isListening) return colors.success;
    if (isProcessing) return colors.warning;
    return colors.accent;
  };

  const getButtonIcon = () => {
    if (isProcessing) return '🤔';
    if (isListening) return '🎤';
    return '🎙️';
  };

  const getStatusText = () => {
    if (disabled) return 'Voice disabled';
    if (isProcessing) return 'Processing...';
    if (isListening) return 'Listening... Tap to stop';
    return 'Tap to speak';
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.outerRing,
          {
            width: currentSize.outer,
            height: currentSize.outer,
            borderRadius: currentSize.outer / 2,
            transform: [{ scale: pulseAnim }],
            opacity: opacityAnim,
          },
          isListening && styles.listeningRing,
          isProcessing && styles.processingRing,
        ]}>
        <Animated.View
          style={[
            styles.button,
            {
              width: currentSize.button,
              height: currentSize.button,
              borderRadius: currentSize.button / 2,
              backgroundColor: getButtonColor(),
              transform: [{ scale: scaleAnim }],
            },
          ]}>
          <TouchableOpacity
            style={styles.touchArea}
            onPress={handlePress}
            activeOpacity={0.8}
            disabled={disabled}>
            <Text style={[styles.buttonIcon, { fontSize: currentSize.icon }]}>
              {getButtonIcon()}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>

      <Text style={[styles.statusText, disabled && styles.disabledText]}>
        {getStatusText()}
      </Text>

      {isListening && (
        <View style={styles.soundWaves}>
          <SoundWaveIndicator />
        </View>
      )}
    </View>
  );
};

const SoundWaveIndicator: React.FC = () => {
  const wave1 = useRef(new Animated.Value(0.3)).current;
  const wave2 = useRef(new Animated.Value(0.5)).current;
  const wave3 = useRef(new Animated.Value(0.7)).current;
  const wave4 = useRef(new Animated.Value(0.5)).current;
  const wave5 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const createWaveAnimation = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(animValue, {
            toValue: 1,
            duration: 400,
            useNativeDriver: false,
          }),
          Animated.timing(animValue, {
            toValue: 0.2,
            duration: 400,
            useNativeDriver: false,
          }),
        ]),
        { iterations: -1 }
      );
    };

    const animations = [
      createWaveAnimation(wave1, 0),
      createWaveAnimation(wave2, 100),
      createWaveAnimation(wave3, 200),
      createWaveAnimation(wave4, 300),
      createWaveAnimation(wave5, 400),
    ];

    animations.forEach((anim, index) => {
      setTimeout(() => anim.start(), index * 100);
    });

    return () => {
      animations.forEach(anim => anim.stop());
    };
  }, [wave1, wave2, wave3, wave4, wave5]);

  return (
    <View style={styles.waveContainer}>
      {[wave1, wave2, wave3, wave4, wave5].map((wave, index) => (
        <Animated.View
          key={index}
          style={[
            styles.wave,
            {
              height: wave.interpolate({
                inputRange: [0, 1],
                outputRange: [4, 24],
              }),
              opacity: wave,
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  outerRing: {
    borderWidth: 3,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  listeningRing: {
    borderColor: colors.success,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 15,
  },
  processingRing: {
    borderColor: colors.warning,
    shadowColor: colors.warning,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 10,
  },
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  touchArea: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonIcon: {
    color: colors.white,
  },
  statusText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
  },
  disabledText: {
    color: colors.darkGray,
  },
  soundWaves: {
    marginTop: 10,
  },
  waveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 30,
  },
  wave: {
    width: 3,
    backgroundColor: colors.success,
    marginHorizontal: 2,
    borderRadius: 2,
  },
});

export default VoiceButton;