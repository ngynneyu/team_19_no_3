-- No1 / #48 — Chỉ đọc trên DB thử, cùng dữ liệu với lần GET đang đối chiếu.
-- Trong cùng phiên MySQL, đặt @owner là ID User và @today_vn là data.today từ API.
-- Ví dụ: SET @owner = 1, @today_vn = '2026-12-27';
-- SOURCE docs/testing/issue-48-home/reconcile.sql
-- Lặp lại với User 2 và các User thử trước/sau thao tác ở No9, No13.

-- 1. No6: tính cả ngày hẹn, không giới hạn 10 dòng, không phân loại khách.
SELECT COUNT(*) AS due_count,
       COUNT(CASE WHEN DATE(next_contact_at) < DATE(@today_vn) THEN 1 END) AS overdue_count
FROM customers
WHERE user_id = @owner AND DATE(next_contact_at) <= DATE(@today_vn);

-- 2. No9: xếp hạng toàn bộ lịch sử trước khi ghép, kể cả lần không hẹn.
WITH history AS (
    SELECT user_id, customer_id, activity_type,
           ROW_NUMBER() OVER (PARTITION BY user_id, customer_id ORDER BY activity_at DESC, id DESC) AS rn
    FROM customer_activities
    WHERE user_id = @owner
)
SELECT c.id, c.code, c.name, c.next_contact_at, h.activity_type,
       DATEDIFF(@today_vn, c.next_contact_at) AS days
FROM customers c
LEFT JOIN history h ON h.user_id = c.user_id AND h.customer_id = c.id AND h.rn = 1
WHERE c.user_id = @owner AND DATE(c.next_contact_at) <= DATE(@today_vn)
ORDER BY c.next_contact_at, c.id
LIMIT 10;

-- 3. No11, No14: lấy hiệu hai tổng độc lập, không lọc theo kỳ.
SELECT COUNT(*) AS debt_count, COALESCE(SUM(total_amount) - SUM(paid_amount), 0) AS debt
FROM orders
WHERE user_id = @owner AND payment_status IN (1, 2);

-- 4. Mười đơn cũ nhất, ngược chiều danh sách No11.
SELECT o.id, o.order_code, o.customer_id, c.name AS customer_name, o.order_date, o.total_amount,
       CASE WHEN o.payment_status = 1 THEN o.total_amount ELSE o.total_amount - o.paid_amount END AS remaining
FROM customers c
JOIN orders o ON o.customer_id = c.id AND o.user_id = c.user_id
WHERE c.user_id = @owner AND o.payment_status IN (1, 2)
ORDER BY o.order_date, o.id
LIMIT 10;

-- 5. Seed gốc mỗi chủ: 12 đơn mỗi trạng thái, nợ 3.600.000 + 1.800.000 + 0 + 0.
SELECT payment_status, COUNT(*) AS order_count,
       SUM(CASE WHEN payment_status IN (1, 2) THEN total_amount - paid_amount ELSE 0 END) AS debt
FROM orders
WHERE user_id = @owner
GROUP BY payment_status
ORDER BY payment_status;

-- 6. User một khách, ba đơn của KT-08: so thẻ No9 trước và sau thu đủ ở No13.
SELECT COUNT(*) AS order_count, COALESCE(SUM(total_amount), 0) AS revenue,
       COALESCE(SUM(paid_amount), 0) AS paid, COALESCE(SUM(total_amount - paid_amount), 0) AS outstanding
FROM orders
WHERE user_id = @owner AND payment_status <> 4;
