import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { 
  Upload, 
  X, 
  Loader2, 
  Sparkles,
  AlertCircle,
  ShieldAlert
} from 'lucide-react';

export default function NewAnalysisPage() {
  const { planInfo, canAnalyze, incrementQuota, syncPlan } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientTcNo, setPatientTcNo] = useState('');
  const [patientBirthDate, setPatientBirthDate] = useState('');
  const [patientGender, setPatientGender] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { addNotification } = useNotification();
  const [showErrorToast, setShowErrorToast] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Sürükle-bırak olayları
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFile = (selectedFile: File) => {
    if (selectedFile.type.startsWith('image/')) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const removeFile = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFile(null);
    setPreview(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleSubmit = async (e?: React.MouseEvent<HTMLButtonElement>) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    // Kota kontrolü
    if (!canAnalyze) return;

    // ✅ VALIDASYON
    if (!file) {
      setErrorMessage('❌ Lütfen bir röntgen dosyası seçiniz.');
      setShowErrorToast(true);
      return;
    }

    if (!patientName.trim()) {
      setErrorMessage('❌ Lütfen hasta adı soyadını giriniz.');
      setShowErrorToast(true);
      return;
    }

    setIsLoading(true);
    setShowErrorToast(false);

    try {
      // 📦 FORMDATA HAZIRLAMA
      const formData = new FormData();
      formData.append('file', file);
      formData.append('patient_name', patientName.trim());
      if (patientTcNo.trim()) formData.append('patient_tc_no', patientTcNo.trim());
      if (patientBirthDate) formData.append('patient_birth_date', patientBirthDate);
      if (patientGender) formData.append('patient_gender', patientGender);

      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const token = localStorage.getItem('authToken');
      const analyzeResponse = await axios.post(
        `${API}/api/analyze`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          }
        }
      );

      const { detections = [], annotated_image, analysis_id, patient_id, xray_id, processed_image_url } = analyzeResponse.data;

      const toothResults = (Array.isArray(detections) ? detections : []).map((det: any) => ({
        tooth: det.tooth || `Di\u015f ${det.fdi || '?'}`,
        condition: det.condition || det.label || 'Bilinmeyen',
        confidence: det.confidence || 0,
        severity: det.severity || 'medium',
        fdi_number: det.fdi ? parseInt(det.fdi) : null
      }));

      setIsLoading(false);
      addNotification('✅ Analiz tamamlandı!');

      // Backend'den dönen güncel kota bilgisini senkronize et
      if (analyzeResponse.data.plan_info) {
        syncPlan(analyzeResponse.data.plan_info);
      } else {
        incrementQuota(); // Fallback: local +1
      }

      // Sonuç sayfasına tüm verileri gönder
      navigate('/dashboard/result', { 
        state: { 
          preview,
          annotatedImage: annotated_image,
          patientName,
          patientTcNo,
          patientBirthDate,
          patientGender,
          analysisId: analysis_id,
          patientId: patient_id,
          xrayId: xray_id,
          imagePath: processed_image_url,
          results: toothResults
        } 
      });

    } catch (error: any) {
      console.error('❌ Hata:', error);
      const detail = error?.response?.data?.detail;
      setErrorMessage(detail ? `❌ ${detail}` : '❌ Analiz sırasında bir hata oluştu.');
      setShowErrorToast(true);
      setIsLoading(false);
    }
  };

  // Loading Ekranı
  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center animate-in fade-in duration-500">
        <div className="text-center">
          <div className="relative w-32 h-32 mx-auto mb-8">
            <div className="absolute inset-0 border-4 border-teal-500/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
            <div className="absolute inset-4 bg-white rounded-full flex items-center justify-center shadow-lg">
              <Sparkles className="w-10 h-10 text-teal-500 animate-pulse" />
            </div>
          </div>
          <h2 className="text-3xl font-bold text-slate-900 mb-3">Yapay Zeka Analiz Ediyor...</h2>
          <p className="text-slate-500 max-w-md mx-auto text-lg">
            <span className="font-bold text-slate-700">{patientName}</span> hastası için sonuçlar hazırlanıyor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto text-left animate-in fade-in duration-500 pt-4">
      {/* Limit Uyarısı */}
      {!canAnalyze && (
        <div className="mb-6 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <ShieldAlert className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-amber-900 text-lg">
                {planInfo.plan_type === 'free' ? 'Ücretsiz deneme limitiniz doldu' : 'Aylık limitinize ulaştınız'}
              </p>
              <p className="text-sm text-amber-700 mt-1">
                {planInfo.plan_type === 'free'
                  ? `${planInfo.total_quota} ücretsiz analiz hakkınızı kullandınız. Analize devam etmek için bir plan seçin.`
                  : `Kullanım: ${planInfo.used_quota} / ${planInfo.total_quota} görüntüleme. Bir sonraki dönem başladığında kotanız sıfırlanacaktır.`
                }
              </p>
              <button
                onClick={() => navigate('/dashboard/upgrade')}
                className="mt-4 inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-bold rounded-xl shadow-lg shadow-teal-600/25 transition-all active:scale-95 text-sm"
              >
                <Sparkles size={18} />
                Planları İncele ve Satın Al
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Hata Toast */}
      {showErrorToast && (
        <div className="mb-4 flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl animate-in fade-in duration-300">
          <AlertCircle size={20} className="flex-shrink-0" />
          <span className="text-sm font-medium">{errorMessage}</span>
          <button onClick={() => setShowErrorToast(false)} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-slate-900">Yeni Analiz</h1>
        <p className="text-slate-500 mt-2">Röntgen görüntüsü yükleyin ve hasta bilgilerini girin.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* SOL: DOSYA YÜKLEME */}
        <div className="lg:col-span-2">
          <div 
            className={`relative border-2 border-dashed rounded-[32px] p-8 min-h-[400px] flex flex-col items-center justify-center transition-all ${
              dragActive ? 'border-teal-500 bg-teal-50/50' : 'border-slate-200 bg-white hover:border-teal-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {preview ? (
              <div className="w-full">
                <div className="bg-slate-50 p-4 rounded-2xl flex justify-center items-center h-[300px]">
                   <img src={preview} alt="Önizleme" className="max-w-full max-h-full object-contain rounded-xl" />
                </div>
                <div className="mt-6 flex items-center justify-between bg-white border p-4 rounded-2xl">
                  <span className="font-medium text-slate-700 truncate">{file?.name}</span>
                  <button onClick={removeFile} className="text-red-500 flex items-center gap-2 text-sm font-bold">
                    <X size={16} /> Kaldır
                  </button>
                </div>
              </div>
            ) : (
              <div className="cursor-pointer text-center" onClick={() => inputRef.current?.click()}>
                <input ref={inputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                <div className="w-20 h-20 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Upload className="text-teal-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Röntgeni buraya sürükleyin</h3>
                <p className="text-slate-500">veya seçmek için tıklayın</p>
              </div>
            )}
          </div>
        </div>

        {/* SAĞ: HASTA BİLGİLERİ */}
        <div className="bg-white rounded-[32px] p-8 shadow-sm border border-slate-100 flex flex-col space-y-5">
          <h3 className="text-xl font-bold text-slate-900">Hasta Bilgileri</h3>
          
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Hasta Adı Soyadı *</label>
            <input 
              type="text" 
              value={patientName} 
              onChange={(e) => setPatientName(e.target.value)} 
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500"
              placeholder="Örn: Ayşe Yılmaz"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">TC Kimlik No</label>
            <input 
              type="text" 
              maxLength={11}
              value={patientTcNo} 
              onChange={(e) => setPatientTcNo(e.target.value.replace(/\D/g, ''))} 
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500"
              placeholder="11 haneli TC"
            />
          </div>

          <div className="mb-5 text-left">
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Doğum Tarihi
            </label>
            <div className="relative">
              <input
                type="date"
                value={patientBirthDate}
                onChange={(e) => setPatientBirthDate(e.target.value)}
                max="9999-12-31"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all text-slate-900 font-medium"
              />
            </div>
            {patientBirthDate && (
              <p className="text-xs text-slate-400 mt-1">
                Seçilen Yıl: <span className="font-bold text-teal-600">{new Date(patientBirthDate).getFullYear()}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Cinsiyet</label>
            <select 
              value={patientGender} 
              onChange={(e) => setPatientGender(e.target.value)} 
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500"
            >
              <option value="">Seçin</option>
              <option value="Erkek">Erkek</option>
              <option value="Kadın">Kadın</option>
            </select>
          </div>

          <button
            onClick={handleSubmit}
            disabled={!canAnalyze}
            className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg active:scale-95 transition-all flex items-center justify-center gap-3 ${
              canAnalyze
                ? 'bg-teal-600 text-white hover:bg-teal-700 shadow-teal-600/20'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
            }`}
          >
            <Sparkles size={20} />
            {canAnalyze ? 'Analizi Başlat' : 'Limit Doldu'}
          </button>
        </div>
      </div>
    </div>
  );
}