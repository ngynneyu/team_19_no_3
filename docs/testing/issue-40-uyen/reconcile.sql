-- MariaDB 10.4 / MySQL 8. Chạy trên DB thử trong phiên utf8mb4 mới.
-- SET @owner=1, @cid=1, @customer='KH00001', @product='', @states='', @since=NULL, @until=NULL, @p=1, @size=10;
-- SOURCE docs/testing/issue-40-uyen/reconcile.sql
-- SET @owner=2, @cid=25;
-- SOURCE docs/testing/issue-40-uyen/reconcile.sql
-- KT-07 khi còn fixture: thay ID theo log, dùng ngày đặt thay cho ngày tạo.
-- SET @owner=5, @cid=NULL, @customer='', @states='1,2', @since=CURRENT_DATE-INTERVAL 1 DAY, @until=CURRENT_DATE, @p=2, @size=20;
-- SOURCE docs/testing/issue-40-uyen/reconcile.sql
-- @cid (NULL = mọi khách của chủ) chỉ áp dụng cho No6/9 và lịch sử.
-- No11 dùng bộ lọc như API, trạng thái cách nhau bằng dấu phẩy, từ khóa đã trim.
-- Chọn trang trong phạm vi kết quả. Đặt NULL hoặc '' để bỏ bộ lọc tương ứng.

WITH care AS (
    SELECT a.*, ROW_NUMBER() OVER (
        PARTITION BY a.user_id,a.customer_id ORDER BY a.activity_at DESC,a.id DESC
    ) AS pos
    FROM customer_activities a WHERE a.user_id=@owner
), lifetime AS (
    SELECT user_id,customer_id,COUNT(*) AS n,SUM(total_amount) AS revenue,SUM(paid_amount) AS paid
    FROM orders WHERE user_id=@owner AND payment_status<>4 GROUP BY user_id,customer_id
)
SELECT 'KH' AS kind,c.id,c.code,c.name,c.customer_type,c.converted_at,c.next_contact_at,
       a.id AS latest_id,a.activity_at,a.next_contact_at AS latest_due,
       c.next_contact_at <=> a.next_contact_at AS synced,
       COALESCE(o.n,0) AS valid_count,COALESCE(o.revenue,0) AS revenue,
       COALESCE(o.paid,0) AS paid,COALESCE(o.revenue-o.paid,0) AS outstanding
FROM customers c
LEFT JOIN care a ON a.user_id=c.user_id AND a.customer_id=c.id AND a.pos=1
LEFT JOIN lifetime o ON o.user_id=c.user_id AND o.customer_id=c.id
WHERE c.user_id=@owner AND (@cid IS NULL OR c.id=@cid)
ORDER BY c.id DESC;

SELECT 'CS' AS kind,a.customer_id,a.id,a.activity_at,a.activity_type,a.content,a.next_contact_at
FROM customer_activities a JOIN customers c ON c.user_id=a.user_id AND c.id=a.customer_id
WHERE a.user_id=@owner AND (@cid IS NULL OR c.id=@cid)
ORDER BY a.customer_id,a.activity_at DESC,a.id DESC;

-- Một truy vấn cho cả tổng, dãy ID và trang. Không cắt chuỗi ID bằng GROUP_CONCAT.
WITH matches AS (
    SELECT o.id,o.payment_status<>4 AS valid_order,
           IF(o.payment_status=4,0,o.total_amount) AS revenue,
           IF(o.payment_status=4,0,o.paid_amount) AS paid,
           ROW_NUMBER() OVER (ORDER BY o.order_date DESC,o.id DESC) AS pos
    FROM orders o JOIN customers c ON c.id=o.customer_id AND c.user_id=o.user_id
    WHERE o.user_id=@owner
      AND (NULLIF(@states,'') IS NULL OR FIND_IN_SET(o.payment_status,@states)>0)
      AND (NULLIF(@since,'') IS NULL OR o.order_date>=@since)
      AND (NULLIF(@until,'') IS NULL OR o.order_date<=@until)
      AND (NULLIF(@customer,'') IS NULL OR LOCATE(CONVERT(@customer USING utf8mb4) COLLATE utf8mb4_unicode_ci,c.code)>0 OR LOCATE(CONVERT(@customer USING utf8mb4) COLLATE utf8mb4_unicode_ci,c.name)>0)
      AND (NULLIF(@product,'') IS NULL OR LOCATE(CONVERT(@product USING utf8mb4) COLLATE utf8mb4_unicode_ci,o.product_name)>0)
), numbered AS (
    SELECT id,pos,1+FLOOR((pos-1)/IF(@size=20,20,10)) AS page_no FROM matches
)
SELECT 'No11' AS kind,COUNT(*) AS total,COALESCE(SUM(valid_order),0) AS valid_count,
       COALESCE(SUM(revenue),0) AS revenue,COALESCE(SUM(paid),0) AS paid,
       COALESCE(SUM(revenue-paid),0) AS outstanding,NULL AS pos,NULL AS id
FROM matches
UNION ALL
SELECT 'ID',NULL,NULL,NULL,NULL,NULL,pos,id FROM numbered
UNION ALL
SELECT 'Page',NULL,NULL,NULL,NULL,NULL,pos,id FROM numbered WHERE page_no=COALESCE(@p,1)
ORDER BY kind,pos;
