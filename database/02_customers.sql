-- CV-T2-10 (issue #12). Import after 01_admins_users.sql in a selected test database.
-- IDs 1–24 belong to User 1. IDs 25–48 belong to User 2. See 02_customers.md.

-- DDL
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customers (
    id INT(10) NOT NULL AUTO_INCREMENT,
    user_id INT(10) NOT NULL,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    customer_type INT(1) NOT NULL DEFAULT 1 COMMENT '1: Lead; 2: Khách hàng',
    email VARCHAR(100) DEFAULT NULL,
    phone VARCHAR(11) DEFAULT NULL,
    facebook_url VARCHAR(255) DEFAULT NULL,
    note TEXT,
    next_contact_at DATETIME DEFAULT NULL,
    converted_at DATETIME DEFAULT NULL,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_customers_user_code (user_id, code),
    UNIQUE KEY uk_customers_user_email (user_id, email),
    UNIQUE KEY uk_customers_user_phone (user_id, phone),
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_customers_type CHECK (customer_type IN (1, 2)),
    CONSTRAINT chk_customers_contact CHECK (
        (email IS NULL OR TRIM(email) <> '')
        AND (phone IS NULL OR TRIM(phone) <> '')
        AND (facebook_url IS NULL OR TRIM(facebook_url) <> '')
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DML: synthetic names and contacts, two customers per user per calendar month.
-- Odd row_no values are Customers reserved for order samples, even values are Leads.
-- Leave email blank only on rows that have a phone number.
SET @cv_t2_10_month = CAST(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01') AS DATE);

INSERT INTO customers (
    id, user_id, code, name, customer_type, email, phone,
    next_contact_at, converted_at, updated, created
)
SELECT
    fixture.id,
    fixture.user_id,
    fixture.code,
    fixture.name,
    IF(MOD(fixture.row_no, 2) = 1, 2, 1),
    IF(MOD(fixture.row_no, 5) = 0 AND MOD(fixture.row_no, 4) <> 0,
        NULL, CONCAT('customer', LPAD(fixture.contact_no, 3, '0'), '@example.test')),
    IF(MOD(fixture.row_no, 4) = 0, NULL, CONCAT('090', LPAD(fixture.contact_no, 7, '0'))),
    IF(MOD(fixture.row_no, 4) = 2, NULL, DATE_ADD(fixture.month_start, INTERVAL 14 DAY)),
    IF(MOD(fixture.row_no, 2) = 1, LEAST(CURRENT_TIMESTAMP, DATE_ADD(fixture.month_start, INTERVAL 1 DAY)), NULL),
    LEAST(CURRENT_TIMESTAMP, DATE_ADD(fixture.month_start, INTERVAL 1 DAY)),
    fixture.month_start
FROM (
    SELECT
        roster.*,
        CONCAT('KH', LPAD(IF(roster.user_id = 1 OR roster.row_no <= 3, roster.row_no, 100 + roster.row_no), 5, '0')) AS code,
        IF(roster.row_no <= 3, roster.row_no, roster.id) AS contact_no,
        DATE_SUB(@cv_t2_10_month, INTERVAL (11 - ((roster.row_no - 1) DIV 2)) MONTH) AS month_start
    FROM (
    SELECT 1 AS id, 1 AS user_id, 1 AS row_no, 'Nguyễn Văn An' AS name
    UNION ALL SELECT 2, 1, 2, 'Trần Thị Bích Ngọc'
    UNION ALL SELECT 3, 1, 3, 'Đặng Hoàng Phúc'
    UNION ALL SELECT 4, 1, 4, 'Lê Ngọc Hân'
    UNION ALL SELECT 5, 1, 5, 'Phạm Minh Quân'
    UNION ALL SELECT 6, 1, 6, 'Vũ Thu Hương'
    UNION ALL SELECT 7, 1, 7, 'Hoàng Tuấn Kiệt'
    UNION ALL SELECT 8, 1, 8, 'Bùi Khánh Linh'
    UNION ALL SELECT 9, 1, 9, 'Đỗ Gia Huy'
    UNION ALL SELECT 10, 1, 10, 'Ngô Thùy Dương'
    UNION ALL SELECT 11, 1, 11, 'Dương Anh Khoa'
    UNION ALL SELECT 12, 1, 12, 'Hồ Ngọc Diệp'
    UNION ALL SELECT 13, 1, 13, 'Võ Thành Đạt'
    UNION ALL SELECT 14, 1, 14, 'Phan Quỳnh Anh'
    UNION ALL SELECT 15, 1, 15, 'Trương Nhật Minh'
    UNION ALL SELECT 16, 1, 16, 'Cao Thanh Hà'
    UNION ALL SELECT 17, 1, 17, 'Tạ Đức Long'
    UNION ALL SELECT 18, 1, 18, 'Châu Mai Phương'
    UNION ALL SELECT 19, 1, 19, 'Lý Quốc Bảo'
    UNION ALL SELECT 20, 1, 20, 'Hà Yến Nhi'
    UNION ALL SELECT 21, 1, 21, 'Mai Hải Nam'
    UNION ALL SELECT 22, 1, 22, 'Tô Ánh Tuyết'
    UNION ALL SELECT 23, 1, 23, 'Đinh Minh Khôi'
    UNION ALL SELECT 24, 1, 24, 'Lâm Thảo Vy'
    UNION ALL SELECT 25, 2, 1, 'Nguyễn Hải An'
    UNION ALL SELECT 26, 2, 2, 'Trần Bích Ngọc'
    UNION ALL SELECT 27, 2, 3, 'Đặng Minh Phúc'
    UNION ALL SELECT 28, 2, 4, 'Lê Hà My'
    UNION ALL SELECT 29, 2, 5, 'Phạm Quốc Thịnh'
    UNION ALL SELECT 30, 2, 6, 'Vũ Mỹ Duyên'
    UNION ALL SELECT 31, 2, 7, 'Hoàng Gia Bảo'
    UNION ALL SELECT 32, 2, 8, 'Bùi Thùy Linh'
    UNION ALL SELECT 33, 2, 9, 'Đỗ Việt Dũng'
    UNION ALL SELECT 34, 2, 10, 'Ngô Ngọc Lan'
    UNION ALL SELECT 35, 2, 11, 'Dương Quang Huy'
    UNION ALL SELECT 36, 2, 12, 'Hồ Thanh Tâm'
    UNION ALL SELECT 37, 2, 13, 'Võ Đức Anh'
    UNION ALL SELECT 38, 2, 14, 'Phan Khánh Vân'
    UNION ALL SELECT 39, 2, 15, 'Trương Ngọc Sơn'
    UNION ALL SELECT 40, 2, 16, 'Cao Bảo Châu'
    UNION ALL SELECT 41, 2, 17, 'Tạ Thanh Tùng'
    UNION ALL SELECT 42, 2, 18, 'Châu Bích Hạnh'
    UNION ALL SELECT 43, 2, 19, 'Lý Nhật Quang'
    UNION ALL SELECT 44, 2, 20, 'Hà Ngọc Trâm'
    UNION ALL SELECT 45, 2, 21, 'Mai Đình Khang'
    UNION ALL SELECT 46, 2, 22, 'Tô Hồng Nhung'
    UNION ALL SELECT 47, 2, 23, 'Đinh Xuân Phong'
    UNION ALL SELECT 48, 2, 24, 'Lâm Gia Nghi'
    ) AS roster
) AS fixture
LEFT JOIN customers AS existing
    ON existing.id = fixture.id AND existing.user_id = fixture.user_id AND existing.code = fixture.code
WHERE existing.id IS NULL;
