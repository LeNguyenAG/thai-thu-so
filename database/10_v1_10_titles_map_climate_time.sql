-- Thai Thu So v1.10.0
-- Lich 24 gio/nam, bon mua 6 gio va khoa tua thoi gian co the tu phuc hoi.

ALTER TABLE `WorldState`
  ADD COLUMN `tickLockAt` DATETIME(3) NULL AFTER `isTickRunning`,
  ADD COLUMN `kinhTeLockAt` DATETIME(3) NULL AFTER `kinhTeDangChay`,
  ADD COLUMN `timeSkipStartedAt` DATETIME(3) NULL AFTER `timeSkipRunning`,
  ADD COLUMN `timeSkipProgress` INT NOT NULL DEFAULT 0 AFTER `timeSkipStartedAt`,
  ADD COLUMN `timeSkipError` VARCHAR(500) NULL AFTER `timeSkipProgress`;

-- Neo dau nam vao 06:00 gio may chu: Xuan 06-12, Ha 12-18,
-- Thu 18-24, Dong 00-06. Giu nguyen so nam hien tai cua the gioi.
SET @tts_now = NOW();
SET @tts_today_anchor = IF(
  TIME(@tts_now) >= '06:00:00',
  TIMESTAMP(CURDATE(), '06:00:00'),
  TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '06:00:00')
);

UPDATE `WorldState`
SET
  `kinhTeBatDauAt` = DATE_SUB(@tts_today_anchor, INTERVAL GREATEST(0, `namKinhTe` - 1) DAY),
  `kinhTeLastAt` = DATE_FORMAT(@tts_now, '%Y-%m-%d %H:00:00'),
  `muaKinhTe` = CASE
    WHEN HOUR(@tts_now) >= 6 AND HOUR(@tts_now) < 12 THEN 1
    WHEN HOUR(@tts_now) >= 12 AND HOUR(@tts_now) < 18 THEN 2
    WHEN HOUR(@tts_now) >= 18 THEN 3
    ELSE 4
  END,
  `isTickRunning` = FALSE,
  `tickLockAt` = NULL,
  `kinhTeDangChay` = FALSE,
  `kinhTeLockAt` = NULL,
  `timeSkipRunning` = FALSE,
  `timeSkipStartedAt` = NULL,
  `timeSkipProgress` = 0,
  `timeSkipError` = NULL
WHERE `id` = 1;

-- Cac Vuong tuoc khai quoc cung duoc danh dau la he thong thiet lap,
-- khong phai sac phong thu cong boi tai khoan Thien tu.
UPDATE `TuocVi`
SET
  `nguoiPhongId` = NULL,
  `thucAp` = CASE
    WHEN `danhXung` = 'Ngô Vương'
      AND EXISTS (SELECT 1 FROM `Thanh` t WHERE t.id = `TuocVi`.`thanhTrungTamId` AND t.slug = 'kien-nghiep')
    THEN 'Kiến Nghiệp'
    ELSE `thucAp`
  END,
  `ghiChu` = CONCAT('Hệ thống thiết lập: ', COALESCE(`ghiChu`, 'Vương tước khai quốc.'))
WHERE `active` = TRUE AND `capBac` = 'VUONG';
