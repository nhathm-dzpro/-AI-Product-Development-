import { api } from './api';
import type { User } from '../types';

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const authService = {
  async login(identifier: string, password: string): Promise<AuthResponse> {
    const trimmed = identifier.trim();
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', {
      identifier: trimmed,
      email: trimmed,
      password,
    });
    return res.data.data;
  },
  async register(
    name: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<AuthResponse> {
    const payload: { name: string; email: string; password: string; phone?: string } = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    };
    if (phone && phone.trim()) {
      payload.phone = phone.trim();
    }
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/register', payload);
    return res.data.data;
  },
  async me(): Promise<User> {
    const res = await api.get<ApiResponse<User>>('/auth/me');
    return res.data.data;
  },
};
