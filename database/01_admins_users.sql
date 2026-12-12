-- =========================================================================
-- MẢNG A (HƯNG - thqhpla15): CẤU TRÚC & DỮ LIỆU MẪU BẢNG ADMINS, USERS
-- Đề tài: No.3 — Quản lý khách hàng (CRM) | Milestone: T2 | Issue: #11
-- Thứ tự chạy: File số 1 (Chạy trước customers, customer_activities, orders)
-- Mật khẩu giả lập dùng để kiểm thử local: Test@123456
-- =========================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `admins`;

-- -------------------------------------------------------------------------
-- 1. Bảng admins (Theo đúng đặc tả No3_quan_ly_khach_hang_crm.txt)
-- -------------------------------------------------------------------------
CREATE TABLE `admins` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `login_id` VARCHAR(20) NOT NULL,
  `password` VARCHAR(64) NOT NULL,
  `actived_flag` INT(1) NOT NULL DEFAULT 1 COMMENT '0: Chưa kích hoạt; 1: Đã kích hoạt',
  `reset_password_token` VARCHAR(100) DEFAULT NULL,
  `updated` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_admins_login_id` (`login_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------------------
-- 2. Bảng users (Theo đúng đặc tả No3_quan_ly_khach_hang_crm.txt)
-- -------------------------------------------------------------------------
CREATE TABLE `users` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL COMMENT 'password_hash(); không lưu mật khẩu gốc',
  `name` VARCHAR(50) NOT NULL,
  `avatar` VARCHAR(250) DEFAULT '' COMMENT 'Tên tệp ảnh trong web/avatar; rỗng = ảnh mặc định',
  `status` INT(1) NOT NULL DEFAULT 0 COMMENT '0: Chưa kích hoạt; 1: Hoạt động; 2: Bị khóa',
  `activation_token` VARCHAR(64) DEFAULT '' COMMENT 'bin2hex(random_bytes(32)); rỗng sau khi kích hoạt',
  `token_expired` DATETIME DEFAULT NULL COMMENT 'Hạn link kích hoạt = thời điểm đăng ký + 24 giờ',
  `last_login` DATETIME DEFAULT NULL COMMENT 'Lần đăng nhập gần nhất',
  `reset_requested` INT(1) NOT NULL DEFAULT 0 COMMENT '1: đang yêu cầu cấp lại mật khẩu; 0: không có yêu cầu',
  `reset_requested_at` DATETIME DEFAULT NULL COMMENT 'Thời điểm yêu cầu cấp lại mật khẩu gần nhất',
  `updated` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm đăng ký (batch dùng trường này)',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_email` (`email`),
  KEY `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------------------
-- DỮ LIỆU MẪU GIẢ LẬP (Mật khẩu gốc cho tất cả tài khoản test: Test@123456)
-- Hash bcrypt 60 ký tự sinh từ PHP 8.6 password_hash('Test@123456', PASSWORD_DEFAULT)
-- -------------------------------------------------------------------------
INSERT INTO `admins` (`id`, `login_id`, `password`, `actived_flag`, `reset_password_token`, `updated`, `created`) VALUES
(1, 'admin001', '$2y$12$vNfZbWGIy.5t.oANhLogSO0NKC5Xoa6fol2Huc8Ewii7EQK2V7A4e', 1, NULL, NOW(), NOW());

INSERT INTO `users` (`id`, `email`, `password`, `name`, `avatar`, `status`, `activation_token`, `token_expired`, `last_login`, `reset_requested`, `reset_requested_at`, `updated`, `created`) VALUES
(1, 'user01@example.test', '$2y$12$vNfZbWGIy.5t.oANhLogSO0NKC5Xoa6fol2Huc8Ewii7EQK2V7A4e', 'Nguyễn Văn An', '', 1, '', NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR), 0, NULL, NOW(), DATE_SUB(NOW(), INTERVAL 10 DAY)),
(2, 'user02@example.test', '$2y$12$vNfZbWGIy.5t.oANhLogSO0NKC5Xoa6fol2Huc8Ewii7EQK2V7A4e', 'Trần Thị Bình', '', 1, '', NULL, DATE_SUB(NOW(), INTERVAL 1 DAY), 1, DATE_SUB(NOW(), INTERVAL 30 MINUTE), NOW(), DATE_SUB(NOW(), INTERVAL 8 DAY)),
(3, 'user03.pending@example.test', '$2y$12$vNfZbWGIy.5t.oANhLogSO0NKC5Xoa6fol2Huc8Ewii7EQK2V7A4e', 'Lê Minh Cường', '', 0, '1111111111111111111111111111111111111111111111111111111111111111', DATE_ADD(NOW(), INTERVAL 24 HOUR), NULL, 0, NULL, NOW(), NOW()),
(4, 'user04.locked@example.test', '$2y$12$vNfZbWGIy.5t.oANhLogSO0NKC5Xoa6fol2Huc8Ewii7EQK2V7A4e', 'Phạm Thu Dung', '', 2, '', NULL, DATE_SUB(NOW(), INTERVAL 5 DAY), 0, NULL, NOW(), DATE_SUB(NOW(), INTERVAL 15 DAY));

SET FOREIGN_KEY_CHECKS = 1;
