import { Redirect } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { View, ActivityIndicator, Text } from 'react-native';
import { Colors } from '../constants/Colors';
import { useEffect } from 'react';

/**
 * Uygulama açılış noktası — Auth Guard
 * 
 * Akış:
 * 1. isLoading = true → Loading göster
 * 2. isLoading = false:
 *    - isAuthenticated = true (token var) → /(tabs) dashboard
 *    - isAuthenticated = false (token yok) → /(auth)/login
 * 
 * Not: Bu screen, AuthProvider tarafından sarılmıştır.
 * Token, SecureStore'dan otomatik yüklenir.
 */
export default function Index() {
  const { isAuthenticated, isLoading, token, user } = useAuth();

  // Debug: Konsola akış bilgisini yazdır
  useEffect(() => {
    console.log('[AUTH_FLOW_DEBUG]', {
      isLoading,
      isAuthenticated,
      hasToken: !!token,
      userId: user?.id,
      userEmail: user?.email,
      timestamp: new Date().toISOString(),
    });
  }, [isLoading, isAuthenticated, token, user]);

  // 1️⃣ Henüz yükleniyor: SecureStore'dan token çekilirken
  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: Colors.brand[50],
        }}
      >
        <ActivityIndicator size="large" color={Colors.brand[600]} />
        <Text
          style={{
            marginTop: 12,
            fontSize: 14,
            color: Colors.slate[600],
            fontWeight: '500',
          }}
        >
          Yükleniyor...
        </Text>
      </View>
    );
  }

  // 2️⃣ Token var ve geçerli: Dashboard'a git
  if (isAuthenticated && token) {
    console.log('[AUTH_FLOW_DEBUG] ✅ Token bulundu, dashboard\'a yönlendiriliyor');
    return <Redirect href="/(tabs)" />;
  }

  // 3️⃣ Token yok: Login ekranına git
  console.log('[AUTH_FLOW_DEBUG] ❌ Token bulunamadı, login ekranına yönlendiriliyor');
  return <Redirect href="/(auth)/login" />;
}
