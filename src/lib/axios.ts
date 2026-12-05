import axios from "axios";

// Same-origin API base URL (/api in Vercel Services deployment)
const rawBaseUrl = process.env.NEXT_PUBLIC_API_URL || "/api";
const normalizedBaseUrl = rawBaseUrl.length > 1 && rawBaseUrl.endsWith("/")
  ? rawBaseUrl.slice(0, -1)
  : rawBaseUrl;

const api = axios.create({
  baseURL: normalizedBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});


// Attach JWT token from localStorage as Bearer token on every request
api.interceptors.request.use(
  (config) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token && token !== "undefined" && token !== "null" && token !== "http-only-cookie") {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for handling auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user-storage");
      }
    }
    return Promise.reject(error);
  }
);

export { api };
