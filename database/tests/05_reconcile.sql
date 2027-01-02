-- CV-T5-05. SOURCE từ một phiên riêng đã đặt cả bốn biến (database/README.md).
-- Không thay biến đầu vào. Từ chối tham số lỗi bằng status INVALID và các tập rỗng.
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;
-- MySQL 8.4 coi biến chưa đặt là binary. REGEXP cần chuỗi văn bản kể cả khi NULL.
SET @r_day = IF(CAST(@today_vn AS CHAR CHARACTER SET utf8mb4) REGEXP '^[1-9][0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    AND CHAR_LENGTH(@today_vn)=10, @today_vn, NULL);
SET @r_month = '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$';
SET @r_s = IF(CAST(@from_ym AS CHAR CHARACTER SET utf8mb4) REGEXP @r_month AND CHAR_LENGTH(@from_ym)=7, CONCAT(@from_ym,'-01'), NULL);
SET @r_e = IF(CAST(@to_ym AS CHAR CHARACTER SET utf8mb4) REGEXP @r_month AND CHAR_LENGTH(@to_ym)=7,
    DATE_ADD(CONCAT(@to_ym,'-01'), INTERVAL 1 MONTH), NULL);
SET @r_n = TIMESTAMPDIFF(MONTH,@r_s,@r_e);
SET @r_p = DATE_SUB(@r_s, INTERVAL @r_n MONTH);
SET @r_uid = IF(CAST(@owner AS CHAR CHARACTER SET utf8mb4) REGEXP '^[1-9][0-9]{0,9}$'
    AND CHAR_LENGTH(@owner)=CHAR_LENGTH(CAST(@owner AS UNSIGNED))
    AND RIGHT(@r_day,2) <= DAY(LAST_DAY(CONCAT(LEFT(@r_day,7),'-01')))
    AND @r_n BETWEEN 1 AND 24 AND @to_ym <= LEFT(@r_day,7),
    (SELECT id FROM users WHERE id=@owner), NULL);
SELECT 'params' AS section, IF(@r_uid IS NULL,'INVALID','OK') AS status,
       @owner AS owner_id, @from_ym AS from_ym, @to_ym AS to_ym, @today_vn AS today,
       @r_p AS previous_start, @r_s AS period_start, @r_e AS exclusive_end, @r_n AS n;

-- No6, No9. Đơn trọn đời, cả khách chưa mua. Xếp hạng trước khi ghép.
WITH amounts AS (
    SELECT user_id, customer_id, COUNT(*) AS n, SUM(total_amount) AS revenue, SUM(paid_amount) AS paid
    FROM orders WHERE user_id=@r_uid AND payment_status<>4 GROUP BY user_id,customer_id
), visits AS (
    SELECT user_id, customer_id, activity_at, activity_type, next_contact_at,
           ROW_NUMBER() OVER (PARTITION BY user_id,customer_id ORDER BY activity_at DESC,id DESC) AS pos
    FROM customer_activities WHERE user_id=@r_uid
)
SELECT 'customers' AS section, c.id,c.code,c.name,c.customer_type,c.email,c.phone,c.facebook_url,
       c.note,c.created,c.converted_at,c.next_contact_at,
       COALESCE(a.n,0) AS order_count, COALESCE(a.revenue,0) AS revenue,
       COALESCE(a.paid,0) AS paid, COALESCE(a.revenue-a.paid,0) AS outstanding,
       v.activity_at AS last_activity_at,v.activity_type,v.next_contact_at AS last_appointment,
       IF(DATE(c.next_contact_at)<=@r_day,1,0) AS needs_care
FROM customers c LEFT JOIN amounts a ON a.user_id=c.user_id AND a.customer_id=c.id
LEFT JOIN visits v ON v.user_id=c.user_id AND v.customer_id=c.id AND v.pos=1
WHERE c.user_id=@r_uid ORDER BY c.id DESC;

SELECT 'visits' AS section, customer_id,id,activity_type,activity_at,content,next_contact_at
FROM customer_activities WHERE user_id=@r_uid ORDER BY customer_id,activity_at DESC,id DESC;

-- No11 và chi tiết No9. Giữ từng dòng, kể cả đơn hủy.
SELECT 'orders' AS section, o.id,o.order_code,o.customer_id,c.code AS customer_code,c.name AS customer_name,
       o.order_date,o.product_name,o.quantity,o.unit_price,o.total_amount,o.payment_status,o.paid_amount
FROM orders o JOIN customers c ON c.user_id=o.user_id AND c.id=o.customer_id
WHERE o.user_id=@r_uid ORDER BY o.order_date DESC,o.id DESC;

SELECT 'no11' AS section, COUNT(*) AS total, COALESCE(SUM(total_amount),0) AS gross,
       COALESCE(SUM(IF(payment_status=4,0,total_amount)),0) AS revenue,
       COALESCE(SUM(paid_amount),0) AS paid,
       COALESCE(SUM(IF(payment_status IN (1,2),total_amount-paid_amount,0)),0) AS outstanding
FROM orders WHERE user_id=@r_uid HAVING @r_uid IS NOT NULL;

-- Bộ lọc ngày No11 gồm hai đầu. Giữ riêng nợ của đơn đặt trong kỳ.
SELECT 'period_orders' AS section, COUNT(*) AS total,
       COUNT(IF(payment_status<>4,1,NULL)) AS valid_count,
       COALESCE(SUM(IF(payment_status<>4,total_amount,0)),0) AS revenue,
       COALESCE(SUM(paid_amount),0) AS paid,
       COALESCE(SUM(IF(payment_status IN (1,2),total_amount-paid_amount,0)),0) AS outstanding
FROM orders WHERE user_id=@r_uid AND order_date BETWEEN @r_s AND DATE_SUB(@r_e,INTERVAL 1 DAY)
HAVING @r_uid IS NOT NULL;

-- No14. Kỳ trước [P,S), kỳ chọn [S,E), riêng nợ lấy toàn bộ.
WITH clients AS (
    SELECT COUNT(*) AS total_customers, COUNT(IF(created<@r_s,1,NULL)) AS opening,
           COUNT(IF(created>=@r_p AND created<@r_s,1,NULL)) AS prev_new,
           COUNT(IF(created>=@r_s,1,NULL)) AS new_customers
    FROM customers WHERE user_id=@r_uid AND created<@r_e
), sales AS (
    SELECT COUNT(IF(order_date<@r_s,1,NULL)) AS prev_orders,
           COUNT(IF(order_date>=@r_s,1,NULL)) AS orders,
           COALESCE(SUM(IF(order_date<@r_s,total_amount,0)),0) AS prev_revenue,
           COALESCE(SUM(IF(order_date>=@r_s,total_amount,0)),0) AS revenue,
           COALESCE(SUM(IF(order_date>=@r_s,paid_amount,0)),0) AS paid
    FROM orders WHERE user_id=@r_uid AND payment_status<>4 AND order_date>=@r_p AND order_date<@r_e
), conversions AS (
    SELECT COUNT(*) AS converted FROM customers
    WHERE user_id=@r_uid AND converted_at>=@r_s AND converted_at<@r_e
), dues AS (
    SELECT COUNT(*) AS debt_count, COALESCE(SUM(total_amount-paid_amount),0) AS debt
    FROM orders WHERE user_id=@r_uid AND payment_status IN (1,2)
)
SELECT 'kpi' AS section, clients.*, sales.*, conversions.*, dues.*,
       ROUND(100*converted/NULLIF(new_customers,0),1) AS conversion,
       ROUND(revenue/NULLIF(orders,0)) AS average,
       ROUND(100*new_customers/NULLIF(opening,0),1) AS change_total,
       ROUND(100*(CAST(new_customers AS SIGNED)-CAST(prev_new AS SIGNED))/NULLIF(prev_new,0),1) AS change_new,
       ROUND(CAST(100*(revenue-prev_revenue) AS DECIMAL(50,24))/NULLIF(prev_revenue,0),1) AS change_revenue,
       ROUND(100*(CAST(orders AS SIGNED)-CAST(prev_orders AS SIGNED))/NULLIF(prev_orders,0),1) AS change_orders,
       IF(opening=0,NULL,SIGN(new_customers)) AS dir_total,
       IF(prev_new=0,NULL,SIGN(CAST(new_customers AS SIGNED)-CAST(prev_new AS SIGNED))) AS dir_new,
       IF(prev_revenue=0,NULL,SIGN(revenue-prev_revenue)) AS dir_revenue,
       IF(prev_orders=0,NULL,SIGN(CAST(orders AS SIGNED)-CAST(prev_orders AS SIGNED))) AS dir_orders
FROM clients CROSS JOIN sales CROSS JOIN conversions CROSS JOIN dues WHERE @r_uid IS NOT NULL;

WITH RECURSIVE calendar AS (
    SELECT CAST(@r_s AS DATE) AS m WHERE @r_uid IS NOT NULL
    UNION ALL SELECT m+INTERVAL 1 MONTH FROM calendar WHERE m+INTERVAL 1 MONTH<@r_e
), facts AS (
    SELECT created AS event_at,1 AS added,0 AS converted,0 AS revenue,0 AS paid,0 AS orders
    FROM customers WHERE user_id=@r_uid AND created>=@r_s AND created<@r_e
    UNION ALL
    SELECT converted_at,0,1,0,0,0 FROM customers
    WHERE user_id=@r_uid AND converted_at>=@r_s AND converted_at<@r_e
    UNION ALL
    SELECT order_date,0,0,total_amount,paid_amount,1 FROM orders
    WHERE user_id=@r_uid AND payment_status<>4 AND order_date>=@r_s AND order_date<@r_e
)
SELECT 'months' AS section, DATE_FORMAT(m,'%Y-%m') AS ym,
       COALESCE(SUM(added),0) AS new_customers, COALESCE(SUM(converted),0) AS converted,
       (SELECT COUNT(*) FROM customers WHERE user_id=@r_uid AND created<m+INTERVAL 1 MONTH) AS total_customers,
       COALESCE(SUM(revenue),0) AS revenue, COALESCE(SUM(paid),0) AS paid, COALESCE(SUM(orders),0) AS orders
FROM calendar LEFT JOIN facts ON event_at>=m AND event_at<m+INTERVAL 1 MONTH
GROUP BY m ORDER BY m;

WITH sales AS (
    SELECT user_id,customer_id,COUNT(*) AS orders,SUM(total_amount) AS revenue
    FROM orders WHERE user_id=@r_uid AND payment_status<>4 AND order_date>=@r_s AND order_date<@r_e
    GROUP BY user_id,customer_id
)
SELECT 'top' AS section, c.id,c.code,c.name,s.orders,s.revenue,
       ROUND(100*s.revenue/NULLIF(SUM(s.revenue) OVER (),0),1) AS share
FROM sales s JOIN customers c ON c.user_id=s.user_id AND c.id=s.customer_id
ORDER BY s.revenue DESC,c.id LIMIT 5;

-- Home User. Tách tổng toàn bộ khỏi hai danh sách giới hạn.
SELECT 'due' AS section, COUNT(*) AS due_count, COUNT(IF(next_contact_at<@r_day,1,NULL)) AS overdue_count
FROM customers WHERE user_id=@r_uid AND next_contact_at<DATE_ADD(@r_day, INTERVAL 1 DAY)
HAVING @r_uid IS NOT NULL;

WITH latest AS (
    SELECT user_id,customer_id,activity_type,
           ROW_NUMBER() OVER (PARTITION BY user_id,customer_id ORDER BY activity_at DESC,id DESC) AS pos
    FROM customer_activities WHERE user_id=@r_uid
)
SELECT 'appointments' AS section, c.id,c.code,c.name,c.next_contact_at,l.activity_type,
       DATEDIFF(@r_day,c.next_contact_at) AS days
FROM customers c LEFT JOIN latest l ON l.user_id=c.user_id AND l.customer_id=c.id AND l.pos=1
WHERE c.user_id=@r_uid AND DATE(c.next_contact_at)<=@r_day
ORDER BY c.next_contact_at,c.id LIMIT 10;

SELECT 'balance' AS section, COUNT(*) AS debt_count, COALESCE(SUM(total_amount)-SUM(paid_amount),0) AS debt
FROM orders WHERE user_id=@r_uid AND payment_status IN (1,2) HAVING @r_uid IS NOT NULL;

SELECT 'debts' AS section, o.id,o.order_code,o.customer_id,c.name AS customer_name,o.order_date,
       o.total_amount,o.total_amount-o.paid_amount AS remaining
FROM orders o JOIN customers c ON c.user_id=o.user_id AND c.id=o.customer_id
WHERE o.user_id=@r_uid AND o.payment_status IN (1,2) ORDER BY o.order_date,o.id LIMIT 10;
COMMIT;
