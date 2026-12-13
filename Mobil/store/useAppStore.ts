import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// ─── Storage Abstraction (Web & Native Uyumluluğu) ───
// Web'de AsyncStorage yok, localStorage kullanmalıyız
interface StorageInterface {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

// Native (Android/iOS) Storage
const nativeStorage: StorageInterface = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};

// Web Storage Fallback
const webStorage: StorageInterface = {
  getItem: async (key) => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem: async (key, value) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn('[STORAGE] Web storage write failed:', e);
    }
  },
  removeItem: async (key) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn('[STORAGE] Web storage remove failed:', e);
    }
  },
};

// Runtime ortamına göre doğru storage'ı seç
const storage: StorageInterface = Platform.OS === 'web' ? webStorage : nativeStorage;

const STORAGE_KEY = 'appStore';

interface CachedPatient {
  id: number;
  name: string;
  tc_no?: string;
  email?: string;
  phone?: string;
}

interface CachedAnalysis {
  id: number;
  patient_id: number;
  patient_name: string;
  analyzed_at: string;
  findings_count: number;
}

interface CachedAppointment {
  id: number;
  patient_id: number;
  patient_name: string;
  appointment_date: string;
  status: 'pending' | 'completed' | 'cancelled';
  notes?: string;
}

interface AppStore {
  // Offline Cache
  cachedPatients: CachedPatient[];
  cachedAnalyses: CachedAnalysis[];
  cachedAppointments: CachedAppointment[];
  lastSyncTime: number | null;
  isOnline: boolean;

  // Actions
  setCachedPatients: (patients: CachedPatient[]) => void;
  addCachedPatient: (patient: CachedPatient) => void;
  removeCachedPatient: (patientId: number) => void;
  
  setCachedAnalyses: (analyses: CachedAnalysis[]) => void;
  addCachedAnalysis: (analysis: CachedAnalysis) => void;
  
  setCachedAppointments: (appointments: CachedAppointment[]) => void;
  addCachedAppointment: (appointment: CachedAppointment) => void;
  updateCachedAppointment: (id: number, appointment: Partial<CachedAppointment>) => void;
  removeCachedAppointment: (appointmentId: number) => void;
  
  setOnlineStatus: (online: boolean) => void;
  clearCache: () => Promise<void>;
  
  // Persistence
  initializeFromStorage: () => Promise<void>;
  saveToStorage: () => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  cachedPatients: [],
  cachedAnalyses: [],
  cachedAppointments: [],
  lastSyncTime: null,
  isOnline: true,

  setCachedPatients: (patients) => {
    set({ cachedPatients: patients, lastSyncTime: Date.now() });
    get().saveToStorage();
  },

  addCachedPatient: (patient) => {
    const current = get().cachedPatients;
    const exists = current.find((p) => p.id === patient.id);
    if (!exists) {
      set({ cachedPatients: [...current, patient] });
      get().saveToStorage();
    }
  },

  removeCachedPatient: (patientId) => {
    const current = get().cachedPatients;
    set({ cachedPatients: current.filter((p) => p.id !== patientId) });
    get().saveToStorage();
  },

  setCachedAnalyses: (analyses) => {
    set({ cachedAnalyses: analyses, lastSyncTime: Date.now() });
    get().saveToStorage();
  },

  addCachedAnalysis: (analysis) => {
    const current = get().cachedAnalyses;
    const exists = current.find((a) => a.id === analysis.id);
    if (!exists) {
      set({ cachedAnalyses: [analysis, ...current] });
      get().saveToStorage();
    }
  },

  setCachedAppointments: (appointments) => {
    set({ cachedAppointments: appointments, lastSyncTime: Date.now() });
    get().saveToStorage();
  },

  addCachedAppointment: (appointment) => {
    const current = get().cachedAppointments;
    const exists = current.find((a) => a.id === appointment.id);
    if (!exists) {
      // Tarihe göre sırala (en yakın ilk olsun)
      const sorted = [...current, appointment].sort(
        (a, b) => new Date(a.appointment_date).getTime() - new Date(b.appointment_date).getTime()
      );
      set({ cachedAppointments: sorted });
      get().saveToStorage();
    }
  },

  updateCachedAppointment: (id, updates) => {
    const current = get().cachedAppointments;
    const updated = current.map((a) =>
      a.id === id ? { ...a, ...updates } : a
    );
    set({ cachedAppointments: updated });
    get().saveToStorage();
  },

  removeCachedAppointment: (appointmentId) => {
    const current = get().cachedAppointments;
    set({ cachedAppointments: current.filter((a) => a.id !== appointmentId) });
    get().saveToStorage();
  },

  setOnlineStatus: (online) => {
    set({ isOnline: online });
    if (online) {
      console.log('App came online - ready to sync');
    }
  },

  clearCache: async () => {
    set({ cachedPatients: [], cachedAnalyses: [], cachedAppointments: [], lastSyncTime: null });
    try {
      await storage.removeItem(STORAGE_KEY);
      console.log('[STORE] ✅ Cache temizlendi');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      // "Native module is null" hatası görmezden gel
      if (!errorMsg.includes('Native module is null')) {
        console.warn('[STORE] ⚠️ Cache temizleme hatası:', error);
      }
    }
  },

  initializeFromStorage: async () => {
    try {
      // AsyncStorage native module'ün hazır olmasını daha uzun bekle
      // Expo Go'da native bridge'i initialize etmek zaman alabilir
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Tekrar denemeleri yaparak native module'ün hazır olmasını sağla
      let retries = 0;
      const maxRetries = 3;
      
      while (retries < maxRetries) {
        try {
          const stored = await storage.getItem(STORAGE_KEY);
          if (stored) {
            const data = JSON.parse(stored);
            set({
              cachedPatients: data.cachedPatients || [],
              cachedAnalyses: data.cachedAnalyses || [],
              cachedAppointments: data.cachedAppointments || [],
              lastSyncTime: data.lastSyncTime,
            });
            console.log('[STORE] ✅ Cached data yüklendi (deneme ' + (retries + 1) + ')');
          } else {
            console.log('[STORE] ℹ️ Cache boş, yeni store ile başlıyor');
          }
          break; // Başarılı, loop'tan çık
        } catch (innerError) {
          retries++;
          if (retries < maxRetries) {
            console.warn(`[STORE] 🔄 Storage yükleme deneme ${retries} başarısız, tekrar deniyor...`);
            await new Promise(resolve => setTimeout(resolve, 300));
          } else {
            throw innerError;
          }
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.warn('[STORE] ⚠️ Storage init hatası (offline cache devre dışı):', errorMessage);
      // Fallback: Boş cache ile devam et - app çalışmaya devam edebilir
      console.log('[STORE] 💡 App online mod ile devam ediyor (cache olmadan)');
    }
  },

  saveToStorage: async () => {
    try {
      const state = get();
      const dataToSave = {
        cachedPatients: state.cachedPatients,
        cachedAnalyses: state.cachedAnalyses,
        cachedAppointments: state.cachedAppointments,
        lastSyncTime: state.lastSyncTime,
      };
      
      // Storage'a kaydet - başarısız olsa da app çalışmaya devam eder
      try {
        await storage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      } catch (storageError) {
        const errorMsg = storageError instanceof Error ? storageError.message : String(storageError);
        // "Native module is null" hatası mobilde geçiş anında yaygındır
        if (!errorMsg.includes('Native module is null')) {
          console.warn('[STORE] ⚠️ Cache save hatası:', storageError);
        }
        // Silent fail - app cache olmadan da çalışabiliyor
      }
    } catch (error) {
      // Üst seviye hata handling
      console.debug('[STORE] Cache save error (ignored):', error);
    }
  },
}));
