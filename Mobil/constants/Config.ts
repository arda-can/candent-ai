import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Candent AI — Merkezi Yapılandırma
 *
 * Tüm base URL referansları bu dosyadan alınmalıdır.
 * Fiziksel cihazda bilgisayarın LAN IP'si buraya yazılır.
 */

// ─── Ağ yapılandırması ───
// Update this when your development machine's LAN IP changes (e.g., hotspot)
const LAN_IP = '172.20.10.3';
const BACKEND_PORT = 8000;
const LOCALHOST = 'localhost';

function getExpoHostFromManifest(): string | undefined {
  const debuggerHost =
    typeof Constants.manifest?.debuggerHost === 'string'
      ? Constants.manifest.debuggerHost
      : typeof Constants.manifest2?.debuggerHost === 'string'
      ? Constants.manifest2?.debuggerHost
      : undefined;

  if (!debuggerHost) {
    return undefined;
  }

  const [host] = debuggerHost.split(':');
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return undefined;
  }

  return host;
}

export function getApiBaseUrl(): string {
  // This function previously computed the base URL and logged on every call.
  // To avoid noisy repeated logs (causing infinite log loops when called during
  // renders), compute the base URL once below and return the memoized value.
  return API_BASE_URL;
}

// Compute API base URL once at module initialization and avoid repeated logging
const API_BASE_URL: string = (() => {
  // 1. Try to get Expo host from debugger (for development over LAN)
  const expoHost = getExpoHostFromManifest();
  if (expoHost) {
    console.log(`[Config] 🔗 Using Expo debugger host: ${expoHost}`);
    return `http://${expoHost}:${BACKEND_PORT}`;
  }

  // 2. For physical devices: Always use LAN IP
  if (Constants.isDevice) {
    console.log(`[Config] 📱 Physical device detected, using LAN IP: ${LAN_IP}`);
    return `http://${LAN_IP}:${BACKEND_PORT}`;
  }

  // 3. For simulators/emulators with specific platform handling
  if (Platform.OS === 'android') {
    console.log(`[Config] 🤖 Android simulator/emulator, using 10.0.2.2`);
    return `http://10.0.2.2:${BACKEND_PORT}`;
  }

  if (Platform.OS === 'ios') {
    console.log(`[Config] 🍎 iOS simulator detected.`);
    console.log(`[Config] 🍎 No Expo debugger host found, falling back to LAN IP: ${LAN_IP}`);
    return `http://${LAN_IP}:${BACKEND_PORT}`;
  }

  // 4. Fallback for web and unknown platforms
  console.log(`[Config] 🌐 Unknown platform (${Platform.OS}), using LAN IP: ${LAN_IP}`);
  return `http://${LAN_IP}:${BACKEND_PORT}`;
})();
