-- Chỉ đọc. Đổi ba biến đầu để chọn chủ và kỳ (1–24 tháng, gồm hai đầu).
SET @owner = 1;
SET @from_ym = DATE_FORMAT(CURRENT_DATE - INTERVAL 11 MONTH, '%Y-%m');
SET @to_ym = DATE_FORMAT(CURRENT_DATE, '%Y-%m');
SET @s = CAST(CONCAT(@from_ym, '-01') AS DATE);
SET @e = DATE_ADD(CONCAT(@to_ym, '-01'), INTERVAL 1 MONTH);
SET @n = TIMESTAMPDIFF(MONTH, @s, @e);
SET @p = DATE_SUB(@s, INTERVAL @n MONTH);

START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;

-- Đếm riêng theo chủ. Kỳ trước [p,s), kỳ chọn [s,e).
SELECT COUNT(IF(created < @s,1,NULL)), COUNT(IF(created < @e,1,NULL)),
       COUNT(IF(created >= @p AND created < @s,1,NULL)),
       COUNT(IF(created >= @s AND created < @e,1,NULL)),
       COUNT(IF(converted_at >= @s AND converted_at < @e,1,NULL))
INTO @opening, @closing, @old_new, @new_count, @converted
FROM customers WHERE user_id = @owner;

SELECT COUNT(*), COALESCE(SUM(total_amount),0) INTO @old_orders, @old_revenue
FROM orders WHERE user_id = @owner AND order_date >= @p AND order_date < @s AND payment_status IN (1,2,3);

SELECT COUNT(*), COUNT(IF(payment_status = 4,NULL,1)),
       COALESCE(SUM(IF(payment_status = 4,0,total_amount)),0),
       COALESCE(SUM(IF(payment_status = 4,0,paid_amount)),0)
INTO @all_rows, @orders, @revenue, @paid
FROM orders WHERE user_id = @owner AND order_date >= @s AND order_date < @e;

SELECT COUNT(*), COALESCE(SUM(total_amount) - SUM(paid_amount),0),
       COALESCE(SUM(IF(order_date < @s OR order_date >= @e,total_amount-paid_amount,0)),0)
INTO @due_count, @debt, @outside
FROM orders WHERE user_id = @owner AND payment_status IN (1,2);

SELECT @opening AS opening, @old_new AS previous_new, @old_orders AS previous_orders,
       @old_revenue AS previous_revenue, @all_rows AS including_cancelled, @outside AS outside_debt;

SELECT @closing AS total_customers, @new_count AS new_customers, @converted AS converted,
       ROUND(100 * @converted / NULLIF(@new_count,0),1) AS conversion,
       @revenue AS revenue, @paid AS paid, @orders AS orders,
       ROUND(@revenue / NULLIF(@orders,0)) AS average_amount, @debt AS debt, @due_count AS debt_count,
       ROUND(100 * (CAST(@closing AS SIGNED)-@opening) / NULLIF(@opening,0),1) AS change_total,
       ROUND(100 * (CAST(@new_count AS SIGNED)-CAST(@old_new AS SIGNED)) / NULLIF(@old_new,0),1) AS change_new,
       ROUND(CAST(100 * (@revenue-@old_revenue) AS DECIMAL(50,24)) / NULLIF(@old_revenue,0),1) AS change_revenue,
       ROUND(100 * (CAST(@orders AS SIGNED)-CAST(@old_orders AS SIGNED)) / NULLIF(@old_orders,0),1) AS change_orders;

-- Lịch độc lập. Đếm lũy kế đến từng mốc thay vì cộng chuỗi khách mới.
WITH RECURSIVE calendar AS (
    SELECT CAST(@s AS DATE) AS first_day
    UNION ALL
    SELECT first_day + INTERVAL 1 MONTH FROM calendar WHERE first_day + INTERVAL 1 MONTH < @e
)
SELECT DATE_FORMAT(first_day,'%Y-%m') AS ym,
       (SELECT COUNT(*) FROM customers WHERE user_id=@owner AND created>=first_day AND created<first_day+INTERVAL 1 MONTH) AS new_customers,
       (SELECT COUNT(*) FROM customers WHERE user_id=@owner AND converted_at>=first_day AND converted_at<first_day+INTERVAL 1 MONTH) AS converted,
       (SELECT COUNT(*) FROM customers WHERE user_id=@owner AND created<first_day+INTERVAL 1 MONTH) AS total_customers,
       COALESCE(SUM(o.total_amount),0) AS revenue, COALESCE(SUM(o.paid_amount),0) AS paid, COUNT(o.id) AS orders
FROM calendar LEFT JOIN orders o ON o.user_id=@owner AND o.payment_status IN (1,2,3)
     AND o.order_date>=first_day AND o.order_date<first_day+INTERVAL 1 MONTH
GROUP BY first_day ORDER BY first_day;

WITH ranked AS (
    SELECT customer_id, COUNT(*) AS orders, SUM(total_amount) AS revenue,
           ROW_NUMBER() OVER (ORDER BY SUM(total_amount) DESC, customer_id) AS pos,
           SUM(SUM(total_amount)) OVER () AS all_revenue
    FROM orders WHERE user_id=@owner AND order_date>=@s AND order_date<@e AND payment_status IN (1,2,3)
    GROUP BY customer_id
)
SELECT c.id, c.code, c.name, r.orders, r.revenue, ROUND(100*r.revenue/NULLIF(r.all_revenue,0),1) AS share
FROM ranked r JOIN customers c ON c.user_id=@owner AND c.id=r.customer_id
WHERE r.pos<=5 ORDER BY r.pos;
COMMIT;
