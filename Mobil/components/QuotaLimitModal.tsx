import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';

interface QuotaLimitModalProps {
  visible: boolean;
  onClose: () => void;
  planType: string;
}

/**
 * Limit dolduğunda gösterilen şık modal.
 * Uygulama içi plan yükseltme ekranına yönlendirir.
 */
export default function QuotaLimitModal({ visible, onClose, planType }: QuotaLimitModalProps) {
  const router = useRouter();

  const handleUpgrade = () => {
    onClose();
    router.push('/upgrade');
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* İkon */}
          <View style={styles.iconCircle}>
            <Text style={styles.icon}>🚫</Text>
          </View>

          {/* Başlık */}
          <Text style={styles.title}>Analiz Limitiniz Doldu</Text>

          {/* Açıklama */}
          <Text style={styles.description}>
            {planType === 'free'
              ? 'Ücretsiz deneme hakkınız tamamlanmıştır. Daha fazla analiz yapabilmek için paketinizi yükseltin.'
              : 'Aylık analiz limitinize ulaştınız. Daha fazla analiz yapabilmek için paketinizi yükseltin.'}
          </Text>

          {/* Yükselt butonu */}
          <TouchableOpacity onPress={handleUpgrade} activeOpacity={0.85} style={styles.upgradeButton}>
            <Text style={styles.upgradeButtonText}>Planı Yükselt</Text>
          </TouchableOpacity>

          {/* Kapat butonu */}
          <TouchableOpacity onPress={onClose} activeOpacity={0.85} style={styles.button}>
            <Text style={styles.buttonText}>Kapat</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 10,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.slate[800],
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: Colors.slate[500],
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  upgradeButton: {
    backgroundColor: Colors.brand[600],
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 48,
    alignItems: 'center',
    width: '100%',
    marginBottom: 10,
  },
  upgradeButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
  button: {
    backgroundColor: Colors.slate[100],
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 48,
    alignItems: 'center',
    width: '100%',
  },
  buttonText: {
    color: Colors.slate[500],
    fontWeight: '700',
    fontSize: 16,
  },
});
