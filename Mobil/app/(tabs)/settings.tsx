import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/Colors';

export default function SettingsScreen() {
  const { user, planInfo, logout, profileImageUrl, uploadProfileImage } = useAuth();
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Çıkış Yap', 'Hesabınızdan çıkış yapmak istediğinize emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: logout },
    ]);
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('İzin Gerekli', 'Galeriye erişim izni gereklidir.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setUploading(true);
      const url = await uploadProfileImage(result.assets[0].uri);
      setUploading(false);
      if (url) {
        Alert.alert('Başarılı', 'Profil fotoğrafı güncellendi.');
      } else {
        Alert.alert('Hata', 'Fotoğraf yüklenemedi.');
      }
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.slate[50] }}
      contentContainerStyle={{ padding: 20 }}
    >
      {/* Profil Kartı */}
      <View
        style={{
          backgroundColor: Colors.white,
          borderRadius: 20,
          padding: 24,
          alignItems: 'center',
          marginBottom: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.04,
          shadowRadius: 6,
          elevation: 1,
        }}
      >
        <TouchableOpacity onPress={handlePickImage} activeOpacity={0.8}>
          <View style={{ alignItems: 'center', marginBottom: 12, position: 'relative' }}>
            {profileImageUrl ? (
              <Image
                source={{ uri: profileImageUrl }}
                style={{ width: 72, height: 72, borderRadius: 36 }}
              />
            ) : (
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: Colors.brand[100],
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 28, color: Colors.brand[700], fontWeight: '700' }}>
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            {uploading && (
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
                <ActivityIndicator color="#fff" />
              </View>
            )}
            <Text style={{ fontSize: 12, color: Colors.brand[600], marginTop: 6, fontWeight: '600' }}>Fotoğrafı Değiştir</Text>
          </View>
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '700', color: Colors.slate[800] }}>{user?.name || 'Kullanıcı'}</Text>
        <Text style={{ fontSize: 14, color: Colors.slate[400], marginTop: 4 }}>{user?.email}</Text>
      </View>

      {/* Plan Bilgisi */}
      <View
        style={{
          backgroundColor: Colors.white,
          borderRadius: 20,
          padding: 20,
          marginBottom: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.04,
          shadowRadius: 6,
          elevation: 1,
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[500], marginBottom: 14, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Plan Bilgisi
        </Text>

        <InfoRow label="Plan" value={planInfo.plan_name || planInfo.plan_type} />
        <InfoRow label="Kullanılan Analiz" value={`${planInfo.used_quota} / ${planInfo.total_quota}`} />
        <InfoRow label="Kalan" value={`${Math.max(planInfo.total_quota - planInfo.used_quota, 0)}`} />
        {planInfo.billing_date && (
          <InfoRow label="Dönem Başlangıcı" value={new Date(planInfo.billing_date).toLocaleDateString('tr-TR')} />
        )}

        <TouchableOpacity
          onPress={() => router.push('/upgrade')}
          activeOpacity={0.85}
          style={{
            marginTop: 16,
            backgroundColor: Colors.brand[600],
            borderRadius: 14,
            paddingVertical: 14,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '700', color: Colors.white }}>Planı Yükselt</Text>
        </TouchableOpacity>
      </View>

      {/* Uygulama Bilgileri */}
      <View
        style={{
          backgroundColor: Colors.white,
          borderRadius: 20,
          padding: 20,
          marginBottom: 30,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.04,
          shadowRadius: 6,
          elevation: 1,
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.slate[500], marginBottom: 14, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Uygulama
        </Text>

        <InfoRow label="Uygulama" value="Candent AI" />
        <InfoRow label="Versiyon" value="1.0.0" />
      </View>

      {/* Çıkış Butonu */}
      <TouchableOpacity
        onPress={handleLogout}
        activeOpacity={0.85}
        style={{
          backgroundColor: '#FEF2F2',
          borderRadius: 16,
          paddingVertical: 18,
          alignItems: 'center',
          borderWidth: 1,
          borderColor: '#FECACA',
        }}
      >
        <Text style={{ color: Colors.risk.high, fontWeight: '700', fontSize: 16 }}>Çıkış Yap</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: Colors.slate[100],
      }}
    >
      <Text style={{ fontSize: 14, color: Colors.slate[500] }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.slate[800] }}>{value}</Text>
    </View>
  );
}
