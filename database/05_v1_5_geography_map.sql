-- THAI THU SO v1.5 - DIA HINH THIEN HA DO
-- update.cmd tu dong chay Prisma db push; tep nay chi dung khi nang cap thu cong.

USE thai_thu_so;

ALTER TABLE `Thanh`
  MODIFY COLUMN `loaiDiaHinh` ENUM('SONG','DONG_BANG','NUI','RUNG','BIEN','HO','SA_MAC','DOI') NOT NULL DEFAULT 'DONG_BANG';

UPDATE `Thanh` SET `loaiDiaHinh` = 'DOI' WHERE `slug` IN ('giang-chau', 'thai-nguyen');
UPDATE `Thanh` SET `loaiDiaHinh` = 'BIEN' WHERE `slug` IN ('kien-nghiep', 'bac-hai');
UPDATE `Thanh` SET `loaiDiaHinh` = 'HO' WHERE `slug` = 'lu-giang';
UPDATE `Thanh` SET `loaiDiaHinh` = 'RUNG' WHERE `slug` = 'hoi-ke';
UPDATE `Thanh` SET `capDoThanh` = GREATEST(`capDoThanh`, 12) WHERE `slug` = 'tuong-duong';
