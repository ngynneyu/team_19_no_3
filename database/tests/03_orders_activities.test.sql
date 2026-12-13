-- CV-T2-11. Run on a fresh fixture database after 01, 02, 03.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
DROP PROCEDURE IF EXISTS cv13_verify;
DELIMITER $$
CREATE PROCEDURE cv13_verify()
BEGIN
    DECLARE search_cases INT;
    DECLARE fk_errors, duplicates, bad_checks, blocked_delete INT DEFAULT 0;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;

    IF (SELECT COUNT(*) FROM orders) <> 96 OR (SELECT COUNT(*) FROM customer_activities) <> 48
       OR (SELECT COUNT(DISTINCT customer_id) FROM orders) <> 24
       OR (SELECT COUNT(*) FROM customers) <> 48 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected 96 orders, 48 activities and 24 of 48 customers with orders';
    END IF;

    IF EXISTS (
        SELECT 1 FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
        LEFT JOIN customers c ON c.user_id = o.user_id AND c.id = o.customer_id
        WHERE u.id IS NULL OR c.id IS NULL OR c.customer_type <> 2
           OR o.order_date <> DATE(c.converted_at) OR o.order_date > CURRENT_DATE
           OR o.order_code COLLATE utf8mb4_bin NOT REGEXP '^DH[0-9]{6}$'
           OR o.total_amount <> o.quantity * o.unit_price OR o.total_amount > 999999999999
           OR (o.payment_status IN (1,4) AND o.paid_amount <> 0)
           OR (o.payment_status = 2 AND NOT (o.paid_amount > 0 AND o.paid_amount < o.total_amount))
           OR (o.payment_status = 3 AND o.paid_amount <> o.total_amount)
    ) OR EXISTS (
        SELECT 1 FROM customer_activities a
        LEFT JOIN users u ON u.id = a.user_id
        LEFT JOIN customers c ON c.user_id = a.user_id AND c.id = a.customer_id
        WHERE u.id IS NULL OR c.id IS NULL OR a.activity_at NOT BETWEEN c.created AND NOW()
           OR a.next_contact_at <= a.activity_at
    ) OR EXISTS (
        SELECT 1 FROM customers c WHERE NOT (c.next_contact_at <=> (
            SELECT a.next_contact_at FROM customer_activities a
            WHERE a.user_id = c.user_id AND a.customer_id = c.id
            ORDER BY a.activity_at DESC, a.id DESC LIMIT 1
        ))
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid owner, order, payment, activity or latest appointment';
    END IF;

    IF (SELECT COUNT(*) FROM (
        SELECT user_id FROM orders WHERE user_id IN (1,2) GROUP BY user_id
        HAVING COUNT(*) = 48 AND COUNT(DISTINCT DATE_FORMAT(order_date,'%Y-%m')) = 12
           AND SUM(payment_status=1)=12 AND SUM(payment_status=2)=12
           AND SUM(payment_status=3)=12 AND SUM(payment_status=4)=12
           AND SUM(IF(payment_status<>4,total_amount,0))=9360000 AND SUM(paid_amount)=3960000
           AND SUM(IF(payment_status IN (1,2),total_amount-paid_amount,0))=5400000
    ) totals) <> 2 OR (SELECT COUNT(*) FROM (
        SELECT user_id FROM customer_activities WHERE user_id IN (1,2) GROUP BY user_id
        HAVING COUNT(*)=24 AND COUNT(DISTINCT customer_id)=22 AND COUNT(DISTINCT activity_type)=5
    ) histories) <> 2 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Wrong per-user totals or coverage';
    END IF;

    -- No11: compare the complete ordered ID list for each search, including empty results.
    WITH searches AS (
        SELECT '' AS customer, '' AS product, 0 AS scenario
        UNION ALL SELECT 'KH00001','',1
        UNION ALL SELECT 'Nguyễn Văn An','',2
        UNION ALL SELECT '','Cà phê',3
        UNION ALL SELECT 'KH00001','Cà phê',4
        UNION ALL SELECT 'KH00002','',5
        UNION ALL SELECT '','SP-KHONG-CO-13',6
    ), matches AS (
        SELECT u.id AS uid, s.scenario, o.id, o.order_date
        FROM users u CROSS JOIN searches s
        LEFT JOIN customers c ON c.user_id=u.id AND
            (c.code LIKE CONCAT('%',s.customer,'%') OR c.name LIKE CONCAT('%',s.customer,'%'))
        LEFT JOIN orders o ON o.user_id=u.id AND o.customer_id=c.id
            AND o.product_name LIKE CONCAT('%',s.product,'%')
        WHERE u.id IN (1,2)
        UNION ALL
        -- Same sort expression, synthetic dates only here. Larger ID 3 is older than 1 and 2.
        SELECT user_id, 7, id, IF(id=3, order_date, order_date + INTERVAL 1 DAY)
        FROM orders WHERE user_id=1 AND id IN (1,2,3)
    ), results AS (
        SELECT uid, scenario,
               COALESCE(GROUP_CONCAT(o.id ORDER BY o.order_date DESC, o.id DESC),'') AS ids
        FROM matches o GROUP BY uid, scenario
    )
    SELECT COUNT(*) INTO search_cases FROM results WHERE ids = CASE scenario
        WHEN 0 THEN (SELECT GROUP_CONCAT(id ORDER BY id DESC) FROM orders WHERE user_id=uid)
        WHEN 1 THEN IF(uid=1,'4,3,2,1','52,51,50,49')
        WHEN 2 THEN IF(uid=1,'4,3,2,1','')
        WHEN 3 THEN IF(uid=1,'45,41,37,33,29,25,21,17,13,9,5,1','93,89,85,81,77,73,69,65,61,57,53,49')
        WHEN 4 THEN IF(uid=1,'1','49')
        WHEN 7 THEN '2,1,3'
        ELSE '' END;
    IF search_cases <> 15 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No11 search or sort mismatch';
    END IF;

    IF EXISTS (
        SELECT 1 FROM orders GROUP BY user_id,DATE_FORMAT(order_date,'%Y-%m')
        HAVING COUNT(*)<>4 OR COUNT(DISTINCT order_date)<>1 OR COUNT(DISTINCT payment_status)<>4
    ) OR (SELECT COUNT(*) FROM orders WHERE order_code='DH000001')<>2 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected four same-day orders per month and shared codes across owners';
    END IF;

    START TRANSACTION;
    BEGIN
        DECLARE CONTINUE HANDLER FOR 1452 SET fk_errors = fk_errors + 1;
        INSERT INTO orders (id,user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount)
            VALUES (-1,1,25,'DH999999',CURRENT_DATE,'Test',1,10,10);
        INSERT INTO customer_activities (id,user_id,customer_id,activity_type,activity_at,content)
            VALUES (-1,1,25,1,NOW(),'Test');
        UPDATE orders SET customer_id=25 WHERE id=1;
        UPDATE customer_activities SET customer_id=25 WHERE id=1;
        UPDATE orders SET user_id=-1 WHERE id=1;
        UPDATE customer_activities SET customer_id=-1 WHERE id=1;
    END;
    BEGIN
        DECLARE CONTINUE HANDLER FOR 1062 SET duplicates = duplicates + 1;
        UPDATE orders SET order_code='DH000001' WHERE id=2;
    END;
    -- No12/No13: the exact ceiling must succeed outside the expected-error handler.
    UPDATE orders SET quantity=1001, unit_price=999000999, total_amount=999999999999 WHERE id=3;
    IF ROW_COUNT() <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected an order at the maximum total';
    END IF;
    BEGIN
        DECLARE CONTINUE HANDLER FOR 3819, 4025 SET bad_checks = bad_checks + 1;
        -- Valid factors and product, but one dong over the ceiling.
        UPDATE orders SET quantity=1000, unit_price=1000000000, total_amount=1000000000000 WHERE id=3;
        UPDATE orders SET total_amount=1 WHERE id=3;
        UPDATE orders SET paid_amount=total_amount WHERE id=2;
        UPDATE customer_activities SET activity_type=6 WHERE id=1;
        UPDATE customer_activities SET next_contact_at=activity_at WHERE id=1;
    END;
    DELETE FROM orders WHERE customer_id=1 AND payment_status<>4;
    BEGIN
        DECLARE CONTINUE HANDLER FOR 1451 SET blocked_delete = blocked_delete + 1;
        DELETE FROM customers WHERE id=1;
    END;
    IF fk_errors<>6 OR duplicates<>1 OR bad_checks<>5 OR blocked_delete<>1
       OR (SELECT COUNT(*) FROM customer_activities WHERE customer_id=1)<>2
       OR NOT EXISTS (SELECT 1 FROM customer_activities WHERE customer_id=2) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unexpected FK, duplicate, CHECK or restricted delete result';
    END IF;
    DELETE FROM customers WHERE id=2;
    IF EXISTS (SELECT 1 FROM customer_activities WHERE customer_id=2) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Activity cascade failed';
    END IF;
    ROLLBACK;
    IF (SELECT COUNT(*) FROM orders)<>96 OR (SELECT COUNT(*) FROM customer_activities)<>48
       OR (SELECT COUNT(*) FROM customers)<>48 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Rollback failed';
    END IF;
    SELECT 'PASS' AS cv13, fk_errors, duplicates, bad_checks, blocked_delete, search_cases;
END$$
DELIMITER ;
CALL cv13_verify();
DROP PROCEDURE cv13_verify;

SELECT user_id, COUNT(*) AS order_count, COUNT(DISTINCT DATE_FORMAT(order_date,'%Y-%m')) AS months,
       SUM(IF(payment_status<>4,total_amount,0)) AS revenue, SUM(paid_amount) AS paid,
       SUM(IF(payment_status IN (1,2),total_amount-paid_amount,0)) AS outstanding
FROM orders GROUP BY user_id;
SELECT user_id, activity_type, COUNT(*) AS activities
FROM customer_activities GROUP BY user_id, activity_type ORDER BY user_id, activity_type;
