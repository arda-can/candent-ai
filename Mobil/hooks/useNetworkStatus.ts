import { useEffect, useState } from 'react';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

interface NetworkState {
  isOnline: boolean;
  isWifi: boolean;
  type: string;
}

export const useNetworkStatus = (): NetworkState => {
  const netInfo = useNetInfo();
  const [state, setState] = useState<NetworkState>({
    isOnline: true,
    isWifi: false,
    type: 'unknown',
  });

  useEffect(() => {
    // Check current status on mount
    NetInfo.fetch().then((info) => {
      setState({
        isOnline: info.isConnected || false,
        isWifi: info.type === 'wifi',
        type: info.type || 'unknown',
      });
    });

    // Listen for changes
    const unsubscribe = NetInfo.addEventListener((info) => {
      setState({
        isOnline: info.isConnected || false,
        isWifi: info.type === 'wifi',
        type: info.type || 'unknown',
      });
    });

    return () => unsubscribe();
  }, []);

  return state;
};
