-- ============================================================================
-- 001_initial_schema.sql
-- Migration from Spring Boot JPA/Hibernate MySQL schema to Supabase PostgreSQL
-- Preserves all 10 entities, relationships, constraints, defaults, and indexes.
-- ============================================================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255),
  user_name VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255),
  role VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  registration_completed BOOLEAN NOT NULL DEFAULT FALSE,
  phone_number VARCHAR(50),
  email_verification_otp VARCHAR(20),
  email_verification_otp_expiry TIMESTAMPTZ,
  password_reset_otp VARCHAR(20),
  password_reset_otp_expiry TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_user_name ON users (user_name);
CREATE INDEX IF NOT EXISTS idx_users_phone_number ON users (phone_number);
CREATE INDEX IF NOT EXISTS idx_users_password_reset_otp ON users (password_reset_otp);

-- 2. ADDRESS
CREATE TABLE IF NOT EXISTS address (
  id BIGSERIAL PRIMARY KEY,
  door_number VARCHAR(100),
  street VARCHAR(255),
  city VARCHAR(100),
  district VARCHAR(100),
  state VARCHAR(100),
  pin_code VARCHAR(20),
  users_address BIGINT REFERENCES users(id) ON DELETE CASCADE,
  default_address BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_address_users_address ON address (users_address);

-- 3. CATEGORY
CREATE TABLE IF NOT EXISTS category (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255),
  parent_id BIGINT REFERENCES category(id) ON DELETE SET NULL,
  description TEXT,
  image_url TEXT,
  address TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_category_name_lower ON category (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_category_slug ON category (slug);
CREATE INDEX IF NOT EXISTS idx_category_parent_id ON category (parent_id);
CREATE INDEX IF NOT EXISTS idx_category_active ON category (active);

-- 4. PRODUCT
CREATE TABLE IF NOT EXISTS product (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  price DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount_percentage DOUBLE PRECISION NOT NULL DEFAULT 0,
  images TEXT,
  description TEXT,
  quantity INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  category_id BIGINT REFERENCES category(id) ON DELETE RESTRICT,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  has_dress_sizes BOOLEAN NOT NULL DEFAULT FALSE,
  has_shoe_sizes BOOLEAN NOT NULL DEFAULT FALSE,
  size_s_quantity INTEGER NOT NULL DEFAULT 0,
  size_m_quantity INTEGER NOT NULL DEFAULT 0,
  size_l_quantity INTEGER NOT NULL DEFAULT 0,
  size_xl_quantity INTEGER NOT NULL DEFAULT 0,
  size_xxl_quantity INTEGER NOT NULL DEFAULT 0,
  size_3xl_quantity INTEGER NOT NULL DEFAULT 0,
  size_4xl_quantity INTEGER NOT NULL DEFAULT 0,
  size_7_quantity INTEGER NOT NULL DEFAULT 0,
  size_8_quantity INTEGER NOT NULL DEFAULT 0,
  size_9_quantity INTEGER NOT NULL DEFAULT 0,
  size_10_quantity INTEGER NOT NULL DEFAULT 0,
  size_11_quantity INTEGER NOT NULL DEFAULT 0,
  size_12_quantity INTEGER NOT NULL DEFAULT 0,
  size_13_quantity INTEGER NOT NULL DEFAULT 0,
  brand VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_category_id ON product (category_id);
CREATE INDEX IF NOT EXISTS idx_product_is_active ON product (is_active);
CREATE INDEX IF NOT EXISTS idx_product_featured_active ON product (featured, is_active);
CREATE INDEX IF NOT EXISTS idx_product_created_at ON product (created_at DESC);

-- 5. CART
CREATE TABLE IF NOT EXISTS cart (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  number_of_products INTEGER NOT NULL DEFAULT 0,
  total_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  guest_id VARCHAR(255) UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_cart_user_id ON cart (user_id);
CREATE INDEX IF NOT EXISTS idx_cart_guest_id ON cart (guest_id);

-- 6. CART_ITEMS
CREATE TABLE IF NOT EXISTS cart_items (
  id BIGSERIAL PRIMARY KEY,
  cart_id BIGINT NOT NULL REFERENCES cart(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL,
  size VARCHAR(20),
  price DOUBLE PRECISION NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items (cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_product_id ON cart_items (product_id);

-- 7. ORDERS
CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  total_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  number_of_items INTEGER NOT NULL DEFAULT 0,
  order_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
    CHECK (order_status IN ('PENDING', 'CANCELLED', 'ORDERED', 'FAILED', 'DISPATCHED')),
  users_order BIGINT REFERENCES users(id) ON DELETE SET NULL,
  shipping_door_number VARCHAR(100),
  shipping_street VARCHAR(255),
  shipping_city VARCHAR(100),
  shipping_district VARCHAR(100),
  shipping_state VARCHAR(100),
  shipping_pin_code VARCHAR(20),
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_users_order ON orders (users_order);
CREATE INDEX IF NOT EXISTS idx_orders_order_status ON orders (order_status);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON orders (placed_at DESC);

-- 8. ORDER_ITEM
CREATE TABLE IF NOT EXISTS order_item (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES product(id) ON DELETE RESTRICT,
  order_items BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL,
  size VARCHAR(20),
  price DOUBLE PRECISION NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_item_order_items ON order_item (order_items);
CREATE INDEX IF NOT EXISTS idx_order_item_product_id ON order_item (product_id);

-- 9. PAYMENT
CREATE TABLE IF NOT EXISTS payment (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  payment_method VARCHAR(30) NOT NULL DEFAULT 'RAZORPAY'
    CHECK (payment_method IN ('RAZORPAY')),
  payment_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
  price DOUBLE PRECISION NOT NULL,
  razor_pay_order_id VARCHAR(255) UNIQUE,
  razor_pay_payment_id VARCHAR(255),
  razor_pay_signature VARCHAR(512),
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS idx_payment_razor_pay_order_id ON payment (razor_pay_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_order_id ON payment (order_id);

-- 10. MEDIA_CONTENT
CREATE TABLE IF NOT EXISTS media_content (
  id BIGSERIAL PRIMARY KEY,
  address TEXT NOT NULL,
  isbannerimage BOOLEAN NOT NULL DEFAULT FALSE,
  isreviewvideo BOOLEAN NOT NULL DEFAULT FALSE,
  isexperiencecollection BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_media_content_single_type CHECK (
    (CASE WHEN isbannerimage THEN 1 ELSE 0 END) +
    (CASE WHEN isreviewvideo THEN 1 ELSE 0 END) +
    (CASE WHEN isexperiencecollection THEN 1 ELSE 0 END) = 1
  )
);
