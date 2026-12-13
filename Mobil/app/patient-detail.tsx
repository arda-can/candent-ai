import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Dimensions,
} from 'react-native';
import { useFocusEffect, useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, TrendingUp, TrendingDown, Activity, AlertCircle } from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

interface Finding {
  tooth: string;
  fdi_number: number;
  condition: string;
  confidence: number;
  severity: 'high' | 'medium' | 'low';
}

interface Analysis {
  analysis_id: number;
  xray_id: number;
  analyzed_at: string;
  uploaded_at: string;
  findings: Finding[];
  findings_count: number;
  diseases: string;
  fdi_numbers: string;
  processing_time_ms: number;
  doctor_notes: string;
}

interface PatientAnalysisData {
  patient_id: number;
  patient_name: string;
  patient_tc_no: string;
  date_of_birth: string;
  gender: string;
  analyses: Analysis[];
  statistics: {
    total_analyses: number;
    total_findings: number;
    average_findings_per_analysis: number;
    weighted_severity_score: number;
    disease_distribution: Record<string, number>;
    trend: 'improving' | 'declining' | 'stable';
    last_analysis_date: string;
    first_analysis_date: string;
  };
}

export default function PatientDetailScreen() {
  const router = useRouter();
  const { patient_id } = useLocalSearchParams();
  const { user } = useAuth();
  const [data, setData] = useState<PatientAnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedAnalysis, setExpandedAnalysis] = useState<number | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      if (patient_id) {
        fetchPatientDetails();
      }
    }, [patient_id, user?.id])
  );

  const fetchPatientDetails = async () => {
    if (!user?.id || !patient_id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/api/patients/${patient_id}/analyses`);
      setData(res.data);
    } catch (err: any) {
      const message =
        err?.response?.data?.detail ||
        'Hasta detayları yüklenmedi';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}.${month}.${year}`;
    } catch {
      return dateString;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return '#dc2626';
      case 'medium':
        return '#f59e0b';
      default:
        return '#3b82f6';
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'YÜKSEK RİSK';
      case 'medium':
        return 'ORTA RİSK';
      default:
        return 'DÜŞÜK RİSK';
    }
  };

  const getTrendIcon = () => {
    if (!data) return null;
    switch (data.statistics.trend) {
      case 'improving':
        return '📈 İyileşme';
      case 'declining':
        return '📉 Kötüleşme';
      default:
        return '➡️ Sabit';
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.brand[600]} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Geri</Text>
        </TouchableOpacity>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>❌ Hata</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.container}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Geri</Text>
        </TouchableOpacity>
        <Text style={styles.errorText}>Veri bulunamadı</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 20 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header + Geri Butonu */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Geri</Text>
        </TouchableOpacity>

        <View style={styles.patientInfo}>
          <Text style={styles.patientName}>{data.patient_name}</Text>
          <Text style={styles.patientMeta}>TC: {data.patient_tc_no || '-'}</Text>
          <Text style={styles.patientMeta}>
            Doğum: {formatDate(data.date_of_birth) || '-'} · {data.gender || '-'}
          </Text>
        </View>
      </View>

      {/* İstatistik Kartları */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Analizler</Text>
          <Text style={styles.statValue}>{data.statistics.total_analyses}</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Bulgular</Text>
          <Text style={styles.statValue}>{data.statistics.total_findings}</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Ort. Bulgu</Text>
          <Text style={styles.statValue}>
            {data.statistics.average_findings_per_analysis}
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Eğilim</Text>
          <Text style={styles.statValue}>{getTrendIcon()}</Text>
        </View>
      </View>

      {/* Risk Skoru + Hastalık Dağılımı */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚠️ Ağırlıklı Risk Skoru</Text>
        <View style={styles.riskCard}>
          <Text style={styles.riskScore}>{data.statistics.weighted_severity_score}</Text>
          <Text style={styles.riskNote}>Yüksek risk = 3, Orta risk = 1</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🗂️ Hastalık Dağılımı</Text>
        {Object.entries(data.statistics.disease_distribution).map(([disease, count]) => {
          const percentage = (count / data.statistics.total_findings) * 100;
          return (
            <View key={disease} style={styles.diseaseRow}>
              <Text style={styles.diseaseName}>{disease}</Text>
              <View style={styles.diseaseBar}>
                <View
                  style={[
                    styles.diseaseBarFill,
                    { width: `${percentage}%` },
                  ]}
                />
              </View>
              <Text style={styles.diseaseCount}>{count}</Text>
            </View>
          );
        })}
      </View>

      {/* Analizler Listesi */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📋 Analiz Geçmişi</Text>
        {data.analyses.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              Bu hasta için henüz analiz yapılmamış.
            </Text>
          </View>
        ) : (
          <View>
            {data.analyses.map((analysis) => (
              <TouchableOpacity
                key={analysis.analysis_id}
                style={styles.analysisCard}
                onPress={() =>
                  setExpandedAnalysis(
                    expandedAnalysis === analysis.analysis_id
                      ? null
                      : analysis.analysis_id
                  )
                }
              >
                <View style={styles.analysisHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.analysisDate}>
                      📅 {formatDate(analysis.analyzed_at)}
                    </Text>
                    <Text style={styles.analysisSubtitle}>
                      {analysis.findings_count} bulgu · {analysis.processing_time_ms}ms
                    </Text>
                  </View>
                  <View style={styles.findingsBadge}>
                    <Text style={styles.findingsBadgeText}>
                      {analysis.findings_count}
                    </Text>
                  </View>
                </View>

                {/* Genişletilmiş Bölüm */}
                {expandedAnalysis === analysis.analysis_id && (
                  <View style={styles.analysisDetails}>
                    {/* Hastalıklar */}
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Hastalıklar</Text>
                      <Text style={styles.detailValue}>{analysis.diseases}</Text>
                    </View>

                    {/* Dişler */}
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Dişler (FDI)</Text>
                      <Text style={styles.detailValue}>{analysis.fdi_numbers || '-'}</Text>
                    </View>

                    {/* Bulgular */}
                    {analysis.findings.length > 0 && (
                      <View style={styles.detailSection}>
                        <Text style={styles.detailLabel}>Bulgular</Text>
                        {analysis.findings.map((finding, idx) => (
                          <View
                            key={idx}
                            style={[
                              styles.findingItem,
                              {
                                borderLeftColor: getSeverityColor(finding.severity),
                              },
                            ]}
                          >
                            <Text style={styles.findingTooth}>{finding.tooth}</Text>
                            <Text style={styles.findingCondition}>
                              {finding.condition}
                            </Text>
                            <Text style={styles.findingConfidence}>
                              Güven: {(finding.confidence * 100).toFixed(1)}%
                            </Text>
                            <Text style={styles.findingSeverity}>
                              {getSeverityLabel(finding.severity)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Doktor Notları */}
                    {analysis.doctor_notes && (
                      <View style={styles.detailSection}>
                        <Text style={styles.detailLabel}>Doktor Notları</Text>
                        <Text style={styles.detailNote}>{analysis.doctor_notes}</Text>
                      </View>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.slate[50],
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  backButtonText: {
    color: Colors.brand[600],
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    marginBottom: 20,
  },
  patientInfo: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate[200],
  },
  patientName: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.slate[900],
  },
  patientMeta: {
    fontSize: 12,
    color: Colors.slate[600],
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate[200],
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: Colors.slate[600],
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.slate[900],
    marginTop: 6,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.slate[900],
    marginBottom: 12,
  },
  riskCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate[200],
    alignItems: 'center',
  },
  riskScore: {
    fontSize: 36,
    fontWeight: '700',
    color: '#dc2626',
  },
  riskNote: {
    fontSize: 12,
    color: Colors.slate[600],
    marginTop: 8,
  },
  diseaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  diseaseName: {
    fontSize: 12,
    color: Colors.slate[700],
    width: 90,
    fontWeight: '500',
  },
  diseaseBar: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.slate[200],
    borderRadius: 3,
    overflow: 'hidden',
  },
  diseaseBarFill: {
    height: '100%',
    backgroundColor: Colors.brand[600],
  },
  diseaseCount: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.slate[900],
    width: 30,
    textAlign: 'right',
  },
  emptyState: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate[200],
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: Colors.slate[600],
    textAlign: 'center',
  },
  analysisCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate[200],
    marginBottom: 10,
    overflow: 'hidden',
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  analysisDate: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.slate[900],
  },
  analysisSubtitle: {
    fontSize: 12,
    color: Colors.slate[600],
    marginTop: 4,
  },
  findingsBadge: {
    backgroundColor: Colors.brand[100],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  findingsBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.brand[700],
  },
  analysisDetails: {
    borderTopWidth: 1,
    borderTopColor: Colors.slate[200],
    backgroundColor: Colors.slate[50],
    padding: 12,
  },
  detailSection: {
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.slate[900],
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  detailValue: {
    fontSize: 13,
    color: Colors.slate[700],
    backgroundColor: '#fff',
    padding: 8,
    borderRadius: 6,
  },
  detailNote: {
    fontSize: 13,
    color: Colors.slate[700],
    backgroundColor: '#fff',
    padding: 8,
    borderRadius: 6,
    fontStyle: 'italic',
  },
  findingItem: {
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 6,
    borderLeftWidth: 4,
    marginBottom: 8,
  },
  findingTooth: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.slate[900],
  },
  findingCondition: {
    fontSize: 12,
    color: Colors.slate[700],
    marginTop: 4,
  },
  findingConfidence: {
    fontSize: 11,
    color: Colors.slate[600],
    marginTop: 2,
  },
  findingSeverity: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate[700],
    marginTop: 4,
  },
  errorCard: {
    backgroundColor: '#fee2e2',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#991b1b',
  },
  errorText: {
    fontSize: 14,
    color: '#991b1b',
    marginTop: 6,
  },
});
