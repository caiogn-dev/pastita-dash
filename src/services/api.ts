import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/authStore';
import { buildAuthHeader } from './tokenStorage';
import { queryClient } from '../lib/queryClient';
import { aoGravar } from '../lib/gravouAtualiza';

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAutoLogout?: boolean;
  }
}

const API_BASE_URL = import.meta.env.VITE_API_URL || (
  import.meta.env.DEV ? 'http://localhost:8000/api/v1' : (() => { throw new Error('[Config] VITE_API_URL não definida em produção'); })()
);

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,  // Reduced from 30s to 15s for faster failure detection + retry
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token-based auth — cookies not needed for API requests
// withCredentials was removed: it caused cross-origin issues and is unnecessary
// since all auth is done via Authorization header (not session cookies)

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Fonte única de token: tokenStorage (zustand + fallback de hydration).
    // Backend é DRF Token Auth — header sempre `Token <key>`.
    const authHeader = buildAuthHeader();
    if (authHeader) {
      config.headers.Authorization = authHeader;
    }

    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    // Gravou → a tela mostra o estado real sem F5 (lib/gravouAtualiza.ts).
    aoGravar(queryClient, response.config?.method, response.config?.url);
    return response;
  },
  (error: AxiosError) => {
    const httpStatus = error.response?.status;
    const errorData = error.response?.data as { code?: string } | undefined;
    const errorCode = errorData?.code;
    const requestUrl = error.config?.url || '';

    // Logout on 401 only if:
    // 1. The request actually had an Authorization header (token was sent)
    // 2. It's not a login/register endpoint (those return 401 for invalid credentials)
    // 3. skipAutoLogout flag is not set on the request
    const hadAuthHeader = Boolean(error.config?.headers?.Authorization);
    const isAuthEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
    const skipAutoLogout = Boolean(error.config?.skipAutoLogout);

    if (
      !skipAutoLogout &&
      (httpStatus === 401 || errorCode === 'token_not_valid') &&
      hadAuthHeader &&
      !isAuthEndpoint
    ) {
      // Guarda contra duplo-logout: várias respostas 401 em voo disparavam
      // logout repetido (e limpeza de stores) mesmo já deslogado.
      const auth = useAuthStore.getState();
      if (auth.isAuthenticated) {
        auth.logout(); // also clears chatStore + rootStore
        try {
          delete api.defaults.headers.common.Authorization;
        } catch {
          /* ignore */
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Helpers para uploads multipart — o interceptor de request já remove Content-Type
// automaticamente quando config.data é uma instância de FormData
export const postForm = (url: string, data: FormData, config?: Parameters<typeof api.post>[2]) =>
  api.post(url, data, config);

export const patchForm = (url: string, data: FormData, config?: Parameters<typeof api.patch>[2]) =>
  api.patch(url, data, config);

// Allow immediate setting/clearing of the Authorization header.
// O interceptor já lê da fonte única a cada request; isto só cobre o intervalo
// até o zustand persistir o token recém-recebido no login.
export const setAuthToken = (token: string | null): void => {
  const header = buildAuthHeader(token);
  if (header) {
    api.defaults.headers.common.Authorization = header;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

// Helper function to handle API errors
const stringifyApiErrorValue = (value: unknown): string | null => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => stringifyApiErrorValue(item))
      .filter((item): item is string => Boolean(item));
    return parts.length > 0 ? parts.join(', ') : null;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    // `details` PRIMEIRO: o handler do backend responde sempre com o mesmo
    // `message: "Invalid data provided."` e põe o campo culpado em `details`.
    // Lendo `message` antes, o painel mostrava a frase genérica e engolia a
    // única informação acionável — foi o que a dona da loja viu ao tentar
    // lançar o pedido da Aline pelo PDV em 11/ago.
    const nestedMessage =
      stringifyApiErrorValue(record.details) ||
      stringifyApiErrorValue(record.message) ||
      stringifyApiErrorValue(record.detail) ||
      stringifyApiErrorValue(record.error);
    if (nestedMessage) return nestedMessage;

    // `{}` é ausência de erro, não erro: sem isto um `details: {}` vazio
    // vencia a mensagem de verdade e o painel exibia a string "{}".
    if (Object.keys(record).length === 0) return null;

    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
};

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    }
    const data = error.response.data;
    // 502/503/504 de deploy: o nginx responde uma página HTML, que virava o
    // texto do toast. JSON com mensagem do backend (um 500 tratado) segue valendo.
    const corpoSemMensagem = !data || typeof data === 'string';
    if (error.response.status >= 500 && corpoSemMensagem) {
      return 'Servidor indisponível no momento. Tente de novo em instantes.';
    }
    return (
      stringifyApiErrorValue(data?.error) ||
      stringifyApiErrorValue(data?.message) ||
      stringifyApiErrorValue(data?.detail) ||
      stringifyApiErrorValue(data) ||
      error.message ||
      'Algo deu errado. Tente de novo.'
    );
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Algo deu errado. Tente de novo.';
};

/**
 * Normalize paginated response from Django REST Framework
 * Handles both paginated ({ results: [], count, next, previous }) and direct array responses
 */
export function normalizePaginatedResponse<T>(data: unknown): T[] {
  if (!data) {
    return [];
  }

  // If it's a paginated response, return results array
  if (typeof data === 'object' && data !== null && 'results' in data) {
    const results = (data as { results: unknown }).results;
    if (Array.isArray(results)) {
      return results as T[];
    }
  }

  // If it's a direct array, return it
  if (Array.isArray(data)) {
    return data as T[];
  }

  // Log unexpected format — avoid logging data which may contain sensitive fields
  console.error('[API] Unexpected response format (type:', typeof data, ')');
  return [];
}

export function normalizePaginatedEnvelope<T>(data: unknown): {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
} {
  if (typeof data === 'object' && data !== null && 'results' in data) {
    const envelope = data as {
      count?: unknown;
      next?: unknown;
      previous?: unknown;
      results?: unknown;
    };
    const results = Array.isArray(envelope.results) ? envelope.results as T[] : [];
    return {
      count: typeof envelope.count === 'number' ? envelope.count : results.length,
      next: typeof envelope.next === 'string' ? envelope.next : null,
      previous: typeof envelope.previous === 'string' ? envelope.previous : null,
      results,
    };
  }

  if (Array.isArray(data)) {
    return {
      count: data.length,
      next: null,
      previous: null,
      results: data as T[],
    };
  }

  console.error('[API] Unexpected paginated response format (type:', typeof data, ')');
  return {
    count: 0,
    next: null,
    previous: null,
    results: [],
  };
}
