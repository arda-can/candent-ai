import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { X, Calendar, Clock } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { Colors } from '../constants/Colors';
import { appointmentService } from '../services/appointmentService';
import { useAppStore } from '../store/useAppStore';

interface AppointmentFormModalProps {
  visible: boolean;
  onClose: () => void;
  patientId: number;
  patientName: string;
  onSuccess?: () => void;
}

export function AppointmentFormModal({
  visible,
  onClose,
  patientId,
  patientName,
  onSuccess,
}: AppointmentFormModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(
    new Date(Date.now() + 24 * 60 * 60 * 1000) // Yarından itibaren
  );
  const [selectedTime, setSelectedTime] = useState<Date>(
    new Date(Date.now() + 24 * 60 * 60 * 1000)
  );
  const [notes, setNotes] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [loading, setLoading] = useState(false);

  const { addCachedAppointment } = useAppStore();

  const handleDateChange = (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (date) {
      setSelectedDate(date);
    }
  };

  const handleTimeChange = (event: any, time?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }
    if (time) {
      setSelectedTime(time);
    }
  };

  const handleCreateAppointment = async () => {
    if (!selectedDate || !selectedTime) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Lütfen tarih ve saati seçin',
      });
      return;
    }

    setLoading(true);

    try {
      // Tarih ve saati birleştir
      const appointmentDateTime = new Date(selectedDate);
      appointmentDateTime.setHours(selectedTime.getHours());
      appointmentDateTime.setMinutes(selectedTime.getMinutes());

      // API'ye gönder
      const appointment = await appointmentService.createAppointment(
        patientId,
        appointmentDateTime.toISOString(),
        notes || undefined
      );

      // Cache'e ekle
      addCachedAppointment({
        id: appointment.id,
        patient_id: appointment.patient_id,
        patient_name: appointment.patient_name,
        appointment_date: appointment.appointment_date,
        status: appointment.status,
        notes: appointment.notes,
      });

      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: `${patientName} için randevu oluşturuldu`,
      });

      // Formu sıfırla
      setNotes('');
      setSelectedDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
      setSelectedTime(new Date(Date.now() + 24 * 60 * 60 * 1000));

      onClose();
      onSuccess?.();
    } catch (error: any) {
      const errorMsg =
        error.response?.data?.detail || error.message || 'Randevu oluşturulamadı';
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('tr-TR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* HEADER */}
          <View style={styles.header}>
            <Text style={styles.title}>Randevu Oluştur</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={24} color={Colors.slate[700]} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* PATIENT INFO */}
            <View style={styles.patientCard}>
              <Text style={styles.patientLabel}>Hasta</Text>
              <Text style={styles.patientName}>{patientName}</Text>
            </View>

            {/* DATE PICKER */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Tarih Seçin</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Calendar size={20} color={Colors.brand[600]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.dateButtonText}>{formatDate(selectedDate)}</Text>
                </View>
              </TouchableOpacity>

              {showDatePicker && (
                <View style={styles.pickerContainer}>
                  <DateTimePicker
                    value={selectedDate}
                    mode="date"
                    display="spinner"
                    onChange={handleDateChange}
                    minimumDate={new Date()}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.pickerDoneButton}
                      onPress={() => setShowDatePicker(false)}
                    >
                      <Text style={styles.pickerDoneText}>Tamam</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* TIME PICKER */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Saat Seçin</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowTimePicker(true)}
              >
                <Clock size={20} color={Colors.brand[600]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.dateButtonText}>{formatTime(selectedTime)}</Text>
                </View>
              </TouchableOpacity>

              {showTimePicker && (
                <View style={styles.pickerContainer}>
                  <DateTimePicker
                    value={selectedTime}
                    mode="time"
                    display="spinner"
                    onChange={handleTimeChange}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.pickerDoneButton}
                      onPress={() => setShowTimePicker(false)}
                    >
                      <Text style={styles.pickerDoneText}>Tamam</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* NOTES */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Notlar (İsteğe bağlı)</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="Muayene notları, tedavi planı, vb."
                placeholderTextColor={Colors.slate[400]}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
              />
            </View>

            {/* BUTTONS */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={loading}
              >
                <Text style={styles.cancelButtonText}>İptal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.createButton,
                  loading && { opacity: 0.6 },
                ]}
                onPress={handleCreateAppointment}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={styles.createButtonText}>Randevu Oluştur</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.slate[200],
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.slate[900],
  },
  content: {
    padding: 20,
  },
  patientCard: {
    backgroundColor: Colors.brand[50],
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: Colors.brand[600],
  },
  patientLabel: {
    fontSize: 12,
    color: Colors.brand[700],
    fontWeight: '500',
    marginBottom: 4,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.brand[900],
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.slate[900],
    marginBottom: 8,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.slate[300],
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: Colors.slate[50],
  },
  dateButtonText: {
    fontSize: 14,
    color: Colors.slate[900],
    fontWeight: '500',
  },
  pickerContainer: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.slate[300],
    borderRadius: 8,
    overflow: 'hidden',
  },
  pickerDoneButton: {
    paddingVertical: 10,
    backgroundColor: Colors.brand[600],
    alignItems: 'center',
  },
  pickerDoneText: {
    color: 'white',
    fontWeight: '600',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: Colors.slate[300],
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.slate[900],
    textAlignVertical: 'top',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    marginBottom: 30,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.slate[300],
    alignItems: 'center',
  },
  cancelButtonText: {
    color: Colors.slate[700],
    fontWeight: '600',
    fontSize: 14,
  },
  createButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.brand[600],
    alignItems: 'center',
  },
  createButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
});
