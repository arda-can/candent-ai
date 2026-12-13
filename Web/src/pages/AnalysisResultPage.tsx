import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { registerTurkishFont } from '../utils/pdfFontLoader';
import axios from 'axios';
import { 
  Download, 
  Save, 
  PlusCircle, 
  ZoomIn, 
  Maximize2,
  AlertTriangle,
  CheckCircle,
  Info,
  ChevronDown,
  ChevronUp,
  FileText,
  X,
  Loader2,
  Check,
  BarChart3
} from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useAuth } from '../context/AuthContext';

// Hastalık renklerinin hex karşılıkları
const CONDITION_COLORS: { [key: string]: string } = {
  'Çürük': '#F97316',
  'Derin Çürük': '#EF4444',
  'Gömülü Diş': '#1E3A8A',
  'Gömülü': '#1E3A8A',
  'Lezyon': '#EAB308',
  'Caries': '#F97316',
  'Deep Caries': '#EF4444',
  'Impacted': '#1E3A8A',
  'Impacted Tooth': '#1E3A8A',
  'Lesion': '#EAB308',
};

interface AnalysisResult {
  tooth: string;
  condition: string;
  confidence: number;
  severity: 'high' | 'medium' | 'low';
  fdi_number?: number;
}

// YOLO etiketlerini Türkçeye çevir ve risk seviyesini belirle
interface RiskLevel {
  tr: string;
  severity: 'high' | 'medium' | 'low';
  color: string;
  bgColor: string;
}

const getConditionInTurkish = (condition: string): RiskLevel => {
  const riskMapping: { [key: string]: RiskLevel } = {
    // Yüksek Risk (Kırmızı) — Derin Çürük & Lezyon
    'derin çürük':    { tr: 'Derin Çürük', severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' },
    'deep caries':    { tr: 'Derin Çürük', severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' },
    'lezyon':         { tr: 'Lezyon',      severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' },
    'lesion':         { tr: 'Lezyon',      severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' },
    // Orta Risk (Turuncu) — Çürük & Gömülü Diş
    'çürük':          { tr: 'Çürük',       severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
    'caries':         { tr: 'Çürük',       severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
    'gömülü diş':    { tr: 'Gömülü Diş',  severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
    'gömülü':        { tr: 'Gömülü Diş',  severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
    'impacted':       { tr: 'Gömülü Diş',  severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
    'impacted tooth': { tr: 'Gömülü Diş',  severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' },
  };
  
  const cleanCondition = condition.toLowerCase().trim();
  if (riskMapping[cleanCondition]) {
    return riskMapping[cleanCondition];
  }
  
  // Kısmi eşleşme fallback
  if (cleanCondition.includes('derin') || cleanCondition.includes('deep')) {
    return { tr: condition, severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' };
  }
  if (cleanCondition.includes('lezyon') || cleanCondition.includes('lesion')) {
    return { tr: condition, severity: 'high', color: 'text-red-700', bgColor: 'bg-red-100' };
  }
  if (cleanCondition.includes('çürük') || cleanCondition.includes('caries')) {
    return { tr: condition, severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' };
  }
  if (cleanCondition.includes('gömülü') || cleanCondition.includes('impacted')) {
    return { tr: condition, severity: 'medium', color: 'text-orange-700', bgColor: 'bg-orange-100' };
  }
  
  // Düşük Risk (Teal/Yeşil) — Bilinmeyen durumlar
  return { tr: condition, severity: 'low', color: 'text-teal-700', bgColor: 'bg-teal-100' };
};

export default function AnalysisResultPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userId } = useAuth();
  const [expandedItem, setExpandedItem] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);

  // Dinamik veri state'leri
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [annotatedImage, setAnnotatedImage] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientTcNo, setPatientTcNo] = useState('');
  const [patientBirthDate, setPatientBirthDate] = useState('');
  const [patientGender, setPatientGender] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [analysisId, setAnalysisId] = useState<number | null>(null);
  const [noData, setNoData] = useState(false);

  // Grafik verileri: detections'dan dinamik olarak türet
  const chartData = useMemo(() => {
    if (!results || results.length === 0) return [];
    const counts: { [key: string]: number } = {};
    results.forEach((r) => {
      const info = getConditionInTurkish(r.condition);
      const label = info.tr;
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      color: CONDITION_COLORS[name] || '#64748B',
    }));
  }, [results]);

  // Toplam bulgu & ortalama güven
  const totalFindings = results.length;
  const avgConfidence = results.length > 0
    ? Math.round(results.reduce((sum, r) => sum + r.confidence, 0) / results.length)
    : 0;

  // Sayfa yüklendiğinde verileri al
  useEffect(() => {
    const state = location.state as any;

    if (state?.results && state.results.length > 0) {
      // NewAnalysisPage'den geldi — state'ten yükle
      setPreview(state.preview || null);
      setAnnotatedImage(state.annotatedImage || null);
      setPatientName(state.patientName || '');
      setPatientTcNo(state.patientTcNo || '');
      setPatientBirthDate(state.patientBirthDate || '');
      setPatientGender(state.patientGender || '');
      setImagePath(state.imagePath || '');
      setResults(state.results || []);
      setAnalysisId(state.analysisId || null);
      setDoctorNotes('');
    } else if (state?.patientId || state?.analysisId) {
      // Dashboard'dan geldi — backend'den çek
      fetchAnalysisDetail(state.patientId, state.analysisId);
    } else if (state?.annotatedImage) {
      // Analiz sonucu geldi ama results boş olabilir
      setPreview(state.preview || null);
      setAnnotatedImage(state.annotatedImage || null);
      setPatientName(state.patientName || '');
      setPatientTcNo(state.patientTcNo || '');
      setPatientBirthDate(state.patientBirthDate || '');
      setPatientGender(state.patientGender || '');
      setImagePath(state.imagePath || '');
      setResults(state.results || []);
      setAnalysisId(state.analysisId || null);
    } else {
      setNoData(true);
    }
  }, [location.state]);

  const fetchAnalysisDetail = async (patientId?: number, analysisIdParam?: number) => {
    setIsLoadingDetail(true);
    try {
      const params: any = {};
      if (analysisIdParam) params.analysis_id = analysisIdParam;
      else if (patientId) params.patient_id = patientId;

      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const token = localStorage.getItem('authToken');
      const res = await axios.get(`${API}/api/analysis-detail`, {
        params,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = res.data;

      setPatientName(data.patient_name || '');
      setPatientTcNo(data.patient_tc_no || '');
      setPatientBirthDate(data.patient_birth_date || '');
      setPatientGender(data.patient_gender || '');
      setAnnotatedImage(data.annotated_image_url || null);
      setPreview(data.raw_image_url || null);
      setDoctorNotes(data.doctor_notes || '');
      setAnalysisId(data.analysis_id || null);
      setResults(data.findings || []);
    } catch (err) {
      console.error('Analiz detayı alınamadı:', err);
      setNoData(true);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // Loading durumu
  if (isLoadingDetail) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center animate-in fade-in">
        <Loader2 className="w-16 h-16 text-teal-500 animate-spin mb-6" />
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Analiz Yükleniyor...</h2>
        <p className="text-slate-500">Hastanın analiz verileri getiriliyor.</p>
      </div>
    );
  }

  // 🛡️ HATA ÖNLEYİCİ: Veri yoksa
  if (noData) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center animate-in fade-in">
        <AlertTriangle className="w-20 h-20 text-yellow-500 mb-6" />
        <h2 className="text-3xl font-bold text-slate-900 mb-3">Sonuç Bulunamadı</h2>
        <p className="text-slate-500 mb-8 text-lg">Görüntüleyecek bir analiz verisi yok. Lütfen önce yeni bir röntgen taratın.</p>
        <button 
          onClick={() => navigate('/dashboard/new-analysis')} 
          className="bg-teal-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-teal-700 transition-colors shadow-lg shadow-teal-600/20"
        >
          Yeni Analiz Başlat
        </button>
      </div>
    );
  }

  // Toast göster
  const showToastMessage = (message: string, isError = false) => {
    setToastMessage(message);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // PDF İndir fonksiyonu - TÜRKÇE FONT + KURUMSAL TASARIM + AUTOTABLE
  const handleDownloadPDF = async () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const date = new Date().toLocaleDateString('tr-TR');
      const margin = 20;

      // 🔤 Türkçe font yükle
      await registerTurkishFont(doc);
      doc.setFont('Roboto', 'normal');

      // ─── HEADER BAR ───
      doc.setFillColor(10, 37, 64);
      doc.rect(0, 0, pageWidth, 42, 'F');
      // Teal accent line
      doc.setFillColor(13, 148, 136);
      doc.rect(0, 42, pageWidth, 3, 'F');

      doc.setFont('Roboto', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.text('CANDENT AI', pageWidth / 2, 18, { align: 'center' });

      doc.setFont('Roboto', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(180, 210, 230);
      doc.text('Diş Radyolojisi Analiz Raporu', pageWidth / 2, 30, { align: 'center' });

      // ─── HASTA BİLGİLERİ KUTUSU ───
      const infoY = 54;
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(margin, infoY, pageWidth - margin * 2, 32, 3, 3, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, infoY, pageWidth - margin * 2, 32, 3, 3, 'S');

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.setFont('Roboto', 'normal');

      const col1 = margin + 6;
      const col2 = pageWidth / 2 + 6;

      doc.text('Hasta Adı:', col1, infoY + 10);
      doc.text('Rapor Tarihi:', col1, infoY + 22);
      doc.text('Doktor:', col2, infoY + 10);
      doc.text('Toplam Bulgu:', col2, infoY + 22);

      doc.setFont('Roboto', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(patientName || 'Belirtilmemiş', col1 + 32, infoY + 10);
      doc.text(date, col1 + 38, infoY + 22);
      doc.text('Dr. ' + (user?.name || 'Sistem'), col2 + 24, infoY + 10);
      doc.text(String(results.length), col2 + 40, infoY + 22);

      // ─── BULGULAR TABLOSU ───
      let startY = infoY + 42;

      doc.setFont('Roboto', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(10, 37, 64);
      doc.text('Tespit Edilen Bulgular', margin, startY);
      startY += 6;

      if (results.length > 0) {
        // autoTable ile temiz tablo
        const tableBody = results.map((result: AnalysisResult, index: number) => {
          const turkishInfo = getConditionInTurkish(result.condition);
          const riskLabel = turkishInfo.severity === 'high' ? 'Yüksek Risk' : turkishInfo.severity === 'medium' ? 'Orta Risk' : 'Düşük Risk';
          return [
            String(index + 1),
            result.tooth,
            turkishInfo.tr,
            riskLabel,
            '%' + result.confidence,
          ];
        });

        autoTable(doc, {
          startY: startY,
          margin: { left: margin, right: margin },
          head: [['#', 'Diş', 'Bulgu', 'Risk Seviyesi', 'Güven']],
          body: tableBody,
          theme: 'grid',
          styles: {
            font: 'Roboto',
            fontSize: 10,
            cellPadding: 5,
            textColor: [30, 41, 59],
            lineColor: [226, 232, 240],
            lineWidth: 0.3,
          },
          headStyles: {
            fillColor: [10, 37, 64],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 10,
            halign: 'center',
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 12 },
            1: { halign: 'center', cellWidth: 28 },
            2: { halign: 'left' },
            3: { halign: 'center', cellWidth: 34 },
            4: { halign: 'center', cellWidth: 22 },
          },
          bodyStyles: {
            halign: 'left',
          },
          didParseCell: (data: any) => {
            // Risk hücrelerini renklendir
            if (data.section === 'body' && data.column.index === 3) {
              const val = data.cell.raw as string;
              if (val === 'Yüksek Risk') {
                data.cell.styles.textColor = [185, 28, 28];
                data.cell.styles.fontStyle = 'bold';
              } else if (val === 'Orta Risk') {
                data.cell.styles.textColor = [194, 65, 12];
                data.cell.styles.fontStyle = 'bold';
              } else {
                data.cell.styles.textColor = [13, 148, 136];
              }
            }
            // Güven sütunu gri
            if (data.section === 'body' && data.column.index === 4) {
              data.cell.styles.textColor = [100, 116, 139];
            }
          },
        });

        startY = (doc as any).lastAutoTable.finalY + 10;
      } else {
        startY += 6;
        doc.setFillColor(240, 253, 244);
        doc.roundedRect(margin, startY, pageWidth - margin * 2, 18, 3, 3, 'F');
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(22, 163, 74);
        doc.text('Herhangi bir anomali tespit edilmedi.', pageWidth / 2, startY + 11, { align: 'center' });
        startY += 28;
      }

      // ─── HEKİM NOTLARI ───
      if (doctorNotes && doctorNotes.trim().length > 0) {
        if (startY > pageHeight - 60) {
          doc.addPage();
          startY = 20;
        }

        doc.setFont('Roboto', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(10, 37, 64);
        doc.text('Hekim Notları ve Gözlemleri', margin, startY);
        startY += 8;

        doc.setFillColor(248, 250, 252);
        const noteLines = doc.splitTextToSize(doctorNotes, pageWidth - margin * 2 - 12);
        const noteBoxHeight = Math.max(20, noteLines.length * 6 + 12);

        if (startY + noteBoxHeight > pageHeight - 30) {
          doc.addPage();
          startY = 20;
        }

        doc.roundedRect(margin, startY, pageWidth - margin * 2, noteBoxHeight, 3, 3, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, startY, pageWidth - margin * 2, noteBoxHeight, 3, 3, 'S');

        doc.setFont('Roboto', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(51, 65, 85);
        doc.text(noteLines, margin + 6, startY + 10);
      }

      // ─── FOOTER (HER SAYFADA) ───
      const pageCount = (doc as any).internal.pages.length - 1;
      const footerText = 'Bu rapor yapay zeka tarafından oluşturulmuştur. Kesin teşhis niteliği taşımaz, tıbbi karar ve müdahale için hekim kontrolü gereklidir.';
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        // Separator line
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, pageHeight - 18, pageWidth - margin, pageHeight - 18);
        // Disclaimer
        doc.setFont('Roboto', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text(footerText, pageWidth / 2, pageHeight - 12, { align: 'center' });
        // Page number
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(180, 180, 180);
        doc.text('Sayfa ' + i + '/' + pageCount, pageWidth - margin, pageHeight - 12, { align: 'right' });
      }

      // 💾 PDF'i İndir
      const fileNameStr = `CandentAI_Rapor_${patientName || 'Hasta'}_${date.replace(/\./g, '-')}.pdf`;
      doc.save(fileNameStr);

      showToastMessage('PDF başarıyla indirildi!');
    } catch (error) {
      console.error('PDF oluşturma hatası:', error);
      showToastMessage('PDF oluşturulurken hata oluştu', true);
    }
  };

  // Raporu Kaydet fonksiyonu (Backend API çağrısı)
  const handleSaveReport = async () => {
    setIsSaving(true);
    
    try {
      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const token = localStorage.getItem('authToken');
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

      // Eğer analysisId varsa sadece hekim notlarını güncelle
      if (analysisId) {
        await axios.post(`${API}/api/update-notes`, 
          { analysis_id: analysisId, doctor_notes: doctorNotes || '' },
          { headers: authHeaders }
        );
        showToastMessage('Rapor başarıyla kaydedildi!');
      } else {
        // Yeni kayıt oluştur
        const analysisPayload = {
          patient_name: patientName || 'Belirtilmemiş',
          patient_tc_no: patientTcNo || null,
          patient_birth_date: patientBirthDate || null,
          patient_gender: patientGender || null,
          image_path: imagePath || null,
          file_type: 'jpg',
          fdi_numbers: results.map((r: AnalysisResult) => r.tooth.replace(/\D/g, '')).join(',') || '',
          detected_diseases: results.map((r: AnalysisResult) => getConditionInTurkish(r.condition).tr).join(', ') || 'Temiz',
          doctor_notes: doctorNotes || null,
          results: results.map((r: AnalysisResult) => {
            const turkishInfo = getConditionInTurkish(r.condition);
            return {
              tooth: r.tooth,
              condition: turkishInfo.tr,
              confidence: r.confidence,
              severity: turkishInfo.severity,
              fdi_number: parseInt(r.tooth.replace(/\D/g, '')) || null
            };
          })
        };

        const response = await axios.post(
          `${API}/api/save-analysis`,
          analysisPayload,
          { headers: authHeaders }
        );

        if (response.data.status === 'success') {
          setAnalysisId(response.data.analysis_id ?? null);
          showToastMessage('Rapor başarıyla kaydedildi!');
        }
      }
    } catch (error: any) {
      const detail = error.response?.data?.detail || error.message || 'Bilinmeyen hata';
      console.error('Rapor kaydetme hatası:', detail, error);
      showToastMessage('Rapor kaydedilirken hata oluştu', true);
    } finally {
      setIsSaving(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'medium':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'low':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'medium':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      case 'low':
        return <Info className="w-4 h-4 text-yellow-500" />;
      default:
        return <CheckCircle className="w-4 h-4 text-green-500" />;
    }
  };

  const handleNewAnalysis = () => {
    navigate('/dashboard/new-analysis');
  };

  return (
    <div className="max-w-7xl mx-auto" ref={contentRef}>
      {/* Toast Notification */}
      {showToast && (
        <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-right fade-in">
          <div className={`px-6 py-4 rounded-xl shadow-lg flex items-center gap-3 ${
            toastMessage.includes('hata') ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
          }`}>
            {toastMessage.includes('hata') ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <Check className="w-5 h-5" />
            )}
            <span className="font-medium">{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Başlık */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-candent-primary">Analiz Sonucu</h1>
        <p className="text-slate-500 mt-1">
          {patientName || 'Hastanın'} röntgen analizi tamamlandı
        </p>
      </div>

      {/* Ana İçerik - Grid Yapısı */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sol Taraf - Röntgen Görüntüsü */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-candent-primary flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Röntgen Görüntüsü
            </h3>
            <div className="flex items-center gap-2">
              <button className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors">
                <ZoomIn className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setIsFullscreen(true)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
              >
                <Maximize2 className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="relative bg-slate-900 aspect-[4/3] flex items-center justify-center">
            {annotatedImage ? (
              <img 
                src={annotatedImage} 
                alt="YOLO Analiz Röntgen" 
                className="max-w-full max-h-full object-contain"
              />
            ) : preview ? (
              <img 
                src={preview} 
                alt="Röntgen" 
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <div className="text-slate-500">Görüntü yok</div>
            )}
            {/* Mavi çerçeve efekti */}
            <div className="absolute inset-4 border-2 border-candent-accent/30 rounded-lg pointer-events-none"></div>
          </div>
        </div>

        {/* Sağ Taraf - Bulgular (Numaralandırılmış Panellerle) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-semibold text-candent-primary flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-candent-accent" />
              Bulgular (AI Tespitleri)
            </h3>
          </div>
          
          <div className="p-4 flex-1 overflow-y-auto">
            {results.length > 0 ? (
              <div className="space-y-3">
                {results.map((result: AnalysisResult, index: number) => {
                  const turkishInfo = getConditionInTurkish(result.condition);
                  const riskLabel = turkishInfo.severity === 'high' ? 'Yüksek Risk' : 
                                   turkishInfo.severity === 'medium' ? 'Orta Risk' : 'Düşük Risk';
                  
                  return (
                    <div 
                      key={index}
                      className={`border rounded-lg overflow-hidden transition-all shadow-sm hover:shadow-md ${
                        turkishInfo.severity === 'high' ? 'border-red-200' :
                        turkishInfo.severity === 'medium' ? 'border-orange-200' : 'border-yellow-200'
                      } ${
                        expandedItem === index ? `ring-2 ${turkishInfo.bgColor}` : 'bg-white'
                      }`}
                    >
                      <button
                        onClick={() => setExpandedItem(expandedItem === index ? null : index)}
                        className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-4 flex-1">
                          {/* Numara */}
                          <span className="flex-shrink-0 w-7 h-7 bg-slate-200 rounded-full flex items-center justify-center font-bold text-sm text-slate-700">
                            {index + 1}
                          </span>
                          
                          {/* Diş numarası ve teşhis */}
                          <div className="text-left">
                            <span className="text-sm font-bold text-slate-900">
                              Diş {result.tooth.replace(/\D/g, '')} - {turkishInfo.tr}
                            </span>
                          </div>
                        </div>
                        
                        {/* Risk Badge */}
                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${turkishInfo.color} ${turkishInfo.bgColor}`}>
                            {riskLabel}
                          </span>
                          {expandedItem === index ? (
                            <ChevronUp className="w-5 h-5 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                      </button>
                      
                      {/* Genişletilmiş İçerik */}
                      {expandedItem === index && (
                        <div className="px-4 pb-4 border-t border-slate-200 pt-4 space-y-4 bg-slate-50">
                          {/* Patoloji */}
                          <div>
                            <span className="text-xs font-bold text-slate-600 block mb-1">PATOLOJI</span>
                            <span className="text-sm font-semibold text-slate-900">{turkishInfo.tr}</span>
                          </div>
                          
                          {/* Açıklama */}
                          <div>
                            <span className="text-xs font-bold text-slate-600 block mb-1">AÇIKLAMA</span>
                            <p className="text-sm text-slate-700">
                              {turkishInfo.tr}{turkishInfo.severity === 'high' ? ' - Hemen müdahale gerekmektedir' : ''}{turkishInfo.severity === 'medium' ? ' - Kısa vadede kontrol önerilir' : ''}{turkishInfo.severity === 'low' ? ' - Takip ve izlenebilir' : ''}
                            </p>
                          </div>
                          
                          {/* Güven Oranı */}
                          <div>
                            <span className="text-xs font-bold text-slate-600 block mb-2">Güven Oranı</span>
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full ${
                                    turkishInfo.severity === 'high' ? 'bg-red-500' :
                                    turkishInfo.severity === 'medium' ? 'bg-orange-500' : 'bg-yellow-500'
                                  }`}
                                  style={{ width: `${result.confidence}%` }}
                                ></div>
                              </div>
                              <span className="text-sm font-bold text-slate-700 min-w-[45px]">
                                %{result.confidence}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-candent-primary mb-2">
                  Sonuçlar Temiz!
                </h3>
                <p className="text-slate-500">
                  Bu röntgende herhangi bir anomali tespit edilmedi.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* İstatistik & Grafik Bölümü */}
      {results.length > 0 && (
        <div className="mt-8 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-semibold text-candent-primary flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-candent-accent" />
              Bulgu İstatistikleri
            </h3>
          </div>
          <div className="p-6">
            {/* Üst: Sayac Kartları */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-slate-900">{totalFindings}</p>
                <p className="text-xs text-slate-500 font-medium mt-1">Toplam Bulgu</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-slate-900">{chartData.length}</p>
                <p className="text-xs text-slate-500 font-medium mt-1">Farklı Patoloji</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-slate-900">%{avgConfidence}</p>
                <p className="text-xs text-slate-500 font-medium mt-1">Ort. Güven</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-red-600">
                  {results.filter(r => getConditionInTurkish(r.condition).severity === 'high').length}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-1">Yüksek Risk</p>
              </div>
            </div>

            {/* Alt: Grafikler yan yana */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pasta Grafiği */}
              <div className="flex flex-col items-center">
                <p className="text-sm font-bold text-slate-600 mb-3">Patoloji Dağılımı</p>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any, name: any) => [`${value} adet`, name]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Bar Grafiği */}
              <div className="flex flex-col items-center">
                <p className="text-sm font-bold text-slate-600 mb-3">Bulgu Sayıları</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} layout="vertical">
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value: any) => [`${value} adet`]} />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={`bar-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hekim Notları & Gözlemleri Bölümü */}
      <div className="mt-8 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-semibold text-candent-primary flex items-center gap-2">
            <FileText className="w-5 h-5 text-candent-accent" />
            Hekim Notları & Gözlemleri
          </h3>
        </div>
        
        <div className="p-6">
          <textarea
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            placeholder="Röntgen analizi hakkında gözlemlerinizi, önerileri ve ek notları yazınız..."
            className="w-full h-32 px-4 py-3 rounded-xl border border-slate-200 bg-white focus:border-candent-accent focus:ring-4 focus:ring-candent-accent/10 outline-none transition-all text-slate-900 font-medium resize-none"
          />
          <p className="text-xs text-slate-400 mt-2">
            Bu alan, hekimin hastaya özel gözlemler ve tedavi önerileri eklemesi için kullanılır.
          </p>
        </div>
      </div>

      {/* Aksiyon Butonları */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={handleDownloadPDF}
            className="px-6 py-3 bg-white border border-slate-200 rounded-xl font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
          >
            <Download className="w-5 h-5" />
            PDF İndir
          </button>
          <button 
            onClick={handleSaveReport}
            disabled={isSaving}
            className="px-6 py-3 bg-white border border-slate-200 rounded-xl font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {isSaving ? 'Kaydediliyor...' : 'Raporu Kaydet'}
          </button>
        </div>
        <button 
          onClick={handleNewAnalysis}
          className="px-6 py-3 bg-candent-accent text-white rounded-xl font-medium hover:bg-candent-accent-dark transition-colors flex items-center gap-2 shadow-lg shadow-candent-accent/30"
        >
          <PlusCircle className="w-5 h-5" />
          Yeni Analiz Yap
        </button>
      </div>

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
          <button 
            onClick={() => setIsFullscreen(false)}
            className="absolute top-4 right-4 p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          {annotatedImage && (
            <img 
              src={annotatedImage} 
              alt="YOLO Analiz Röntgen tam ekran" 
              className="max-w-full max-h-full object-contain"
            />
          ) || preview && (
            <img 
              src={preview} 
              alt="Röntgen tam ekran" 
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}