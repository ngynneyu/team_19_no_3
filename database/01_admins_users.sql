-- ============================================================================
-- MẢNG A (HƯNG - thqhpla15): CẤU TRÚC & DỮ LIỆU MẪU BẢNG ADMINS, USERS
-- Đề tài: No.3 - Quản lý khách hàng (CRM) | Milestone: T2 | Issue: #11
-- Thứ tự chạy: File số 1 (Chạy trước customers, customer_activities, orders)
-- Lưu ý import: Chỉ import trên DB thử trống (đã chọn schema mục tiêu)
-- Mật khẩu giả lập dùng để kiểm thử local: Test@123456
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Bảng admins (theo đúng đặc tả No3_quan_ly_khach_hang_crm.md & lecturer-note.md)
CREATE TABLE `admins` (
  `id` INT(10) NOT NULL AUTO_INCREMENT,
  `login_id` VARCHAR(20) NOT NULL,
  `password` VARCHAR(64) NOT NULL,
  `actived_flag` INT(1) NOT NULL DEFAULT 1 COMMENT '0: Chưa kích hoạt; 1: Đã kích hoạt',
  `reset_password_token` VARCHAR(100) DEFAULT NULL,
  `updated` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_admins_login_id` (`login_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng users (13 cột nghiệp vụ và phiên bản thu hồi phiên)
CREATE TABLE `users` (
  `id` INT(10) NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `name` VARCHAR(50) NOT NULL,
  `avatar` VARCHAR(250) NOT NULL COMMENT 'Tên tệp ảnh trong web/avatar; rỗng = ảnh mặc định',
  `status` INT(1) NOT NULL DEFAULT 0 COMMENT '0: Chưa kích hoạt; 1: Hoạt động; 2: Bị khóa',
  `session_version` INT UNSIGNED NOT NULL DEFAULT 0,
  `activation_token` VARCHAR(64) DEFAULT '' COMMENT 'Hạn link kích hoạt = thời điểm đăng ký + 24 giờ',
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

-- ============================================================================
-- DỮ LIỆU MẪU GIẢ LẬP (Mật khẩu gốc cho tất cả tài khoản test: Test@123456)
-- Hash bcrypt 60 ký tự sinh từ PHP password_hash('Test@123456', PASSWORD_DEFAULT)
-- ============================================================================

-- Tài khoản Admin mẫu (id = 1)
INSERT INTO `admins` (`id`, `login_id`, `password`, `actived_flag`, `reset_password_token`, `updated`, `created`) VALUES
(1, 'admin001', '$2y$12$ew/U5SvkeAsFfErzAed8TeAz6m9.ySi29wEoGVFotR738xGAikazm', 1, NULL, '2026-12-01 08:00:00', '2026-12-01 08:00:00');

-- Tài khoản User mẫu (id = 1, 2 dùng để gắn khóa ngoại dữ liệu mẫu cho mảng B, C)
INSERT INTO `users` (`id`, `email`, `password`, `name`, `avatar`, `status`, `activation_token`, `token_expired`, `last_login`, `reset_requested`, `reset_requested_at`, `updated`, `created`) VALUES
(1, 'user01@example.test', '$2y$12$ew/U5SvkeAsFfErzAed8TeAz6m9.ySi29wEoGVFotR738xGAikazm', 'Nguyễn Văn An', '', 1, '', NULL, '2026-12-10 09:30:00', 0, NULL, '2026-12-10 09:30:00', '2026-12-01 08:15:00'),
(2, 'user02@example.test', '$2y$12$ew/U5SvkeAsFfErzAed8TeAz6m9.ySi29wEoGVFotR738xGAikazm', 'Trần Thị Bình', '', 1, '', NULL, '2026-12-11 14:20:00', 1, '2026-12-12 08:00:00', '2026-12-12 08:00:00', '2026-12-02 10:00:00'),
(3, 'user03.pending@example.test', '$2y$12$ew/U5SvkeAsFfErzAed8TeAz6m9.ySi29wEoGVFotR738xGAikazm', 'Lê Hoàng Cường', '', 0, '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', '2026-12-13 09:00:00', NULL, 0, NULL, '2026-12-12 09:00:00', '2026-12-12 09:00:00'),
(4, 'user04.locked@example.test', '$2y$12$ew/U5SvkeAsFfErzAed8TeAz6m9.ySi29wEoGVFotR738xGAikazm', 'Phạm Minh Dũng', '', 2, '', NULL, '2026-12-05 16:45:00', 0, NULL, '2026-12-08 11:00:00', '2026-12-03 08:30:00');
