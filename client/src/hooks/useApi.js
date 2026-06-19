// hooks/useApi.js — Хелпер для API запросов с авторизацией
import { useAuth } from '../context/AuthContext';

const API_BASE = '/api';

export function useApi() {
  const { token, logout } = useAuth();

  const request = async (path, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    // Автоматический выход при истёкшем токене
    if (response.status === 401) {
      logout();
      throw new Error('Сессия истекла. Войдите снова');
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Ошибка запроса');
    }

    return data;
  };

  return {
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
    put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (path) => request(path, { method: 'DELETE' }),
  };
}
