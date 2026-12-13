import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { Colors } from '../../constants/Colors';
import { getApiBaseUrl } from '../../constants/Config';
import api from '../../services/api';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [secureText, setSecureText] = useState(true);
  const { login } = useAuth();
  const { isOnline } = useNetworkStatus();
  const router = useRouter();
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      shake();
      Alert.alert('Uyarı', 'E-posta ve şifre alanlarını doldurunuz.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/api/login', { email: email.trim(), password });

      const data = res.data;
      const token = data.token || data.access_token || String(data.user_id);
      const user = {
        id: data.user_id,
        name: data.full_name || 'Kullanıcı',
        email: data.email || email.trim(),
        role: (data.role || 'doctor') as 'admin' | 'doctor',
      };

      // Plan bilgisi backend'den geliyorsa al, yoksa SecureStore'daki ya da default
      const planData = data.plan_info
        ? {
            plan_type: data.plan_info.plan_type || 'free',
            plan_name: data.plan_info.plan_name || data.plan_info.plan_type || 'Ücretsiz Deneme',
            total_quota: data.plan_info.total_quota ?? 3,
            used_quota: data.plan_info.used_quota ?? 0,
            billing_date: data.plan_info.billing_date || null,
          }
        : undefined;

      await login(token, user, planData);
      router.replace('/(tabs)');
    } catch (err: any) {
      shake();
      
      // Detaylı hata mesajları
      let msg = 'Giriş başarısız. Lütfen bilgilerinizi kontrol edin.';
      
      // Sunucudan gelen hata mesajı
      if (err.response?.data?.detail) {
        msg = err.response.data.detail;
      }
      // Network/Timeout hatası
      else if (err.code === 'ECONNABORTED') {
        msg = 'İstek zaman aşımına uğradı. Lütfen internet bağlantınızı kontrol edin.';
      }
      // Ağ bağlantı hatası
      else if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED' || !err.response) {
        msg = 'Sunucuya bağlanılamıyor. Lütfen şu kontrol edin:\n\n1. İnternet bağlantınız aktif mi?\n2. Sunucu IP adresi doğru mu (Config.ts)?\n3. Sunucu çalışıyor mu?';
      }
      // Diğer HTTP hataları
      else if (err.response?.status === 429) {
        msg = 'Çok fazla hatalı deneme yaptınız. Lütfen birkaç saniye bekleyin.';
      }
      else if (err.response?.status >= 500) {
        msg = 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
      }
      
      console.log('[LOGIN] ❌ Hata:', err.code, err.message);
      console.log('[LOGIN] Response:', err.response?.status, err.response?.data);
      
      Alert.alert('Giriş Hatası', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: Colors.brand[800] }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Üst Branding Alanı */}
        <View
          style={{
            backgroundColor: Colors.brand[800],
            paddingTop: Platform.OS === 'ios' ? 80 : 60,
            paddingBottom: 40,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              backgroundColor: 'rgba(255,255,255,0.15)',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <Text style={{ color: Colors.white, fontSize: 32, fontWeight: '900' }}>C</Text>
          </View>
          <Text style={{ fontSize: 30, fontWeight: '900', color: Colors.white, letterSpacing: 0.5 }}>
            Candent AI
          </Text>
          <Text style={{ fontSize: 14, color: Colors.brand[200], marginTop: 6 }}>
            Diş Radyolojisi Yapay Zeka Analizi
          </Text>
        </View>

        {/* Alt Form Alanı */}
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.slate[50],
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingHorizontal: 24,
            paddingTop: 36,
          }}
        >
          <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: Colors.slate[800], marginBottom: 4 }}>
              Hoş Geldiniz 👋
            </Text>
            <Text style={{ fontSize: 14, color: Colors.slate[500], marginBottom: 28 }}>
              Hesabınıza giriş yaparak devam edin
            </Text>

            {/* E-posta */}
            <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
              E-posta Adresi
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: Colors.white,
                borderWidth: 1.5,
                borderColor: Colors.slate[200],
                borderRadius: 14,
                paddingHorizontal: 14,
                marginBottom: 18,
              }}
            >
              <Text style={{ fontSize: 18, marginRight: 10 }}>✉️</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="ornek@klinik.com"
                placeholderTextColor={Colors.slate[400]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  fontSize: 15,
                  color: Colors.slate[800],
                }}
              />
            </View>

            {/* Şifre */}
            <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
              Şifre
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: Colors.white,
                borderWidth: 1.5,
                borderColor: Colors.slate[200],
                borderRadius: 14,
                paddingHorizontal: 14,
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 18, marginRight: 10 }}>🔒</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={Colors.slate[400]}
                secureTextEntry={secureText}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  fontSize: 15,
                  color: Colors.slate[800],
                }}
              />
              <TouchableOpacity onPress={() => setSecureText(!secureText)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={{ fontSize: 16, color: Colors.slate[400] }}>
                  {secureText ? '👁️' : '🙈'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Şifremi Unuttum Linki */}
            <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')} style={{ marginBottom: 28 }}>
              <Text style={{ color: Colors.brand[700], fontWeight: '600', fontSize: 13, textAlign: 'right' }}>
                Şifremi Unuttum?
              </Text>
            </TouchableOpacity>

            {/* Giriş Butonu */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
              style={{
                backgroundColor: Colors.brand[700],
                borderRadius: 16,
                paddingVertical: 17,
                alignItems: 'center',
                opacity: loading ? 0.7 : 1,
                shadowColor: Colors.brand[700],
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 4,
              }}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={{ color: Colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.3 }}>
                  Giriş Yap
                </Text>
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* Network Status Göstergesi (Debug) */}
          <View
            style={{
              marginTop: 24,
              marginBottom: 16,
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: isOnline ? Colors.brand[50] : Colors.risk.high + '15',
              borderRadius: 10,
              borderLeftWidth: 4,
              borderLeftColor: isOnline ? Colors.brand[600] : Colors.risk.high,
            }}
          >
            <Text style={{ fontSize: 12, color: Colors.slate[700], marginBottom: 4 }}>
              🌐 {isOnline ? '✅ İnternet Bağlı' : '❌ İnternet Bağlantısı Yok'}
            </Text>
            <Text style={{ fontSize: 11, color: Colors.slate[600] }}>
              API: {getApiBaseUrl()}
            </Text>
          </View>

          {/* Kayıt Ol */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 0, paddingBottom: 30 }}>
            <Text style={{ color: Colors.slate[500], fontSize: 14 }}>Hesabınız yok mu? </Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text style={{ color: Colors.brand[700], fontWeight: '800', fontSize: 14 }}>Kayıt Ol</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
