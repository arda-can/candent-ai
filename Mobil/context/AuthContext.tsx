import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getApiBaseUrl } from '../constants/Config';

// ─── Tipler ───
export type PlanType = 'free' | 'standart' | 'pro';

export interface PlanInfo {
  plan_type: PlanType;
  plan_name: string;
  total_quota: number;
  used_quota: number;
  remaining_quota?: number;
  billing_date: string | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'doctor';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  planInfo: PlanInfo;
  canAnalyze: boolean;
  profileImageUrl: string | null;
  login: (token: string, user: User, planData?: PlanInfo) => Promise<void>;
  logout: () => Promise<void>;
  updatePlan: (plan: PlanInfo) => Promise<void>;
  incrementQuota: () => Promise<void>;
  uploadProfileImage: (imageUri: string) => Promise<string | null>;
  setProfileImageUrl: (url: string | null) => void;
}

// ─── Varsayılanlar ───
const DEFAULT_PLAN: PlanInfo = {
  plan_type: 'free',
  plan_name: 'Ücretsiz Deneme',
  total_quota: 3,
  used_quota: 0,
  billing_date: null,
};

// ─── SecureStore Yardımcıları ───
const KEYS = {
  TOKEN: 'auth_token',
  USER: 'auth_user',
  PLAN: 'plan_info',
  PROFILE_IMAGE: 'profile_image_url',
} as const;

function getApiUrl(): string {
  return getApiBaseUrl();
}

async function secureGet(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // SecureStore başarısızsa sessizce atla (web ortamında çalışmaz)
  }
}

async function secureDelete(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // pass
  }
}

// ─── Context ───
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [planInfo, setPlanInfo] = useState<PlanInfo>(DEFAULT_PLAN);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Uygulama açıldığında SecureStore'dan oturum yükle
  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser, savedPlan, savedImage] = await Promise.all([
          secureGet(KEYS.TOKEN),
          secureGet(KEYS.USER),
          secureGet(KEYS.PLAN),
          secureGet(KEYS.PROFILE_IMAGE),
        ]);

        if (savedToken && savedUser) {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
        }

        if (savedImage) {
          setProfileImageUrl(savedImage);
        }

        if (savedPlan) {
          const parsed: PlanInfo = JSON.parse(savedPlan);
          // Aylık kota resetleme kontrolü
          if (parsed.billing_date && parsed.plan_type !== 'free') {
            const nextBilling = new Date(parsed.billing_date);
            nextBilling.setMonth(nextBilling.getMonth() + 1);
            if (new Date() >= nextBilling) {
              const reset = { ...parsed, used_quota: 0, billing_date: new Date().toISOString() };
              setPlanInfo(reset);
              await secureSet(KEYS.PLAN, JSON.stringify(reset));
              return;
            }
          }
          setPlanInfo(parsed);
        }
      } catch (e) {
        console.warn('Auth yükleme hatası:', e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const canAnalyze = planInfo.total_quota > 0 && planInfo.used_quota < planInfo.total_quota;

  const login = useCallback(async (newToken: string, newUser: User, planData?: PlanInfo) => {
    setToken(newToken);
    setUser(newUser);

    await Promise.all([
      secureSet(KEYS.TOKEN, newToken),
      secureSet(KEYS.USER, JSON.stringify(newUser)),
    ]);

    // Her girişte: eski plan verisini sil, backend'den geleni yaz
    if (planData) {
      setPlanInfo(planData);
      await secureSet(KEYS.PLAN, JSON.stringify(planData));
    } else {
      setPlanInfo(DEFAULT_PLAN);
      await secureSet(KEYS.PLAN, JSON.stringify(DEFAULT_PLAN));
    }

    // Profil fotoğrafını backend'den çek
    try {
      const baseUrl = getApiUrl();
      const res = await fetch(`${baseUrl}/api/user/profile?user_id=${newUser.id}`, {
        headers: { Authorization: `Bearer ${newToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile_image_url) {
          const fullUrl = `${baseUrl}${data.profile_image_url}`;
          setProfileImageUrl(fullUrl);
          await secureSet(KEYS.PROFILE_IMAGE, fullUrl);
        } else {
          setProfileImageUrl(null);
          await secureDelete(KEYS.PROFILE_IMAGE);
        }
      }
    } catch {
      // Profil fotoğrafı çekilemezse sessizce devam et
    }
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    setPlanInfo(DEFAULT_PLAN);
    setProfileImageUrl(null);

    await Promise.all([
      secureDelete(KEYS.TOKEN),
      secureDelete(KEYS.USER),
      secureDelete(KEYS.PLAN),
      secureDelete(KEYS.PROFILE_IMAGE),
    ]);
  }, []);

  /** Profil fotoğrafını backend'e yükle */
  const uploadProfileImage = useCallback(async (imageUri: string): Promise<string | null> => {
    if (!user) return null;
    try {
      const baseUrl = getApiUrl();
      const ext = imageUri.split('.').pop()?.toLowerCase() || 'jpg';
      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        name: `profile.${ext}`,
        type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      } as any);

      const res = await fetch(`${baseUrl}/api/user/profile/upload-image`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) return null;
      const data = await res.json();
      const fullUrl = `${baseUrl}${data.profile_image_url}`;
      setProfileImageUrl(fullUrl);
      await secureSet(KEYS.PROFILE_IMAGE, fullUrl);
      return fullUrl;
    } catch (err) {
      console.error('Profil fotoğrafı yükleme hatası:', err);
      return null;
    }
  }, [user]);

  const updatePlan = useCallback(async (plan: PlanInfo) => {
    setPlanInfo(plan);
    await secureSet(KEYS.PLAN, JSON.stringify(plan));
  }, []);

  const incrementQuota = useCallback(async () => {
    setPlanInfo((prev) => {
      const updated = { ...prev, used_quota: prev.used_quota + 1 };
      // Async kaydet (fire & forget)
      secureSet(KEYS.PLAN, JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token,
        planInfo,
        canAnalyze,
        profileImageUrl,
        login,
        logout,
        updatePlan,
        incrementQuota,
        uploadProfileImage,
        setProfileImageUrl,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
