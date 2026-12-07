import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (Platform.OS === 'web') {
    return envUrl || 'http://localhost:5000/api';
  }

  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0]?.trim();
  if (host) {
    return `http://${host}:5000/api`;
  }

  return envUrl || 'http://localhost:5000/api';
}

export const API_BASE_URL = getApiBaseUrl();

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status: number | undefined = error?.response?.status;
    const serverMessage: string | undefined =
      typeof error?.response?.data?.message === 'string' && error.response.data.message.trim()
        ? error.response.data.message.trim()
        : undefined;

    if (serverMessage) {
      if (serverMessage === 'Invalid credentials') {
        return Promise.reject(new Error('Email hoặc mật khẩu không chính xác (Invalid credentials)'));
      }
      return Promise.reject(new Error(status ? `[${status}] ${serverMessage}` : serverMessage));
    }

    if (error?.code === 'ECONNABORTED' || String(error?.message || '').includes('timeout')) {
      return Promise.reject(
        new Error(`Kết nối tới máy chủ quá thời gian (${API_BASE_URL}). Vui lòng kiểm tra Backend đã chạy chưa.`)
      );
    }

    if (!error?.response) {
      return Promise.reject(
        new Error(`Không thể kết nối tới máy chủ API (${API_BASE_URL}). Vui lòng kiểm tra Backend hoặc mạng LAN.`)
      );
    }

    const fallback = status
      ? `Lỗi máy chủ (HTTP ${status}): ${error?.response?.statusText || error?.message || 'Request failed'}`
      : error?.message || 'Yêu cầu thất bại';
    return Promise.reject(new Error(fallback));
  }
);
