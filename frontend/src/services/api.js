import axios from 'axios';

const DEFAULT_PROD_API = 'https://e-booknest-production.up.railway.app';
const rawBase =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000' : DEFAULT_PROD_API);

export const API_BASE_URL = String(rawBase).replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 25000
});

// Attach JWT to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ebooknest_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Centralize 401 handling — bounce to login if session expired
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('ebooknest_token');
      localStorage.removeItem('ebooknest_user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const fileUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};

export function extractErrorMessage(err, fallback = 'Unable to connect to the server. Please try again.') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') return 'Request timed out. The server may be waking up — please retry.';
  if (err?.message === 'Network Error') {
    return `Cannot reach backend server (${API_BASE_URL}). Please verify the API service is online.`;
  }
  return err?.message || fallback;
}

export default api;
