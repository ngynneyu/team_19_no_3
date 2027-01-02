SELECT DATABASE(), @@foreign_key_checks, @@time_zone, CURRENT_DATE;
SELECT c.user_id, c.id, c.code, c.name, c.next_contact_at,
       COALESCE(o.valid_orders,0), COALESCE(o.revenue,0), COALESCE(o.paid,0),
       COALESCE(o.outstanding,0), COALESCE(a.visits,0), a.last_activity
FROM customers c
JOIN users u ON u.id = c.user_id
LEFT JOIN (
  SELECT user_id, customer_id, COUNT(*) valid_orders,
         SUM(total_amount) revenue, SUM(paid_amount) paid,
         SUM(total_amount - paid_amount) outstanding
  FROM orders WHERE payment_status <> 4 GROUP BY user_id, customer_id
) o ON o.user_id = c.user_id AND o.customer_id = c.id
LEFT JOIN (
  SELECT user_id, customer_id, COUNT(*) visits, MAX(activity_at) last_activity
  FROM customer_activities GROUP BY user_id, customer_id
) a ON a.user_id = c.user_id AND a.customer_id = c.id
WHERE u.email LIKE 'crm50-%-U1@example.test' OR u.email LIKE 'crm50-%-U2@example.test'
ORDER BY c.user_id, c.id;
SELECT o.user_id, o.customer_id, o.id, o.order_code, o.payment_status, o.total_amount, o.paid_amount
FROM orders o JOIN users u ON u.id = o.user_id
WHERE u.email LIKE 'crm50-%-U1@example.test' OR u.email LIKE 'crm50-%-U2@example.test'
ORDER BY o.user_id, o.id;
