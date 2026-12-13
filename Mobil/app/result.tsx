import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  ActivityIndicator,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Colors } from '../constants/Colors';
import api from '../services/api';

interface Finding {
  tooth: string;
  condition: string;
  confidence: number;
  severity: 'high' | 'medium' | 'low';
  fdi_number: number | null;
}

interface AnalysisDetail {
  analysis_id: number;
  patient_name: string;
  patient_tc_no?: string;
  analyzed_at: string | null;
  annotated_image_url: string | null;
  raw_image_url: string | null;
  findings: Finding[];
  detected_diseases: string;
  doctor_notes: string;
}

export default function ResultScreen() {
  const params = useLocalSearchParams<{
    analysis_id?: string;
    patient_id?: string;
  }>();
  const router = useRouter();

  const [data, setData] = useState<AnalysisDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDetail();
  }, []);

  const fetchDetail = async () => {
    try {
      const queryParams: Record<string, string> = {};
      if (params.analysis_id) queryParams.analysis_id = params.analysis_id;
      else if (params.patient_id) queryParams.patient_id = params.patient_id;

      const res = await api.get('/api/analysis-detail', { params: queryParams });
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Sonuç yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  // Platform-aware image URL — Backend 127.0.0.1 döndürür, fiziksel cihazda gerçek IP'ye çevir
  const fixUrl = (url: string | null): string | null => {
    if (!url) return null;
    return url
      .replace('http://127.0.0.1:8000', api.defaults.baseURL || 'http://172.20.10.3:8000')
      .replace('http://localhost:8000', api.defaults.baseURL || 'http://172.20.10.3:8000');
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.brand[600]} />
        <Text style={{ color: Colors.slate[500], marginTop: 12 }}>Sonuçlar yükleniyor...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>⚠️</Text>
        <Text style={{ fontSize: 16, color: Colors.slate[600], fontWeight: '600', textAlign: 'center', paddingHorizontal: 20 }}>
          {error || 'Veri bulunamadı'}
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>← Geri Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const severityConfig = {
    high: { bg: '#FEF2F2', border: '#FECACA', color: Colors.risk.high, label: 'Yüksek Risk', emoji: '🔴' },
    medium: { bg: Colors.brand[50], border: Colors.brand[200], color: Colors.brand[700], label: 'Orta Risk', emoji: '🟡' },
    low: { bg: '#F0FDF4', border: '#BBF7D0', color: Colors.risk.safe, label: 'Düşük Risk', emoji: '🟢' },
  };

  const handleExportPDF = async () => {
    if (!data) return;
    try {
      const date = data.analyzed_at
        ? new Date(data.analyzed_at).toLocaleDateString('tr-TR')
        : '-';

      const findingsHtml = data.findings.length === 0
        ? '<tr><td colspan="4" style="text-align:center;padding:16px;color:#22C55E;font-weight:bold;">Herhangi bir bulgu tespit edilmedi ✅</td></tr>'
        : data.findings.map((f) => {
            const sevColor = f.severity === 'high' ? '#EF4444' : f.severity === 'medium' ? '#F97316' : '#22C55E';
            const sevLabel = f.severity === 'high' ? 'Yüksek' : f.severity === 'medium' ? 'Orta' : 'Düşük';
            return `<tr>
              <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${f.tooth}</td>
              <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${f.condition}</td>
              <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:center;">%${f.confidence}</td>
              <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:${sevColor};font-weight:bold;">${sevLabel}</td>
            </tr>`;
          }).join('');

      const notesHtml = data.doctor_notes
        ? `<div style="margin-top:20px;padding:16px;background:#F0FDFA;border-left:4px solid #0D9488;border-radius:8px;">
            <h3 style="margin:0 0 8px;color:#115E59;">Hekim Notları</h3>
            <p style="margin:0;color:#475569;line-height:1.6;">${data.doctor_notes}</p>
          </div>`
        : '';

      const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><style>
        body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #1E293B; padding: 32px; }
        .header { text-align: center; margin-bottom: 24px; border-bottom: 3px solid #0D9488; padding-bottom: 16px; }
        .header h1 { color: #0D9488; font-size: 22px; margin: 0; }
        .header p { color: #64748B; font-size: 12px; margin: 4px 0 0; }
        .info { display: flex; justify-content: space-between; margin-bottom: 20px; }
        .info div { font-size: 14px; }
        .label { color: #64748B; font-size: 12px; }
        .value { color: #1E293B; font-weight: bold; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th { background: #0D9488; color: white; padding: 10px 12px; text-align: left; font-size: 13px; }
        td { font-size: 13px; }
        .footer { text-align: center; color: #94A3B8; font-size: 11px; margin-top: 30px; border-top: 1px solid #E2E8F0; padding-top: 12px; }
      </style></head>
      <body>
        <div class="header">
          <h1>🦷 Candent AI — Analiz Raporu</h1>
          <p>Yapay Zeka Destekli Dental Röntgen Analizi</p>
        </div>
        <table style="margin-bottom:20px;"><tr>
          <td style="padding:4px 0;"><span class="label">Hasta: </span><span class="value">${data.patient_name}</span></td>
          <td style="padding:4px 0;text-align:right;"><span class="label">Tarih: </span><span class="value">${date}</span></td>
        </tr>
        ${data.patient_tc_no ? `<tr><td style="padding:4px 0;"><span class="label">TC No: </span><span class="value">${data.patient_tc_no}</span></td><td></td></tr>` : ''}
        <tr>
          <td style="padding:4px 0;"><span class="label">Toplam Bulgu: </span><span class="value">${data.findings.length}</span></td>
          <td style="padding:4px 0;text-align:right;"><span class="label">Yüksek Risk: </span><span class="value" style="color:#EF4444;">${data.findings.filter(f => f.severity === 'high').length}</span></td>
        </tr></table>

        <table>
          <thead><tr><th>Diş</th><th>Bulgu</th><th>Güven</th><th>Risk</th></tr></thead>
          <tbody>${findingsHtml}</tbody>
        </table>
        ${notesHtml}
        <div class="footer">Bu rapor Candent AI yapay zeka sistemi tarafından oluşturulmuştur. Kesin tanı için diş hekiminize danışınız.</div>
      </body></html>`;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Raporu Paylaş' });
    } catch {
      Alert.alert('Hata', 'PDF oluşturulurken bir hata oluştu.');
    }
  };

  const imageUrl = fixUrl(data.annotated_image_url) || fixUrl(data.raw_image_url);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.slate[50] }}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
        {/* Röntgen Görüntüsü */}
        {imageUrl && (
          <Image
            source={{ uri: imageUrl }}
            style={styles.xrayImage}
            resizeMode="contain"
          />
        )}

        {/* Hasta ve Tarih Bilgisi */}
        <View style={{ padding: 20 }}>
          <View style={styles.infoCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '800', color: Colors.slate[800] }}>
                  {data.patient_name}
                </Text>
                {data.patient_tc_no && (
                  <Text style={{ fontSize: 13, color: Colors.slate[400], marginTop: 3 }}>
                    TC: {data.patient_tc_no}
                  </Text>
                )}
              </View>
              {data.analyzed_at && (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 12, color: Colors.slate[400] }}>
                    {new Date(data.analyzed_at).toLocaleDateString('tr-TR')}
                  </Text>
                  <Text style={{ fontSize: 11, color: Colors.slate[400] }}>
                    {new Date(data.analyzed_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              )}
            </View>

            {/* Özet */}
            <View style={{ flexDirection: 'row', marginTop: 16, gap: 12 }}>
              <View style={[styles.summaryBadge, { backgroundColor: Colors.brand[50] }]}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.brand[700] }}>
                  {data.findings.length}
                </Text>
                <Text style={{ fontSize: 11, color: Colors.brand[600], marginTop: 2 }}>Bulgu</Text>
              </View>
              <View style={[styles.summaryBadge, { backgroundColor: '#FEF2F2' }]}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.risk.high }}>
                  {data.findings.filter((f) => f.severity === 'high').length}
                </Text>
                <Text style={{ fontSize: 11, color: Colors.risk.high, marginTop: 2 }}>Yüksek</Text>
              </View>
              <View style={[styles.summaryBadge, { backgroundColor: '#F0FDF4' }]}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.risk.safe }}>
                  {data.findings.filter((f) => f.severity === 'low').length}
                </Text>
                <Text style={{ fontSize: 11, color: Colors.risk.safe, marginTop: 2 }}>Düşük</Text>
              </View>
            </View>
          </View>

          {/* Bulgular */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: Colors.slate[800], marginTop: 24, marginBottom: 14 }}>
            Bulgular
          </Text>

          {data.findings.length === 0 ? (
            <View style={[styles.infoCard, { alignItems: 'center', paddingVertical: 32 }]}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>✅</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: Colors.risk.safe }}>
                Herhangi bir bulgu tespit edilmedi
              </Text>
            </View>
          ) : (
            data.findings.map((finding, idx) => {
              const sev = severityConfig[finding.severity] || severityConfig.low;
              return (
                <View
                  key={idx}
                  style={[
                    styles.findingCard,
                    { backgroundColor: sev.bg, borderColor: sev.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontSize: 18, marginRight: 10 }}>{sev.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: Colors.slate[800] }}>
                        {finding.tooth}
                      </Text>
                      <Text style={{ fontSize: 14, color: Colors.slate[600], marginTop: 2 }}>
                        {finding.condition}
                      </Text>
                    </View>
                    {/* Güven skoru */}
                    {finding.confidence > 0 && (
                      <View
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.7)',
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 8,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: sev.color }}>
                          %{finding.confidence}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: 'rgba(255,255,255,0.5)',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: sev.color }}>
                        {sev.label}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}

          {/* Hekim Notları */}
          {data.doctor_notes ? (
            <View style={{ marginTop: 24 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: Colors.slate[800], marginBottom: 14 }}>
                Hekim Notları
              </Text>
              <View style={[styles.infoCard, { borderLeftWidth: 4, borderLeftColor: Colors.brand[600] }]}>
                <Text style={{ fontSize: 14, color: Colors.slate[600], lineHeight: 22 }}>
                  {data.doctor_notes}
                </Text>
              </View>
            </View>
          ) : null}

          {/* PDF Rapor */}
          <TouchableOpacity
            onPress={handleExportPDF}
            style={styles.pdfButton}
            activeOpacity={0.85}
          >
            <Text style={styles.pdfButtonText}>📄 PDF Rapor Paylaş</Text>
          </TouchableOpacity>

          {/* Alt Geri Butonu */}
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.bottomBackButton}
            activeOpacity={0.85}
          >
            <Text style={styles.bottomBackButtonText}>← Geri Dön</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.slate[50],
  },
  xrayImage: {
    width: '100%',
    height: 280,
    backgroundColor: Colors.slate[900],
  },
  infoCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  summaryBadge: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  findingCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  backButton: {
    marginTop: 20,
    backgroundColor: Colors.brand[700],
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
  },
  backButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
  bottomBackButton: {
    backgroundColor: Colors.slate[700],
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  bottomBackButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
  pdfButton: {
    backgroundColor: Colors.brand[600],
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  pdfButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
});
