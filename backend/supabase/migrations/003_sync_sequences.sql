-- ============================================================================
-- 003_sync_sequences.sql
-- Idempotent sequence sync for databases populated via data migration.
-- ============================================================================

SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('address', 'id'), COALESCE((SELECT MAX(id) FROM address), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('category', 'id'), COALESCE((SELECT MAX(id) FROM category), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('product', 'id'), COALESCE((SELECT MAX(id) FROM product), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('cart', 'id'), COALESCE((SELECT MAX(id) FROM cart), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('cart_items', 'id'), COALESCE((SELECT MAX(id) FROM cart_items), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('orders', 'id'), COALESCE((SELECT MAX(id) FROM orders), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('order_item', 'id'), COALESCE((SELECT MAX(id) FROM order_item), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('payment', 'id'), COALESCE((SELECT MAX(id) FROM payment), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('media_content', 'id'), COALESCE((SELECT MAX(id) FROM media_content), 0) + 1, false);
