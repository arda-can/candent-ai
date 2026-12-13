import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  RefreshControl,
} from 'react-native';
import { Plus, Calendar, Clock, CheckCircle, AlertCircle, X } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { useRouter } from 'expo-router';
import { Colors } from '../../constants/Colors';
import { appointmentService, type Appointment } from '../../services/appointmentService';
import { useAppStore } from '../../store/useAppStore';
import { AppointmentFormModal } from '../../components/AppointmentFormModal';

export default function AppointmentsScreen() {
  const router = useRouter();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [selectedPatientName, setSelectedPatientName] = useState('');

  const { cachedAppointments, setCachedAppointments, isOnline } = useAppStore();

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const data = await appointmentService.getAppointments('pending');
      setAppointments(data);
      setCachedAppointments(data);
    } catch (error) {
      // Çevrimdışıysa cache'den yükle
      if (!isOnline && cachedAppointments.length > 0) {
        setAppointments(cachedAppointments);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Hata',
          text2: 'Randevular yüklenemedi',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAppointments();
    setRefreshing(false);
  };

  const handleAddAppointment = () => {
    // Patient seçme ekranına gitmek yerine, direkt form aç
    setSelectedPatientId(null);
    setSelectedPatientName('');
    setShowFormModal(true);
  };

  const handleAppointmentStatus = async (appointmentId: number, newStatus: string) => {
    try {
      await appointmentService.updateAppointment(appointmentId, newStatus);
      
      // UI güncelle
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? { ...a, status: newStatus as any } : a))
      );

      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: `Randevu ${newStatus === 'completed' ? 'tamamlandı' : 'iptal edildi'}`,
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Randevu güncellenemedi',
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return { bg: '#DCFCE7', text: '#166534', icon: Colors.risk.safe };
      case 'cancelled':
        return { bg: '#FEE2E2', text: '#991B1B', icon: Colors.risk.high };
      default:
        return { bg: Colors.brand[100], text: Colors.brand[700], icon: Colors.brand[600] };
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Beklemede';
      case 'completed':
        return 'Tamamlandı';
      case 'cancelled':
        return 'İptal Edildi';
      default:
        return status;
    }
  };

  const AppointmentItem = ({ appointment }: { appointment: Appointment }) => {
    const colors = getStatusColor(appointment.status);
    const date = new Date(appointment.appointment_date);
    const dateStr = date.toLocaleDateString('tr-TR', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = date.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <View style={[styles.appointmentCard, { borderLeftColor: colors.icon, borderLeftWidth: 4 }]}>
        {/* HEADER */}
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.patientName}>{appointment.patient_name}</Text>
            <View style={styles.dateTimeRow}>
              <Calendar size={14} color={Colors.slate[600]} />
              <Text style={styles.dateTime}>{dateStr}</Text>
              <Clock size={14} color={Colors.slate[600]} style={{ marginLeft: 8 }} />
              <Text style={styles.dateTime}>{timeStr}</Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: colors.bg }]}>
            <Text style={[styles.statusText, { color: colors.text }]}>
              {getStatusLabel(appointment.status)}
            </Text>
          </View>
        </View>

        {/* NOTES */}
        {appointment.notes && (
          <View style={styles.notesSection}>
            <Text style={styles.notesLabel}>Notlar</Text>
            <Text style={styles.notesText}>{appointment.notes}</Text>
          </View>
        )}

        {/* ACTIONS */}
        {appointment.status === 'pending' && (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#DCFCE7' }]}
              onPress={() => handleAppointmentStatus(appointment.id, 'completed')}
            >
              <CheckCircle size={16} color={Colors.risk.safe} />
              <Text style={[styles.actionButtonText, { color: '#166534' }]}>
                Tamamlandı
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#FEE2E2' }]}
              onPress={() => handleAppointmentStatus(appointment.id, 'cancelled')}
            >
              <X size={16} color={Colors.risk.high} />
              <Text style={[styles.actionButtonText, { color: '#991B1B' }]}>
                İptal Et
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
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
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Randevularım</Text>
          <Text style={styles.subtitle}>
            {appointments.filter((a) => a.status === 'pending').length} bekleyen randevu
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleAddAppointment}
        >
          <Plus size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* APPOINTMENTS LIST */}
      {appointments.length > 0 ? (
        <FlatList
          data={appointments}
          keyExtractor={(item) => `${item.id}`}
          renderItem={({ item }) => <AppointmentItem appointment={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.brand[600]]}
            />
          }
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Calendar size={48} color={Colors.slate[400]} />
          <Text style={styles.emptyText}>Randevu yok</Text>
          <Text style={styles.emptySubtext}>
            '+' butonuna basarak yeni randevu ekleyin
          </Text>
        </View>
      )}

      {/* FORM MODAL */}
      <AppointmentFormModal
        visible={showFormModal}
        onClose={() => setShowFormModal(false)}
        patientId={selectedPatientId || 0}
        patientName={selectedPatientName || 'Hasta Seç'}
        onSuccess={fetchAppointments}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.slate[50],
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.slate[200],
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.slate[900],
  },
  subtitle: {
    fontSize: 13,
    color: Colors.slate[600],
    marginTop: 4,
  },
  addButton: {
    backgroundColor: Colors.brand[600],
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 12,
    gap: 12,
  },
  appointmentCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  patientName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.slate[900],
    marginBottom: 6,
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateTime: {
    fontSize: 12,
    color: Colors.slate[600],
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  notesSection: {
    backgroundColor: Colors.slate[50],
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate[600],
    marginBottom: 4,
  },
  notesText: {
    fontSize: 12,
    color: Colors.slate[700],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.slate[700],
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: Colors.slate[500],
    marginTop: 6,
    textAlign: 'center',
  },
});
