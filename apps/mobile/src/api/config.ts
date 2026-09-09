import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** The port `func start` uses by default. */
const API_PORT = 7071;

/**
 * Where the API lives, which is not the same answer on every platform.
 *
 * On web the browser and the API share a machine, so localhost is correct.
 * On a phone it is not: localhost there means the phone itself, and the API is
 * on the development machine. Expo already knows that machine's address,
 * because it is the host that served the JavaScript bundle - so the phone can
 * derive it rather than having an IP hardcoded for it.
 *
 * EXPO_PUBLIC_API_URL overrides all of this, for a deployed API or an
 * unusual network.
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;

  if (configured) {
    return configured.replace(/\/$/, '');
  }

  if (Platform.OS === 'web') {
    return `http://localhost:${API_PORT}/api`;
  }

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.split(':')[0];

  if (host) {
    return `http://${host}:${API_PORT}/api`;
  }

  return `http://localhost:${API_PORT}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();
