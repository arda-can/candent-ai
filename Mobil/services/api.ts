import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getApiBaseUrl } from '../constants/Config';

/**
 * Candent AI — Merkezi Axios Instance
 *
 * • Base URL constants/Config.ts dosyasından alınır.
 * • Request interceptor her çağrıya Authorization: Bearer <token> ekler.
 * • Response interceptor 401 alırsa oturum sonlandırır.
 * • Network ve timeout hatalarını detaylı loglama yapar.
 */

const baseURL = getApiBaseUrl();
console.log('[API] 🌐 Base URL:', baseURL);

const api = axios.create({
  baseURL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor: Token ekleme + Logging ───
api.interceptors.request.use(
  async (config) => {
    // Request logging
    console.log(`[API] 📤 ${config.method?.toUpperCase()} ${config.url}`);
    
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log('[API] 🔐 Token eklendi');
      }
    } catch {
      // SecureStore erişim hatası sessizce atlanır
      console.warn('[API] ⚠️ SecureStore token okunamadı');
    }
    return config;
  },
  (error) => {
    console.error('[API] ❌ Request interceptor hatası:', error);
    return Promise.reject(error);
  }
);

// ─── Response Interceptor: 401 yakalama + Global hata Toast + Logging ───
api.interceptors.response.use(
  (response) => {
    console.log(`[API] ✅ ${response.status} ${response.config.url}`);
    return response;
  },
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url;
    const code = error.code;

    // Network/Connection hataları
    if (!error.response) {
      console.error(`[API] 🌐 Network hatası: ${code}`, error.message);
    } else {
      console.error(`[API] ❌ ${status} ${url}:`, error.response?.data);
    }

    if (status === 401) {
      // Token geçersiz veya süresi dolmuş — oturumu temizle
      try {
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('auth_user');
        console.log('[API] 🔐 Geçersiz token - oturum temizlendi');
      } catch {
        // pass
      }
      // Auth context isAuthenticated=false olunca router yönlendirir.
    } else {
      // Global hata bildirimi — lazy import ile Toast provider bağımlılığı kırılır
      try {
        const Toast = (await import('react-native-toast-message')).default;
        const detail = error.response?.data?.detail;
        let message =
          typeof detail === 'string'
            ? detail
            : code === 'ECONNABORTED'
              ? 'İstek zaman aşımına uğradı'
              : code === 'ENOTFOUND' || code === 'ECONNREFUSED'
                ? 'Sunucuya bağlanılamadı'
                : error.message === 'Network Error'
                  ? 'Network hatası'
                  : `Hata (${status || 'Bilinmiyor'})`;

        Toast.show({ type: 'error', text1: 'Hata', text2: message });
      } catch (toastErr) {
        // Toast henüz mount edilmemiş olabilir, sessizce geç
        console.debug('[API] Toast bildirilemedi:', toastErr);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
