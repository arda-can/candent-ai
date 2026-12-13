import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { View, ActivityIndicator } from 'react-native';
import { Colors } from '../../constants/Colors';

/**
 * Auth Stack — Giriş yapmamış kullanıcılar için.
 * Sadece Login ve Register ekranlarını barındırır.
 * Authenticated ise otomatik olarak (tabs)'a yönlendirir.
 */
export default function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.white }}>
        <ActivityIndicator size="large" color={Colors.brand[700]} />
      </View>
    );
  }

  // Zaten giriş yapmışsa doğrudan ana ekrana yönlendir
  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: Colors.brand[800] },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
