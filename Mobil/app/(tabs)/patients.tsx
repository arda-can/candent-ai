import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  StyleSheet,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Colors } from '../../constants/Colors';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

interface Patient {
  id: number;
  patient_id: string;
  full_name: string;
  tc_no: string;
  analysis_count: number;
  last_analysis_findings: string | null;
  created_at: string;
}

export default function PatientsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchPatients = async () => {
    if (!user?.id) return;
    try {
      const res = await api.get('/api/patients', { params: { user_id: user.id } });
      const data = res.data;
      setPatients(Array.isArray(data) ? data : data.patients || []);
    } catch {
      // Hata Toast ile gösterilecek (global handler)
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchPatients();
    }, [user?.id])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchPatients();
  };

  const filtered = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.tc_no || '').includes(search)
  );

  const handlePatientPress = (patient: Patient) => {
    router.push({ pathname: '/patient-detail', params: { patient_id: String(patient.id) } });
  };

  const renderPatient = ({ item }: { item: Patient }) => {
    const findings = item.last_analysis_findings;
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => handlePatientPress(item)}
        style={styles.card}
      >
        {/* Üst: İsim + Sayı badge */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: Colors.slate[800] }}>
              {item.full_name}
            </Text>
            <Text style={{ fontSize: 12, color: Colors.slate[400], marginTop: 3 }}>
              TC: {item.tc_no}
            </Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={{ color: Colors.brand[700], fontSize: 13, fontWeight: '800' }}>
              {item.analysis_count}
            </Text>
            <Text style={{ color: Colors.brand[600], fontSize: 10, marginTop: 1 }}>Analiz</Text>
          </View>
        </View>

        {/* Alt: Bulgu özeti + Tarih */}
        <View style={{ flexDirection: 'row', marginTop: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          {findings ? (
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontSize: 13, color: Colors.slate[500], marginRight: 8 }}
            >
              🦷 {findings}
            </Text>
          ) : (
            <Text style={{ flex: 1, fontSize: 13, color: Colors.slate[400], fontStyle: 'italic' }}>
              Henüz analiz yok
            </Text>
          )}
          <Text style={{ fontSize: 12, color: Colors.slate[400] }}>
            {new Date(item.created_at).toLocaleDateString('tr-TR')}
          </Text>
        </View>

        {/* Ok ikonu */}
        <View style={styles.arrow}>
          <Text style={{ color: Colors.slate[300], fontSize: 18 }}>›</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.brand[600]} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.slate[50] }}>
      {/* Arama */}
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <View style={styles.searchRow}>
          <Text style={{ fontSize: 18, marginRight: 10 }}>🔍</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Hasta adı veya TC ile ara..."
            placeholderTextColor={Colors.slate[400]}
            style={styles.searchInput}
          />
        </View>
      </View>

      {/* Sonuç sayısı */}
      {search.length > 0 && (
        <Text style={{ paddingHorizontal: 20, fontSize: 13, color: Colors.slate[400], marginBottom: 4 }}>
          {filtered.length} sonuç bulundu
        </Text>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderPatient}
        contentContainerStyle={{ padding: 16, paddingTop: 8 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.brand[600]} />
        }
        ListEmptyComponent={
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>🦷</Text>
            <Text style={{ fontSize: 16, color: Colors.slate[500], fontWeight: '600' }}>
              {search ? 'Eşleşen hasta bulunamadı' : 'Henüz hasta kaydı yok'}
            </Text>
            <Text style={{ fontSize: 13, color: Colors.slate[400], marginTop: 6, textAlign: 'center' }}>
              {search ? 'Farklı bir arama deneyin' : 'İlk analizinizi yaparak hasta ekleyin'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.slate[50],
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
  },
  countBadge: {
    backgroundColor: Colors.brand[50],
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  arrow: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.slate[200],
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.slate[800],
  },
});
