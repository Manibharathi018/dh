import { Platform } from "react-native";
import { api } from "./client";
import { useAuthStore } from "../store/useAuthStore";
import {
  CategoryDTO,
  DashboardTotalsDTO,
  MediaContentDTO,
  OrderDTO,
  OrderStatus,
  PageResponse,
  PaymentDTO,
  ProductDTO,
  SignedUploadParams,
  UserDTO,
  UserRole,
} from "../types";

export interface ProductFilterPayload {
  keyword?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  active?: boolean;
}

export interface PickedMediaFile {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

function normalizePickedFile(
  file: PickedMediaFile,
  fallbackName: string,
  resourceType: "image" | "video"
): { uri: string; name: string; type: string } {
  const defaultExt = resourceType === "video" ? "mp4" : "jpg";
  const defaultMime = resourceType === "video" ? "video/mp4" : "image/jpeg";

  let rawUri = file.uri;
  if (
    Platform.OS === "android" &&
    rawUri &&
    !rawUri.startsWith("file://") &&
    !rawUri.startsWith("content://") &&
    !rawUri.startsWith("http://") &&
    !rawUri.startsWith("https://") &&
    !rawUri.startsWith("data:")
  ) {
    rawUri = `file://${rawUri}`;
  }

  let mimeType = (file.mimeType || "").trim().toLowerCase();
  if (!mimeType || !mimeType.includes("/")) {
    const extMatch = rawUri.split("?")[0].match(/\.([a-z0-9]+)$/i);
    const ext = extMatch?.[1]?.toLowerCase();
    if (ext === "png") mimeType = "image/png";
    else if (ext === "webp") mimeType = "image/webp";
    else if (ext === "gif") mimeType = "image/gif";
    else if (ext === "heic" || ext === "heif") mimeType = "image/heic";
    else if (ext === "mp4") mimeType = "video/mp4";
    else if (ext === "mov") mimeType = "video/quicktime";
    else mimeType = defaultMime;
  }

  let name = (file.fileName || "").trim();
  if (!name) {
    const uriTail = rawUri.split("?")[0].split("/").pop();
    name = uriTail && uriTail.includes(".") ? uriTail : `${fallbackName}.${defaultExt}`;
  }
  if (!name.includes(".")) {
    const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || defaultExt;
    name = `${name}.${ext}`;
  }

  return { uri: rawUri, name, type: mimeType };
}

async function appendFileToFormData(
  formData: FormData,
  fieldName: string,
  file: PickedMediaFile,
  fallbackName: string,
  resourceType: "image" | "video"
): Promise<void> {
  const normalized = normalizePickedFile(file, fallbackName, resourceType);
  if (Platform.OS === "web") {
    const blobRes = await fetch(normalized.uri);
    const blob = await blobRes.blob();
    formData.append(fieldName, blob, normalized.name);
    return;
  }
  formData.append(fieldName, {
    uri: normalized.uri,
    name: normalized.name,
    type: normalized.type,
  } as unknown as Blob);
}

export const mobileApi = {
  // =========================================================================
  // Health & Auth (Public + Session)
  // =========================================================================
  getHealth: async (): Promise<{ status: string; runtime?: string }> => {
    const res = await api.get("/health");
    return res.data;
  },

  login: async (userNameOrPhoneNumber: string, password: string): Promise<UserDTO> => {
    const res = await api.post<UserDTO>("/auth/login", {
      userNameOrPhoneNumber,
      password,
    });
    return res.data;
  },

  logout: async (): Promise<void> => {
    await api.post("/auth/logout");
  },

  getCurrentUser: async (): Promise<UserDTO> => {
    const res = await api.get<UserDTO>("/auth/current-user");
    return res.data;
  },

  forgotPassword: async (email: string): Promise<void> => {
    await api.post(`/auth/forgot-password?email=${encodeURIComponent(email)}`);
  },

  resetPassword: async (newPassword: string, confirmPassword: string, otp: string): Promise<void> => {
    await api.post("/auth/reset-password", { newPassword, confirmPassword, otp });
  },

  // =========================================================================
  // Dashboard & Reports (Admin)
  // =========================================================================
  getDashboardTotals: async (): Promise<DashboardTotalsDTO> => {
    const res = await api.get<DashboardTotalsDTO>("/admin/dashboard/totals");
    return res.data;
  },

  getRecentOrders: async (limit = 5): Promise<OrderDTO[]> => {
    const res = await api.get<OrderDTO[]>("/admin/dashboard/recent-orders", {
      params: { limit },
    });
    return res.data;
  },

  getTodaySales: async (): Promise<number> => {
    const res = await api.get<number>("/admin/dashboard/sales/today");
    return res.data;
  },

  getMonthlySales: async (): Promise<number> => {
    const res = await api.get<number>("/admin/dashboard/sales/monthly");
    return res.data;
  },

  getTotalRevenue: async (): Promise<number> => {
    const res = await api.get<number>("/admin/dashboard/sales/total-revenue");
    return res.data;
  },

  getDashboardOrdersByStatus: async (status: OrderStatus): Promise<OrderDTO[]> => {
    const res = await api.get<OrderDTO[]>(`/admin/dashboard/orders/status/${status}`);
    return res.data;
  },

  getOrdersBetween: async (startDate: string, endDate: string): Promise<OrderDTO[]> => {
    const res = await api.get<OrderDTO[]>("/admin/dashboard/orders/between", {
      params: { startDate, endDate },
    });
    return res.data;
  },

  // =========================================================================
  // Products (Public Reads + Stats + Admin Mutations)
  // =========================================================================
  getAllProducts: async (page = 0, size = 100, sort?: string): Promise<PageResponse<ProductDTO>> => {
    const res = await api.get<PageResponse<ProductDTO>>("/products", {
      params: { page, size, ...(sort ? { sort } : {}) },
    });
    return res.data;
  },

  getProductById: async (id: number): Promise<ProductDTO> => {
    const res = await api.get<ProductDTO>(`/products/${id}`);
    return res.data;
  },

  searchProducts: async (query: string, page = 0, size = 50): Promise<PageResponse<ProductDTO>> => {
    const res = await api.get<PageResponse<ProductDTO>>("/products/search", {
      params: { query, page, size },
    });
    return res.data;
  },

  getProductsByCategory: async (category: string, page = 0, size = 50): Promise<PageResponse<ProductDTO>> => {
    const res = await api.get<PageResponse<ProductDTO>>(
      `/products/category/${encodeURIComponent(category)}`,
      { params: { page, size } }
    );
    return res.data;
  },

  getFeaturedProducts: async (): Promise<ProductDTO[]> => {
    const res = await api.get<ProductDTO[]>("/products/featured");
    return res.data;
  },

  getRecentProducts: async (page = 0, size = 20): Promise<PageResponse<ProductDTO>> => {
    const res = await api.get<PageResponse<ProductDTO>>("/products/recent", {
      params: { page, size },
    });
    return res.data;
  },

  filterProducts: async (filter: ProductFilterPayload, page = 0, size = 50): Promise<PageResponse<ProductDTO>> => {
    const res = await api.post<PageResponse<ProductDTO>>("/products/filter", filter, {
      params: { page, size },
    });
    return res.data;
  },

  getProductStats: async (threshold = 5) => {
    const [total, outOfStock, lowStockCount, lowStockItems, active, inactive, featured] =
      await Promise.all([
        api.get<number>("/products/stats/total").then((r) => r.data),
        api.get<number>("/products/stats/out-of-stock").then((r) => r.data),
        api.get<number>("/products/stats/low-stock/count", { params: { threshold } }).then((r) => r.data),
        api.get<ProductDTO[]>("/products/stats/low-stock", { params: { threshold } }).then((r) => r.data),
        api.get<number>("/products/stats/active/count").then((r) => r.data),
        api.get<number>("/products/stats/inactive/count").then((r) => r.data),
        api.get<number>("/products/stats/featured/count").then((r) => r.data),
      ]);
    return { total, outOfStock, lowStockCount, lowStockItems, active, inactive, featured };
  },

  getProductsCountInCategory: async (categoryId: number): Promise<number> => {
    const res = await api.get<number>(`/products/stats/category/${categoryId}/count`);
    return res.data;
  },

  createProduct: async (product: ProductDTO): Promise<ProductDTO> => {
    const res = await api.post<ProductDTO>("/products", product);
    return res.data;
  },

  updateProduct: async (product: ProductDTO): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>("/products", product);
    return res.data;
  },

  uploadProductImagesDirectToBackend: async (
    productId: number,
    files: PickedMediaFile[]
  ): Promise<ProductDTO> => {
    if (files.length === 0) {
      throw new Error("No images selected for upload.");
    }
    const { apiUrl, token } = useAuthStore.getState();
    const formData = new FormData();
    for (let idx = 0; idx < files.length; idx++) {
      await appendFileToFormData(formData, "file", files[idx], `product-${idx}`, "image");
    }

    // Use fetch without an explicit Content-Type header so React Native / OkHttp
    // generates the proper `multipart/form-data; boundary=...` header automatically.
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${apiUrl}/products/${productId}/image`, {
      method: "POST",
      headers,
      body: formData,
    });
    const rawText = await res.text();
    let parsed: ProductDTO | { message?: string } | null = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const errMsg =
        (parsed && typeof parsed === "object" && "message" in parsed && parsed.message) ||
        rawText ||
        `Image upload failed (HTTP ${res.status})`;
      throw new Error(errMsg);
    }
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid response from server after image upload.");
    }
    return parsed as ProductDTO;
  },

  deleteProduct: async (id: number): Promise<void> => {
    await api.delete(`/products/${id}`);
  },

  featureProduct: async (id: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/feature`);
    return res.data;
  },

  unfeatureProduct: async (id: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/unfeature`);
    return res.data;
  },

  increaseStock: async (id: number, quantity: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/increase-stock`, undefined, {
      params: { quantity },
    });
    return res.data;
  },

  decreaseStock: async (id: number, quantity: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/decrease-stock`, undefined, {
      params: { quantity },
    });
    return res.data;
  },

  activateProduct: async (id: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/activate`);
    return res.data;
  },

  deactivateProduct: async (id: number): Promise<ProductDTO> => {
    const res = await api.put<ProductDTO>(`/products/${id}/deactivate`);
    return res.data;
  },

  // =========================================================================
  // Categories (Public Reads + Admin Mutations)
  // =========================================================================
  getAllCategories: async (): Promise<CategoryDTO[]> => {
    const res = await api.get<CategoryDTO[]>("/categories");
    return res.data;
  },

  getActiveCategories: async (): Promise<CategoryDTO[]> => {
    const res = await api.get<CategoryDTO[]>("/categories/active");
    return res.data;
  },

  getCategoriesPaged: async (page = 0, size = 50): Promise<PageResponse<CategoryDTO>> => {
    const res = await api.get<PageResponse<CategoryDTO>>("/categories/page", {
      params: { page, size },
    });
    return res.data;
  },

  getCategoryById: async (id: number): Promise<CategoryDTO> => {
    const res = await api.get<CategoryDTO>(`/categories/${id}`);
    return res.data;
  },

  createCategory: async (category: CategoryDTO): Promise<CategoryDTO> => {
    const res = await api.post<CategoryDTO>("/categories", category);
    return res.data;
  },

  updateCategory: async (id: number, category: CategoryDTO): Promise<CategoryDTO> => {
    const res = await api.put<CategoryDTO>(`/categories/${id}`, category);
    return res.data;
  },

  deleteCategory: async (id: number): Promise<void> => {
    await api.delete(`/categories/${id}`);
  },

  activateCategory: async (id: number): Promise<CategoryDTO> => {
    const res = await api.put<CategoryDTO>(`/categories/${id}/activate`);
    return res.data;
  },

  deactivateCategory: async (id: number): Promise<CategoryDTO> => {
    const res = await api.put<CategoryDTO>(`/categories/${id}/deactivate`);
    return res.data;
  },

  // =========================================================================
  // Orders & Payments (Admin + Order Inspection)
  // =========================================================================
  getAllOrders: async (page = 0, size = 30): Promise<PageResponse<OrderDTO>> => {
    const res = await api.get<PageResponse<OrderDTO>>("/orders", {
      params: { page, size },
    });
    return res.data;
  },

  getOrderById: async (id: number): Promise<OrderDTO> => {
    const res = await api.get<OrderDTO>(`/orders/${id}`);
    return res.data;
  },

  updateOrderStatus: async (id: number, status: OrderStatus): Promise<OrderDTO> => {
    const res = await api.put<OrderDTO>(`/orders/${id}/status`, undefined, {
      params: { status },
    });
    return res.data;
  },

  cancelOrder: async (id: number): Promise<OrderDTO> => {
    const res = await api.put<OrderDTO>(`/orders/${id}/cancel`);
    return res.data;
  },

  deleteOrder: async (id: number): Promise<void> => {
    await api.delete(`/orders/${id}`);
  },

  refundOrder: async (orderId: number): Promise<OrderDTO | string> => {
    const res = await api.post(`/admin/orders/${orderId}/refund`);
    return res.data;
  },

  getPaymentByOrderId: async (orderId: number): Promise<PaymentDTO> => {
    const res = await api.get<PaymentDTO>(`/payments/order/${orderId}`);
    return res.data;
  },

  getPaymentById: async (paymentId: number): Promise<PaymentDTO> => {
    const res = await api.get<PaymentDTO>(`/payments/${paymentId}`);
    return res.data;
  },

  // =========================================================================
  // Media & Signed Cloudinary Uploads (Public Reads + Admin Mutations)
  // =========================================================================
  getBanners: async (): Promise<MediaContentDTO[]> => {
    const res = await api.get<MediaContentDTO[]>("/media/banners");
    return res.data;
  },

  getReviewVideos: async (): Promise<MediaContentDTO[]> => {
    const res = await api.get<MediaContentDTO[]>("/media/review-videos");
    return res.data;
  },

  getExperienceCollection: async (): Promise<MediaContentDTO[]> => {
    const res = await api.get<MediaContentDTO[]>("/media/experience-collection");
    return res.data;
  },

  signMediaUpload: async (folder = "dhanya"): Promise<SignedUploadParams> => {
    const res = await api.post<SignedUploadParams>("/admin/media/sign", { folder });
    return res.data;
  },

  uploadPickedMediaToCloudinary: async (
    file: PickedMediaFile,
    folder: string,
    resourceType: "image" | "video" = "image"
  ): Promise<string> => {
    const signed = await mobileApi.signMediaUpload(folder);
    if (!signed?.cloudName || !signed?.apiKey || !signed?.signature) {
      throw new Error("Invalid Cloudinary upload signature from server.");
    }

    const formData = new FormData();
    await appendFileToFormData(formData, "file", file, "upload", resourceType);
    formData.append("api_key", signed.apiKey);
    formData.append("timestamp", String(signed.timestamp));
    formData.append("signature", signed.signature);
    if (signed.folder) {
      formData.append("folder", signed.folder);
    }

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${signed.cloudName}/${resourceType}/upload`,
      { method: "POST", body: formData }
    );
    const rawText = await res.text();
    let data: { secure_url?: string; error?: { message?: string } } | null = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    if (!res.ok || !data?.secure_url) {
      throw new Error(
        data?.error?.message || rawText || `Cloudinary upload failed (HTTP ${res.status}).`
      );
    }
    return data.secure_url;
  },

  addBanner: async (address: string): Promise<MediaContentDTO> => {
    const res = await api.post<MediaContentDTO>("/admin/media/banner", { address });
    return res.data;
  },

  addReviewVideo: async (address: string): Promise<MediaContentDTO> => {
    const res = await api.post<MediaContentDTO>("/admin/media/review-video", { address });
    return res.data;
  },

  addExperienceCollection: async (address: string): Promise<MediaContentDTO> => {
    const res = await api.post<MediaContentDTO>("/admin/media/experience-collection", { address });
    return res.data;
  },

  deleteMedia: async (id: number): Promise<void> => {
    await api.delete(`/admin/media/${id}`);
  },

  // =========================================================================
  // Users (Admin)
  // =========================================================================
  getAllUsers: async (): Promise<UserDTO[]> => {
    const res = await api.get<UserDTO[]>("/admin/users");
    return res.data;
  },

  updateUserRole: async (userId: number, role: UserRole): Promise<UserDTO> => {
    const res = await api.put<UserDTO>(`/admin/users/${userId}/role`, undefined, {
      params: { role },
    });
    return res.data;
  },

  deleteUser: async (userId: number): Promise<void> => {
    await api.delete(`/admin/users/${userId}`);
  },
};
