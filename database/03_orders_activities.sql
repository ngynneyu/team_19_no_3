-- CV-T2-11 / #13. MySQL 8.0.16+. Run after 01 and 02 in a test database.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- The parent needs an explicit candidate key for both composite foreign keys.
DROP PROCEDURE IF EXISTS cv13_prepare;
DELIMITER $$
CREATE PROCEDURE cv13_prepare()
BEGIN
    IF (SELECT COUNT(*) FROM users WHERE id IN (1,2) AND status=1) <> 2
       OR (SELECT COUNT(*) FROM (
           SELECT c.*, MOD(id-1,24)+1 AS rn FROM customers c WHERE id BETWEEN 1 AND 48
       ) f WHERE user_id=IF(id<=24,1,2)
           AND code=CONCAT('KH',LPAD(IF(user_id=1 OR rn<=3,rn,rn+100),5,'0'))
           AND customer_type=IF(MOD(rn,2)=1,2,1)
           AND created=DATE_SUB(CAST(DATE_FORMAT(CURRENT_DATE,'%Y-%m-01') AS DATE),
                                INTERVAL (11 - ((rn-1) DIV 2)) MONTH)
           AND IF(customer_type=2, converted_at BETWEEN created AND LEAST(NOW(),created+INTERVAL 1 DAY),
                  converted_at IS NULL)
           AND (next_contact_at <=> IF(MOD(rn,4)=2,NULL,created+INTERVAL 14 DAY))
       ) <> 48 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected active users and current 02_customers fixtures. Import 01 and 02 in a fresh test DB.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema=DATABASE() AND table_name='customers' AND non_unique=0
        GROUP BY index_name
        HAVING COUNT(*)=2 AND GROUP_CONCAT(column_name ORDER BY seq_in_index)='user_id,id'
    ) THEN
        ALTER TABLE customers ADD UNIQUE KEY uk_customers_user_id (user_id,id);
    END IF;
END$$
DELIMITER ;
CALL cv13_prepare();
-- Keep the validation routine until the seed finishes.

CREATE TABLE IF NOT EXISTS orders (
    id INT(10) NOT NULL AUTO_INCREMENT,
    user_id INT(10) NOT NULL,
    customer_id INT(10) NOT NULL,
    order_code VARCHAR(20) NOT NULL,
    order_date DATE NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    quantity INT(6) NOT NULL,
    unit_price DECIMAL(12,0) NOT NULL,
    total_amount DECIMAL(15,0) NOT NULL,
    payment_status INT(1) NOT NULL DEFAULT 1,
    paid_amount DECIMAL(15,0) NOT NULL DEFAULT 0,
    note TEXT NULL,
    edit_version BIGINT UNSIGNED NOT NULL DEFAULT 0,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_orders_user_code (user_id,order_code),
    KEY idx_orders_user_date (user_id,order_date,id),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_orders_customer FOREIGN KEY (user_id,customer_id) REFERENCES customers(user_id,id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_orders_product CHECK (TRIM(product_name)<>''),
    CONSTRAINT chk_orders_note CHECK (CHAR_LENGTH(note)<=1000),
    CONSTRAINT chk_orders_quantity CHECK (quantity BETWEEN 1 AND 100000),
    CONSTRAINT chk_orders_price CHECK (unit_price BETWEEN 0 AND 1000000000),
    CONSTRAINT chk_orders_total CHECK (
        total_amount = quantity * unit_price AND total_amount <= 999999999999
    ),
    CONSTRAINT chk_orders_payment CHECK (
        (payment_status IN (1,4) AND paid_amount=0)
        OR (payment_status=2 AND paid_amount>0 AND paid_amount<total_amount)
        OR (payment_status=3 AND paid_amount=total_amount)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customer_activities (
    id INT(10) NOT NULL AUTO_INCREMENT,
    user_id INT(10) NOT NULL,
    customer_id INT(10) NOT NULL,
    activity_type INT(1) NOT NULL,
    activity_at DATETIME NOT NULL,
    content VARCHAR(1000) NOT NULL,
    next_contact_at DATETIME NULL,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_activities_customer_time (user_id,customer_id,activity_at,id),
    CONSTRAINT fk_activities_user FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_activities_customer FOREIGN KEY (user_id,customer_id) REFERENCES customers(user_id,id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT chk_activities_type CHECK (activity_type BETWEEN 1 AND 5),
    CONSTRAINT chk_activities_content CHECK (TRIM(content)<>''),
    CONSTRAINT chk_activities_appointment CHECK (next_contact_at IS NULL OR next_contact_at>activity_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS cv13_seed;
DELIMITER $$
CREATE PROCEDURE cv13_seed()
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
    -- Interactive SOURCE may continue after an earlier SQL error. Recheck before writing.
    CALL cv13_prepare();
    START TRANSACTION;

    -- Four orders per converted customer. Codes restart for each owner.
    INSERT INTO orders (id,user_id,customer_id,order_code,order_date,product_name,
                        quantity,unit_price,total_amount,payment_status,paid_amount,updated,created)
    WITH products AS (
        SELECT 1 AS k, 'Cà phê rang' AS product, 2 AS qty, 120000 AS price, 3 AS status, 240000 AS paid
        UNION ALL SELECT 2,'Trà sen',3,80000,2,90000
        UNION ALL SELECT 3,'Bình giữ nhiệt',1,300000,1,0
        UNION ALL SELECT 4,'Sổ tay',2,50000,4,0
    ), samples AS (
        SELECT 2*(c.id-1)+p.k AS id, c.user_id, c.id AS customer_id, c.converted_at,
               CONCAT('DH',LPAD(2*MOD(c.id-1,24)+p.k,6,'0')) AS code, p.*
        FROM customers c CROSS JOIN products p
        WHERE c.id BETWEEN 1 AND 48 AND c.customer_type=2
    )
    SELECT s.id,s.user_id,s.customer_id,s.code,DATE(s.converted_at),s.product,
           s.qty,s.price,s.qty*s.price,s.status,s.paid,s.converted_at,s.converted_at
    FROM samples s
    LEFT JOIN orders o ON o.id=s.id AND o.user_id=s.user_id
        AND o.customer_id=s.customer_id AND o.order_code=s.code
    WHERE o.id IS NULL;

    -- 18 appointments + 4 without an appointment + 2 older contacts per owner.
    -- Use the existing conversion timestamp to keep the current month stable on rerun.
    INSERT INTO customer_activities (id,user_id,customer_id,activity_type,activity_at,content,next_contact_at,created)
    WITH roster AS (
        SELECT c.*, MOD(c.id-1,24)+1 AS rn,
               MAX(c.converted_at) OVER (PARTITION BY c.user_id, c.created) AS contact_time
        FROM customers c WHERE c.id BETWEEN 1 AND 48
    ), events AS (
        SELECT user_id,id AS customer_id,contact_time AS activity_at,next_contact_at
        FROM roster WHERE rn NOT IN (18,22)
        UNION ALL
        SELECT user_id,id,created,NULL FROM roster WHERE rn IN (1,3)
    ), numbered AS (
        SELECT ROW_NUMBER() OVER (ORDER BY user_id,customer_id,activity_at) AS id, events.*
        FROM events
    )
    SELECT n.id,n.user_id,n.customer_id,1+MOD(n.id-1,5),n.activity_at,
           ELT(1+MOD(n.id-1,5),'Gọi xác nhận nhu cầu','Gặp khách giới thiệu sản phẩm',
               'Nhắn tin gửi bảng giá','Gửi email tư vấn','Ghi nhận phản hồi tại cửa hàng'),
           n.next_contact_at,n.activity_at
    FROM numbered n
    LEFT JOIN customer_activities a ON a.id=n.id AND a.user_id=n.user_id
        AND a.customer_id=n.customer_id AND a.activity_at=n.activity_at
    WHERE a.id IS NULL;

    IF (SELECT COUNT(*) FROM orders WHERE id BETWEEN 1 AND 96)<>96
       OR (SELECT COUNT(*) FROM customer_activities WHERE id BETWEEN 1 AND 48)<>48 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Incomplete CV-T2-11 seed';
    END IF;
    COMMIT;
END$$
DELIMITER ;
CALL cv13_seed();
DROP PROCEDURE cv13_seed;
DROP PROCEDURE cv13_prepare;
