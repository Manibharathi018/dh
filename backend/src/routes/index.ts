import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { AddressController } from "../controllers/AddressController";
import { AdminOrderController } from "../controllers/AdminOrderController";
import { AdminUserController } from "../controllers/AdminUserController";
import { AuthController } from "../controllers/AuthController";
import { CartController } from "../controllers/CartController";
import { CategoryController } from "../controllers/CategoryController";
import { DashboardController } from "../controllers/DashboardController";
import { MediaContentController } from "../controllers/MediaContentController";
import { OrderController } from "../controllers/OrderController";
import { PaymentController } from "../controllers/PaymentController";
import { ProductController } from "../controllers/ProductController";
import { requireAdmin, requireAuth } from "../middleware/authorize";

const upload = multer({ storage: multer.memoryStorage() });

function publicCache(seconds = 60, swr = 300) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader("Cache-Control", `public, s-maxage=${seconds}, stale-while-revalidate=${swr}`);
    next();
  };
}

export interface AppControllers {
  authController: AuthController;
  addressController: AddressController;
  categoryController: CategoryController;
  productController: ProductController;
  cartController: CartController;
  orderController: OrderController;
  paymentController: PaymentController;
  mediaContentController: MediaContentController;
  dashboardController: DashboardController;
  adminOrderController: AdminOrderController;
  adminUserController: AdminUserController;
}

export function createApiRouter(c: AppControllers): Router {
  const router = Router();

  // =========================================================================
  // Auth Routes (/auth/** — permitAll)
  // =========================================================================
  router.post("/auth/register", c.authController.registerUser);
  router.post("/auth/login", c.authController.login);
  router.post("/auth/logout", c.authController.logout);
  router.post("/auth/forgot-password", c.authController.forgotPasswordEmail);
  router.post("/auth/reset-password", c.authController.resetPassword);
  router.get("/auth/current-user", c.authController.getCurrentUser);
  router.post("/auth/verify-otp", c.authController.verifyEmailOTP);
  router.post("/auth/resend-otp", c.authController.resendVerifyEmailOTP);
  router.post("/auth/send-verification", c.authController.sendVerificationMail);

  // =========================================================================
  // Product Routes (/products/**)
  // Static paths before /:id! Public reads + filter; ADMIN for writes.
  // =========================================================================
  router.get("/products", publicCache(60, 300), c.productController.getAllProducts);
  router.get("/products/search", publicCache(30, 120), c.productController.searchProducts);
  router.get("/products/category/:category", publicCache(60, 300), c.productController.getProductsByCategory);
  router.get("/products/featured", publicCache(60, 300), c.productController.getFeaturedProducts);
  router.get("/products/recent", publicCache(60, 300), c.productController.getRecentProducts);
  router.post("/products/filter", c.productController.filterProducts);

  router.get("/products/stats/total", c.productController.getTotalProducts);
  router.get("/products/stats/out-of-stock", c.productController.getOutOfStockProducts);
  router.get("/products/stats/low-stock/count", c.productController.getLowStockProductsCount);
  router.get("/products/stats/low-stock", c.productController.getLowStockProducts);
  router.get("/products/stats/active/count", c.productController.getActiveProductsCount);
  router.get("/products/stats/inactive/count", c.productController.getInactiveProductsCount);
  router.get("/products/stats/featured/count", c.productController.getFeaturedProductsCount);
  router.get("/products/stats/category/:categoryId/count", c.productController.getProductsInCategory);

  router.get("/products/:id", c.productController.getProductById);

  router.post("/products", requireAdmin, c.productController.createProduct);
  router.put("/products", requireAdmin, c.productController.updateProduct);
  router.post(
    "/products/:id/image",
    requireAdmin,
    upload.array("file", 10),
    c.productController.addProductImages
  );
  router.delete("/products/:id", requireAdmin, c.productController.deleteProduct);
  router.put("/products/:id/feature", requireAdmin, c.productController.featureProduct);
  router.put("/products/:id/unfeature", requireAdmin, c.productController.unfeatureProduct);
  router.put("/products/:id/increase-stock", requireAdmin, c.productController.increaseStock);
  router.put("/products/:id/decrease-stock", requireAdmin, c.productController.decreaseStock);
  router.put("/products/:id/activate", requireAdmin, c.productController.activateProduct);
  router.put("/products/:id/deactivate", requireAdmin, c.productController.deactivateProduct);

  // =========================================================================
  // Category Routes (/categories/**)
  // =========================================================================
  router.get("/categories/page", publicCache(60, 300), c.categoryController.getAllCategoriesPaged);
  router.get("/categories/active", publicCache(60, 300), c.categoryController.getActiveCategories);
  router.get("/categories", publicCache(60, 300), c.categoryController.getAllCategories);
  router.get("/categories/:id", publicCache(60, 300), c.categoryController.getCategoryById);

  router.post("/categories", requireAdmin, c.categoryController.createCategory);
  router.put("/categories/:id", requireAdmin, c.categoryController.updateCategory);
  router.delete("/categories/:id", requireAdmin, c.categoryController.deleteCategory);
  router.put("/categories/:id/activate", requireAdmin, c.categoryController.activateCategory);
  router.put("/categories/:id/deactivate", requireAdmin, c.categoryController.deactivateCategory);

  // =========================================================================
  // Cart Routes (/cart/** — permitAll, supports JWT or guest_id cookie)
  // =========================================================================
  router.post("/cart/add", c.cartController.addToCart);
  router.put("/cart/items/:cartItemId", c.cartController.updateQuantity);
  router.delete("/cart/items/:cartItemId", c.cartController.removeItem);
  router.delete("/cart/clear", c.cartController.clearCart);
  router.get("/cart", c.cartController.getCart);

  // =========================================================================
  // Address Routes (/addresses/** — authenticated)
  // =========================================================================
  router.get("/addresses/my", requireAuth, c.addressController.getMyAddresses);
  router.post("/addresses", requireAuth, c.addressController.addAddress);
  router.put("/addresses/:addressId/default", requireAuth, c.addressController.setDefaultAddress);
  router.put("/addresses/:addressId", requireAuth, c.addressController.updateAddress);
  router.delete("/addresses/:addressId", requireAuth, c.addressController.deleteAddress);
  router.get("/addresses/:addressId", requireAuth, c.addressController.getAddressById);

  // =========================================================================
  // Order Routes (/orders/**)
  // =========================================================================
  router.get("/orders/my", requireAuth, c.orderController.getMyOrders);
  router.post("/orders", requireAuth, c.orderController.placeOrder);
  router.get("/orders", requireAdmin, c.orderController.getAllOrders);
  router.put("/orders/:id/status", requireAdmin, c.orderController.updateOrderStatus);
  router.put("/orders/:id/cancel", requireAuth, c.orderController.cancelOrder);
  router.delete("/orders/:id", requireAdmin, c.orderController.deleteOrder);
  router.get("/orders/:id", requireAuth, c.orderController.getOrderById);

  // =========================================================================
  // Payment Routes (/payments/** — authenticated)
  // =========================================================================
  router.get("/payments/my", requireAuth, c.paymentController.getMyPayments);
  router.get("/payments/order/:orderId", requireAuth, c.paymentController.getPaymentByOrderId);
  router.post("/payments/verify", requireAuth, c.paymentController.verifyPayment);
  router.post("/payments", requireAuth, c.paymentController.createPayment);
  router.get("/payments/:paymentId", requireAuth, c.paymentController.getPaymentById);

  // =========================================================================
  // Media Content Routes (/media/** public, /admin/media/** ADMIN)
  // =========================================================================
  router.get("/media/banners", publicCache(60, 300), c.mediaContentController.getBanners);
  router.get("/media/review-videos", publicCache(60, 300), c.mediaContentController.getReviewVideos);
  router.get("/media/experience-collection", publicCache(60, 300), c.mediaContentController.getExperienceCollection);

  router.post("/admin/media/banner", requireAdmin, c.mediaContentController.addBanner);
  router.post("/admin/media/review-video", requireAdmin, c.mediaContentController.addReviewVideo);
  router.post(
    "/admin/media/experience-collection",
    requireAdmin,
    c.mediaContentController.addExperienceCollection
  );
  router.post("/admin/media/sign", requireAdmin, c.mediaContentController.signUpload);
  router.delete("/admin/media/:id", requireAdmin, c.mediaContentController.deleteMedia);

  // =========================================================================
  // Admin Dashboard, Orders & Users Routes (/admin/** — ADMIN)
  // =========================================================================
  router.get("/admin/dashboard/totals", requireAdmin, c.dashboardController.getDashboardTotals);
  router.get("/admin/dashboard/recent-orders", requireAdmin, c.dashboardController.getRecentOrders);
  router.get("/admin/dashboard/sales/today", requireAdmin, c.dashboardController.getTodaySales);
  router.get("/admin/dashboard/sales/monthly", requireAdmin, c.dashboardController.getMonthlySales);
  router.get(
    "/admin/dashboard/sales/total-revenue",
    requireAdmin,
    c.dashboardController.getTotalRevenue
  );
  router.get(
    "/admin/dashboard/orders/status/:status",
    requireAdmin,
    c.dashboardController.getOrdersByStatus
  );
  router.get("/admin/dashboard/orders/between", requireAdmin, c.dashboardController.getOrdersBetween);

  router.post("/admin/orders/:orderId/refund", requireAdmin, c.adminOrderController.refundOrder);

  router.get("/admin/users", requireAdmin, c.adminUserController.getAllUsers);
  router.put("/admin/users/:userId/role", requireAdmin, c.adminUserController.updateUserRole);
  router.delete("/admin/users/:userId", requireAdmin, c.adminUserController.deleteUser);

  return router;
}
