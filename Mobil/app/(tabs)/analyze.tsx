import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  ActionSheetIOS,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/Colors';
import QuotaLimitModal from '../../components/QuotaLimitModal';
import AnalysisLoader from '../../components/AnalysisLoader';
import api from '../../services/api';

export default function AnalyzeScreen() {
  const { user, canAnalyze, incrementQuota, updatePlan, planInfo } = useAuth();
  const router = useRouter();

  const [image, setImage] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientTcNo, setPatientTcNo] = useState('');
  const [loading, setLoading] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);

  // ─── İzin ve Görüntü Seçimi ───
  const requestCameraPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('İzin Gerekli', 'Kamera erişim izni vermeniz gerekmektedir.');
      return false;
    }
    return true;
  };

  const requestGalleryPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('İzin Gerekli', 'Galeri erişim izni vermeniz gerekmektedir.');
      return false;
    }
    return true;
  };

  const pickFromCamera = async () => {
    if (!(await requestCameraPermission())) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setImage(result.assets[0].uri);
    }
  };

  const pickFromGallery = async () => {
    if (!(await requestGalleryPermission())) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setImage(result.assets[0].uri);
    }
  };

  const showImageOptions = () => {
    // Limit kontrolü — daha kamerayı açmadan modal göster
    if (!canAnalyze) {
      setShowLimitModal(true);
      return;
    }

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['İptal', 'Kameradan Çek', 'Galeriden Seç'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) pickFromCamera();
          if (buttonIndex === 2) pickFromGallery();
        }
      );
    } else {
      Alert.alert('Röntgen Seç', 'Bir yöntem belirleyin', [
        { text: 'Kameradan Çek', onPress: pickFromCamera },
        { text: 'Galeriden Seç', onPress: pickFromGallery },
        { text: 'İptal', style: 'cancel' },
      ]);
    }
  };

  // ─── Analiz Gönderimi ───
  const handleAnalyze = async () => {
    if (!canAnalyze) {
      setShowLimitModal(true);
      return;
    }
    if (!image) {
      Toast.show({ type: 'info', text1: 'Uyarı', text2: 'Lütfen bir röntgen görüntüsü seçin.' });
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: image,
        name: 'xray.jpg',
        type: 'image/jpeg',
      } as any);
      formData.append('user_id', String(user?.id || 1));
      if (patientName.trim()) {
        formData.append('patient_name', patientName.trim());
      }
      if (patientTcNo.trim()) {
        formData.append('patient_tc_no', patientTcNo.trim());
      }

      const res = await api.post('/api/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });

      // Backend'den dönen güncel kota bilgisini senkronize et
      if (res.data.plan_info) {
        await updatePlan(res.data.plan_info);
      } else {
        await incrementQuota();
      }

      Toast.show({ type: 'success', text1: 'Analiz Tamamlandı', text2: 'Sonuçlar hazır!' });

      // Formu sıfırla
      setImage(null);
      setPatientName('');
      setPatientTcNo('');

      // Sonuç ekranına yönlendir
      router.push({
        pathname: '/result' as any,
        params: {
          analysis_id: res.data.analysis_id,
          patient_id: res.data.patient_id,
        },
      });
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Analiz sırasında bir hata oluştu.';
      Toast.show({ type: 'error', text1: 'Hata', text2: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: Colors.slate[50] }}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Görüntü Seçimi */}
        <TouchableOpacity
          onPress={showImageOptions}
          activeOpacity={0.8}
          style={{
            backgroundColor: Colors.white,
            borderRadius: 24,
            borderWidth: 2,
            borderColor: image ? Colors.brand[500] : Colors.slate[200],
            borderStyle: image ? 'solid' : 'dashed',
            padding: image ? 0 : 0,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            minHeight: 240,
            marginBottom: 20,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.06,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          {image ? (
            <View style={{ width: '100%' }}>
              <Image
                source={{ uri: image }}
                style={{ width: '100%', height: 240, borderRadius: 22 }}
                resizeMode="cover"
              />
              {/* Değiştir etiketi */}
              <View
                style={{
                  position: 'absolute',
                  bottom: 12,
                  right: 12,
                  backgroundColor: 'rgba(15,23,42,0.7)',
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 10,
                }}
              >
                <Text style={{ color: Colors.white, fontSize: 12, fontWeight: '700' }}>Değiştir</Text>
              </View>
            </View>
          ) : (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 20,
                  backgroundColor: Colors.brand[50],
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginBottom: 16,
                }}
              >
                <Text style={{ fontSize: 32 }}>📷</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: '800', color: Colors.slate[700] }}>Röntgen Seç</Text>
              <Text style={{ fontSize: 13, color: Colors.slate[400], marginTop: 6, textAlign: 'center', paddingHorizontal: 30 }}>
                Kameradan çekin veya galeriden bir diş röntgeni yükleyin
              </Text>

              {/* İki buton yan yana */}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <TouchableOpacity
                  onPress={() => { if (!canAnalyze) { setShowLimitModal(true); return; } pickFromCamera(); }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: Colors.brand[700],
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ fontSize: 14, marginRight: 6 }}>📸</Text>
                  <Text style={{ color: Colors.white, fontWeight: '700', fontSize: 13 }}>Kamera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { if (!canAnalyze) { setShowLimitModal(true); return; } pickFromGallery(); }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: Colors.slate[700],
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ fontSize: 14, marginRight: 6 }}>🖼️</Text>
                  <Text style={{ color: Colors.white, fontWeight: '700', fontSize: 13 }}>Galeri</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </TouchableOpacity>

        {/* Form Kartı */}
        <View
          style={{
            backgroundColor: Colors.white,
            borderRadius: 20,
            padding: 20,
            marginBottom: 24,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.04,
            shadowRadius: 8,
            elevation: 1,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: '700', color: Colors.slate[800], marginBottom: 16 }}>
            Hasta Bilgileri
          </Text>

          {/* Hasta Adı */}
          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            Hasta Adı
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: Colors.slate[50],
              borderWidth: 1,
              borderColor: Colors.slate[200],
              borderRadius: 12,
              paddingHorizontal: 14,
              marginBottom: 14,
            }}
          >
            <Text style={{ fontSize: 16, marginRight: 10 }}>👤</Text>
            <TextInput
              value={patientName}
              onChangeText={setPatientName}
              placeholder="Hasta adını girin"
              placeholderTextColor={Colors.slate[400]}
              style={{ flex: 1, paddingVertical: 13, fontSize: 15, color: Colors.slate[800] }}
            />
          </View>

          {/* TC Kimlik */}
          <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[600], marginBottom: 6 }}>
            TC Kimlik No
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: Colors.slate[50],
              borderWidth: 1,
              borderColor: Colors.slate[200],
              borderRadius: 12,
              paddingHorizontal: 14,
            }}
          >
            <Text style={{ fontSize: 16, marginRight: 10 }}>🪪</Text>
            <TextInput
              value={patientTcNo}
              onChangeText={(t) => setPatientTcNo(t.replace(/[^0-9]/g, '').slice(0, 11))}
              placeholder="11 haneli TC Kimlik No"
              placeholderTextColor={Colors.slate[400]}
              keyboardType="numeric"
              maxLength={11}
              style={{ flex: 1, paddingVertical: 13, fontSize: 15, color: Colors.slate[800] }}
            />
          </View>
        </View>

        {/* Analiz Butonu */}
        <TouchableOpacity
          onPress={handleAnalyze}
          disabled={loading}
          activeOpacity={0.85}
          style={{
            backgroundColor: canAnalyze ? Colors.brand[700] : Colors.slate[400],
            borderRadius: 18,
            paddingVertical: 18,
            alignItems: 'center',
            shadowColor: canAnalyze ? Colors.brand[700] : '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: canAnalyze ? 0.3 : 0.1,
            shadowRadius: 10,
            elevation: 4,
          }}
        >
          <Text style={{ color: Colors.white, fontWeight: '800', fontSize: 17, letterSpacing: 0.3 }}>
            🦷  Analizi Başlat
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Loader Modal */}
      <AnalysisLoader visible={loading} />

      {/* Limit Modal */}
      <QuotaLimitModal
        visible={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        planType={planInfo.plan_type}
      />
    </>
  );
}
