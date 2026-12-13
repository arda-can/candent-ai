import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Toast from 'react-native-toast-message';
import { AuthProvider } from '../context/AuthContext';
import { toastConfig } from '../components/ToastConfig';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { Colors } from '../constants/Colors';
import { useAppStore } from '../store/useAppStore';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

/**
 * Kök layout — AuthProvider tüm uygulamayı sarar.
 * 
 * İnitialization sırası:
 * 1. RootLayout → AppStore initialization (offline cache)
 * 2. AuthProvider → Token yükleme, context sağlama (SecureStore)
 * 3. Stack → Navigation
 * 4. OfflineIndicator → Network status
 * 5. Toast → Global notifications
 * 
 * Not: AppStore AsyncStorage'dan yüklenmesi başarısız olsa bile,
 * app SecureStore (AuthProvider) ile normal çalışmaya devam eder.
 * 
 * Auth Guard (index.tsx), AuthProvider tarafından sarıldıktan SONRA çalışır.
 */
export default function RootLayout() {
  const initializeFromStorage = useAppStore(
    (state) => state.initializeFromStorage
  );
  const setOnlineStatus = useAppStore((state) => state.setOnlineStatus);
  const { isOnline } = useNetworkStatus();

  // AppStore AsyncStorage initialization (AuthProvider öncesi)
  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('[INIT] 📱 Uygulama başlatılıyor...');
        console.log('[INIT] 💾 Offline cache yükleniyor...');
        await initializeFromStorage();
        console.log('[INIT] ✅ Uygulama hazır');
      } catch (e) {
        console.warn('[INIT] ⚠️ AppStore initialization hatası (app devam ediyor):', e);
        // AppStore başarısız olsa bile app SecureStore ile çalışmaya devam eder
      }
    };

    initializeApp();
  }, [initializeFromStorage]);

  useEffect(() => {
    // 2. Online status değişince store'u güncelle
    setOnlineStatus(isOnline);
    console.log('[NETWORK] Online status:', isOnline ? 'ONLINE' : 'OFFLINE');
  }, [isOnline, setOnlineStatus]);

  return (
    <AuthProvider>
      <View style={{ flex: 1 }}>
        <OfflineIndicator />
        <StatusBar style="light" />
        
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: Colors.slate[800] },
            headerTintColor: Colors.white,
            headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          }}
        >
          {/* Auth Guard — index.tsx */}
          <Stack.Screen 
            name="index" 
            options={{ 
              headerShown: false,
            }} 
          />

          {/* Login & Register */}
          <Stack.Screen 
            name="(auth)" 
            options={{ 
              headerShown: false,
            }} 
          />

          {/* Dashboard & Tabs */}
          <Stack.Screen 
            name="(tabs)" 
            options={{ 
              headerShown: false,
            }} 
          />

          {/* Result Screen */}
          <Stack.Screen
            name="result"
            options={{
              title: 'Analiz Sonucu',
              headerBackTitle: 'Geri',
            }}
          />

          {/* Upgrade Screen */}
          <Stack.Screen
            name="upgrade"
            options={{
              title: 'Planını Yükselt',
              headerBackTitle: 'Geri',
            }}
          />
        </Stack>

        <Toast config={toastConfig} />
      </View>
    </AuthProvider>
  );
}
