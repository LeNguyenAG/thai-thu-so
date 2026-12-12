-- Rollback cau truc v1.10.0. Nen phuc hoi backup de khoi phuc chinh xac moc thoi gian cu.
UPDATE `WorldState`
SET
  `kinhTeBatDauAt` = DATE_SUB(NOW(), INTERVAL ((GREATEST(0, `namKinhTe` - 1) * 96) + (GREATEST(0, `muaKinhTe` - 1) * 24)) HOUR),
  `kinhTeLastAt` = DATE_FORMAT(NOW(), '%Y-%m-%d %H:00:00'),
  `isTickRunning` = FALSE,
  `kinhTeDangChay` = FALSE,
  `timeSkipRunning` = FALSE
WHERE `id` = 1;

ALTER TABLE `WorldState`
  DROP COLUMN `timeSkipError`,
  DROP COLUMN `timeSkipProgress`,
  DROP COLUMN `timeSkipStartedAt`,
  DROP COLUMN `kinhTeLockAt`,
  DROP COLUMN `tickLockAt`;

