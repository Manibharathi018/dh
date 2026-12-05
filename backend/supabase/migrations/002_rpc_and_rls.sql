-- ============================================================================
-- 002_rpc_and_rls.sql
-- Atomic stock functions & Row Level Security (RLS) policies for Supabase
-- ============================================================================

-- Atomic stock decrement function (supports general, dress, and shoe sizes)
CREATE OR REPLACE FUNCTION decrease_product_stock(
  p_product_id BIGINT,
  p_qty INTEGER,
  p_size VARCHAR DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
  v_has_dress BOOLEAN;
  v_has_shoe BOOLEAN;
  v_size VARCHAR;
  v_rows INTEGER := 0;
BEGIN
  SELECT has_dress_sizes, has_shoe_sizes
  INTO v_has_dress, v_has_shoe
  FROM product
  WHERE id = p_product_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  v_size := UPPER(TRIM(COALESCE(p_size, '')));

  IF v_has_dress THEN
    CASE v_size
      WHEN 'S' THEN UPDATE product SET size_s_quantity = size_s_quantity - p_qty WHERE id = p_product_id AND size_s_quantity >= p_qty;
      WHEN 'M' THEN UPDATE product SET size_m_quantity = size_m_quantity - p_qty WHERE id = p_product_id AND size_m_quantity >= p_qty;
      WHEN 'L' THEN UPDATE product SET size_l_quantity = size_l_quantity - p_qty WHERE id = p_product_id AND size_l_quantity >= p_qty;
      WHEN 'XL' THEN UPDATE product SET size_xl_quantity = size_xl_quantity - p_qty WHERE id = p_product_id AND size_xl_quantity >= p_qty;
      WHEN 'XXL' THEN UPDATE product SET size_xxl_quantity = size_xxl_quantity - p_qty WHERE id = p_product_id AND size_xxl_quantity >= p_qty;
      WHEN '3XL' THEN UPDATE product SET size_3xl_quantity = size_3xl_quantity - p_qty WHERE id = p_product_id AND size_3xl_quantity >= p_qty;
      WHEN '4XL' THEN UPDATE product SET size_4xl_quantity = size_4xl_quantity - p_qty WHERE id = p_product_id AND size_4xl_quantity >= p_qty;
      ELSE RETURN 0;
    END CASE;
  ELSIF v_has_shoe THEN
    CASE v_size
      WHEN '7' THEN UPDATE product SET size_7_quantity = size_7_quantity - p_qty WHERE id = p_product_id AND size_7_quantity >= p_qty;
      WHEN '8' THEN UPDATE product SET size_8_quantity = size_8_quantity - p_qty WHERE id = p_product_id AND size_8_quantity >= p_qty;
      WHEN '9' THEN UPDATE product SET size_9_quantity = size_9_quantity - p_qty WHERE id = p_product_id AND size_9_quantity >= p_qty;
      WHEN '10' THEN UPDATE product SET size_10_quantity = size_10_quantity - p_qty WHERE id = p_product_id AND size_10_quantity >= p_qty;
      WHEN '11' THEN UPDATE product SET size_11_quantity = size_11_quantity - p_qty WHERE id = p_product_id AND size_11_quantity >= p_qty;
      WHEN '12' THEN UPDATE product SET size_12_quantity = size_12_quantity - p_qty WHERE id = p_product_id AND size_12_quantity >= p_qty;
      WHEN '13' THEN UPDATE product SET size_13_quantity = size_13_quantity - p_qty WHERE id = p_product_id AND size_13_quantity >= p_qty;
      ELSE RETURN 0;
    END CASE;
  ELSE
    UPDATE product SET quantity = quantity - p_qty WHERE id = p_product_id AND quantity >= p_qty;
  END IF;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$$ LANGUAGE plpgsql;

-- Atomic stock restoration function
CREATE OR REPLACE FUNCTION increase_product_stock(
  p_product_id BIGINT,
  p_qty INTEGER,
  p_size VARCHAR DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
  v_has_dress BOOLEAN;
  v_has_shoe BOOLEAN;
  v_size VARCHAR;
  v_rows INTEGER := 0;
BEGIN
  SELECT has_dress_sizes, has_shoe_sizes
  INTO v_has_dress, v_has_shoe
  FROM product
  WHERE id = p_product_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  v_size := UPPER(TRIM(COALESCE(p_size, '')));

  IF v_has_dress THEN
    CASE v_size
      WHEN 'S' THEN UPDATE product SET size_s_quantity = size_s_quantity + p_qty WHERE id = p_product_id;
      WHEN 'M' THEN UPDATE product SET size_m_quantity = size_m_quantity + p_qty WHERE id = p_product_id;
      WHEN 'L' THEN UPDATE product SET size_l_quantity = size_l_quantity + p_qty WHERE id = p_product_id;
      WHEN 'XL' THEN UPDATE product SET size_xl_quantity = size_xl_quantity + p_qty WHERE id = p_product_id;
      WHEN 'XXL' THEN UPDATE product SET size_xxl_quantity = size_xxl_quantity + p_qty WHERE id = p_product_id;
      WHEN '3XL' THEN UPDATE product SET size_3xl_quantity = size_3xl_quantity + p_qty WHERE id = p_product_id;
      WHEN '4XL' THEN UPDATE product SET size_4xl_quantity = size_4xl_quantity + p_qty WHERE id = p_product_id;
      ELSE RETURN 0;
    END CASE;
  ELSIF v_has_shoe THEN
    CASE v_size
      WHEN '7' THEN UPDATE product SET size_7_quantity = size_7_quantity + p_qty WHERE id = p_product_id;
      WHEN '8' THEN UPDATE product SET size_8_quantity = size_8_quantity + p_qty WHERE id = p_product_id;
      WHEN '9' THEN UPDATE product SET size_9_quantity = size_9_quantity + p_qty WHERE id = p_product_id;
      WHEN '10' THEN UPDATE product SET size_10_quantity = size_10_quantity + p_qty WHERE id = p_product_id;
      WHEN '11' THEN UPDATE product SET size_11_quantity = size_11_quantity + p_qty WHERE id = p_product_id;
      WHEN '12' THEN UPDATE product SET size_12_quantity = size_12_quantity + p_qty WHERE id = p_product_id;
      WHEN '13' THEN UPDATE product SET size_13_quantity = size_13_quantity + p_qty WHERE id = p_product_id;
      ELSE RETURN 0;
    END CASE;
  ELSE
    UPDATE product SET quantity = quantity + p_qty WHERE id = p_product_id;
  END IF;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Row Level Security (RLS)
-- Backend connects with service_role / postgres connection (bypasses RLS),
-- while anon / public Supabase keys are restricted via policies below.
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE address ENABLE ROW LEVEL SECURITY;
ALTER TABLE category ENABLE ROW LEVEL SECURITY;
ALTER TABLE product ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_content ENABLE ROW LEVEL SECURITY;

-- Public read-only catalog & media policies for anon/authenticated Supabase clients
DROP POLICY IF EXISTS "Public read active categories" ON category;
CREATE POLICY "Public read active categories" ON category
  FOR SELECT USING (active = TRUE);

DROP POLICY IF EXISTS "Public read active products" ON product;
CREATE POLICY "Public read active products" ON product
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read media content" ON media_content;
CREATE POLICY "Public read media content" ON media_content
  FOR SELECT USING (TRUE);

-- Sensitive tables (users, address, cart, cart_items, orders, order_item, payment):
-- No direct public/anon access; all mutations and private reads flow through
-- the authenticated TypeScript backend API (service role / Postgres pool).
