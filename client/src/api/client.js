import axios from 'axios';

const TOKEN_KEY = 'platerelay_token';
export const AUTH_LOGOUT_EVENT = 'platerelay:logout';

// Token lives in localStorage (an XSS-exposure trade-off, listed under known limitations).
export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage unavailable: session lasts until reload */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// Server error codes that mean the session itself is no longer valid.
const SESSION_CODES = new Set(['TOKEN_EXPIRED', 'INVALID_TOKEN', 'AUTH_REQUIRED']);

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 60000, // free hosting can need about a minute to wake up
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const code = error.response?.data?.error?.code;
    if (error.response?.status === 401 && SESSION_CODES.has(code) && tokenStore.get()) {
      tokenStore.clear();
      window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
    }
    return Promise.reject(error);
  }
);

// Turns any Axios error into { message, code, fields } for forms and toasts.
export function parseError(err) {
  const e = err?.response?.data?.error;
  if (e) {
    const fields = {};
    if (Array.isArray(e.details)) {
      e.details.forEach((d) => {
        if (d.field && !fields[d.field]) fields[d.field] = d.message;
      });
    }
    return { message: e.message || 'Something went wrong', code: e.code, fields, details: e.details };
  }
  if (!err?.response) {
    return {
      message:
        'Cannot reach the server. If the app was idle it can take about a minute to wake up, so please try again.',
      code: 'NETWORK',
      fields: {},
    };
  }
  return { message: 'Something went wrong', code: 'UNKNOWN', fields: {} };
}