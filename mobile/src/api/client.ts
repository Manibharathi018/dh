import axios from "axios";
import { useAuthStore } from "../store/useAuthStore";

export const api = axios.create({
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const { apiUrl, token } = useAuthStore.getState();
  config.baseURL = apiUrl;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown, fallback = "Request failed"): string {
  const anyErr = err as {
    response?: { data?: { message?: string } | string };
    message?: string;
  };
  if (typeof anyErr?.response?.data === "string" && anyErr.response.data.trim()) {
    return anyErr.response.data;
  }
  if (
    anyErr?.response?.data &&
    typeof anyErr.response.data === "object" &&
    anyErr.response.data.message
  ) {
    return anyErr.response.data.message;
  }
  return anyErr?.message || fallback;
}
