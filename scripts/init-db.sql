-- 로컬 MySQL에서 1회만 root로 실행: mysql -u root -p < scripts/init-db.sql
CREATE DATABASE IF NOT EXISTS club_signup CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS club_signup_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'club_signup_app'@'localhost' IDENTIFIED BY 'club_signup_local_dev';
GRANT ALL PRIVILEGES ON club_signup.* TO 'club_signup_app'@'localhost';
GRANT ALL PRIVILEGES ON club_signup_test.* TO 'club_signup_app'@'localhost';
FLUSH PRIVILEGES;
