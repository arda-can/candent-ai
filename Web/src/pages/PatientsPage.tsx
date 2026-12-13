import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  Search, 
  MoreVertical, 
  Eye, 
  Calendar,
  ChevronLeft,
  ChevronRight,
  Users,
  Loader2,
  Trash2,
  Pencil
} from 'lucide-react';

interface PatientRecord {
  id: number;
  patient_id: number;
  full_name: string;
  tc_no?: string;
  created_at: string;
  analysis_count?: number;
  last_analysis_findings?: number;
}

export default function PatientsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState<number | null>(null);
  const [patientsData, setPatientsData] = useState<PatientRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const navigate = useNavigate();
  const itemsPerPage = 8;

  // Sayfa yüklendiğinde API'den hasta verilerini çek
  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const userId = localStorage.getItem('user_id');
        if (!userId) {
          console.error('User ID bulunamadı');
          setIsLoading(false);
          return;
        }

        const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const token = localStorage.getItem('authToken');
        const response = await axios.get(`${API}/api/patients`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        
        if (response.data) {
          // Eğer response data bir array'se direkt kullan
          if (Array.isArray(response.data)) {
            setPatientsData(response.data);
          }
          // Eğer response data bir object içinde patients field'ı varsa
          else if (response.data.patients && Array.isArray(response.data.patients)) {
            setPatientsData(response.data.patients);
          }
          // Fallback: boş array
          else {
            console.warn('⚠️ Beklenmeyen veri formatı:', response.data);
            setPatientsData([]);
          }
        }
      } catch (error) {
        console.error('❌ Hastalar yüklenmedi:', error);
        setPatientsData([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPatients();
  }, []);

  // Tarih formatlama fonksiyonu (2026-03-14 → 14.03.2026)
  const formatDate = (dateString: string | null | undefined) => {
    // Eğer tarih boşsa güvenli fallback dön
    if (!dateString) {
      console.warn('⚠️ Tarih verisi boş:', dateString);
      return '-';
    }

    try {
      const date = new Date(dateString);
      
      // Geçersiz tarih kontrolü
      if (isNaN(date.getTime())) {
        console.warn('⚠️ Geçersiz tarih formatı:', dateString);
        return dateString;
      }

      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}.${month}.${year}`;
    } catch (error) {
      console.error('❌ Tarih formatlama hatası:', error, 'Tarih:', dateString);
      return dateString;
    }
  };

  // Filtreleme - hasta adı veya TC No'ya göre ara (güvenli)
  const filteredPatients = patientsData && Array.isArray(patientsData) 
    ? patientsData.filter(patient => {
        // Null/undefined kontrolleri
        if (!patient || !patient.full_name) {
          console.warn('⚠️ Hasta verisi eksik:', patient);
          return false;
        }

        try {
          const nameMatch = patient.full_name.toLowerCase().includes(searchTerm.toLowerCase());
          const tcMatch = patient.tc_no && patient.tc_no.includes(searchTerm);
          return nameMatch || tcMatch;
        } catch (error) {
          console.error('❌ Filtreleme hatası:', error, 'Hasta:', patient);
          return false;
        }
      })
    : [];

  // Sayfalama
  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedPatients = filteredPatients.slice(startIndex, startIndex + itemsPerPage);

  // İncele butonuna tıklandığında - Hasta detay sayfasına git
  const handleView = (patient: PatientRecord) => {
    navigate(`/dashboard/patients/${patient.id}`);
  };

  // Hasta silme
  const handleDelete = async (patientId: number) => {
    try {
      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const token = localStorage.getItem('authToken');
      await axios.delete(`${API}/api/patients/${patientId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPatientsData(prev => prev.filter(p => p.id !== patientId));
      setDeleteConfirm(null);
      setSelectedPatient(null);
    } catch (error) {
      console.error('Hasta silinemedi:', error);
    }
  };

  // Hasta düzenleme modalını aç
  const openEdit = (patient: PatientRecord) => {
    setEditingPatient(patient);
    setEditName(patient.full_name);
    setSelectedPatient(null);
  };

  return (
    <div className="space-y-6 text-left">
      {/* Başlık */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-candent-primary">Hastalarım</h1>
          <p className="text-slate-500 mt-1">
            {patientsData.length} kayıtlı hasta
          </p>
        </div>
      </div>

      {/* Yükleme Durumu */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-candent-primary animate-spin" />
        </div>
      )}

      {!isLoading && (
        <>
          {/* Veri Kontrol Log'u */}
          {(!patientsData || patientsData.length === 0) && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-amber-800">
                ⚠️ Hasta verisi yüklenemedi veya liste boş. Lütfen backend'i kontrol edin. (Konsol'da detalı log'u görebilirsiniz)
              </p>
            </div>
          )}

          {/* Arama */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Hasta ara (Ad veya TC No)..."
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:border-candent-accent focus:ring-2 focus:ring-candent-accent/20 outline-none transition-all"
              />
            </div>
          </div>

          {/* Tablo */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Hasta Adı
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Tarih
                      </div>
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Bulgular
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Durum
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      İşlem
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedPatients.length > 0 ? (
                    paginatedPatients.map((patient) => {
                      // Güvenlik: hasta verisi eksikse skip et
                      if (!patient || !patient.id || !patient.full_name) {
                        console.warn('⚠️ Tabloda eksik hasta verisi:', patient);
                        return null;
                      }

                      return (
                      <tr 
                        key={patient.id} 
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-candent-primary rounded-full flex items-center justify-center">
                              <span className="text-white font-semibold text-sm">
                                {patient.full_name?.charAt(0) || '?'}
                              </span>
                            </div>
                            <span className="font-medium text-slate-800">
                              {patient.full_name || 'Bilinmiyor'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {formatDate(patient.created_at)}
                        </td>
                        <td className="px-6 py-4">
                          {(() => {
                            const count = patient.last_analysis_findings || 0;
                            const hasAnalysis = (patient.analysis_count ?? 0) > 0;
                            let badgeClass = 'bg-green-100 text-green-700';
                            let badgeText = 'Temiz';
                            if (!hasAnalysis) {
                              badgeClass = 'bg-slate-100 text-slate-500';
                              badgeText = 'Analiz yok';
                            } else if (count >= 4) {
                              badgeClass = 'bg-red-100 text-red-700';
                              badgeText = `${count} Bulgu`;
                            } else if (count >= 1) {
                              badgeClass = 'bg-orange-100 text-orange-700';
                              badgeText = `${count} Bulgu`;
                            }
                            return (
                              <span className={`px-3 py-1 rounded-full text-sm font-medium ${badgeClass}`}>
                                {badgeText}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-4">
                          {(patient.analysis_count ?? 0) > 0 ? (
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                              Tamamlandı
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500 text-sm font-medium">
                              <span className="w-2 h-2 bg-slate-400 rounded-full"></span>
                              Bekliyor
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => handleView(patient)}
                              className="px-4 py-2 text-sm font-medium text-candent-accent hover:bg-candent-accent/10 rounded-lg transition-colors flex items-center gap-2"
                            >
                              <Eye className="w-4 h-4" />
                              İncele
                            </button>
                            <div className="relative">
                              <button 
                                onClick={() => setSelectedPatient(
                                  selectedPatient === patient.id ? null : patient.id
                                )}
                                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                              >
                                <MoreVertical className="w-5 h-5 text-slate-400" />
                              </button>
                              {selectedPatient === patient.id && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-10">
                                  <button 
                                    onClick={() => openEdit(patient)}
                                    className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <Pencil className="w-4 h-4" />
                                    Düzenle
                                  </button>
                                  {deleteConfirm === patient.id ? (
                                    <div className="px-4 py-2">
                                      <p className="text-xs text-red-600 mb-2">Hasta ve tüm analizleri silinecek!</p>
                                      <div className="flex gap-2">
                                        <button 
                                          onClick={() => handleDelete(patient.id)}
                                          className="flex-1 px-2 py-1 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700"
                                        >
                                          Evet, Sil
                                        </button>
                                        <button 
                                          onClick={() => setDeleteConfirm(null)}
                                          className="flex-1 px-2 py-1 text-xs bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300"
                                        >
                                          İptal
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button 
                                      onClick={() => setDeleteConfirm(patient.id)}
                                      className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      Sil
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center">
                        <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                        <p className="text-slate-500">Hasta bulunamadı</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>


            {/* Sayfalama */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredPatients.length)} arası / {filteredPatients.length} sonuç
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5 text-slate-600" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-10 h-10 rounded-lg font-medium transition-colors ${
                        currentPage === page
                          ? 'bg-candent-accent text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 text-slate-600" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Düzenleme Modalı */}
      {editingPatient && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Hasta Bilgilerini Düzenle</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Hasta Adı</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-candent-accent focus:ring-2 focus:ring-candent-accent/20 outline-none"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setEditingPatient(null)}
                className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                İptal
              </button>
              <button
                onClick={async () => {
                  // Şimdilik client-side güncelleme (backend PUT /api/patients/{id} eklenebilir)
                  setPatientsData(prev => prev.map(p => 
                    p.id === editingPatient.id ? { ...p, full_name: editName } : p
                  ));
                  setEditingPatient(null);
                }}
                className="flex-1 px-4 py-2 bg-candent-accent text-white rounded-lg hover:bg-candent-accent/90"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}