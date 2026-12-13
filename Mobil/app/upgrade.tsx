import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { Colors } from '../constants/Colors';
import api from '../services/api';

interface Plan {
  key: string;
  name: string;
  quota: number;
  price: number;
  description: string;
  features: string[];
}

export default function UpgradeScreen() {
  const { user, planInfo, updatePlan } = useAuth();
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState<string | null>(null);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const res = await api.get('/api/plans');
      setPlans(res.data);
    } catch {
      Alert.alert('Hata', 'Plan bilgileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = (plan: Plan) => {
    if (planInfo.plan_type === plan.key) return;

    Alert.alert(
      'Planı Onayla',
      `${plan.name} planını aktif etmek istiyor musunuz?\nAylık: ₺${plan.price.toLocaleString('tr-TR')}`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Onayla',
          onPress: () => activatePlan(plan),
        },
      ],
    );
  };

  const activatePlan = async (plan: Plan) => {
    if (!user) return;
    setActivating(plan.key);
    try {
      const res = await api.post('/api/activate-plan', {
        user_id: user.id,
        plan_type: plan.key,
      });
      if (res.data.plan_info) {
        await updatePlan(res.data.plan_info);
      }
      Alert.alert('Başarılı', res.data.message || 'Planınız güncellendi.', [
        { text: 'Tamam', onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert('Hata', 'Plan aktifleştirilemedi.');
    } finally {
      setActivating(null);
    }
  };

  const isCurrentPlan = (key: string) => planInfo.plan_type === key;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.slate[50], justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.brand[600]} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.slate[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
    >
      {/* Mevcut Plan */}
      <View style={{
        backgroundColor: Colors.brand[50],
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: Colors.brand[200],
      }}>
        <Text style={{ fontSize: 13, color: Colors.brand[700], fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
          Mevcut Planınız
        </Text>
        <Text style={{ fontSize: 20, fontWeight: '800', color: Colors.brand[800] }}>
          {planInfo.plan_name}
        </Text>
        <Text style={{ fontSize: 14, color: Colors.brand[600], marginTop: 4 }}>
          {planInfo.used_quota} / {planInfo.total_quota} analiz kullanıldı
        </Text>
      </View>

      {/* Plan Kartları */}
      {plans.map((plan) => {
        const current = isCurrentPlan(plan.key);
        return (
          <View
            key={plan.key}
            style={{
              backgroundColor: Colors.white,
              borderRadius: 20,
              padding: 24,
              marginBottom: 16,
              borderWidth: current ? 2 : 1,
              borderColor: current ? Colors.brand[500] : Colors.slate[200],
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: Colors.slate[800] }}>
                {plan.name}
              </Text>
              {current && (
                <View style={{
                  backgroundColor: Colors.brand[100],
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 12,
                }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brand[700] }}>AKTİF</Text>
                </View>
              )}
            </View>

            <Text style={{ fontSize: 14, color: Colors.slate[500], marginBottom: 12 }}>
              {plan.description}
            </Text>

            {/* Fiyat */}
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 16 }}>
              <Text style={{ fontSize: 32, fontWeight: '800', color: Colors.slate[800] }}>
                ₺{plan.price.toLocaleString('tr-TR')}
              </Text>
              <Text style={{ fontSize: 14, color: Colors.slate[400], marginLeft: 4 }}>/ay</Text>
            </View>

            {/* Özellikler */}
            {plan.features.map((feat, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Text style={{ fontSize: 14, color: Colors.brand[600], marginRight: 8 }}>✓</Text>
                <Text style={{ fontSize: 14, color: Colors.slate[600] }}>{feat}</Text>
              </View>
            ))}

            {/* Buton */}
            <TouchableOpacity
              onPress={() => handleActivate(plan)}
              disabled={current || activating !== null}
              activeOpacity={0.85}
              style={{
                marginTop: 16,
                backgroundColor: current ? Colors.slate[100] : Colors.brand[600],
                borderRadius: 14,
                paddingVertical: 16,
                alignItems: 'center',
              }}
            >
              {activating === plan.key ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={{
                  fontSize: 16,
                  fontWeight: '700',
                  color: current ? Colors.slate[400] : Colors.white,
                }}>
                  {current ? 'Mevcut Plan' : 'Planı Seç'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        );
      })}
    </ScrollView>
  );
}
