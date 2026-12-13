import React, { useState } from 'react';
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
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/Colors';
import api from '../../services/api';

export default function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secureText, setSecureText] = useState(true);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert('Uyarı', 'Tüm alanları doldurunuz.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Uyarı', 'Şifreler eşleşmiyor.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Uyarı', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }

    setLoading(true);
    try {
      // 1) Kayıt ol
      await api.post('/api/register', {
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        clinic_name: null,
      });

      // 2) Kayıt başarılı → otomatik giriş yap
      const loginRes = await api.post('/api/login', {
        email: email.trim(),
        password,
      });

      const data = loginRes.data;
      const token = data.token || data.access_token || String(data.user_id);
      const user = {
        id: data.user_id,
        name: data.full_name || fullName.trim(),
        email: data.email || email.trim(),
        role: (data.role || 'doctor') as 'admin' | 'doctor',
      };

      // 3) Freemium planı ata (ücretsiz hak)
      const freemiumPlan = {
        plan_type: 'free' as const,
        plan_name: 'Ücretsiz Deneme',
        total_quota: 3,
        used_quota: 0,
        billing_date: null,
      };

      await login(token, user, freemiumPlan);

      // 4) Doğrudan ana ekrana yönlendir
      router.replace('/(tabs)');
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Kayıt sırasında bir hata oluştu.';
      Alert.alert('Hata', msg);
    } finally {
      setLoading(false);
    }
  };

  const InputRow = ({
    icon,
    value,
    onChangeText,
    placeholder,
    isSecure = false,
    keyboardType = 'default' as any,
  }: {
    icon: string;
    value: string;
    onChangeText: (t: string) => void;
    placeholder: string;
    isSecure?: boolean;
    keyboardType?: any;
  }) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.white,
        borderWidth: 1.5,
        borderColor: Colors.slate[200],
        borderRadius: 14,
        paddingHorizontal: 14,
        marginBottom: 14,
      }}
    >
      <Text style={{ fontSize: 18, marginRight: 10 }}>{icon}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.slate[400]}
        secureTextEntry={isSecure ? secureText : false}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
        autoCorrect={false}
        style={{
          flex: 1,
          paddingVertical: 14,
          fontSize: 15,
          color: Colors.slate[800],
        }}
      />
      {isSecure && (
        <TouchableOpacity onPress={() => setSecureText(!secureText)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ fontSize: 16, color: Colors.slate[400] }}>{secureText ? '👁️' : '🙈'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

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
        {/* Üst Branding */}
        <View
          style={{
            backgroundColor: Colors.brand[800],
            paddingTop: Platform.OS === 'ios' ? 70 : 50,
            paddingBottom: 32,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 28, fontWeight: '900', color: Colors.white, letterSpacing: 0.5 }}>
            Hesap Oluştur
          </Text>
          <Text style={{ fontSize: 14, color: Colors.brand[200], marginTop: 6 }}>
            Candent AI'a kayıt olun · Ücretsiz analiz hakkı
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
            paddingTop: 32,
          }}
        >
          {/* Freemium Badge */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: Colors.brand[50],
              borderRadius: 12,
              padding: 14,
              marginBottom: 24,
              borderWidth: 1,
              borderColor: Colors.brand[200],
            }}
          >
            <Text style={{ fontSize: 22, marginRight: 10 }}>🎁</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: Colors.brand[800] }}>
                Ücretsiz Başlangıç
              </Text>
              <Text style={{ fontSize: 12, color: Colors.brand[600], marginTop: 2 }}>
                Kayıt olduğunuzda ücretsiz AI analiz hakkı kazanırsınız
              </Text>
            </View>
          </View>

          {/* Form Alanları */}
          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            Ad Soyad
          </Text>
          <InputRow icon="👤" value={fullName} onChangeText={setFullName} placeholder="Dr. Ahmet Yılmaz" />

          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            E-posta Adresi
          </Text>
          <InputRow icon="✉️" value={email} onChangeText={setEmail} placeholder="ornek@klinik.com" keyboardType="email-address" />

          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            Şifre
          </Text>
          <InputRow icon="🔒" value={password} onChangeText={setPassword} placeholder="En az 6 karakter" isSecure />

          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            Şifre Tekrar
          </Text>
          <InputRow icon="🔒" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Şifrenizi tekrar girin" isSecure />

          {/* Kayıt Ol Butonu */}
          <TouchableOpacity
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
            style={{
              backgroundColor: Colors.brand[700],
              borderRadius: 16,
              paddingVertical: 17,
              alignItems: 'center',
              marginTop: 8,
              opacity: loading ? 0.7 : 1,
              shadowColor: Colors.brand[700],
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 4,
            }}
          >
            {loading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color={Colors.white} />
                <Text style={{ color: Colors.white, fontWeight: '700', fontSize: 16 }}>Kayıt Yapılıyor...</Text>
              </View>
            ) : (
              <Text style={{ color: Colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.3 }}>
                Kayıt Ol
              </Text>
            )}
          </TouchableOpacity>

          {/* Giriş Yap linki */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, paddingBottom: 30 }}>
            <Text style={{ color: Colors.slate[500], fontSize: 14 }}>Zaten hesabınız var mı? </Text>
            <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
              <Text style={{ color: Colors.brand[700], fontWeight: '800', fontSize: 14 }}>Giriş Yap</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
