import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_BASE || 'http://localhost:8000';

// --- Plan / Kota Tipleri ---
export type PlanType = 'free' | 'standart' | 'pro';

export interface PlanInfo {
  plan_type: PlanType;
  plan_name: string;
  total_quota: number;
  used_quota: number;
  remaining_quota?: number;
  billing_date: string | null; // ISO string
}

// Kullanıcı Tipi
interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'doctor';
  status: 'active' | 'inactive' | 'pending';
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  userId: number | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  planInfo: PlanInfo;
  profileImage: string | null;
  setProfileImage: (image: string | null) => void;
  uploadProfileImage: (file: File) => Promise<string | null>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (data: any) => Promise<void>;
  activatePlan: (planType: 'standart' | 'pro') => Promise<void>;
  incrementQuota: () => void;
  syncPlan: (plan: PlanInfo) => void;
  refreshPlanFromServer: () => Promise<void>;
  canAnalyze: boolean;
}

const DEFAULT_PLAN: PlanInfo = { plan_type: 'free', plan_name: 'Ücretsiz Deneme', total_quota: 3, used_quota: 0, billing_date: null };

/** user_id bazlı plan_info anahtarı — hesap karışıklığını önler */
function planKey(uid?: number | null): string {
  return uid ? `plan_info_${uid}` : 'plan_info';
}

function loadPlanInfo(uid?: number | null): PlanInfo {
  try {
    // Önce user_id bazlı anahtarı dene
    const key = planKey(uid);
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as PlanInfo;
    // Eski format fallback (yoksa default)
    const legacy = localStorage.getItem('plan_info');
    if (legacy) {
      const parsed = JSON.parse(legacy) as PlanInfo;
      // Eski formatı yeni anahtara taşı ve eskisini sil
      if (uid) {
        localStorage.setItem(key, legacy);
        localStorage.removeItem('plan_info');
      }
      return parsed;
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_PLAN };
}

function savePlanInfo(info: PlanInfo, uid?: number | null) {
  localStorage.setItem(planKey(uid), JSON.stringify(info));
}

/** billing_date'den 1+ ay geçmişse used_quota sıfırla */
function applyMonthlyReset(info: PlanInfo): PlanInfo {
  if (!info.billing_date || info.plan_type === 'free') return info;
  const billing = new Date(info.billing_date);
  const now = new Date();
  // Bir sonraki faturalandırma tarihi = billing ayına +1
  const nextBilling = new Date(billing);
  nextBilling.setMonth(nextBilling.getMonth() + 1);
  if (now >= nextBilling) {
    // Sıfırla ve billing_date'i güncelle
    return { ...info, used_quota: 0, billing_date: now.toISOString() };
  }
  return info;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [userId, setUserId] = useState<number | null>(() => {
    const stored = localStorage.getItem('user_id');
    return stored ? parseInt(stored) : null;
  });
  const [user, setUser] = useState<User | null>(() => {
    const storedToken = localStorage.getItem('authToken');
    const storedName = localStorage.getItem('full_name');
    if (storedToken && storedName) {
      return {
        id: userId || 1,
        name: storedName,
        email: localStorage.getItem('user_email') || '',
        role: (localStorage.getItem('user_role') as 'admin' | 'doctor') || 'doctor',
        status: 'active',
        created_at: ''
      };
    }
    return null;
  });
  
  const [isLoading, setIsLoading] = useState(false);

  // --- Profil Fotoğrafı (URL tabanlı) ---
  const [profileImage, setProfileImageState] = useState<string | null>(null);

  const setProfileImage = useCallback((image: string | null) => {
    setProfileImageState(image);
  }, []);

  /** Profil fotoğrafını backend'e yükle ve URL'i state'e yaz */
  const uploadProfileImage = useCallback(async (file: File): Promise<string | null> => {
    if (!userId) return null;
    try {
      const formData = new FormData();
      formData.append('file', file);
      const authToken = localStorage.getItem('authToken');
      const res = await axios.post(`${API_URL}/api/user/profile/upload-image`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      });
      const url: string = res.data.profile_image_url;
      const fullUrl = `${API_URL}${url}?t=${Date.now()}`;
      setProfileImageState(fullUrl);
      return fullUrl;
    } catch (err) {
      console.error('Profil fotoğrafı yükleme hatası:', err);
      return null;
    }
  }, [userId]);

  // --- Plan State ---
  const [planInfo, setPlanInfo] = useState<PlanInfo>(() => applyMonthlyReset(loadPlanInfo(userId)));

  /** Backend'den güncel plan bilgisini zorla çek */
  const refreshPlanFromServer = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await axios.get(`${API_URL}/api/stats?user_id=${userId}`);
      const s = res.data;
      if (s.plan_type !== undefined && s.total_quota !== undefined) {
        const fresh: PlanInfo = {
          plan_type: s.plan_type,
          plan_name: s.plan_name || s.plan_type,
          total_quota: s.total_quota,
          used_quota: s.used_quota,
          billing_date: s.billing_date ?? null,
        };
        setPlanInfo(fresh);
        savePlanInfo(fresh, userId);
      }
    } catch {
      // Sunucu erişilemezse mevcut local veriyle devam et
    }
  }, [userId]);

  // Uygulama yüklendiğinde: oturum açıksa backend'den taze veri çek
  useEffect(() => {
    if (token && userId) {
      refreshPlanFromServer();
      // Profil fotoğrafını backend'den çek
      const authToken = localStorage.getItem('authToken');
      axios.get(`${API_URL}/api/user/profile`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      })
        .then(res => {
          if (res.data.profile_image_url) {
            setProfileImageState(`${API_URL}${res.data.profile_image_url}?t=${Date.now()}`);
          }
        })
        .catch(() => {});
    }
  }, [token, userId, refreshPlanFromServer]);

  const canAnalyze = planInfo.total_quota > 0 && planInfo.used_quota < planInfo.total_quota;

  /** Ödeme sonrası planı backend üzerinden aktif et */
  const activatePlan = useCallback(async (planType: 'standart' | 'pro') => {
    try {
      const res = await axios.post(`${API_URL}/api/activate-plan`, {
        user_id: userId,
        plan_type: planType,
      });
      if (res.data?.plan_info) {
        const plan = res.data.plan_info as PlanInfo;
        setPlanInfo(plan);
        savePlanInfo(plan, userId);
      }
    } catch (err) {
      console.error('Plan aktivasyon hatası:', err);
      throw err;
    }
  }, [userId]);

  /** Her analiz sonrası kullanımı +1 artır (optimistic, backend de artırır) */
  const incrementQuota = useCallback(() => {
    setPlanInfo(prev => {
      const updated = { ...prev, used_quota: prev.used_quota + 1 };
      savePlanInfo(updated, userId);
      return updated;
    });
  }, [userId]);

  /** Backend'den gelen plan bilgisini local state'e senkronize et */
  const syncPlan = useCallback((plan: PlanInfo) => {
    setPlanInfo(plan);
    savePlanInfo(plan, userId);
  }, [userId]);

  useEffect(() => {
    const storedToken = localStorage.getItem('authToken');
    const storedName = localStorage.getItem('full_name');
    const storedId = localStorage.getItem('user_id');
    if (storedToken && storedName) {
      setToken(storedToken);
      const id = storedId ? parseInt(storedId) : 1;
      setUserId(id);
      setUser({
        id,
        name: storedName,
        email: localStorage.getItem('user_email') || '',
        role: (localStorage.getItem('user_role') as 'admin' | 'doctor') || 'doctor',
        status: 'active',
        created_at: ''
      });
    }
  }, []);

  const login = async (email: string, password: string) => {
    const res = await axios.post(`${API_URL}/api/login`, { email, password });
    const { token: tk, user_id: uid, full_name, role: r, email: em, plan_info } = res.data;
    localStorage.setItem('authToken', tk);
    localStorage.setItem('user_id', String(uid));
    localStorage.setItem('full_name', full_name);
    localStorage.setItem('user_email', em || email);
    localStorage.setItem('user_role', r || 'doctor');
    if (plan_info) localStorage.setItem(`plan_info_${uid}`, JSON.stringify(plan_info));
    setToken(tk);
    setUserId(uid);
    setUser({ id: uid, name: full_name, email: em || email, role: r || 'doctor', status: 'active', created_at: '' });
    if (plan_info) { setPlanInfo(plan_info); savePlanInfo(plan_info, uid); }
  };

  const register = async (data: any) => {
    const res = await axios.post(`${API_URL}/api/register`, data);
    const { token: tk, user_id: uid, full_name, role: r, email: em, plan_info } = res.data;
    localStorage.setItem('authToken', tk);
    localStorage.setItem('user_id', String(uid));
    localStorage.setItem('full_name', full_name);
    localStorage.setItem('user_email', em || data.email);
    localStorage.setItem('user_role', r || 'doctor');
    if (plan_info) localStorage.setItem(`plan_info_${uid}`, JSON.stringify(plan_info));
    setToken(tk);
    setUserId(uid);
    setUser({ id: uid, name: full_name, email: em || data.email, role: r || 'doctor', status: 'active', created_at: '' });
    if (plan_info) { setPlanInfo(plan_info); savePlanInfo(plan_info, uid); }
  };

  const logout = () => {
    // Kullanıcıya özel plan verisini temizle
    if (userId) localStorage.removeItem(planKey(userId));
    // Tüm oturum verilerini temizle
    localStorage.removeItem('authToken');
    localStorage.removeItem('plan_info');
    localStorage.removeItem('profile_image');
    localStorage.removeItem('full_name');
    localStorage.removeItem('user_id');
    localStorage.removeItem('user_email');
    localStorage.removeItem('user_role');
    sessionStorage.clear();
    // State sıfırla
    setToken(null);
    setUserId(null);
    setUser(null);
    setProfileImageState(null);
    setPlanInfo({ ...DEFAULT_PLAN });
    window.location.href = '/login'; // Çıkış yapınca login'e at — tam yeni sayfa
  };

  return (
    <AuthContext.Provider value={{
      user,
      userId,
      token,
      isLoading,
      isAuthenticated: !!token, // EN KRİTİK YER: Token varsa giriş başarılıdır!
      planInfo,
      profileImage,
      setProfileImage,
      uploadProfileImage,
      canAnalyze,
      login,
      logout,
      register,
      activatePlan,
      incrementQuota,
      syncPlan,
      refreshPlanFromServer,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}