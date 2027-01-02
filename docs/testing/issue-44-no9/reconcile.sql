-- Cùng kết nối, trước khi đọc: SET @owner=5, @customer_id=49, @tag='no44-...';
-- Không gán lại biến. Chạy khi không còn ghi xen giữa. Đổi cả chủ và ID để so hai phía.
-- Khách đúng chủ có đúng một dòng dù chưa chăm sóc. Ngoài chủ không có dòng.
SELECT c.id, c.code, c.next_contact_at AS stored_next,
       a.id AS latest_id, a.activity_at AS latest_time, a.activity_type,
       a.next_contact_at AS expected_next,
       (c.next_contact_at <=> a.next_contact_at) AS appointment_matches
FROM customers c
LEFT JOIN customer_activities a
  ON a.user_id=c.user_id AND a.customer_id=c.id
 AND a.id=(SELECT h.id FROM customer_activities h
           WHERE h.user_id=c.user_id AND h.customer_id=c.id
           ORDER BY h.activity_at DESC,h.id DESC LIMIT 1)
WHERE c.user_id=@owner AND c.id=@customer_id;

SELECT id,activity_at,activity_type,content,next_contact_at
FROM customer_activities
WHERE user_id=@owner AND customer_id=@customer_id
ORDER BY activity_at DESC,id DESC;

-- Đếm theo tiền tố chính xác của lần chạy, kể cả khi lịch sử rỗng.
SELECT COUNT(*) AS visits, COUNT(CASE WHEN LOCATE(BINARY CONCAT(@tag,'-'),BINARY content)=1 THEN 1 END) AS marked
FROM customer_activities WHERE user_id=@owner AND customer_id=@customer_id;

-- Tách riêng bảng đơn, không nhân bản theo số dòng lịch sử.
SELECT COUNT(*) AS all_orders, COUNT(CASE WHEN payment_status<>4 THEN 1 END) AS active_orders,
       COALESCE(SUM(CASE WHEN payment_status<>4 THEN total_amount ELSE 0 END),0) AS revenue,
       COALESCE(SUM(paid_amount),0) AS paid,
       COALESCE(SUM(CASE WHEN payment_status<>4 THEN total_amount-paid_amount ELSE 0 END),0) AS outstanding
FROM orders WHERE user_id=@owner AND customer_id=@customer_id;

SELECT id,customer_type,converted_at,name,email,phone,facebook_url,note,created
FROM customers WHERE user_id=@owner AND id=@customer_id;
