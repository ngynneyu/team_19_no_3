-- CV-T2-10 acceptance. Run after 01_admins_users.sql and 02_customers.sql.
-- Use a fresh test database and a client that supports DELIMITER.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Expected for each of Users 1 and 2: 24 rows, 12 Leads, 12 Customers, 12 months.
SELECT user_id, COUNT(*) AS total, SUM(customer_type = 1) AS leads,
       SUM(customer_type = 2) AS customers, COUNT(DISTINCT DATE_FORMAT(created, '%Y-%m')) AS months,
       SUM(email IS NULL) AS null_emails, SUM(phone IS NULL) AS null_phones
FROM customers
GROUP BY user_id
ORDER BY user_id;

-- Expected: 0 customers without any contact.
SELECT COUNT(*) AS customers_without_contact
FROM customers
WHERE email IS NULL AND phone IS NULL AND facebook_url IS NULL;

-- Expected: 0 orphans and 3 existing pairs sharing code, email and phone across users.
SELECT COUNT(*) AS orphans
FROM customers AS customer
LEFT JOIN users AS owner ON owner.id = customer.user_id
WHERE owner.id IS NULL;

SELECT first_user.id AS user_1_customer_id, second_user.id AS user_2_customer_id, first_user.code
FROM customers AS first_user
JOIN customers AS second_user
    ON second_user.user_id = 2 AND second_user.code = first_user.code
    AND second_user.email = first_user.email AND second_user.phone = first_user.phone
WHERE first_user.user_id = 1
ORDER BY first_user.id;

-- Same search as No6: filter the owner before the OR group. Expected IDs 3 and 27.
SET @keyword = '%Đặng%';
SELECT id, code, name FROM customers
WHERE user_id = 1 AND (code LIKE @keyword OR name LIKE @keyword OR email LIKE @keyword OR phone LIKE @keyword)
ORDER BY id DESC;
SELECT id, code, name FROM customers
WHERE user_id = 2 AND (code LIKE @keyword OR name LIKE @keyword OR email LIKE @keyword OR phone LIKE @keyword)
ORDER BY id DESC;

DROP PROCEDURE IF EXISTS cv_t2_10_verify_customers;
DELIMITER $$
CREATE PROCEDURE cv_t2_10_verify_customers()
BEGIN
    DECLARE duplicates INT DEFAULT 0;
    DECLARE invalid_fk INT DEFAULT 0;
    DECLARE empty_contacts INT DEFAULT 0;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    IF EXISTS (
        SELECT 1 FROM customers
        WHERE email IS NULL AND phone IS NULL AND facebook_url IS NULL
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seed has a customer without any contact';
    END IF;

    IF (SELECT COUNT(*) FROM customers) <> 48
        OR (SELECT COUNT(*) FROM customers WHERE user_id IN (1, 2)) <> 48
        OR EXISTS (
            SELECT user_id FROM customers GROUP BY user_id
            HAVING COUNT(*) <> 24 OR SUM(customer_type = 1) <> 12 OR SUM(customer_type = 2) <> 12
                OR COUNT(DISTINCT DATE_FORMAT(created, '%Y-%m')) <> 12
                OR COUNT(DISTINCT DATE_FORMAT(converted_at, '%Y-%m')) <> 12
                OR COUNT(DISTINCT DATE_FORMAT(next_contact_at, '%Y-%m')) <> 12
                OR PERIOD_DIFF(EXTRACT(YEAR_MONTH FROM MAX(created)), EXTRACT(YEAR_MONTH FROM MIN(created))) <> 11
                OR SUM(email IS NULL) <> 3 OR SUM(phone IS NULL) <> 6
        ) OR EXISTS (
            SELECT user_id, DATE_FORMAT(created, '%Y-%m') FROM customers
            GROUP BY user_id, DATE_FORMAT(created, '%Y-%m') HAVING COUNT(*) <> 2
        ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unexpected user counts, monthly coverage or NULL contacts';
    END IF;

    IF EXISTS (
        SELECT 1 FROM customers AS customer
        LEFT JOIN users AS owner ON owner.id = customer.user_id
        WHERE owner.id IS NULL
    ) OR EXISTS (
        SELECT 1 FROM customers
        WHERE (email IS NOT NULL AND (BINARY email <> BINARY LOWER(email) OR email NOT LIKE '%@example.test'))
            OR (phone IS NOT NULL AND phone NOT REGEXP '^0[0-9]{9}$')
            OR (customer_type = 1 AND converted_at IS NOT NULL)
            OR (customer_type = 2 AND (converted_at IS NULL OR converted_at < created))
            OR (next_contact_at IS NOT NULL AND next_contact_at < created)
            OR updated < created OR created > CURRENT_TIMESTAMP OR converted_at > CURRENT_TIMESTAMP
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Orphans, invalid contact format or inconsistent dates';
    END IF;

    IF (SELECT COUNT(*) FROM customers AS a JOIN customers AS b
        ON b.user_id = 2 AND a.code = b.code AND a.email = b.email AND a.phone = b.phone
        WHERE a.user_id = 1) <> 3 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected three full contact matches across owners';
    END IF;

    IF COALESCE((SELECT GROUP_CONCAT(id ORDER BY id) FROM customers
        WHERE user_id IN (1, 2)
          AND (code LIKE @keyword OR name LIKE @keyword OR email LIKE @keyword OR phone LIKE @keyword)), '') <> '3,27'
        OR (SELECT COUNT(*) FROM customers WHERE (user_id = 1 AND id = 3) OR (user_id = 2 AND id = 27)) <> 2 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unexpected Vietnamese search matches';
    END IF;

    -- Negative IDs are reserved for probes and leave AUTO_INCREMENT unchanged.
    BEGIN
        DECLARE CONTINUE HANDLER FOR 1062 SET duplicates = duplicates + 1;
        INSERT INTO customers (id, user_id, code, name)
        VALUES (-12001, 1, 'KH00001', 'Trùng mã');
        INSERT INTO customers (id, user_id, code, name, email)
        VALUES (-12002, 1, 'TEST-CV12-EMAIL', 'Trùng email', 'customer001@example.test');
        INSERT INTO customers (id, user_id, code, name, phone)
        VALUES (-12003, 1, 'TEST-CV12-PHONE', 'Trùng điện thoại', '0900000001');
    END;
    IF duplicates <> 3 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected Duplicate entry 1062 for code, email and phone';
    END IF;

    INSERT INTO customers (id, user_id, code, name, email, phone) VALUES
        (-12004, 1, 'TEST-CV12-CROSS', 'Khách thử một', 'cross-cv12@example.test', '0900999900'),
        (-12005, 2, 'TEST-CV12-CROSS', 'Khách thử hai', 'cross-cv12@example.test', '0900999900');

    BEGIN
        DECLARE CONTINUE HANDLER FOR 1452 SET invalid_fk = invalid_fk + 1;
        INSERT INTO customers (id, user_id, code, name)
        VALUES (-12006, 2147483647, 'TEST-CV12-FK', 'Thử khách mồ côi');
    END;
    IF invalid_fk <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected FK error 1452 for nonexistent owner';
    END IF;

    BEGIN
        DECLARE CONTINUE HANDLER FOR 3819, 4025 SET empty_contacts = empty_contacts + 1;
        INSERT INTO customers (id, user_id, code, name, email)
        VALUES (-12007, 1, 'TEST-CV12-BLANK-E', 'Email rỗng', '');
        INSERT INTO customers (id, user_id, code, name, phone)
        VALUES (-12008, 1, 'TEST-CV12-BLANK-P', 'Điện thoại rỗng', '');
        INSERT INTO customers (id, user_id, code, name, facebook_url)
        VALUES (-12009, 1, 'TEST-CV12-BLANK-F', 'Liên kết rỗng', '');
    END;
    IF empty_contacts <> 3 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected CHECK failure for three blank contacts';
    END IF;

    ROLLBACK;
    SELECT duplicates AS duplicate_entries_rejected, 2 AS cross_owner_inserts_accepted,
           invalid_fk AS orphan_inserts_rejected, empty_contacts AS blank_contacts_rejected,
           (SELECT COUNT(*) FROM customers WHERE id < 0) AS test_rows_remaining;
END$$
DELIMITER ;

CALL cv_t2_10_verify_customers();
DROP PROCEDURE cv_t2_10_verify_customers;
