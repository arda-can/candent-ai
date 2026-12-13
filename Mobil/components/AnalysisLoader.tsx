import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, Modal, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';

interface AnalysisLoaderProps {
  visible: boolean;
}

/**
 * Yapay Zeka Analiz Ediyor — tam ekran overlay loader.
 * Dönen halka + pulsing ikon + metin animasyonu.
 */
export default function AnalysisLoader({ visible }: AnalysisLoaderProps) {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const dotAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    // Dönen halka
    const spin = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1800,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    // Pulse efekti
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );

    // Dot animasyonu
    const dots = Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
        Animated.timing(dotAnim, { toValue: 2, duration: 600, useNativeDriver: false }),
        Animated.timing(dotAnim, { toValue: 3, duration: 600, useNativeDriver: false }),
        Animated.timing(dotAnim, { toValue: 0, duration: 0, useNativeDriver: false }),
      ])
    );

    spin.start();
    pulse.start();
    dots.start();

    return () => {
      spin.stop();
      pulse.stop();
      dots.stop();
    };
  }, [visible]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Dönen halka */}
          <Animated.View style={[styles.ring, { transform: [{ rotate }] }]}>
            <View style={styles.ringArc} />
          </Animated.View>

          {/* Pulsing AI ikonu */}
          <Animated.View style={[styles.iconContainer, { transform: [{ scale: pulseAnim }] }]}>
            <Text style={styles.icon}>🦷</Text>
          </Animated.View>

          {/* Metin */}
          <Text style={styles.title}>Yapay Zeka Analiz Ediyor</Text>
          <Text style={styles.subtitle}>Diş röntgeniniz taranıyor...</Text>

          {/* Alt bilgi */}
          <View style={styles.infoRow}>
            <View style={styles.infoDot} />
            <Text style={styles.infoText}>Bu işlem birkaç saniye sürebilir</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 28,
    padding: 40,
    alignItems: 'center',
    width: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  ring: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: Colors.slate[200],
    borderTopColor: Colors.brand[600],
    borderRightColor: Colors.brand[400],
    marginBottom: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringArc: {},
  iconContainer: {
    position: 'absolute',
    top: 68,
  },
  icon: {
    fontSize: 36,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.slate[800],
    marginTop: 32,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: Colors.slate[500],
    marginTop: 6,
    textAlign: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    backgroundColor: Colors.brand[50],
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  infoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.brand[600],
    marginRight: 8,
  },
  infoText: {
    fontSize: 12,
    color: Colors.brand[700],
    fontWeight: '600',
  },
});
