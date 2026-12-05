import { DatabaseProvider, PgDatabaseProvider } from "./config/database";
import { RazorpayGateway, RazorpayGatewayImpl } from "./config/razorpay";
import { AddressController } from "./controllers/AddressController";
import { AdminOrderController } from "./controllers/AdminOrderController";
import { AdminUserController } from "./controllers/AdminUserController";
import { AuthController } from "./controllers/AuthController";
import { CartController } from "./controllers/CartController";
import { CategoryController } from "./controllers/CategoryController";
import { DashboardController } from "./controllers/DashboardController";
import { MediaContentController } from "./controllers/MediaContentController";
import { OrderController } from "./controllers/OrderController";
import { PaymentController } from "./controllers/PaymentController";
import { ProductController } from "./controllers/ProductController";
import { PgAddressRepository } from "./repositories/AddressRepository";
import { PgCartItemsRepository } from "./repositories/CartItemsRepository";
import { PgCartRepository } from "./repositories/CartRepository";
import { PgCategoryRepository } from "./repositories/CategoryRepository";
import { PgMediaContentRepository } from "./repositories/MediaContentRepository";
import { PgOrderRepository } from "./repositories/OrderRepository";
import { PgPaymentRepository } from "./repositories/PaymentRepository";
import { PgProductRepository } from "./repositories/ProductRepository";
import { PgUserRepository } from "./repositories/UserRepository";
import {
  IAddressRepository,
  ICartItemsRepository,
  ICartRepository,
  ICategoryRepository,
  IMediaContentRepository,
  IOrderRepository,
  IPaymentRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
} from "./repositories/interfaces";
import { JwtUtils } from "./security/jwtUtils";
import { PasswordEncoder } from "./security/passwordEncoder";
import { AddressService } from "./services/AddressService";
import { AdminOrderService } from "./services/AdminOrderService";
import { AdminUserService } from "./services/AdminUserService";
import { AuthService } from "./services/AuthService";
import { CartService } from "./services/CartService";
import { CategoryService } from "./services/CategoryService";
import { CloudinaryService, ICloudinaryService } from "./services/CloudinaryService";
import { DashboardService } from "./services/DashboardService";
import { IMailService, MailService } from "./services/MailService";
import { MediaContentService } from "./services/MediaContentService";
import { OrderService } from "./services/OrderService";
import { PaymentService } from "./services/PaymentService";
import { ProductService } from "./services/ProductService";
import { ReportService } from "./services/ReportService";

export interface ContainerDependencies {
  txRunner: ITransactionRunner;
  userRepository: IUserRepository;
  addressRepository: IAddressRepository;
  categoryRepository: ICategoryRepository;
  productRepository: IProductRepository;
  cartRepository: ICartRepository;
  cartItemsRepository: ICartItemsRepository;
  orderRepository: IOrderRepository;
  paymentRepository: IPaymentRepository;
  mediaContentRepository: IMediaContentRepository;
  mailService?: IMailService;
  cloudinaryService?: ICloudinaryService;
  razorpayGateway?: RazorpayGateway;
  jwtUtils?: JwtUtils;
}

export function buildPgDependencies(db?: DatabaseProvider): ContainerDependencies {
  const provider = db ?? new PgDatabaseProvider();
  return {
    txRunner: provider,
    userRepository: new PgUserRepository(provider),
    addressRepository: new PgAddressRepository(provider),
    categoryRepository: new PgCategoryRepository(provider),
    productRepository: new PgProductRepository(provider),
    cartRepository: new PgCartRepository(provider),
    cartItemsRepository: new PgCartItemsRepository(provider),
    orderRepository: new PgOrderRepository(provider),
    paymentRepository: new PgPaymentRepository(provider),
    mediaContentRepository: new PgMediaContentRepository(provider),
  };
}

export function createContainer(deps: ContainerDependencies) {
  const jwtUtils = deps.jwtUtils ?? new JwtUtils();
  const passwordEncoder = new PasswordEncoder();
  const mailService = deps.mailService ?? new MailService();
  const cloudinaryService = deps.cloudinaryService ?? new CloudinaryService();
  const razorpayGateway = deps.razorpayGateway ?? new RazorpayGatewayImpl();

  const authService = new AuthService(
    deps.txRunner,
    deps.userRepository,
    deps.addressRepository,
    deps.cartRepository,
    deps.cartItemsRepository,
    passwordEncoder,
    jwtUtils,
    mailService
  );
  const addressService = new AddressService(
    deps.txRunner,
    deps.userRepository,
    deps.addressRepository
  );
  const categoryService = new CategoryService(
    deps.categoryRepository,
    deps.productRepository
  );
  const productService = new ProductService(
    deps.txRunner,
    deps.productRepository,
    deps.categoryRepository,
    cloudinaryService
  );
  const cartService = new CartService(
    deps.txRunner,
    deps.userRepository,
    deps.cartRepository,
    deps.productRepository,
    deps.cartItemsRepository
  );
  const orderService = new OrderService(
    deps.txRunner,
    deps.userRepository,
    deps.orderRepository,
    deps.productRepository,
    deps.addressRepository,
    deps.cartRepository,
    deps.paymentRepository,
    razorpayGateway
  );
  const paymentService = new PaymentService(
    deps.txRunner,
    deps.paymentRepository,
    deps.userRepository,
    deps.orderRepository,
    deps.productRepository,
    razorpayGateway
  );
  const dashboardService = new DashboardService(
    deps.productRepository,
    deps.orderRepository
  );
  const reportService = new ReportService(deps.orderRepository);
  const adminOrderService = new AdminOrderService(
    deps.txRunner,
    deps.orderRepository,
    deps.paymentRepository,
    deps.productRepository,
    deps.userRepository,
    paymentService
  );
  const adminUserService = new AdminUserService(
    deps.txRunner,
    deps.userRepository,
    deps.orderRepository,
    deps.cartRepository,
    deps.addressRepository
  );
  const mediaContentService = new MediaContentService(
    deps.mediaContentRepository,
    cloudinaryService
  );

  return {
    jwtUtils,
    userRepository: deps.userRepository,
    services: {
      authService,
      addressService,
      categoryService,
      productService,
      cartService,
      orderService,
      paymentService,
      dashboardService,
      reportService,
      adminOrderService,
      adminUserService,
      mediaContentService,
      cloudinaryService,
      mailService,
    },
    controllers: {
      authController: new AuthController(authService),
      addressController: new AddressController(addressService),
      categoryController: new CategoryController(categoryService),
      productController: new ProductController(productService),
      cartController: new CartController(cartService),
      orderController: new OrderController(orderService),
      paymentController: new PaymentController(paymentService),
      mediaContentController: new MediaContentController(mediaContentService, cloudinaryService),
      dashboardController: new DashboardController(dashboardService, reportService),
      adminOrderController: new AdminOrderController(adminOrderService),
      adminUserController: new AdminUserController(adminUserService),
    },
  };
}
