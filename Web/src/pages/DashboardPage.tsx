import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  Activity, Users, TrendingUp, Clock,
  CheckCircle, Search, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type DiseaseKey = 'Çürük' | 'Derin Çürük' | 'Gömülü Diş' | 'Lezyon';

type DashboardStat = {
  label: string;
  value: string;
  icon: React.ElementType;
};

type WeeklyDataItem = {
  name: string;
  uv: number;
};

type DiseaseDistributionItem = {
  name: DiseaseKey;
  value: number;
  fill: string;
};

type RecentActivityApiItem = {
  id?: number;
  patient_id?: number;
  analysis_id?: number;
  patient_name?: string | null;
  full_name?: string | null;
  tc_no?: string | null;
  patient_tc_no?: string | null;
  date?: string | null;
  analyzed_at?: string | null;
  diseases?: string | null;
  detected_diseases?: string | null;
  status?: string | null;
  analysis_status?: string | null;
};

type RecentActivityItem = {
  id?: number;
  patient_name: string;
  tc_no: string;
  date: string;
  diseases: string;
  status: string;
};

const diseaseColors: Record<DiseaseKey, string> = {
  'Çürük': '#0D9488',
  'Derin Çürük': '#0F766E',
  'Gömülü Diş': '#1E293B',
  'Lezyon': '#2DD4BF'
};

const normalizeTurkishText = (value: string) => {
  return value
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/İ/g, 'I')  // toUpperCase() Türkçe locale'de i→İ üretebilir; tekrar normalize et
    .trim();
};

const getDiseaseGroup = (value: string): DiseaseKey | null => {
  const trimmed = value.trim();

  // 1. Doğrudan isim eşleşmesi (DB'de Türkçe saklı isimler için kesin eşleşme)
  if (trimmed === 'Derin Çürük' || trimmed === 'Deep Caries' || trimmed === 'deep caries') return 'Derin Çürük';
  if (trimmed === 'Çürük' || trimmed === 'Caries' || trimmed === 'caries') return 'Çürük';
  if (trimmed === 'Gömülü Diş' || trimmed === 'Impacted' || trimmed === 'impacted' || trimmed === 'Impacted Tooth' || trimmed === 'impacted tooth') return 'Gömülü Diş';
  if (trimmed === 'Lezyon' || trimmed === 'Lesion' || trimmed === 'lesion') return 'Lezyon';

  // 2. Normalizeye dayalı bulanık eşleşme (farklı büyük/küçük harf ve İngilizce variasyonlar için)
  const normalized = normalizeTurkishText(trimmed);

  if (
    (normalized.includes('DEEP') || normalized.includes('DERIN')) &&
    (normalized.includes('CARIES') || normalized.includes('CURUK') || normalized.includes('DECAY'))
  ) {
    return 'Derin Çürük';
  }

  if (normalized.includes('CURUK') || normalized.includes('CARIES') || normalized.includes('DECAY')) {
    return 'Çürük';
  }

  if (normalized.includes('GOMULU') || normalized.includes('IMPACTED')) {
    return 'Gömülü Diş';
  }

  if (normalized.includes('LEZYON') || normalized.includes('LESION')) {
    return 'Lezyon';
  }

  return null;
};

const formatActivityDate = (value?: string | null) => {
  if (!value) {
    return '-';
  }

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return parsedDate.toLocaleDateString('tr-TR');
};

const mapRecentActivity = (item: RecentActivityApiItem): RecentActivityItem => ({
  id: item.patient_id ?? item.id ?? item.analysis_id,
  patient_name: item.patient_name ?? item.full_name ?? 'Bilinmeyen Hasta',
  tc_no: item.tc_no ?? item.patient_tc_no ?? '-',
  date: item.date ?? formatActivityDate(item.analyzed_at),
  diseases: item.diseases ?? item.detected_diseases ?? 'Temiz',
  status: item.status ?? item.analysis_status ?? 'Tamamlandı'
});

const defaultWeeklyData = [
  { name: 'Pzt', uv: 0 }, { name: 'Sal', uv: 0 }, { name: 'Çar', uv: 0 },
  { name: 'Per', uv: 0 }, { name: 'Cum', uv: 0 }, { name: 'Cmt', uv: 0 }, { name: 'Paz', uv: 0 },
];

export default function DashboardPage() {
  const { planInfo, canAnalyze, syncPlan } = useAuth();
  const [userName, setUserName] = useState('Kullanıcı');
  const [stats, setStats] = useState<DashboardStat[]>([]);
  const [todayAnalyses, setTodayAnalyses] = useState(0);
  const [weeklyData, setWeeklyData] = useState<WeeklyDataItem[]>(defaultWeeklyData);
  const [diseaseDistribution, setDiseaseDistribution] = useState<DiseaseDistributionItem[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivityItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const savedName = localStorage.getItem('full_name');
    if (savedName) setUserName(savedName);

    const fetchDashboardStats = async () => {
      try {
        const userId = localStorage.getItem('user_id');
        if (!userId) return;

        const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const token = localStorage.getItem('authToken');
        const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await axios.get(`${API}/api/dashboard-stats`, {
          headers: authHeaders,
        });
        const data = response.data;

        if (Array.isArray(data.weekly_data)) {
          setWeeklyData(data.weekly_data);
        }

        const rawDist = Array.isArray(data.disease_distribution) ? data.disease_distribution : [];
        const mergedData: Record<DiseaseKey, number> = {
          'Çürük': 0,
          'Derin Çürük': 0,
          'Gömülü Diş': 0,
          'Lezyon': 0
        };

        rawDist.forEach((item: { name?: unknown; value?: unknown }) => {
          const rawName = String(item.name ?? '');
          const count = typeof item.value === 'number' ? item.value : Number(item.value ?? 0);
          if (!Number.isFinite(count) || count <= 0) return;

          // Virgüllü isimleri böl: "Çürük, Lezyon" → ["Çürük", "Lezyon"]
          const parts = rawName.split(',').map(p => p.trim()).filter(Boolean);
          parts.forEach(part => {
            const targetKey = getDiseaseGroup(part);
            if (targetKey) {
              mergedData[targetKey] += count;
            }
          });
        });

        const mergedDistribution = (Object.entries(mergedData) as Array<[DiseaseKey, number]>)
          .filter(([, value]) => value > 0)
          .map(([name, value]) => ({ name, value, fill: diseaseColors[name as DiseaseKey] }));

        // Veri yoksa boş array — grafik "Veri yok" mesajı gösterir, gri dilimler değil
        setDiseaseDistribution(mergedDistribution);

        if (data.time_series) {
          const ts = data.time_series;
          setStats([
            { label: 'Toplam Analiz', value: ts.total_analyses.toString(), icon: Activity },
            { label: 'Bugün Yapılan', value: ts.today_analyses.toString(), icon: TrendingUp },
            { label: 'Kayıtlı Hasta', value: ts.total_unique_patients.toString(), icon: Users },
            { label: 'Ortalama Süre', value: "3.20s", icon: Clock }
          ]);
          setTodayAnalyses(ts.today_analyses || 0);
        }

        // Son aktiviteleri ayrı endpoint'ten çek
        try {
          const recentRes = await axios.get(`${API}/api/recent-analyses?limit=10`, {
            headers: authHeaders,
          });
          const recentData = recentRes.data;
          if (Array.isArray(recentData)) {
            setRecentActivities(recentData.map(mapRecentActivity));
          } else if (Array.isArray(recentData?.analyses)) {
            setRecentActivities(recentData.analyses.map(mapRecentActivity));
          } else {
            console.warn('⚠️ Beklenmeyen aktivite formatı:', recentData);
            setRecentActivities([]);
          }
        } catch (recentErr: any) {
          const detail = recentErr.response?.data?.detail || recentErr.message || 'Bilinmeyen hata';
          console.error('❌ Son aktiviteler yüklenemedi:', detail, recentErr);
          setRecentActivities([]);
        }

        // Kota bilgisini backend'den senkronize et
        try {
          const statsRes = await axios.get(`${API}/api/stats`, {
            headers: authHeaders,
          });
          const s = statsRes.data;
          if (s.plan_type !== undefined && s.total_quota !== undefined) {
            syncPlan({
              plan_type: s.plan_type,
              plan_name: s.plan_name || s.plan_type,
              total_quota: s.total_quota,
              used_quota: s.used_quota,
              billing_date: s.billing_date ?? null,
            });
          }
        } catch {
          // Kota senkronizasyonu başarısız olursa sessizce geç
        }

      } catch (error) {
        console.error('❌ Dashboard hatası:', error);
      }
    };

    fetchDashboardStats();
    const interval = setInterval(fetchDashboardStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const filteredActivities = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    if (!normalizedSearch) {
      return recentActivities;
    }

    return recentActivities.filter((item) =>
      item.patient_name.toLowerCase().includes(normalizedSearch) ||
      item.tc_no.includes(searchTerm)
    );
  }, [searchTerm, recentActivities]);

  const handleViewPatient = (patientId?: number) => {
    if (!patientId) {
      return;
    }

    navigate(`/dashboard/result`, { state: { patientId } });
  };

  return (
    <div className="space-y-6 text-left">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Hoş Geldiniz, {userName} 👋</h1>
        <p className="text-slate-500 mt-1">
          {todayAnalyses === 0 ? 'Bugün henüz analiz yapılmadı.' : `Bugün ${todayAnalyses} analiz yapıldı. Harika bir gün!`}
        </p>
      </div>

      {/* Plan & Kota Barı */}
      {planInfo.plan_type === 'free' && (
        <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-2xl p-6 shadow-sm border border-teal-100 mb-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-teal-500" />
              <span className="font-bold text-slate-900">{planInfo.plan_name}</span>
              <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-medium">FREE</span>
            </div>
            <span className="text-sm text-slate-500">
              Kalan: <span className="font-bold text-slate-800">{Math.max(0, planInfo.total_quota - planInfo.used_quota)}</span> / {planInfo.total_quota} analiz
            </span>
          </div>
          <div className="w-full bg-teal-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                planInfo.used_quota >= planInfo.total_quota ? 'bg-red-400' : 'bg-teal-500'
              }`}
              style={{ width: `${Math.min(100, (planInfo.used_quota / planInfo.total_quota) * 100)}%` }}
            />
          </div>
          {planInfo.used_quota >= planInfo.total_quota && (
            <p className="text-xs text-red-500 mt-2 font-medium">Ücretsiz deneme hakkınız dolmuştur. Analize devam etmek için bir plan satın alın.</p>
          )}
        </div>
      )}
      {planInfo.plan_type !== 'free' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 mb-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-teal-500" />
              <span className="font-bold text-slate-900">
                {planInfo.plan_name}
              </span>
              <span className="text-xs bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full font-medium">
                {planInfo.plan_type.toUpperCase()}
              </span>
            </div>
            <span className="text-sm text-slate-500">
              Kalan: <span className="font-bold text-slate-800">{Math.max(0, planInfo.total_quota - planInfo.used_quota)}</span> / {planInfo.total_quota} görüntüleme
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                !canAnalyze ? 'bg-red-400' : planInfo.used_quota / planInfo.total_quota > 0.8 ? 'bg-amber-400' : 'bg-teal-500'
              }`}
              style={{ width: `${Math.min(100, (planInfo.used_quota / planInfo.total_quota) * 100)}%` }}
            />
          </div>
          {!canAnalyze && (
            <p className="text-xs text-red-500 mt-2 font-medium">Aylık görüntüleme limitiniz dolmuştur. Bir sonraki dönemde otomatik sıfırlanacaktır.</p>
          )}
        </div>
      )}

      {/* Kartlar */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">{stat.label}</p>
                <p className="text-3xl font-bold text-slate-900 mt-2">{stat.value}</p>
              </div>
              <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600">
                <stat.icon size={24} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">Haftalık Analiz Aktivitesi</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="uv" fill="#0D9488" radius={[6, 6, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">Hastalık Dağılımı</h3>
          <div className="h-64">
            {diseaseDistribution.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <div className="w-16 h-16 rounded-full border-4 border-slate-100 mb-3" />
                <p className="text-sm font-medium">Henüz bulgu verisi yok</p>
              </div>
            ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={diseaseDistribution}
                  cx="50%" cy="45%"
                  innerRadius={70}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {diseaseDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any, name: any) => [value, name]} />
                <Legend iconType="circle" formatter={(value: any) => <span className="text-slate-600 font-medium text-sm">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Tablo - Tam olarak 6 hastayı listeler */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Activity size={20} className="text-teal-600" /> Son Aktiviteler
          </h3>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Hasta ara..." 
              className="pl-10 pr-4 py-2 border border-slate-200 rounded-xl w-full text-sm outline-none focus:ring-2 focus:ring-teal-500/20"
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-bold">
            <tr>
              <th className="px-6 py-4">Hasta Adı</th>
              <th className="px-6 py-4">TC No</th>
              <th className="px-6 py-4">Tarih</th>
              <th className="px-6 py-4">Bulgular</th>
              <th className="px-6 py-4">Durum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredActivities.length > 0 ? (
              filteredActivities.map((item, index) => (
                <tr key={`${item.id ?? item.patient_name}-${item.date}-${index}`} className="hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => handleViewPatient(item.id)}>
                  <td className="px-6 py-4 font-bold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-teal-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        {item.patient_name.charAt(0).toUpperCase()}
                      </div>
                      {item.patient_name}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500 font-mono text-sm">{item.tc_no || '-'}</td>
                  <td className="px-6 py-4 text-slate-500">{item.date}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-600">
                      {item.diseases.length > 35 ? item.diseases.substring(0, 35) + "..." : item.diseases}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-teal-600 font-bold text-sm">
                      <CheckCircle size={16} /> {item.status}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-400 italic">Analiz bulunmuyor.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}