import React, { useState, useCallback, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/Colors';
import CircularProgress from '../../components/CircularProgress';
import api from '../../services/api';

interface DashboardStats {
  total_analyses: number;
  today_analyses: number;
  total_patients: number;
  average_processing_time_ms: number;
}

interface RecentAnalysis {
  id: number;
  xray_id: number;
  patient_id: number;
  patient_name: string;
  detected_diseases: string;
  analysis_status: string;
  found_findings: number;
  analyzed_at: string | null;
}

export default function HomeScreen() {
  const { user, planInfo, canAnalyze, updatePlan } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentAnalyses, setRecentAnalyses] = useState<RecentAnalysis[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user?.id) return; // Kullanıcı henüz yüklenmediyse istek atma
    try {
      const [statsRes, recentRes] = await Promise.all([
        api.get('/api/stats', { params: { user_id: user.id } }).catch((e) => {
          console.warn('Stats API hatası:', e?.response?.status, e?.response?.data?.detail || e.message);
          return null;
        }),
        api.get('/api/recent-analyses', { params: { user_id: user.id, limit: 5 } }).catch((e) => {
          console.warn('Recent API hatası:', e?.response?.status, e?.response?.data?.detail || e.message);
          return null;
        }),
      ]);
      if (statsRes?.data) {
        setStats(statsRes.data);
        // Backend'den gelen kota bilgisini senkronize et
        const s = statsRes.data;
        if (s.plan_type !== undefined && s.total_quota !== undefined) {
          await updatePlan({
            plan_type: s.plan_type,
            plan_name: s.plan_name || s.plan_type,
            total_quota: s.total_quota,
            used_quota: s.used_quota,
            billing_date: s.billing_date ?? null,
          });
        }
      }
      if (recentRes?.data) setRecentAnalyses(recentRes.data);
    } catch (e) {
      console.warn('Dashboard fetch hatası:', e);
    }
  }, [user?.id]);

  // Run fetchData on first focus only (guard against repeated focus/mount loops)
  const _hasFetchedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!_hasFetchedRef.current) {
        _hasFetchedRef.current = true;
        fetchData();
      }

      // no cleanup needed; we intentionally keep the guard across focus events
      return () => {};
    }, [fetchData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const remaining = Math.max(planInfo.total_quota - planInfo.used_quota, 0);
  const quotaPercent = planInfo.total_quota > 0
    ? Math.round((remaining / planInfo.total_quota) * 100)
    : 0;

  const planLabel = planInfo.plan_name || planInfo.plan_type;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.slate[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.brand[700]} />}
    >
      {/* Hoş Geldin */}
      <View style={{ marginBottom: 24 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: Colors.slate[800] }}>
          Hoş Geldin 👋
        </Text>
        <Text style={{ fontSize: 16, color: Colors.slate[500], marginTop: 4 }}>
          Dr. {user?.name || 'Kullanıcı'}
        </Text>
      </View>

      {/* Kota Kartı — Dairesel İlerleme */}
      <View
        style={{
          backgroundColor: Colors.white,
          borderRadius: 24,
          padding: 24,
          marginBottom: 16,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 12,
          elevation: 3,
          alignItems: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 20 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: Colors.slate[800] }}>
            Analiz Hakkınız
          </Text>
          <View
            style={{
              backgroundColor: canAnalyze ? Colors.brand[50] : '#FEF2F2',
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 10,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: canAnalyze ? Colors.brand[700] : Colors.risk.high,
              }}
            >
              {planLabel}
            </Text>
          </View>
        </View>

        <CircularProgress
          percent={quotaPercent}
          size={150}
          strokeWidth={14}
          centerText={`${remaining}`}
          label="kalan hak"
        />

        <Text style={{ fontSize: 13, color: Colors.slate[500], marginTop: 16 }}>
          Toplam {planInfo.total_quota} haktan {planInfo.used_quota} tanesi kullanıldı
        </Text>
      </View>

      {/* İstatistik Kartları */}
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
        <StatCard label="Toplam Analiz" value={stats?.total_analyses ?? '—'} emoji="📊" />
        <StatCard label="Bugün" value={stats?.today_analyses ?? '—'} emoji="📅" />
      </View>

      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
        <StatCard label="Hastalar" value={stats?.total_patients ?? '—'} emoji="👥" />
        <StatCard
          label="Ort. Süre"
          value={stats?.average_processing_time_ms ? `${(stats.average_processing_time_ms / 1000).toFixed(1)}s` : '—'}
          emoji="⚡"
        />
      </View>

      {/* Son Aktiviteler */}
      <View style={{ marginBottom: 8 }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: Colors.slate[800], marginBottom: 14 }}>
          Son Aktiviteler
        </Text>

        {recentAnalyses.length === 0 ? (
          <View
            style={{
              backgroundColor: Colors.white,
              borderRadius: 16,
              padding: 32,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 32, marginBottom: 8 }}>🦷</Text>
            <Text style={{ fontSize: 14, color: Colors.slate[400], fontWeight: '600' }}>
              Henüz analiz yapılmadı
            </Text>
          </View>
        ) : (
          recentAnalyses.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: '/result' as any,
                  params: { patient_id: item.patient_id, analysis_id: item.id },
                })
              }
              style={{
                backgroundColor: Colors.white,
                borderRadius: 16,
                padding: 16,
                marginBottom: 10,
                flexDirection: 'row',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.04,
                shadowRadius: 6,
                elevation: 1,
              }}
            >
              {/* Sol ikon */}
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor:
                    item.analysis_status === 'Tamamlandı' ? Colors.brand[50] : '#FEF9C3',
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginRight: 14,
                }}
              >
                <Text style={{ fontSize: 20 }}>
                  {item.analysis_status === 'Tamamlandı' ? '✅' : '⏳'}
                </Text>
              </View>

              {/* Orta bilgi */}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: Colors.slate[800] }}>
                  {item.patient_name}
                </Text>
                <Text style={{ fontSize: 12, color: Colors.slate[400], marginTop: 3 }}>
                  {item.found_findings} bulgu
                  {item.analyzed_at
                    ? ` · ${new Date(item.analyzed_at).toLocaleDateString('tr-TR')}`
                    : ''}
                </Text>
              </View>

              {/* Sağ ok */}
              <Text style={{ fontSize: 18, color: Colors.slate[300] }}>›</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function StatCard({ label, value, emoji }: { label: string; value: string | number; emoji: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: Colors.white,
        borderRadius: 18,
        padding: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 1,
      }}
    >
      <Text style={{ fontSize: 22, marginBottom: 8 }}>{emoji}</Text>
      <Text style={{ fontSize: 26, fontWeight: '900', color: Colors.slate[800] }}>{String(value)}</Text>
      <Text style={{ fontSize: 12, color: Colors.slate[500], marginTop: 4, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}
