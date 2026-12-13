import { Tabs, Redirect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { View, ActivityIndicator, Text, TouchableOpacity, Platform, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';

/**
 * Ana tab navigasyonu — giriş yapmış kullanıcılar için.
 * 4 Tab: Ana Sayfa, Yeni Analiz (ortada belirgin FAB), Hastalarım, Ayarlar
 */
export default function TabsLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.white }}>
        <ActivityIndicator size="large" color={Colors.brand[700]} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.slate[800] },
        headerTintColor: Colors.white,
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        tabBarActiveTintColor: Colors.brand[700],
        tabBarInactiveTintColor: Colors.slate[400],
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopColor: Colors.slate[100],
          borderTopWidth: 1,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          paddingTop: 6,
          height: Platform.OS === 'ios' ? 88 : 68,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ana Sayfa',
          headerTitle: 'Candent AI',
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🏠" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="analyze"
        options={{
          title: '',
          headerTitle: 'Yeni Analiz',
          tabBarIcon: ({ focused }) => (
            <View style={styles.fabContainer}>
              <View style={[styles.fabButton, focused && styles.fabButtonActive]}>
                <Text style={styles.fabIcon}>➕</Text>
              </View>
              <Text style={[styles.fabLabel, { color: focused ? Colors.brand[700] : Colors.slate[400] }]}>
                Yeni Analiz
              </Text>
            </View>
          ),
          tabBarLabel: () => null,
        }}
      />
      <Tabs.Screen
        name="patients"
        options={{
          title: 'Hastalar',
          headerTitle: 'Hastalarım',
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="👥" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ayarlar',
          headerTitle: 'Ayarlar',
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="⚙️" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

/** Normal tab ikonu */
function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.7 }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fabContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    top: Platform.OS === 'ios' ? -16 : -18,
  },
  fabButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.brand[600],
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.brand[700],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 4,
    borderColor: Colors.white,
  },
  fabButtonActive: {
    backgroundColor: Colors.brand[700],
    shadowOpacity: 0.5,
    transform: [{ scale: 1.05 }],
  },
  fabIcon: {
    fontSize: 22,
    color: Colors.white,
  },
  fabLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
});
