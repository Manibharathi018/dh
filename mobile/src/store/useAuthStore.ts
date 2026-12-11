import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { UserDTO } from "../types";

export const DEFAULT_API_URL = "https://www.dfoclothing.com/api";

const TOKEN_KEY = "dhanya_admin_token";
const USER_KEY = "dhanya_admin_user";
const API_URL_KEY = "dhanya_admin_api_url";

async function saveItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(key);
    }
    return null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

interface AuthState {
  user: UserDTO | null;
  token: string | null;
  apiUrl: string;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setApiUrl: (url: string) => Promise<void>;
  login: (user: UserDTO, token: string) => Promise<void>;
  logout: () => Promise<void>;
}

export function normalizeApiUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_API_URL;
  return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  apiUrl: DEFAULT_API_URL,
  hydrated: false,

  hydrate: async () => {
    try {
      const [token, userJson, savedUrl] = await Promise.all([
        getItem(TOKEN_KEY),
        getItem(USER_KEY),
        getItem(API_URL_KEY),
      ]);
      const user = userJson ? (JSON.parse(userJson) as UserDTO) : null;
      set({
        token,
        user,
        apiUrl: savedUrl ? normalizeApiUrl(savedUrl) : DEFAULT_API_URL,
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setApiUrl: async (url: string) => {
    const normalized = normalizeApiUrl(url);
    await saveItem(API_URL_KEY, normalized);
    set({ apiUrl: normalized });
  },

  login: async (user: UserDTO, token: string) => {
    await Promise.all([
      saveItem(TOKEN_KEY, token),
      saveItem(USER_KEY, JSON.stringify(user)),
    ]);
    set({ user, token });
  },

  logout: async () => {
    await Promise.all([deleteItem(TOKEN_KEY), deleteItem(USER_KEY)]);
    set({ user: null, token: null });
  },
}));
