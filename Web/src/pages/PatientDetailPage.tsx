import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Calendar,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Loader2,
  FileText,
  Activity,
  BarChart3,
  PieChart as PieChartIcon
} from 'lucide-react';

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

export default function PatientDetailPage() {
  const { patient_id } = useParams<{ patient_id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<PatientAnalysisData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<number | null>(null);
  const [expandedAnalysis, setExpandedAnalysis] = useState<number | null>(null);

  useEffect(() => {
    fetchPatientDetails();
  }, [patient_id]);

  const fetchPatientDetails = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const token = localStorage.getItem('authToken');

      const response = await axios.get(
        `${API}/api/patients/${patient_id}/analyses`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      setData(response.data);
      if (response.data.analyses && response.data.analyses.length > 0) {
        setSelectedAnalysis(response.data.analyses[response.data.analyses.length - 1].analysis_id);
      }
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.detail || 'Hasta detayları yüklenmedi'
        : 'Bir hata oluştu';
      setError(message);
      console.error('❌ Hata:', err);
    } finally {
      setIsLoading(false);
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
        return 'text-red-600 bg-red-50';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-blue-600 bg-blue-50';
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
        return <TrendingDown className="w-5 h-5 text-green-600" />;
      case 'declining':
        return <TrendingUp className="w-5 h-5 text-red-600" />;
      default:
        return <Activity className="w-5 h-5 text-gray-600" />;
    }
  };

  const getTrendText = () => {
    if (!data) return '';
    switch (data.statistics.trend) {
      case 'improving':
        return 'İyileşme Eğilimi';
      case 'declining':
        return 'Kötüleşme Eğilimi';
      default:
        return 'Sabit';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin mx-auto text-blue-600 mb-4" />
          <p className="text-gray-600">Hasta detayları yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-6"
        >
          <ArrowLeft className="w-5 h-5" />
          Geri Dön
        </button>
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md mx-auto">
          <AlertCircle className="w-8 h-8 text-red-600 mb-2" />
          <h3 className="text-lg font-semibold text-red-900 mb-2">Hata</h3>
          <p className="text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-6"
        >
          <ArrowLeft className="w-5 h-5" />
          Geri Dön
        </button>
        <div className="text-center text-gray-600">Veri bulunamadı</div>
      </div>
    );
  }

  const selectedAnalysisData = data.analyses.find(a => a.analysis_id === selectedAnalysis);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4"
          >
            <ArrowLeft className="w-5 h-5" />
            Hastaları Görüntüle
          </button>

          {/* Hasta Bilgileri */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{data.patient_name}</h1>
              <p className="text-gray-600 mt-1">TC No: {data.patient_tc_no || '-'}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600 text-xs uppercase tracking-wide">Doğum Tarihi</p>
                <p className="text-gray-900 font-semibold">{formatDate(data.date_of_birth) || '-'}</p>
              </div>
              <div>
                <p className="text-gray-600 text-xs uppercase tracking-wide">Cinsiyet</p>
                <p className="text-gray-900 font-semibold">{data.gender || '-'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* İstatistikler Kart */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {/* Toplam Analizler */}
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Toplam Analizler</p>
            <p className="text-3xl font-bold text-gray-900">
              {data.statistics.total_analyses}
            </p>
          </div>

          {/* Toplam Bulgular */}
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Toplam Bulgular</p>
            <p className="text-3xl font-bold text-gray-900">
              {data.statistics.total_findings}
            </p>
          </div>

          {/* Ortalama Bulgu */}
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Ort. Bulgu/Analiz</p>
            <p className="text-3xl font-bold text-gray-900">
              {data.statistics.average_findings_per_analysis}
            </p>
          </div>

          {/* Trend */}
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <p className="text-gray-600 text-sm mb-1 flex items-center gap-2">
              Eğilim
              {getTrendIcon()}
            </p>
            <p className="text-lg font-bold text-gray-900">{getTrendText()}</p>
          </div>
        </div>

        {/* Ağırlıklı Bulgu Skoru ve Hastalık Dağılımı */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Ağırlıklı Skoru */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Ağırlıklı Risk Skoru
            </h3>
            <div className="flex items-end gap-4">
              <div>
                <p className="text-4xl font-bold text-red-600">
                  {data.statistics.weighted_severity_score}
                </p>
                <p className="text-xs text-gray-600 mt-2">
                  Yüksek risk = 3 puan, Orta risk = 1 puan
                </p>
              </div>
            </div>
          </div>

          {/* Hastalık Dağılımı */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
              <PieChartIcon className="w-5 h-5 text-blue-600" />
              Hastalık Dağılımı
            </h3>
            <div className="space-y-2">
              {Object.entries(data.statistics.disease_distribution).map(
                ([disease, count]) => (
                  <div key={disease} className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">{disease}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{
                            width: `${
                              (count / data.statistics.total_findings) * 100
                            }%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-gray-900">
                        {count}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Analizler Listesi */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-blue-600" />
          Analiz Geçmişi ({data.analyses.length})
        </h2>

        {data.analyses.length === 0 ? (
          <div className="bg-white rounded-lg p-8 text-center border border-gray-200">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Bu hasta için henüz analiz yapılmamış.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.analyses.map((analysis) => (
              <div key={analysis.analysis_id} className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition">
                {/* Başlık - Tıklanabilir */}
                <button
                  onClick={() =>
                    setExpandedAnalysis(
                      expandedAnalysis === analysis.analysis_id
                        ? null
                        : analysis.analysis_id
                    )
                  }
                  className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition"
                >
                  <div className="text-left flex-1">
                    <p className="font-semibold text-gray-900">
                      📅 {formatDate(analysis.analyzed_at)}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      {analysis.findings_count} bulgu · İşlem süresi: {analysis.processing_time_ms}ms
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                      {analysis.findings_count} BULGU
                    </p>
                  </div>
                </button>

                {/* Genişletilmiş Bölüm */}
                {expandedAnalysis === analysis.analysis_id && (
                  <div className="border-t border-gray-200 p-4 bg-gray-50">
                    {/* Hastalıklar */}
                    <div className="mb-4">
                      <h4 className="font-semibold text-gray-900 mb-2">Tespit Edilen Hastalıklar</h4>
                      <p className="text-sm text-gray-700 bg-white rounded p-2">
                        {analysis.diseases}
                      </p>
                    </div>

                    {/* Diş Numaraları */}
                    <div className="mb-4">
                      <h4 className="font-semibold text-gray-900 mb-2">Analize Dâhil Edilen Dişler (FDI)</h4>
                      <p className="text-sm text-gray-700 bg-white rounded p-2">
                        {analysis.fdi_numbers || '-'}
                      </p>
                    </div>

                    {/* Bulgular Tablosu */}
                    {analysis.findings.length > 0 && (
                      <div className="mb-4">
                        <h4 className="font-semibold text-gray-900 mb-2">Bulgular</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {analysis.findings.map((finding, idx) => (
                            <div
                              key={idx}
                              className={`rounded p-3 text-sm ${getSeverityColor(
                                finding.severity
                              )}`}
                            >
                              <p className="font-semibold">{finding.tooth}</p>
                              <p className="text-xs mt-1">{finding.condition}</p>
                              <p className="text-xs mt-1">
                                Güven: {(finding.confidence * 100).toFixed(1)}%
                              </p>
                              <p className="text-xs font-semibold mt-2">
                                {getSeverityLabel(finding.severity)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Doktor Notları */}
                    {analysis.doctor_notes && (
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-2">Doktor Notları</h4>
                        <p className="text-sm text-gray-700 bg-white rounded p-2 italic">
                          {analysis.doctor_notes}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
