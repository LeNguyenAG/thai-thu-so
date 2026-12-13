import { CITY_TIER_RULES, CONQUEST_CONSTANTS, GENERAL_GARRISON_BUFFS } from './conquestEngine.js';

/**
 * Vẽ 6 loại Võ Tướng với ANIMATION ĐẶC TRƯNG RIÊNG BIỆT (dùng cả khi trấn thủ tại thành lẫn khi xuất trận tấn công!):
 * - CHU_CONG (EMPEROR): Chiến mã trắng + mũ miện vàng + áo choàng tung bay + hào quang Hoàng Kim xoay + giơ kiếm chỉ huy
 * - DAI_TUONG (WARLORD): Chiến mã giáp đỏ + Đại Đao/Họa Kích vung vòng lửa đỏ rực
 * - TIEN_PHONG (VANGUARD): Kỵ mã phi nước đại + giáo bạc ánh chớp + vệt gió tốc độ xé ngang
 * - PHO_TUONG_1 (BULWARK): Giáp nặng + Đại Thuẫn lam phát sáng + vòng hộ thuẫn lục giác
 * - PHO_TUONG_2 (STRATEGIST): Đạo bào + Vũ Phiến (quạt lông) phất sóng xanh ngọc hồi sinh + hạt chữa lành
 * - HAU_UNG (ARCHER_LORD): Kỵ cung thủ giương Đại Cung liên châu sáng rực theo nhịp
 */
export function drawGeneralUnit(ctx, general, x, y, ux, uy, color, elapsed, scale = 1, isMarching = false) {
  if (!general) return;
  const role = general.role || 'DAI_TUONG';
  const hp = Math.max(0, Number(general.hp ?? general.maxHp ?? 100));
  const maxHp = Math.max(1, Number(general.maxHp ?? 120));
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  const facing = ux < -0.15 ? -1 : 1;
  const phase = (general.name?.charCodeAt(0) || 7) * 0.7;
  const gallop = isMarching ? Math.sin(elapsed * 9.5 + phase) : Math.sin(elapsed * 3.2 + phase) * 0.28;
  const bob = isMarching ? Math.abs(gallop) * 2.2 : Math.sin(elapsed * 2.6 + phase) * 0.9;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(scale, scale);

  // Bóng đổ chạm đất
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 14 + bob * 0.6, 15, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Vầng hào quang riêng theo loại tướng
  if (role === 'CHU_CONG') {
    const rot = elapsed * 2.1;
    ctx.strokeStyle = 'rgba(255, 224, 96, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 2, 22 + Math.sin(elapsed * 5) * 1.5, rot, rot + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (role === 'DAI_TUONG') {
    const slashPhase = (elapsed * 4.2 + phase) % (Math.PI * 2);
    if (isMarching || slashPhase < 2.2) {
      ctx.strokeStyle = 'rgba(255, 108, 42, 0.85)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(facing * 4, -2, 20, facing > 0 ? -1.1 + Math.sin(elapsed * 9) * 0.5 : Math.PI - 1.1, facing > 0 ? 0.9 + Math.sin(elapsed * 9) * 0.5 : Math.PI + 0.9);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  } else if (role === 'TIEN_PHONG') {
    // 3 vệt gió tốc độ xé ngang phía sau!
    ctx.strokeStyle = 'rgba(170, 232, 255, 0.72)';
    ctx.lineWidth = 2.2;
    for (let k = -1; k <= 1; k += 1) {
      const len = 18 + Math.sin(elapsed * 18 + k * 2) * 6;
      ctx.beginPath();
      ctx.moveTo(-facing * 12, k * 6);
      ctx.lineTo(-facing * (12 + len), k * 6);
      ctx.stroke();
    }
  } else if (role === 'PHO_TUONG_1') {
    // Vòng hộ thuẫn lục giác xanh lam
    ctx.strokeStyle = `rgba(105, 210, 255, ${0.45 + Math.abs(Math.sin(elapsed * 4)) * 0.4})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let s = 0; s < 6; s += 1) {
      const a = (s / 6) * Math.PI * 2 + Math.PI / 6;
      const hx = Math.cos(a) * 20;
      const hy = Math.sin(a) * 20;
      if (s === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (role === 'PHO_TUONG_2') {
    // Sóng hồi phục xanh ngọc lan tỏa + hạt sáng chữa lành
    const pulseR = 12 + ((elapsed * 22) % 14);
    ctx.strokeStyle = `rgba(116, 245, 168, ${Math.max(0.1, 1 - (pulseR - 12) / 14)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 2, pulseR, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a6ffd0';
    for (let k = 0; k < 3; k += 1) {
      const a = elapsed * 2.8 + k * 2.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 10 - 6, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (role === 'HAU_UNG') {
    // Vầng tiễn sáng chuẩn bị khai cung
    ctx.strokeStyle = 'rgba(255, 224, 128, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(facing * 6, -1, 17, -0.75, 0.75);
    ctx.stroke();
  }

  // 2. Vẽ chiến mã (cho Chủ Công, Đại Tướng, Tiên Phong, Hậu Ứng) hoặc Bộ giáp nặng / Đạo bào (cho Phó Tướng 1 & 2)
  const isMounted = ['CHU_CONG', 'DAI_TUONG', 'TIEN_PHONG', 'HAU_UNG'].includes(role);
  if (isMounted) {
    const horseCol = role === 'CHU_CONG' ? '#f0ebe0' : role === 'DAI_TUONG' ? '#4a1b16' : role === 'TIEN_PHONG' ? '#8c4b26' : '#5e4934';
    // 4 chân ngựa sải bước
    ctx.strokeStyle = horseCol;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const fLeg = gallop * 7;
    ctx.beginPath();
    ctx.moveTo(facing * 7, 5); ctx.lineTo(facing * (9 + fLeg * 0.7), 14);
    ctx.moveTo(facing * 3, 5); ctx.lineTo(facing * (4 - fLeg * 0.6), 14);
    ctx.moveTo(-facing * 6, 5); ctx.lineTo(-facing * (8 - fLeg * 0.7), 14);
    ctx.moveTo(-facing * 9, 5); ctx.lineTo(-facing * (10 + fLeg * 0.6), 14);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Thân ngựa + cổ & đầu ngựa
    ctx.fillStyle = horseCol;
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 4, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(facing * 8, 2);
    ctx.lineTo(facing * 15, -7);
    ctx.lineTo(facing * 19, -3);
    ctx.lineTo(facing * 12, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Yên giáp màu phe
    ctx.fillStyle = color;
    ctx.fillRect(-5, -1, 10, 6);
  } else {
    // 2 chân bộ binh giáp nặng / quân sư bước đều
    const step = gallop * 5;
    ctx.strokeStyle = '#2b241d';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, 5); ctx.lineTo(-4 + step, 14);
    ctx.moveTo(3, 5); ctx.lineTo(4 - step, 14);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // 3. Áo choàng tung bay nhẹ nhàng sau lưng tướng
  const capeWave = Math.sin(elapsed * 6.5 + phase) * 2.2;
  ctx.fillStyle = role === 'CHU_CONG' ? '#f0b83a' : role === 'PHO_TUONG_2' ? '#2c8c64' : color;
  ctx.beginPath();
  ctx.moveTo(-facing * 2, -9);
  ctx.lineTo(-facing * 16, -3 + capeWave);
  ctx.lineTo(-facing * 14, 5 + capeWave * 0.6);
  ctx.lineTo(-facing * 2, 2);
  ctx.closePath();
  ctx.fill();

  // 4. Thân giáp chiến tướng + Đầu mũ đặc trưng
  const bodyY = isMounted ? -7 : -3;
  ctx.fillStyle = color;
  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-6, bodyY - 5, 12, 12, 3) : ctx.rect(-6, bodyY - 5, 12, 12);
  ctx.fill(); ctx.stroke();

  // Đầu + Mũ
  ctx.fillStyle = '#f2cfb0';
  ctx.beginPath(); ctx.arc(0, bodyY - 10, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = role === 'CHU_CONG' ? '#ffd84d' : role === 'PHO_TUONG_2' ? '#e8f5ec' : '#3a424d';
  ctx.beginPath(); ctx.arc(0, bodyY - 12, 5.5, Math.PI, Math.PI * 2); ctx.fill();
  if (role === 'CHU_CONG') {
    // Miện vàng đế vương
    ctx.fillStyle = '#ffe56b';
    ctx.fillRect(-7, bodyY - 17, 14, 3);
  } else if (role === 'DAI_TUONG' || role === 'TIEN_PHONG') {
    // Chỏm lông mũ chiến tướng bay phất phới
    ctx.strokeStyle = '#ff4b36';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, bodyY - 16);
    ctx.quadraticCurveTo(-facing * 8, bodyY - 22 + capeWave * 0.5, -facing * 13, bodyY - 14 + capeWave);
    ctx.stroke();
  }

  // 5. Vũ khí + Động tác riêng từng loại tướng!
  const swing = Math.sin(elapsed * (isMarching ? 12 : 4.5) + phase);
  if (role === 'CHU_CONG') {
    // Giơ bảo kiếm vàng chỉ huy
    ctx.strokeStyle = '#fff3ad';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(facing * 5, bodyY - 1);
    ctx.lineTo(facing * 15, bodyY - 15 + swing * 3);
    ctx.stroke();
  } else if (role === 'DAI_TUONG') {
    // Đại Đao / Phương Thiên Họa Kích vung mạnh
    const ang = swing * 0.65;
    ctx.save();
    ctx.translate(facing * 5, bodyY - 1);
    ctx.rotate(facing > 0 ? ang - 0.5 : Math.PI - ang + 0.5);
    ctx.strokeStyle = '#b58446';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.fillStyle = '#f5f8ff';
    ctx.strokeStyle = '#ff8b36';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, -2); ctx.lineTo(26, -6); ctx.lineTo(24, 5); ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (role === 'TIEN_PHONG') {
    // Trường thương kỵ binh đâm thẳng về phía trước + mũi thép loáng
    ctx.strokeStyle = '#c9a05c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-facing * 6, bodyY + 1);
    ctx.lineTo(facing * 26, bodyY - 2 + swing * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.moveTo(facing * 26, bodyY - 2 + swing * 2);
    ctx.lineTo(facing * 35, bodyY - 2 + swing * 2);
    ctx.lineTo(facing * 25, bodyY - 6 + swing * 2);
    ctx.closePath();
    ctx.fill();
  } else if (role === 'PHO_TUONG_1') {
    // Đại Thuẫn bọc thép phát sáng + thương ngắn
    ctx.fillStyle = '#224d78';
    ctx.strokeStyle = '#8ae0ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(facing * 9, bodyY + 2, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (role === 'PHO_TUONG_2') {
    // Vũ Phiến quạt lông trắng phất nhịp
    ctx.save();
    ctx.translate(facing * 6, bodyY);
    ctx.rotate(swing * 0.5);
    ctx.fillStyle = '#f5fff8';
    ctx.strokeStyle = '#7ef5b4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 12, -0.8, 0.8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (role === 'HAU_UNG') {
    // Đại Cung kéo tên sáng
    ctx.strokeStyle = '#f2c86b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(facing * 7, bodyY - 1, 10, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(facing * 3, bodyY - 1);
    ctx.lineTo(facing * (18 + Math.abs(swing) * 3), bodyY - 1);
    ctx.stroke();
  }

  // 6. Thanh máu HP của Tướng (gọn sắc nét trên đầu tướng!)
  const barW = 36;
  const barY = bodyY - 24;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, 6);
  ctx.fillStyle = general.recovering ? '#c978ff' : hpRatio > 0.55 ? '#5ef296' : hpRatio > 0.28 ? '#ffd24d' : '#ff5a47';
  ctx.fillRect(-barW / 2, barY, barW * hpRatio, 4);

  ctx.restore();
}

/**
 * Vẽ ĐỘI QUÂN HÀNH QUÂN DẠNG LÍNH ĐI BỘ THỰC THỤ (có đầu mũ, thân giáp, 2 chân bước chạy, khiên & giáo — KHÔNG CÒN CHẤM TRÒN!)
 * Nếu đoàn quân có Tướng dẫn đầu (c.general), vẽ hình Tướng cưỡi ngựa / animation riêng ngay mũi nhọn đội hình!
 */
export function drawMarchingSoldiers(ctx, c, elapsed, boosted) {
  const jx = c.hitShake > 0 ? Math.sin(elapsed * 78 + c.phase) * c.hitShake * 9 : 0;
  const jy = c.hitShake > 0 ? Math.cos(elapsed * 70 + c.phase) * c.hitShake * 7 : 0;
  const cx = c.x + jx;
  const cy = c.y + jy;
  const dx = c.tx - c.x;
  const dy = c.ty - c.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const facing = ux < -0.15 ? -1 : 1;

  // Phóng tỉ lệ hình lính, chiến thuyền, tướng & cờ xí 1.45× cho sắc nét, oai hùng trên đại bản đồ 5400×3040!
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.45, 1.45);
  ctx.translate(-cx, -cy);

  // === NẾU ĐANG VƯỢT SÔNG HOẶC THỦY CHIẾN TRÊN BIỂN -> TỰ ĐỘNG HIỆN CHIẾN THUYỀN TAM QUỐC! ===
  if (c.onWater) {
    const ang = Math.atan2(uy, ux);
    const bob = Math.sin(elapsed * 3.8 + c.phase) * 1.6;
    const oar = Math.sin(elapsed * 6.8 + c.phase) * 0.35;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(ang);
    // Sóng nước rẽ chữ V phía sau thuyền
    ctx.strokeStyle = 'rgba(205, 244, 255, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, -14); ctx.lineTo(-34, -24);
    ctx.moveTo(-10, 14); ctx.lineTo(-34, 24);
    ctx.stroke();
    // 2 hàng mái chèo khua nước nhịp nhàng
    ctx.strokeStyle = '#d9b572';
    ctx.lineWidth = 2.6;
    for (const ox of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(ox, -11); ctx.lineTo(ox - 8 + oar * 10, -23);
      ctx.moveTo(ox, 11); ctx.lineTo(ox - 8 + oar * 10, 23);
      ctx.stroke();
    }
    // Thân chiến thuyền gỗ mũi nhọn
    ctx.fillStyle = c.hitFlash > 0 ? '#fff5cc' : '#5e3b1e';
    ctx.strokeStyle = '#e5be6a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.quadraticCurveTo(16, -15, -26, -11);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-26, 11);
    ctx.quadraticCurveTo(16, 15, 32, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Cánh buồm chiến màu phe căng gió
    ctx.fillStyle = c.color;
    ctx.strokeStyle = '#fff0b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(2, -16);
    ctx.quadraticCurveTo(15, 0, 2, 16);
    ctx.lineTo(-6, 12);
    ctx.quadraticCurveTo(2, 0, -6, -12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    if (c.general) {
      drawGeneralUnit(ctx, c.general, cx + ux * 12, cy - 10 + bob, ux, uy, c.color, elapsed, 0.92, false);
    }
    const genTag = c.general ? `${GENERAL_GARRISON_BUFFS[c.general.role]?.auraTag?.slice(0, 2) || '⚔️'}` : '';
    const badgeTxt = `⛵${genTag}${c.troops}`;
    const bw = Math.max(100, badgeTxt.length * 26 + 34);
    const badgeY = cy - 86;
    ctx.fillStyle = 'rgba(8, 18, 28, 0.97)';
    ctx.strokeStyle = c.hitFlash > 0 ? '#ff6a42' : '#7ae8ff';
    ctx.lineWidth = 3.8;
    ctx.fillRect(cx - bw / 2, badgeY, bw, 50);
    ctx.strokeRect(cx - bw / 2, badgeY, bw, 50);
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8fbff';
    ctx.fillText(badgeTxt, cx, badgeY + 25);
    ctx.restore();
    return;
  }

  const soldierCount = Math.min(4, Math.max(2, Math.ceil(c.troops / 16)));
  const stride = elapsed * 8.5 + c.phase;

  // Khí thế xung phong chữ V cho đại quân hoặc đang bật Tốc Hành / Tiên Phong
  if (boosted || c.troops >= 35 || c.general?.role === 'TIEN_PHONG') {
    ctx.strokeStyle = boosted ? 'rgba(255, 224, 110, 0.62)' : 'rgba(255, 240, 200, 0.34)';
    ctx.lineWidth = boosted ? 3.8 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + ux * 24 - px * 19, cy + uy * 24 - py * 19);
    ctx.lineTo(cx + ux * 38, cy + uy * 38);
    ctx.lineTo(cx + ux * 24 + px * 19, cy + uy * 24 + py * 19);
    ctx.stroke();
  }

  // Vẽ từng người lính có chân tay chạy nhịp nhàng (từ sau lên trước)
  for (let s = soldierCount - 1; s >= 0; s -= 1) {
    const row = Math.floor((s + 1) / 2);
    const side = s === 0 ? 0 : (s % 2 === 1 ? -1 : 1);
    const stepPhase = stride + s * 1.35;
    const legSwing = Math.sin(stepPhase) * 3.8;
    const hop = Math.abs(Math.sin(stepPhase)) * 1.4;
    const offsetBack = c.general ? 14 : 0;
    const lx = -(row * 13 + offsetBack);
    const ly = side * (10 + row * 4.5);
    const sx = cx + ux * lx + px * ly;
    const sy = cy + uy * lx + py * ly;

    // Bóng đổ dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 9, 7, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2 chân bước chạy so le!
    ctx.strokeStyle = '#1f1914';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 2, sy + 2 - hop);
    ctx.lineTo(sx - 2 + legSwing * facing, sy + 9);
    ctx.moveTo(sx + 2, sy + 2 - hop);
    ctx.lineTo(sx + 2 - legSwing * facing, sy + 9);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Giáo dài ánh thép chĩa về hướng hành quân
    ctx.strokeStyle = '#b58d4f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx - ux * 5, sy - 2 - hop - uy * 5);
    ctx.lineTo(sx + ux * 16, sy - 2 - hop + uy * 16);
    ctx.stroke();
    ctx.strokeStyle = '#f5f9ff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx + ux * 12, sy - 2 - hop + uy * 12);
    ctx.lineTo(sx + ux * 21, sy - 2 - hop + uy * 21);
    ctx.stroke();

    // Thân chiến bào màu phe (nhún lên xuống theo bước chân)
    ctx.fillStyle = c.hitFlash > 0 ? '#fff5cc' : c.color;
    ctx.strokeStyle = '#1d150e';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sx - 4.5, sy - 7 - hop, 9, 10);
    ctx.strokeRect(sx - 4.5, sy - 7 - hop, 9, 10);

    // Khiên tròn viền đồng ở tay trước
    ctx.fillStyle = '#3b2b1d';
    ctx.strokeStyle = '#f0cf7b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx + facing * 4.5, sy - 2 - hop, 4.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Đầu & Mũ sắt có chỏm lông đỏ
    ctx.fillStyle = '#f2cfb0';
    ctx.beginPath(); ctx.arc(sx, sy - 10.5 - hop, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4f5866';
    ctx.beginPath(); ctx.arc(sx, sy - 12 - hop, 4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.isBandit ? '#ff9d3b' : '#ffe285';
    ctx.fillRect(sx - 1, sy - 17 - hop, 2, 3);
  }

  // Nếu có TƯỚNG dẫn đầu đoàn quân: vẽ hình Tướng cưỡi ngựa / animation riêng ngay mũi nhọn!
  if (c.general) {
    drawGeneralUnit(ctx, c.general, cx + ux * 16, cy + uy * 16, ux, uy, c.color, elapsed, 1.28, true);
  }

  // Cờ Chiến Tam Quốc TO RÕ, bay nhẹ nhàng uyển chuyển dễ phân biệt phe!
  const flagX = cx - ux * (c.general ? 12 : 3);
  const flagY = cy - uy * (c.general ? 12 : 3);
  const w1 = Math.sin(elapsed * 5.2 + c.phase) * 3.2;
  const w2 = Math.cos(elapsed * 5.2 + c.phase) * 2.4;
  ctx.strokeStyle = '#ffe085';
  ctx.lineWidth = 3.8;
  ctx.beginPath(); ctx.moveTo(flagX, flagY + 4); ctx.lineTo(flagX, flagY - 48); ctx.stroke();
  ctx.fillStyle = '#fff0a8';
  ctx.beginPath(); ctx.arc(flagX, flagY - 50, 3.6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = c.color;
  ctx.strokeStyle = '#fff2be';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(flagX, flagY - 48);
  ctx.quadraticCurveTo(flagX + 20, flagY - 46 + w1, flagX + 38, flagY - 38 + w2);
  ctx.lineTo(flagX + 30, flagY - 30 + w1 * 0.4);
  ctx.lineTo(flagX + 37, flagY - 21 + w2);
  ctx.quadraticCurveTo(flagX + 19, flagY - 19 + w1 * 0.6, flagX, flagY - 22);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Bảng số quân to rõ (+ tên tướng nếu có tướng dẫn quân!)
  const genTag = c.general ? `${GENERAL_GARRISON_BUFFS[c.general.role]?.auraTag?.slice(0, 2) || '⚔️'}` : '';
  const badgeTxt = c.isBandit ? `🏴${c.troops}` : `${genTag}${c.troops}`;
  const bw = Math.max(94, badgeTxt.length * 26 + 36);
  const badgeY = cy - (c.general ? 102 : 90);
  ctx.fillStyle = 'rgba(10, 8, 6, 0.97)';
  ctx.strokeStyle = c.hitFlash > 0 ? '#ff6a42' : c.general ? '#ffd86b' : c.color;
  ctx.lineWidth = c.general ? 4.2 : 3.6;
  ctx.fillRect(cx - bw / 2, badgeY, bw, 50);
  ctx.strokeRect(cx - bw / 2, badgeY, bw, 50);

  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(badgeTxt, cx, badgeY + 25);
  ctx.restore();
}

/**
 * Vẽ KIẾN TRÚC THÀNH TRÌ TAM QUỐC 3D (hết chấm tròn!) + THANH MÁU TƯỜNG THÀNH + HÌNH TƯỚNG TRẤN THỦ + VẾT NỨT VỠ TƯỜNG!
 */
export function drawFortressCitadel(ctx, node, faction, { elapsed, hoveredCode, cursors, stationedGenerals = [], fogHidden = false, intelBadge = '' }) {
  const tierInfo = CITY_TIER_RULES[node.tier] || CITY_TIER_RULES.HUYEN_THANH;
  const r = tierInfo.radius;
  const isBandit = node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID;
  const shakeX = node.siegeShake > 0 ? Math.sin(elapsed * 64) * node.siegeShake * 8 : 0;
  const shakeY = node.siegeShake > 0 ? Math.cos(elapsed * 58) * node.siegeShake * 6 : 0;
  const x = node.x + shakeX;
  const y = node.y + shakeY;

  const wallMax = Math.max(1, Number(node.wallMaxHp || tierInfo.wallMaxHp || 55));
  const wallHp = Math.max(0, Number(node.wallHp ?? wallMax));
  const wallRatio = Math.max(0, Math.min(1, wallHp / wallMax));
  const isWallBroken = wallHp <= 0.5;
  const roofCol = node.flash > 0 ? '#fff2c4' : isBandit ? '#8f551d' : faction ? faction.color : '#595248';
  const stoneCol = isWallBroken ? '#3b2d24' : '#4a433b';
  const stoneLit = isWallBroken ? '#5e493b' : '#736a5e';

  // Vầng Buff Hiếm nếu thành có buff săn
  if (node.huntBuff) {
    ctx.strokeStyle = '#ffe675';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r + 18 + Math.sin(node.pulse) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000d';
    ctx.strokeText(`${node.huntBuff.icon} ${node.huntBuff.name}`, x, y - r - 48);
    ctx.fillStyle = '#fff09c';
    ctx.fillText(`${node.huntBuff.icon} ${node.huntBuff.name}`, x, y - r - 48);
  }

  // Bóng đổ nền thành lớn & Vòng hào lãnh địa màu phe sắc nét (nhìn phát nhận ra phe ngay!)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 16, r * 1.24, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (faction) {
    ctx.strokeStyle = faction.color;
    ctx.lineWidth = node.tier === 'DO_THANH' ? 6 : 4.5;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, r * 1.18, r * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Viền cảnh báo giao tranh khi thành bị công phá
  if (node.burnTimer > 0) {
    const glow = 0.25 + Math.abs(Math.sin(elapsed * 12)) * 0.35;
    ctx.strokeStyle = `rgba(255, 88, 32, ${glow})`;
    ctx.lineWidth = 7;
    ctx.strokeRect(x - r - 10, y - r * 0.88 - 10, (r + 10) * 2, (r * 0.88 + 10) * 2);
  }

  // === VẼ KIẾN TRÚC TỪNG LOẠI THÀNH TRÌ / CÔNG TRÌNH / ĐỊA ĐIỂM TÀI NGUYÊN ===
  if (node.tier === 'DO_THANH') {
    // HOÀNG THÀNH TAM TẦNG 3D: Hào đá + Bệ thành nổi khối + Tường gạch đá + 4 chòi góc mái đao cong + Đại Điện bạch ngọc 2 tầng + Cổng cầu đá đèn lồng!
    const w = r * 2.02;
    const h = r * 1.48;
    const left = x - w / 2;
    const top = y - h / 2;
    const lanternGlow = 0.65 + Math.sin(elapsed * 4.5 + node.x * 0.05) * 0.25;

    // 1. Nền hào đá & mặt tường nam 3D tạo chiều sâu nổi khối
    ctx.fillStyle = '#1d1610';
    ctx.fillRect(left - 7, top - 6, w + 14, h + 18);
    ctx.fillStyle = '#382d23';
    ctx.fillRect(left - 2, top + h - 2, w + 4, 11);

    // 2. Thân thành chính + vân gạch đá ngang + sân nội thành lát đá
    ctx.fillStyle = stoneCol;
    ctx.strokeStyle = '#f0ca6b';
    ctx.lineWidth = 4;
    ctx.fillRect(left, top, w, h);
    ctx.strokeRect(left, top, w, h);

    // Đường vân gạch đá mảnh
    ctx.strokeStyle = 'rgba(18, 13, 9, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(left + 3, y - h * 0.22); ctx.lineTo(left + w - 3, y - h * 0.22);
    ctx.moveTo(left + 3, y + h * 0.22); ctx.lineTo(left + w - 3, y + h * 0.22);
    ctx.stroke();

    // Sân nội thành + trục ngự đạo dẫn ra Nam Môn
    ctx.fillStyle = 'rgba(22, 17, 12, 0.42)';
    ctx.fillRect(x - w * 0.39, y - h * 0.36, w * 0.78, h * 0.72);
    ctx.fillStyle = 'rgba(224, 198, 145, 0.28)';
    ctx.fillRect(x - 13, y + 6, 26, h * 0.44);

    // 3. Hàng lỗ châu mai 4 mặt tường (trên, dưới, trái, phải)
    ctx.fillStyle = stoneLit;
    for (let mx = -w / 2 + 12; mx < w / 2 - 18; mx += 17) {
      ctx.fillRect(x + mx, top - 7, 10, 8);
      if (Math.abs(mx + 5) > 22) {
        ctx.fillRect(x + mx, top + h - 2, 10, 7);
      }
    }
    for (let my = -h / 2 + 14; my < h / 2 - 18; my += 18) {
      ctx.fillRect(left - 6, y + my, 7, 10);
      ctx.fillRect(left + w - 1, y + my, 7, 10);
    }

    // 4. 4 chòi canh góc mái đao cong + chóp vàng + khe sáng ấm
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [cxS, cyS] of corners) {
      const tx = x + cxS * (w / 2 - 1);
      const ty = y + cyS * (h / 2 - 1);
      ctx.fillStyle = '#2c231b';
      ctx.strokeStyle = '#d4aa52';
      ctx.lineWidth = 2.2;
      ctx.fillRect(tx - 15, ty - 14, 30, 28);
      ctx.strokeRect(tx - 15, ty - 14, 30, 28);
      // Cửa sổ chòi canh sáng đèn
      ctx.fillStyle = '#ffbe55';
      ctx.fillRect(tx - 4, ty - 1, 8, 6);
      // Mái ngói cong 4 góc
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = '#ffec9c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tx - 24, ty + 2);
      ctx.quadraticCurveTo(tx - 9, ty - 6, tx, ty - 23);
      ctx.quadraticCurveTo(tx + 9, ty - 6, tx + 24, ty + 2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Chóp đồng vàng trên chòi
      ctx.fillStyle = '#ffe985';
      ctx.beginPath(); ctx.arc(tx, ty - 24, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Bệ bạch ngọc & Đại Điện 2 tầng Hoàng Đô ở trung tâm
    ctx.fillStyle = '#d8ccb2';
    ctx.strokeStyle = '#8b7755';
    ctx.lineWidth = 1.6;
    ctx.fillRect(x - 50, y + 10, 100, 15);
    ctx.strokeRect(x - 50, y + 10, 100, 15);
    // Thân điện đỏ son + cột trụ + cửa sổ ánh đèn ấm
    ctx.fillStyle = '#5c1d18';
    ctx.strokeStyle = '#d8ae58';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 44, y - 22, 88, 36);
    ctx.strokeRect(x - 44, y - 22, 88, 36);
    ctx.fillStyle = '#ffca66';
    for (const wx of [-30, -14, 4, 20]) {
      ctx.fillRect(x + wx, y - 6, 10, 12);
    }
    // Mái tầng 1 đầu đao cong vút + gân ngói
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffe484';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 68, y + 6);
    ctx.quadraticCurveTo(x - 48, y - 4, x - 39, y - 21);
    ctx.lineTo(x + 39, y - 21);
    ctx.quadraticCurveTo(x + 48, y - 4, x + 68, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Gân ngói tinh tế tầng 1
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const rx of [-28, -14, 0, 14, 28]) {
      ctx.moveTo(x + rx, y - 19);
      ctx.lineTo(x + rx * 1.45, y + 4);
    }
    ctx.stroke();

    // Tầng lầu 2 + cửa sổ vàng rực
    ctx.fillStyle = '#4e1814';
    ctx.fillRect(x - 28, y - 34, 56, 14);
    ctx.fillStyle = '#ffd573';
    ctx.fillRect(x - 16, y - 31, 8, 8);
    ctx.fillRect(x + 8, y - 31, 8, 8);

    // Mái tầng 2 uy nghi
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffe484';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x - 50, y - 18);
    ctx.quadraticCurveTo(x - 32, y - 26, x - 24, y - 46);
    ctx.lineTo(x + 24, y - 46);
    ctx.quadraticCurveTo(x + 32, y - 26, x + 50, y - 18);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Đỉnh nóc vàng rực + 2 đầu rồng uốn cong + bảo châu
    ctx.fillStyle = '#ffec8b';
    ctx.fillRect(x - 26, y - 50, 52, 5);
    ctx.beginPath();
    ctx.arc(x - 26, y - 51, 4.2, 0, Math.PI * 2);
    ctx.arc(x + 26, y - 51, 4.2, 0, Math.PI * 2);
    ctx.arc(x, y - 55, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // 6. Cầu đá dẫn cổng + Cổng vòm gỗ đinh đồng + 2 đèn lồng đỏ phát sáng!
    ctx.fillStyle = '#8b7b65';
    ctx.fillRect(x - 16, top + h, 32, 11);
    ctx.fillStyle = '#2d180d';
    ctx.strokeStyle = '#f0ca6b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, top + h + 2, 19, Math.PI, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Khe cửa gỗ đôi + đinh đồng
    ctx.strokeStyle = '#120a05';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x, top + h - 16); ctx.lineTo(x, top + h + 2); ctx.stroke();
    ctx.fillStyle = '#f2c86b';
    for (const dx of [-8, 8]) {
      ctx.fillRect(x + dx - 1.5, top + h - 9, 3, 3);
      ctx.fillRect(x + dx - 1.5, top + h - 4, 3, 3);
    }
    // 2 đèn lồng đỏ ấm phát sáng 2 bên Nam Môn
    ctx.fillStyle = `rgba(255, 110, 38, ${lanternGlow * 0.45})`;
    ctx.beginPath(); ctx.arc(x - 24, top + h - 7, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 24, top + h - 7, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4b2b';
    ctx.strokeStyle = '#ffd977';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x - 24, top + h - 7, 4.8, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 24, top + h - 7, 4.8, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (node.tier === 'TRONG_TRAN') {
    // TRỌNG TRẤN 3D: Bệ đá nổi khối + Tường đá gạch + 2 tháp canh mái đao + Tướng Phủ đèn ấm + Cổng cầu đá đèn lồng!
    const w = r * 1.9;
    const h = r * 1.4;
    const left = x - w / 2;
    const top = y - h / 2;

    // Bệ tường 3D mặt nam
    ctx.fillStyle = '#1e1712';
    ctx.fillRect(left - 5, top - 4, w + 10, h + 14);
    ctx.fillStyle = '#3a3026';
    ctx.fillRect(left - 1, top + h - 2, w + 2, 9);

    ctx.fillStyle = stoneCol;
    ctx.strokeStyle = '#e6c16c';
    ctx.lineWidth = 3.6;
    ctx.fillRect(left, top, w, h);
    ctx.strokeRect(left, top, w, h);

    // Vân đá + sân trong
    ctx.strokeStyle = 'rgba(18, 13, 9, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left + 3, y); ctx.lineTo(left + w - 3, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 15, 11, 0.35)';
    ctx.fillRect(x - w * 0.36, y - h * 0.32, w * 0.72, h * 0.64);

    // Lỗ châu mai trên & dưới
    ctx.fillStyle = stoneLit;
    for (let mx = -w / 2 + 8; mx < w / 2 - 14; mx += 16) {
      ctx.fillRect(x + mx, top - 6, 10, 7);
      if (Math.abs(mx + 5) > 18) ctx.fillRect(x + mx, top + h - 2, 9, 6);
    }

    // 2 tháp canh sườn trái/phải mái đao cong
    for (const s of [-1, 1]) {
      const tx = x + s * (w * 0.45);
      ctx.fillStyle = '#2f261e';
      ctx.strokeStyle = '#caa354';
      ctx.lineWidth = 1.8;
      ctx.fillRect(tx - 12, y - h * 0.56, 24, 28);
      ctx.strokeRect(tx - 12, y - h * 0.56, 24, 28);
      ctx.fillStyle = '#ffc45c';
      ctx.fillRect(tx - 3, y - h * 0.42, 6, 7);
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = '#ffebb5';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx - 19, y - h * 0.43);
      ctx.quadraticCurveTo(tx - 7, y - h * 0.52, tx, y - h * 0.74);
      ctx.quadraticCurveTo(tx + 7, y - h * 0.52, tx + 19, y - h * 0.43);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe585';
      ctx.beginPath(); ctx.arc(tx, y - h * 0.75, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Lầu Tướng Phủ trung tâm: tường đỏ sẫm + cửa sổ sáng ấm + mái cong có gân ngói
    ctx.fillStyle = '#4e1b16';
    ctx.strokeStyle = '#cda555';
    ctx.lineWidth = 1.8;
    ctx.fillRect(x - 34, y - 16, 68, 32);
    ctx.strokeRect(x - 34, y - 16, 68, 32);
    ctx.fillStyle = '#ffcb66';
    ctx.fillRect(x - 22, y - 4, 9, 11);
    ctx.fillRect(x - 4, y - 4, 9, 11);
    ctx.fillRect(x + 13, y - 4, 9, 11);

    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffebb5';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x - 52, y + 6);
    ctx.quadraticCurveTo(x - 34, y - 6, x - 26, y - 34);
    ctx.lineTo(x + 26, y - 34);
    ctx.quadraticCurveTo(x + 34, y - 6, x + 52, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Gân ngói nhẹ
    ctx.strokeStyle = 'rgba(255, 240, 185, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const rx of [-16, 0, 16]) {
      ctx.moveTo(x + rx, y - 32); ctx.lineTo(x + rx * 1.4, y + 4);
    }
    ctx.stroke();
    // Nóc vàng đầu đao
    ctx.fillStyle = '#ffe788';
    ctx.fillRect(x - 26, y - 37, 52, 4.5);
    ctx.beginPath();
    ctx.arc(x - 26, y - 38, 3.2, 0, Math.PI * 2);
    ctx.arc(x + 26, y - 38, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Cổng vòm + bậc đá + đèn lồng
    ctx.fillStyle = '#82735e';
    ctx.fillRect(x - 13, top + h, 26, 8);
    ctx.fillStyle = '#29160c';
    ctx.strokeStyle = '#e0bd6d';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, top + h + 1, 15, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff5c33';
    ctx.beginPath(); ctx.arc(x - 19, top + h - 5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 19, top + h - 5, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (node.tier === 'QUAN_AI_BIEN') {
    // QUAN ẢI BIÊN GIỚI 3D (Hổ Lao Quan): Đế đá núi + Tường chắn dày + 2 pháo đài uy nghi + Cổng sắt lưới + Đài lửa hiệu!
    const w = r * 1.94;
    const h = r * 1.22;
    const flamePulse = 0.72 + Math.sin(elapsed * 9 + node.x) * 0.28;

    // Nền đá phòng tuyến
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(x - w / 2 - 5, y - h * 0.42, w + 10, h * 0.94);

    // Tường chắn ở giữa + lỗ châu mai thép đá
    ctx.fillStyle = stoneCol;
    ctx.strokeStyle = '#82d8f5';
    ctx.lineWidth = 3.2;
    ctx.fillRect(x - w / 2, y - h * 0.38, w, h * 0.8);
    ctx.strokeRect(x - w / 2, y - h * 0.38, w, h * 0.8);
    ctx.fillStyle = stoneLit;
    for (let mx = -w * 0.28; mx <= w * 0.24; mx += 14) {
      ctx.fillRect(x + mx, y - h * 0.46, 9, 7);
    }

    // 2 pháo đài lớn 2 bên với mái đao cong giáp sắt + khe tên sáng ấm
    for (const side of [-1, 1]) {
      const bx = x + side * (w * 0.37);
      ctx.fillStyle = '#332d27';
      ctx.strokeStyle = '#a4e6ff';
      ctx.lineWidth = 2.4;
      ctx.fillRect(bx - 18, y - h * 0.64, 36, h * 1.18);
      ctx.strokeRect(bx - 18, y - h * 0.64, 36, h * 1.18);
      // Khe châu mai phát sáng trên pháo đài
      ctx.fillStyle = '#ffc359';
      ctx.fillRect(bx - 4, y - h * 0.32, 8, 10);
      ctx.fillRect(bx - 4, y + h * 0.04, 8, 10);
      // Mái pháo đài uốn cong
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = '#d4f3ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx - 24, y - h * 0.54);
      ctx.quadraticCurveTo(bx - 9, y - h * 0.68, bx, y - h * 0.98);
      ctx.quadraticCurveTo(bx + 9, y - h * 0.68, bx + 24, y - h * 0.54);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Đài lửa hiệu phong hỏa trên đỉnh chòi
      ctx.fillStyle = `rgba(255, 130, 35, ${flamePulse * 0.55})`;
      ctx.beginPath(); ctx.arc(bx, y - h * 1.02, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffdf78';
      ctx.beginPath(); ctx.arc(bx, y - h * 1.02, 3.4, 0, Math.PI * 2); ctx.fill();
    }

    // Cổng sắt lưới chắn giữa ải
    ctx.fillStyle = '#15110d';
    ctx.strokeStyle = '#d8b770';
    ctx.lineWidth = 2.4;
    ctx.fillRect(x - 16, y - 8, 32, h * 0.5);
    ctx.strokeRect(x - 16, y - 8, 32, h * 0.5);
    ctx.strokeStyle = '#9aa8b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const gx of [-10, -4, 2, 8]) {
      ctx.moveTo(x + gx, y - 7); ctx.lineTo(x + gx, y - 8 + h * 0.49);
    }
    ctx.moveTo(x - 15, y + 6); ctx.lineTo(x + 15, y + 6);
    ctx.stroke();
  } else if (node.tier === 'KHO_LUONG') {
    // KHO LƯƠNG: Hàng rào gỗ + 2 nhà kho mái vàng đầy bao lúa!
    const w = r * 1.65;
    const h = r * 1.15;
    ctx.fillStyle = '#382a1a';
    ctx.strokeStyle = '#8ef5a8';
    ctx.lineWidth = 2.8;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    // Mái kho lúa
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.45, y + 6);
    ctx.lineTo(x - w * 0.32, y - 22);
    ctx.lineTo(x + w * 0.32, y - 22);
    ctx.lineTo(x + w * 0.45, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Bao thóc vàng trước sân kho
    ctx.fillStyle = '#e5be5c';
    ctx.beginPath(); ctx.ellipse(x - 14, y + 18, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 14, y + 18, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (node.tier === 'DICH_TRAM') {
    // DỊCH TRẠM: Nhà trạm mái cong + vòng tiếp tế xanh dương
    const w = r * 1.55;
    const h = r * 1.1;
    ctx.strokeStyle = 'rgba(124, 215, 255, 0.38)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(x, y, r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2d261e';
    ctx.strokeStyle = '#7cd7ff';
    ctx.lineWidth = 2.6;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, y + 4);
    ctx.lineTo(x, y - 26);
    ctx.lineTo(x + w * 0.56, y + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'TRAI_SON_TAC') {
    // TRẠI SƠN TẶC: Rào cọc gỗ nhọn + Lều sơn trại + Lửa trại!
    ctx.strokeStyle = '#b57835';
    ctx.lineWidth = 3.6;
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r * 0.72), y + Math.sin(a) * (r * 0.58));
      ctx.lineTo(x + Math.cos(a) * (r * 1.05), y + Math.sin(a) * (r * 0.85));
      ctx.stroke();
    }
    ctx.fillStyle = '#332418';
    ctx.strokeStyle = isBandit ? '#ff9d3b' : '#f0dba8';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, y + 2, r * 0.88, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Lều lớn
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 12); ctx.lineTo(x, y - 24); ctx.lineTo(x + 24, y + 12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'DOANH_TRAI_TAM') {
    // DOANH TRẠI DÃ CHIẾN: 3 lều trung quân chóp nhọn + vòng thời hạn + Tháp Cung gỗ!
    ctx.fillStyle = 'rgba(42, 34, 22, 0.88)';
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, y + 4, r * 0.96, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 2 lều phụ + 1 lều trung quân lớn
    const tents = [[-20, 8, 15], [20, 8, 15], [0, -2, 22]];
    for (const [tx, ty, ts] of tents) {
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = '#fff0b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + tx - ts, y + ty + ts * 0.55);
      ctx.lineTo(x + tx, y + ty - ts * 0.95);
      ctx.lineTo(x + tx + ts, y + ty + ts * 0.55);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    if (typeof node.tempTimer === 'number' && node.tempMax) {
      const ratio = Math.max(0, node.tempTimer / node.tempMax);
      ctx.strokeStyle = '#9ef5bc';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }
  } else if (node.tier === 'BEN_THUY_QUAN') {
    // BẾN THỦY QUÂN: Cầu tàu gỗ + nhà kho bến cảng + mỏ neo xanh ngọc
    const w = r * 1.62;
    const h = r * 1.15;
    ctx.fillStyle = '#243a47';
    ctx.strokeStyle = '#7ce8ff';
    ctx.lineWidth = 2.8;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#6e4926';
    ctx.fillRect(x - w * 0.62, y + h * 0.25, w * 1.24, 12);
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 28, y + 4); ctx.lineTo(x, y - 24); ctx.lineTo(x + 28, y + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'LO_REN') {
    // LÒ RÈN BINH KHÍ: Xưởng đá đen + ánh lửa lò nung đỏ rực!
    const w = r * 1.6;
    const h = r * 1.16;
    ctx.fillStyle = '#2b2420';
    ctx.strokeStyle = '#ff9d42';
    ctx.lineWidth = 2.8;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    const glow = 14 + Math.sin(elapsed * 12) * 3;
    ctx.fillStyle = 'rgba(255, 118, 30, 0.55)';
    ctx.beginPath(); ctx.arc(x, y - 4, glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 2); ctx.lineTo(x - 16, y - 24); ctx.lineTo(x + 16, y - 24); ctx.lineTo(x + 30, y - 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'DAI_PHONG_HOA') {
    // ĐÀI PHONG HỎA: Tháp đá cao + ngọn lửa báo hiệu cháy rực trên đỉnh!
    ctx.fillStyle = stoneCol;
    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 24); ctx.lineTo(x - 16, y - 24); ctx.lineTo(x + 16, y - 24); ctx.lineTo(x + 24, y + 24);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6a22';
    ctx.beginPath();
    ctx.arc(x, y - 28, 10 + Math.sin(elapsed * 15) * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff09c';
    ctx.beginPath(); ctx.arc(x, y - 28, 5, 0, Math.PI * 2); ctx.fill();
  } else if (node.tier === 'Y_XA') {
    // Y XÁ DÃ CHIẾN: Lều Quân Y mái ngọc bích + chữ thập cứu thương!
    ctx.fillStyle = '#1d362d';
    ctx.strokeStyle = '#8ef5be';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.ellipse(x, y + 4, r * 0.9, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 12); ctx.lineTo(x, y - 22); ctx.lineTo(x + 26, y + 12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'CANH_DONG') {
    // CÁNH ĐỒNG LÚA VÀNG: Ruộng bậc thang lúa chín vàng rực + chòi canh nông!
    const w = r * 1.92;
    const h = r * 1.32;
    ctx.fillStyle = '#6b5c22';
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 3.2;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#c9a63a';
    for (let row = -2; row <= 2; row += 1) {
      ctx.fillRect(x - w * 0.44, y + row * 14 - 4, w * 0.88, 7);
    }
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 4); ctx.lineTo(x, y - 26); ctx.lineTo(x + 26, y + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'TRAI_CHAN_NUOI') {
    // TRẠI CHĂN NUÔI / MỤC TRƯỜNG: Chuồng rào gỗ vuông + nhà kho cỏ khô + đàn gia súc!
    const w = r * 1.88;
    const h = r * 1.3;
    ctx.fillStyle = '#364d26';
    ctx.strokeStyle = '#d4a36a';
    ctx.lineWidth = 3.6;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = '#a87842';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - w * 0.42, y - h * 0.4, w * 0.84, h * 0.8);
    // Chuồng mái ngói màu phe + đống cỏ vàng
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffe5a3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 32, y + 6); ctx.lineTo(x - 18, y - 24); ctx.lineTo(x + 18, y - 24); ctx.lineTo(x + 32, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8d8b8';
    ctx.beginPath(); ctx.ellipse(x - 24, y + 22, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 24, y + 20, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (node.tier === 'BAI_CA') {
    // LÀNG CHÀI · BÃI ĐÁNH CÁ: Vịnh nước xanh lấp lánh + cầu tàu gỗ + lưới đánh cá & thuyền chài!
    ctx.fillStyle = '#185478';
    ctx.strokeStyle = '#7ce6ff';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(x, y + 4, r * 1.08, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#78502a';
    ctx.fillRect(x - r * 0.72, y + 10, r * 1.44, 14);
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#d9f7ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 6); ctx.lineTo(x, y - 26); ctx.lineTo(x + 30, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'RUNG_SAN') {
    // RỪNG SĂN BẮN & LÂM TRƯỜNG: Rừng thông 3 lớp xanh thẫm + lán thợ săn gỗ!
    ctx.fillStyle = '#1f3b21';
    ctx.strokeStyle = '#7be692';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(x, y + 4, r * 1.04, r * 0.76, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (const [ox, oy] of [[-28, -8], [28, -8], [-22, 16], [22, 16]]) {
      ctx.fillStyle = '#2f6e34';
      ctx.beginPath();
      ctx.moveTo(x + ox - 14, y + oy + 8); ctx.lineTo(x + ox, y + oy - 16); ctx.lineTo(x + ox + 14, y + oy + 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#d8ffbc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 8); ctx.lineTo(x, y - 22); ctx.lineTo(x + 24, y + 8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (node.tier === 'GIAO_LO') {
    // NGÃ BA / NGÃ TƯ YẾT HẦU: Quảng trường lát đá bát giác + Cột chỉ đường 4 hướng + Lầu trạm gác mái nhỏ + Đuốc hiệu!
    const rad = r * 1.02;
    ctx.fillStyle = '#251e16';
    ctx.strokeStyle = faction ? faction.color : '#e2be70';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    for (let s = 0; s < 8; s += 1) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad * 0.82;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Hoa văn giao lộ chữ thập sáng trên nền đá
    ctx.strokeStyle = 'rgba(240, 212, 146, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - rad * 0.72, y); ctx.lineTo(x + rad * 0.72, y);
    ctx.moveTo(x, y - rad * 0.58); ctx.lineTo(x, y + rad * 0.58);
    ctx.stroke();

    // Cột mốc đá & biển chỉ đường 4 ngả
    ctx.fillStyle = '#5c3c1e';
    ctx.fillRect(x - 4, y - 24, 8, 30);
    ctx.fillStyle = '#e5c685';
    ctx.strokeStyle = '#3b2511';
    ctx.lineWidth = 1.6;
    ctx.fillRect(x - 20, y - 20, 40, 8);
    ctx.strokeRect(x - 20, y - 20, 40, 8);
    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffecad';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 22);
    ctx.lineTo(x, y - 36);
    ctx.lineTo(x + 18, y - 22);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    // HUYỆN THÀNH 3D: Đế thành đá + Tường gạch vuông vức + 2 chòi góc nhỏ + Nha Môn mái đao cong cửa đèn ấm + Cổng vòm!
    const w = r * 1.78;
    const h = r * 1.34;
    const left = x - w / 2;
    const top = y - h / 2;

    // Bệ tường 3D mặt nam
    ctx.fillStyle = '#1e1712';
    ctx.fillRect(left - 4, top - 3, w + 8, h + 11);
    ctx.fillStyle = '#392f25';
    ctx.fillRect(left, top + h - 1, w, 7);

    ctx.fillStyle = stoneCol;
    ctx.strokeStyle = '#e0c694';
    ctx.lineWidth = 3.2;
    ctx.fillRect(left, top, w, h);
    ctx.strokeRect(left, top, w, h);

    // Sân trong + lỗ châu mai
    ctx.fillStyle = 'rgba(20, 15, 11, 0.32)';
    ctx.fillRect(x - w * 0.35, y - h * 0.3, w * 0.7, h * 0.6);
    ctx.fillStyle = stoneLit;
    for (let mx = -w / 2 + 7; mx < w / 2 - 12; mx += 15) {
      ctx.fillRect(x + mx, top - 6, 9, 6);
    }

    // 2 chòi góc trước nhỏ gọn
    for (const s of [-1, 1]) {
      const tx = x + s * (w / 2 - 2);
      const ty = top + h - 4;
      ctx.fillStyle = '#2d251d';
      ctx.fillRect(tx - 8, ty - 10, 16, 14);
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = '#f5dfa8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx - 12, ty - 7);
      ctx.lineTo(tx, ty - 18);
      ctx.lineTo(tx + 12, ty - 7);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Nha Môn trung tâm: thân gỗ + cửa sổ đèn ấm + mái ngói đao cong
    ctx.fillStyle = '#471a15';
    ctx.fillRect(x - 24, y - 10, 48, 22);
    ctx.fillStyle = '#ffc966';
    ctx.fillRect(x - 15, y - 2, 7, 9);
    ctx.fillRect(x + 8, y - 2, 7, 9);

    ctx.fillStyle = roofCol;
    ctx.strokeStyle = '#ffebb5';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 7);
    ctx.quadraticCurveTo(x - 24, y - 5, x - 19, y - 26);
    ctx.lineTo(x + 19, y - 26);
    ctx.quadraticCurveTo(x + 24, y - 5, x + 40, y + 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe585';
    ctx.fillRect(x - 19, y - 29, 38, 3.5);

    // Cổng vòm gỗ + bậc đá + cặp đèn lồng nhỏ
    ctx.fillStyle = '#7c6e5a';
    ctx.fillRect(x - 11, top + h, 22, 6);
    ctx.fillStyle = '#26150b';
    ctx.strokeStyle = '#d6bc8a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, top + h + 1, 13, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6a3d';
    ctx.beginPath(); ctx.arc(x - 16, top + h - 4, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 16, top + h - 4, 2.8, 0, Math.PI * 2); ctx.fill();
  }

  // VẾT NỨT TƯỜNG THÀNH KHI MẤT MÁU (< 65%) & KHÓI LỬA KHI VỠ TƯỜNG!
  if (wallRatio < 0.65) {
    ctx.strokeStyle = '#140c07';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 0.35);
    ctx.lineTo(x - r * 0.32, y - 4);
    ctx.lineTo(x - r * 0.48, y + r * 0.25);
    if (wallRatio < 0.3) {
      ctx.moveTo(x + r * 0.48, y - r * 0.3);
      ctx.lineTo(x + r * 0.24, y + 2);
      ctx.lineTo(x + r * 0.42, y + r * 0.32);
    }
    ctx.stroke();
  }

  // ĐẠI KỲ QUÂN PHẠT TO RÕ RỰC RỠ BÊN SƯỜN THÀNH (bay nhẹ nhàng mượt 60fps!)
  if (faction || isBandit) {
    const fx = x + r * 0.92;
    const fy = y - r * 0.56;
    const wv = Math.sin(elapsed * 4.2 + node.x * 0.025) * 4.0;
    const wv2 = Math.cos(elapsed * 4.2 + node.x * 0.025) * 2.8;
    // Cán cờ vàng đồng cao 92px + quả cầu đỉnh cờ
    ctx.strokeStyle = '#ffe188';
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(fx, fy + 34); ctx.lineTo(fx, fy - 62); ctx.stroke();
    ctx.fillStyle = '#fff0a6';
    ctx.beginPath(); ctx.arc(fx, fy - 66, 6.5, 0, Math.PI * 2); ctx.fill();

    // Lá cờ lớn 82×46px màu phe viền vàng nổi bật
    ctx.fillStyle = isBandit ? '#d9842b' : faction.color;
    ctx.strokeStyle = '#fff3bf';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(fx + 2, fy - 60);
    ctx.quadraticCurveTo(fx + 44, fy - 58 + wv, fx + 84, fy - 48 + wv2);
    ctx.lineTo(fx + 70, fy - 36 + wv * 0.5);
    ctx.lineTo(fx + 82, fy - 20 + wv2);
    ctx.quadraticCurveTo(fx + 42, fy - 14 + wv * 0.6, fx + 2, fy - 18);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Chữ tắt tên phe viết đậm ngay giữa lá cờ cho cực dễ phân biệt!
    const rawFlagLbl = isBandit ? 'TẶC' : String(faction.regionName || faction.baseName || faction.id || '').trim();
    const flagTxt = rawFlagLbl.split(/\s+/)[0].slice(0, 4).toUpperCase();
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.strokeText(flagTxt, fx + 39, fy - 38 + wv * 0.35);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(flagTxt, fx + 39, fy - 38 + wv * 0.35);
  }

  // Lửa cháy bập bùng trên tường thành khi đang bị công phá hoặc tường vừa vỡ!
  if (node.burnTimer > 0 || isWallBroken) {
    const fl = Math.sin(elapsed * 22 + node.x) * 4;
    ctx.fillStyle = '#ff5719';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.72, y - r * 0.25);
    ctx.quadraticCurveTo(x - r * 0.62 + fl, y - r * 0.85, x - r * 0.48, y - r * 0.25);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(x - r * 0.6, y - r * 0.36, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // === VẼ TƯỚNG ĐANG TRẤN THỦ NGAY TRÊN MẶT THÀNH (ẨN NẾU ĐANG TRONG SƯƠNG MÙ!) ===
  if (!fogHidden && stationedGenerals.length > 0 && faction) {
    const showGens = stationedGenerals.slice(0, 2);
    showGens.forEach((g, idx) => {
      const gx = showGens.length === 1 ? x - r * 0.84 : x + (idx === 0 ? -r * 0.94 : r * 0.94);
      const gy = y - r * 0.52;
      drawGeneralUnit(ctx, g, gx, gy, idx === 0 ? 1 : -1, 0, faction.color, elapsed, 1.28, false);
      const prof = GENERAL_GARRISON_BUFFS[g.role];
      if (prof?.auraTag) {
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.94)';
        ctx.strokeText(prof.auraTag, gx, gy + 32);
        ctx.fillStyle = '#ffe994';
        ctx.fillText(prof.auraTag, gx, gy + 32);
      }
    });
  }

  // === THANH MÁU TƯỜNG THÀNH (CHỈ HIỆN KHI ĐÃ TRINH SÁT / KHÔNG BỊ SƯƠNG MÙ CHE!) ===
  const barW = Math.max(114, r * 1.65);
  const barH = 15;
  const barX = x - barW / 2;
  const barY = y - r * 0.92 - 24;
  if (!fogHidden) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.94)';
    ctx.strokeStyle = isWallBroken ? '#ff5736' : '#c9a65a';
    ctx.lineWidth = 2.6;
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.strokeRect(barX - 2, barY - 2, barW + 4, barH + 4);
    if (wallRatio > 0) {
      ctx.fillStyle = wallRatio > 0.55 ? '#5ce69a' : wallRatio > 0.25 ? '#f5c242' : '#ff5a36';
      ctx.fillRect(barX, barY, barW * wallRatio, barH);
    }
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.96)';
    const wallTxt = isWallBroken ? '💥 VỠ TƯỜNG' : `🧱 ${Math.ceil(wallHp)}/${wallMax}`;
    ctx.strokeText(wallTxt, x, barY - 14);
    ctx.fillStyle = isWallBroken ? '#ff8f75' : '#e8f7e4';
    ctx.fillText(wallTxt, x, barY - 14);
  } else {
    ctx.fillStyle = 'rgba(18, 22, 28, 0.42)';
    ctx.beginPath(); ctx.arc(x, y, r * 1.02, 0, Math.PI * 2); ctx.fill();
  }

  // Huy hiệu Thám Báo Khẩn Cấp (khi địch áp đảo >= 1.5x lộ trong 7s!)
  if (intelBadge && !fogHidden) {
    ctx.save();
    const pulse = 0.65 + Math.abs(Math.sin(elapsed * 7)) * 0.35;
    ctx.strokeStyle = `rgba(255, 168, 54, ${pulse})`;
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.arc(x, y, r + 20, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#000e';
    ctx.strokeText(intelBadge, x, barY - 40);
    ctx.fillStyle = '#ffbe4f';
    ctx.fillText(intelBadge, x, barY - 40);
    ctx.restore();
  }

  // === SỐ QUÂN TRONG THÀNH & TỐC HỒI QUÂN (CỰC TO SẮC NÉT TRÊN 5400×3040!) ===
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = node.tier === 'DO_THANH' ? '900 68px system-ui, sans-serif' : '900 56px system-ui, sans-serif';
  ctx.lineWidth = 9.5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.96)';
  const troopDisplay = fogHidden ? '?' : String(Math.floor(node.troops));
  ctx.strokeText(troopDisplay, x, y - 8);
  ctx.fillStyle = fogHidden ? '#d2dce6' : '#ffffff';
  ctx.fillText(troopDisplay, x, y - 8);

  const regen = node.cachedRegen || 0;
  ctx.font = '800 29px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
  const subLabel = fogHidden
    ? '🌫️ Chưa rõ'
    : node.tier === 'DOANH_TRAI_TAM' && typeof node.tempTimer === 'number'
      ? `+${regen}/s · ${Math.ceil(node.tempTimer)}s`
      : (isBandit ? `🏴+${regen}/s` : faction ? `+${regen}/s` : 'Trung lập');
  ctx.strokeText(subLabel, x, y + 34);
  ctx.fillStyle = fogHidden ? '#b6c2cf' : isBandit ? '#ffd285' : '#ffefad';
  ctx.fillText(subLabel, x, y + 34);

  // Nhãn tên thành thật từ DB cực to, sắc nét, dễ đọc trên cả điện thoại & PC!
  const tw = node.labelWidth || 210;
  const tagY = y + r * 0.82 + 38;
  ctx.fillStyle = 'rgba(10, 8, 6, 0.96)';
  ctx.strokeStyle = isBandit ? '#d98c2b' : faction ? `${faction.color}ff` : '#7d6f56';
  ctx.lineWidth = 3.8;
  ctx.fillRect(x - tw / 2 - 22, tagY - 27, tw + 44, 54);
  ctx.strokeRect(x - tw / 2 - 22, tagY - 27, tw + 44, 54);
  ctx.font = node.tier === 'DO_THANH' ? '900 40px system-ui, sans-serif' : '800 35px system-ui, sans-serif';
  ctx.fillStyle = '#fff7de';
  ctx.fillText(node.labelText, x, tagY);

  if (node.wounded > 0) {
    ctx.font = '800 27px system-ui, sans-serif';
    ctx.fillStyle = '#8ef5b3';
    ctx.fillText(`🏥+${node.wounded}`, x + r + 56, y + 8);
  }

  // Nòng Đại Bác bằng gang đen viền đồng thau HOẶC Tháp Cung Doanh Trại xoay theo địch + vòng tầm bắn!
  if (tierInfo.turret && faction && Math.floor(node.troops) >= tierInfo.turret.minTroops) {
    const isFocused = hoveredCode === node.code || cursors?.F1?.focusCode === node.code || cursors?.F2?.focusCode === node.code;
    if (isFocused) {
      ctx.strokeStyle = tierInfo.turret.kind === 'CANNON'
        ? 'rgba(255, 168, 76, 0.42)'
        : node.tier === 'DOANH_TRAI_TAM'
          ? 'rgba(130, 245, 175, 0.42)'
          : 'rgba(255, 232, 152, 0.28)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(x, y, tierInfo.turret.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (tierInfo.turret.kind === 'CANNON') {
      const ang = node.cannonAngle || 0;
      const recoil = (node.cannonRecoil || 0) * 14;
      ctx.save();
      ctx.translate(x + Math.cos(ang) * (r * 0.74 - recoil), y + Math.sin(ang) * (r * 0.64 - recoil));
      ctx.rotate(ang);
      ctx.scale(1.38, 1.38);
      ctx.fillStyle = '#5e3c1e';
      ctx.strokeStyle = '#d4a650';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-10, -11, 14, 5);
      ctx.fillRect(-10, 6, 14, 5);
      ctx.fillStyle = '#1f1c19';
      ctx.strokeStyle = '#e2b65b';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-8, -6, 30, 12);
      ctx.strokeRect(-8, -6, 30, 12);
      ctx.fillStyle = '#d4a650';
      ctx.fillRect(16, -7.5, 6, 15);
      ctx.restore();
    } else if (node.tier === 'DOANH_TRAI_TAM') {
      const ang = node.cannonAngle || 0;
      const recoil = (node.cannonRecoil || 0) * 6;
      ctx.save();
      ctx.translate(x + Math.cos(ang) * (r * 0.7 - recoil), y + Math.sin(ang) * (r * 0.58 - recoil));
      ctx.rotate(ang);
      ctx.scale(1.38, 1.38);
      ctx.fillStyle = '#6b4722';
      ctx.strokeStyle = '#d9b56c';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.strokeStyle = '#ffe285';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(4, 0, 12, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Vẽ Địa Hình Cố Định Đồng Bộ Bản Đồ Chính:
 * - Đa giác lãnh thổ từng vùng & vùng trực thuộc (ghi rõ VD: "KÝ CHÂU · TRỰC THUỘC KHƯƠNG")
 * - Miền sinh thái bản đồ chính (Sa mạc, Sơn lâm, Bình nguyên, Gò đồi)
 * - Bờ Biển & Quần Đảo Thủy Chiến + Hệ thống Sông Thật Đổi Dòng (Hoàng Hà, Trường Giang, Hán Thủy...) + Hồ Lớn + Dãy Núi Hiểm Yếu!
 */
export function drawTacticalTerrainOverlay(ctx, terrainFeatures, weather, elapsed = 0, W = 3200, H = 1800, liveNodes = null, factionById = null) {
  if (!terrainFeatures) return;
  const isFlood = weather?.code === 'NUOC_LEN';
  const isLowTide = weather?.code === 'NUOC_RONG';
  const isSnow = weather?.code === 'BAO_TUYET';

  // 0a. Miền sinh thái cố định chiếu từ bản đồ chính (cắt gọn trong khung W×H)
  if (terrainFeatures.terrainPolys?.length) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    for (const tz of terrainFeatures.terrainPolys) {
      if (!tz.points?.length) continue;
      ctx.beginPath();
      ctx.moveTo(tz.points[0].x, tz.points[0].y);
      for (let i = 1; i < tz.points.length; i += 1) ctx.lineTo(tz.points[i].x, tz.points[i].y);
      ctx.closePath();
      ctx.fillStyle = tz.type === 'SA_MAC'
        ? 'rgba(196, 152, 74, 0.14)'
        : tz.type === 'RUNG'
          ? 'rgba(38, 92, 46, 0.14)'
          : tz.type === 'DOI'
            ? 'rgba(128, 108, 66, 0.12)'
            : 'rgba(116, 148, 72, 0.08)';
      ctx.fill();
    }
    ctx.restore();
  }

  // 0b. Đường biên giới & vùng lãnh thổ ĐỒNG BỘ MÀU TRỰC TIẾP KHI CHIẾM THÀNH (toàn vùng hoặc chia 2 màu tỷ lệ!)
  if (terrainFeatures.territoryPolygons?.length) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    for (const tp of terrainFeatures.territoryPolygons) {
      if (!tp.points?.length) continue;

      // Tính màu chủ quản THỰC TẾ của vùng đất này dựa trên các thành đang chiếm trong trận!
      let fillStyle = tp.ownerColor || '#c9a65a';
      let strokeColor = tp.ownerColor || '#e2c47a';
      let liveBanner = tp.bannerText || tp.regionName.toUpperCase();
      let isLiveSplit = false;

      if (Array.isArray(liveNodes) && factionById) {
        const regCities = liveNodes.filter((n) => n.isDbCity && (n.originRegionCode === tp.regionCode || n.regionCode === tp.regionCode));
        if (regCities.length > 0) {
          const counts = new Map();
          for (let ci = 0; ci < regCities.length; ci += 1) {
            const oid = regCities[ci].ownerId;
            if (!oid || oid === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) continue;
            counts.set(oid, (counts.get(oid) || 0) + 1);
          }
          const ranked = Array.from(counts.entries())
            .map(([fid, cnt]) => ({
              fid,
              cnt,
              pct: Math.round((cnt / regCities.length) * 100),
              color: factionById[fid]?.color || tp.ownerColor || '#c9a65a',
              short: factionById[fid]?.regionName || factionById[fid]?.baseName || fid,
            }))
            .sort((a, b) => b.cnt - a.cnt);

          if (ranked.length === 1) {
            fillStyle = ranked[0].color;
            strokeColor = ranked[0].color;
            const ownerName = ranked[0].short.toUpperCase();
            liveBanner = ranked[0].short.toLowerCase() === tp.regionName.toLowerCase()
              ? tp.regionName.toUpperCase()
              : `${tp.regionName.toUpperCase()} · THUỘC ${ownerName}`;
          } else if (ranked.length >= 2) {
            isLiveSplit = true;
            strokeColor = ranked[0].color;
            let minX = Infinity; let maxX = -Infinity;
            for (let pi = 0; pi < tp.points.length; pi += 1) {
              if (tp.points[pi].x < minX) minX = tp.points[pi].x;
              if (tp.points[pi].x > maxX) maxX = tp.points[pi].x;
            }
            const grad = ctx.createLinearGradient(minX, 0, Math.max(minX + 10, maxX), 0);
            let cursor = 0;
            ranked.forEach((sh, si) => {
              const start = Math.max(0, Math.min(1, cursor));
              const end = si === ranked.length - 1 ? 1 : Math.max(start, Math.min(1, cursor + sh.cnt / regCities.length));
              grad.addColorStop(start, sh.color);
              grad.addColorStop(Math.max(start, end - 0.015), sh.color);
              cursor = end;
            });
            fillStyle = grad;
            liveBanner = `${tp.regionName.toUpperCase()} · ${ranked.slice(0, 2).map((s) => `${s.pct}% ${s.short.toUpperCase()}`).join(' / ')}`;
          }
        }
      }

      ctx.beginPath();
      ctx.moveTo(tp.points[0].x, tp.points[0].y);
      for (let i = 1; i < tp.points.length; i += 1) ctx.lineTo(tp.points[i].x, tp.points[i].y);
      ctx.closePath();

      ctx.globalAlpha = isLiveSplit ? 0.27 : (tp.isSubordinate ? 0.24 : 0.2);
      ctx.fillStyle = fillStyle;
      ctx.fill();

      ctx.globalAlpha = tp.isSubordinate ? 0.78 : 0.7;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = tp.isSubordinate ? 6.4 : 5.2;
      if (tp.isSubordinate || isLiveSplit) ctx.setLineDash([22, 12]);
      else ctx.setLineDash([14, 9]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Nhãn địa danh vùng đất cố định kèm màu thế lực rõ ràng (font tiếng Việt chuẩn không lỗi dấu!)
      if (tp.labelX >= 80 && tp.labelX <= W - 80 && tp.labelY >= 80 && tp.labelY <= H - 80) {
        ctx.globalAlpha = 0.88;
        ctx.font = (tp.isSubordinate || isLiveSplit)
          ? '900 38px "Segoe UI", Inter, system-ui, sans-serif'
          : '900 48px "Segoe UI", Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(liveBanner).width;
        ctx.fillStyle = 'rgba(12, 9, 6, 0.74)';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3.8;
        ctx.fillRect(tp.labelX - tw / 2 - 22, tp.labelY - 28, tw + 44, 56);
        ctx.strokeRect(tp.labelX - tw / 2 - 22, tp.labelY - 28, tw + 44, 56);
        ctx.fillStyle = (tp.isSubordinate || isLiveSplit) ? '#ffe999' : '#fff5d6';
        ctx.fillText(liveBanner, tp.labelX, tp.labelY);
      }
    }
    ctx.restore();
  }

  // 0c. VÙNG BIỂN ĐÔNG / HẢI ĐẢO & ĐẮP ĐẢO / BÁN ĐẢO 3D CHO CÁC THÀNH NGOÀI BIỂN!
  const sea = terrainFeatures.sea;
  if (sea) {
    ctx.save();
    // Chỉ vẽ dải biển nhân tạo khi không có nền ảnh bản đồ gốc (fallback legacy)
    if (!sea.useAtlasSea && sea.coastPoints?.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(sea.coastPoints[0].x - 24, sea.coastPoints[0].y);
      for (let i = 1; i < sea.coastPoints.length; i += 1) {
        ctx.lineTo(sea.coastPoints[i].x - 24, sea.coastPoints[i].y);
      }
      ctx.lineTo(W + 40, H + 40);
      ctx.lineTo(W + 40, -40);
      ctx.closePath();
      ctx.fillStyle = isLowTide ? 'rgba(205, 178, 118, 0.72)' : 'rgba(182, 154, 102, 0.56)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(sea.coastPoints[0].x, sea.coastPoints[0].y);
      for (let i = 1; i < sea.coastPoints.length; i += 1) {
        ctx.lineTo(sea.coastPoints[i].x, sea.coastPoints[i].y);
      }
      ctx.lineTo(W + 40, H + 40);
      ctx.lineTo(W + 40, -40);
      ctx.closePath();
      ctx.fillStyle = isFlood ? 'rgba(14, 74, 128, 0.86)' : 'rgba(16, 82, 126, 0.8)';
      ctx.fill();
    }

    // Vẽ từng Hòn Đảo / Bán Đảo Đá-Cát-Rừng 3D chân thực dưới các thành ngoài biển (kèm cầu cảng gỗ!)
    for (const isl of sea.islands || []) {
      const pts = isl.contour;
      const traceContour = (scaleX = 1, scaleY = 1, oy = 0) => {
        ctx.beginPath();
        if (pts?.length >= 3) {
          for (let i = 0; i < pts.length; i += 1) {
            const px = isl.x + (pts[i].x - isl.x) * scaleX;
            const py = isl.y + oy + (pts[i].y - isl.y) * scaleY;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else {
          ctx.ellipse(isl.x, isl.y + oy, isl.r * scaleX, isl.r * 0.76 * scaleY, 0, 0, Math.PI * 2);
        }
      };
      // Sóng trắng vỗ bờ đảo động
      const wavePulse = 1.12 + Math.sin(elapsed * 2.8 + isl.x * 0.02) * 0.04;
      traceContour(wavePulse, wavePulse, 6);
      ctx.fillStyle = 'rgba(180, 238, 255, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 248, 255, 0.56)';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -elapsed * 22;
      ctx.stroke();
      ctx.setLineDash([]);

      // Bờ cát vàng + đá ngầm ven đảo
      traceContour(1.02, 1.02, 5);
      ctx.fillStyle = '#c4a66a';
      ctx.strokeStyle = '#6e5732';
      ctx.lineWidth = 3.5;
      ctx.fill();
      ctx.stroke();

      // Thảm cỏ & đồi xanh trên đảo
      traceContour(0.84, 0.84, 2);
      ctx.fillStyle = '#4c6d3a';
      ctx.fill();

      // Cầu cảng gỗ vươn ra mặt nước phía đông-nam đảo
      ctx.save();
      ctx.translate(isl.x + isl.r * 0.72, isl.y + isl.r * 0.34);
      ctx.rotate(0.45);
      ctx.fillStyle = '#754c24';
      ctx.strokeStyle = '#d9b574';
      ctx.lineWidth = 2.2;
      ctx.fillRect(0, -10, 44, 20);
      ctx.strokeRect(0, -10, 44, 20);
      ctx.restore();
    }
    ctx.restore();
  }

  // 1. HỆ THỐNG SÔNG THẬT TỪ BẢN ĐỒ CHÍNH (Hoàng Hà, Trường Giang, Hán Thủy, Hoài Hà, Vị Thủy) + THỦY TRIỀU!
  const riverList = Array.isArray(terrainFeatures.rivers) && terrainFeatures.rivers.length
    ? terrainFeatures.rivers
    : (terrainFeatures.river ? [terrainFeatures.river] : []);
  const naturalTide = 1 + Math.sin(elapsed * 0.13) * 0.22;
  const tideScale = Math.max(0.52, Math.min(1.65, (weather?.riverWidthScale || 1) * naturalTide));

  for (const river of riverList) {
    if (!river?.points?.length || river.points.length < 2) continue;
    const effW = (river.baseWidth || 82) * tideScale;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traceRiver = () => {
      ctx.beginPath();
      ctx.moveTo(river.points[0].x, river.points[0].y);
      for (let i = 1; i < river.points.length; i += 1) {
        const prev = river.points[i - 1];
        const cur = river.points[i];
        ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) / 2, (prev.y + cur.y) / 2);
      }
      const last = river.points[river.points.length - 1];
      ctx.lineTo(last.x, last.y);
    };
    traceRiver();
    ctx.strokeStyle = isLowTide ? 'rgba(196, 168, 112, 0.72)' : isFlood ? 'rgba(54, 130, 170, 0.45)' : 'rgba(92, 76, 48, 0.55)';
    ctx.lineWidth = Math.max((river.baseWidth || 82) * 1.25, effW + 28);
    ctx.stroke();
    traceRiver();
    ctx.strokeStyle = isSnow ? 'rgba(130, 185, 215, 0.84)' : isFlood ? 'rgba(20, 96, 152, 0.88)' : 'rgba(24, 92, 126, 0.82)';
    ctx.lineWidth = effW;
    ctx.stroke();
    traceRiver();
    ctx.strokeStyle = isFlood ? 'rgba(198, 244, 255, 0.68)' : 'rgba(138, 218, 245, 0.44)';
    ctx.lineWidth = effW * 0.28;
    ctx.setLineDash([28, 34]);
    ctx.lineDashOffset = -elapsed * (isFlood ? 120 : isLowTide ? 28 : 52);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ghi tên dòng sông lịch sử ở điểm nằm giữa khung nhìn
    const visiblePts = river.points.filter((p) => p.x >= 160 && p.x <= W - 160 && p.y >= 120 && p.y <= H - 120);
    const labelPt = visiblePts[Math.floor(visiblePts.length / 2)] || river.points[Math.floor(river.points.length / 2)];
    if (river.name && labelPt && labelPt.x >= 60 && labelPt.x <= W - 60 && labelPt.y >= 60 && labelPt.y <= H - 60) {
      ctx.font = '900 32px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = 'rgba(6, 16, 26, 0.94)';
      ctx.strokeText(`🌊 ${river.name}`, labelPt.x, labelPt.y - 10);
      ctx.fillStyle = '#c4f0ff';
      ctx.fillText(`🌊 ${river.name}`, labelPt.x, labelPt.y - 10);
    }
    ctx.restore();
  }

  // 1b. HỒ LỚN LỊCH SỬ (Động Đình Hồ, Bành Lễ Trạch, Sào Hồ)
  if (terrainFeatures.lakes?.length) {
    ctx.save();
    for (const lk of terrainFeatures.lakes) {
      const rx = lk.rx * tideScale;
      const ry = lk.ry * tideScale;
      ctx.fillStyle = isLowTide ? 'rgba(196, 168, 112, 0.56)' : 'rgba(84, 72, 48, 0.48)';
      ctx.beginPath(); ctx.ellipse(lk.x, lk.y, rx + 12, ry + 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isFlood ? 'rgba(18, 92, 146, 0.88)' : 'rgba(22, 86, 124, 0.82)';
      ctx.beginPath(); ctx.ellipse(lk.x, lk.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(176, 232, 255, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(lk.x, lk.y, rx * 0.72 + Math.sin(elapsed * 2 + lk.x) * 4, ry * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(6, 16, 26, 0.92)';
      ctx.strokeText(`💧 ${lk.name}`, lk.x, lk.y + 4);
      ctx.fillStyle = '#d4f4ff';
      ctx.fillText(`💧 ${lk.name}`, lk.x, lk.y + 4);
    }
    ctx.restore();
  }

  // 1c. BỤI RỪNG MAI PHỤC VEN ĐƯỜNG (ẩn quân +15% sát thương phục kích!)
  if (terrainFeatures.ambushBushes?.length) {
    ctx.save();
    for (const b of terrainFeatures.ambushBushes) {
      const sway = Math.sin(elapsed * 2.4 + b.x * 0.015) * 2.5;
      ctx.fillStyle = 'rgba(8, 16, 10, 0.38)';
      ctx.beginPath(); ctx.ellipse(b.x + 5, b.y + 10, b.r * 0.95, b.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      const tufts = [
        { ox: -22, oy: 6, r: 26, col: '#1f4a24' },
        { ox: 20, oy: 8, r: 24, col: '#26582b' },
        { ox: 0, oy: -12, r: 28, col: '#2d6833' },
        { ox: -10 + sway, oy: -2, r: 22, col: '#3a7d3e' },
        { ox: 12 + sway, oy: -4, r: 20, col: '#478f46' },
      ];
      for (const tf of tufts) {
        ctx.fillStyle = tf.col;
        ctx.strokeStyle = '#122915';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(b.x + tf.ox, b.y + tf.oy, tf.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 1d. BÌNH NGUYÊN / THẢO NGUYÊN KỴ MÃ (+12% tốc hành quân!)
  if (terrainFeatures.meadows?.length) {
    ctx.save();
    for (const md of terrainFeatures.meadows) {
      ctx.fillStyle = md.isSteppe ? 'rgba(92, 138, 72, 0.22)' : 'rgba(196, 166, 68, 0.2)';
      ctx.strokeStyle = md.isSteppe ? 'rgba(136, 188, 102, 0.42)' : 'rgba(235, 202, 96, 0.42)';
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 12]);
      ctx.beginPath(); ctx.ellipse(md.x, md.y, md.rx, md.ry, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(12, 10, 6, 0.85)';
      const tag = `${md.isSteppe ? '🐎' : '🌾'} ${md.name} (+12% tốc)`;
      ctx.strokeText(tag, md.x, md.y);
      ctx.fillStyle = md.isSteppe ? '#c6f5b0' : '#ffea9c';
      ctx.fillText(tag, md.x, md.y);
    }
    ctx.restore();
  }

  // 1e. CỒN CÁT SA MẠC LƯU SA (−22% tốc hành quân, phải đi vòng hoặc bám đường ốc đảo!)
  if (terrainFeatures.dunes?.length) {
    ctx.save();
    for (const dn of terrainFeatures.dunes) {
      ctx.fillStyle = 'rgba(212, 162, 74, 0.34)';
      ctx.beginPath(); ctx.ellipse(dn.x, dn.y, dn.rx, dn.ry, 0.12, 0, Math.PI * 2); ctx.fill();
      // 3 dải sống cồn cát vàng óng uốn lượn
      for (let k = -1; k <= 1; k += 1) {
        const oy = k * dn.ry * 0.42;
        ctx.strokeStyle = 'rgba(255, 224, 146, 0.65)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(dn.x - dn.rx * 0.72, dn.y + oy + 8);
        ctx.quadraticCurveTo(dn.x - dn.rx * 0.15, dn.y + oy - 22, dn.x + dn.rx * 0.72, dn.y + oy + 6);
        ctx.stroke();
      }
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(24, 14, 4, 0.9)';
      ctx.strokeText(`🏜️ ${dn.name} (−22% tốc)`, dn.x, dn.y + dn.ry * 0.65);
      ctx.fillStyle = '#ffe194';
      ctx.fillText(`🏜️ ${dn.name} (−22% tốc)`, dn.x, dn.y + dn.ry * 0.65);
    }
    ctx.restore();
  }

  // 1f. ĐẦM LẦY LAM CHƯỚNG (Nam Man / Giao Châu · −38% tốc hành quân!)
  if (terrainFeatures.swamps?.length) {
    ctx.save();
    for (const sw of terrainFeatures.swamps) {
      ctx.fillStyle = 'rgba(32, 54, 34, 0.62)';
      ctx.strokeStyle = 'rgba(104, 148, 72, 0.58)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(sw.x, sw.y, sw.rx, sw.ry, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Vũng nước bùn xanh rêu & bong bóng sương mù
      ctx.fillStyle = 'rgba(66, 108, 62, 0.58)';
      ctx.beginPath(); ctx.ellipse(sw.x - sw.rx * 0.28, sw.y - 8, sw.rx * 0.44, sw.ry * 0.36, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sw.x + sw.rx * 0.3, sw.y + 12, sw.rx * 0.38, sw.ry * 0.32, -0.2, 0, Math.PI * 2); ctx.fill();
      const mist = 0.2 + Math.abs(Math.sin(elapsed * 1.8 + sw.x)) * 0.2;
      ctx.fillStyle = `rgba(176, 224, 152, ${mist})`;
      ctx.beginPath(); ctx.ellipse(sw.x + Math.sin(elapsed + sw.y) * 14, sw.y - 12, sw.rx * 0.55, sw.ry * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8, 16, 10, 0.94)';
      ctx.strokeText(`🫧 ${sw.name} (−38% tốc)`, sw.x, sw.y + 6);
      ctx.fillStyle = '#c4f59a';
      ctx.fillText(`🫧 ${sw.name} (−38% tốc)`, sw.x, sw.y + 6);
    }
    ctx.restore();
  }

  // 1g. RỪNG RẬM NGUYÊN SINH (ẩn quân mai phục +22% ST!)
  if (terrainFeatures.jungles?.length) {
    ctx.save();
    for (const jg of terrainFeatures.jungles) {
      ctx.fillStyle = 'rgba(18, 48, 22, 0.44)';
      ctx.beginPath(); ctx.arc(jg.x, jg.y, jg.r, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 7; k += 1) {
        const a = (k / 7) * Math.PI * 2 + 0.4;
        const dist = k === 0 ? 0 : jg.r * 0.52;
        const tx = jg.x + Math.cos(a) * dist;
        const ty = jg.y + Math.sin(a) * dist * 0.78;
        const tr = k === 0 ? jg.r * 0.42 : jg.r * 0.34;
        ctx.fillStyle = k % 2 === 0 ? '#1e5426' : '#2a6b31';
        ctx.strokeStyle = '#0e2912';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = '800 23px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(6, 16, 8, 0.92)';
      ctx.strokeText(`🌿 ${jg.name}`, jg.x, jg.y + jg.r * 0.62);
      ctx.fillStyle = '#a4f5b4';
      ctx.fillText(`🌿 ${jg.name}`, jg.x, jg.y + jg.r * 0.62);
    }
    ctx.restore();
  }

  // 1h. DÃY NÚI & ĐẠI SƠN KHỔNG LỒ CHẮN ĐƯỜNG (Nam Man / Ba Thục / Tịnh Châu r=250–355px, mây vờn đỉnh núi!)
  for (const m of terrainFeatures.mountains || []) {
    const isGiant = m.tier === 'GIANT';
    ctx.save();
    ctx.translate(m.x, m.y);
    // Vùng chân núi dốc & bóng đổ hùng vĩ
    ctx.fillStyle = isGiant ? 'rgba(14, 12, 10, 0.58)' : 'rgba(16, 14, 12, 0.46)';
    ctx.beginPath(); ctx.ellipse(8, 24, m.r * 1.04, m.r * 0.64, 0, 0, Math.PI * 2); ctx.fill();
    if (m.jungleSlopes) {
      ctx.fillStyle = 'rgba(32, 68, 34, 0.52)';
      ctx.beginPath(); ctx.ellipse(0, 14, m.r * 0.98, m.r * 0.56, 0, 0, Math.PI * 2); ctx.fill();
    }

    const peaks = isGiant
      ? [
        { ox: -m.r * 0.52, oy: 22, w: m.r * 0.52, h: m.r * 0.66, col: '#434742', shade: '#2b2e2a' },
        { ox: m.r * 0.50, oy: 24, w: m.r * 0.50, h: m.r * 0.62, col: '#4b4f48', shade: '#313530' },
        { ox: -m.r * 0.24, oy: 12, w: m.r * 0.62, h: m.r * 0.88, col: '#555952', shade: '#353833' },
        { ox: m.r * 0.26, oy: 16, w: m.r * 0.58, h: m.r * 0.82, col: '#5d6159', shade: '#393d37' },
        { ox: 0, oy: 6, w: m.r * 0.72, h: m.r * 1.12, col: '#6b6f66', shade: '#3e423c' },
      ]
      : [
        { ox: -m.r * 0.34, oy: 12, w: m.r * 0.64, h: m.r * 0.72, col: '#4a4d49', shade: '#2f322e' },
        { ox: m.r * 0.32, oy: 16, w: m.r * 0.58, h: m.r * 0.65, col: '#555852', shade: '#353833' },
        { ox: 0, oy: 8, w: m.r * 0.78, h: m.r * 0.96, col: '#63665e', shade: '#3b3e39' },
      ];

    for (const pk of peaks) {
      // Sườn núi sáng (mặt đón nắng)
      ctx.fillStyle = pk.col;
      ctx.strokeStyle = '#1f211e';
      ctx.lineWidth = isGiant ? 3.8 : 2.6;
      ctx.beginPath();
      ctx.moveTo(pk.ox - pk.w, pk.oy + 24);
      ctx.lineTo(pk.ox, pk.oy - pk.h);
      ctx.lineTo(pk.ox + pk.w, pk.oy + 24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Sườn núi tối (tạo khối 3D sắc cạnh!)
      ctx.fillStyle = pk.shade;
      ctx.beginPath();
      ctx.moveTo(pk.ox, pk.oy - pk.h);
      ctx.lineTo(pk.ox + pk.w * 0.14, pk.oy + 24);
      ctx.lineTo(pk.ox + pk.w, pk.oy + 24);
      ctx.closePath();
      ctx.fill();

      // Đỉnh tuyết trắng hoặc đá vôi sáng
      ctx.fillStyle = (isSnow || m.snowy) ? 'rgba(238, 248, 255, 0.88)' : 'rgba(232, 224, 206, 0.45)';
      ctx.beginPath();
      ctx.moveTo(pk.ox, pk.oy - pk.h);
      ctx.lineTo(pk.ox - pk.w * 0.34, pk.oy - pk.h * 0.54);
      ctx.lineTo(pk.ox - pk.w * 0.08, pk.oy - pk.h * 0.64);
      ctx.lineTo(pk.ox + pk.w * 0.28, pk.oy - pk.h * 0.58);
      ctx.closePath();
      ctx.fill();
    }

    // Dải mây mù vờn quanh sườn núi khổng lồ!
    if (isGiant) {
      const drift = Math.sin(elapsed * 0.8 + m.x * 0.01) * 26;
      ctx.fillStyle = 'rgba(235, 244, 248, 0.26)';
      ctx.beginPath(); ctx.ellipse(-m.r * 0.22 + drift, -m.r * 0.34, m.r * 0.58, 24, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(m.r * 0.28 - drift * 0.7, -m.r * 0.12, m.r * 0.46, 20, 0.06, 0, Math.PI * 2); ctx.fill();
    }

    ctx.font = isGiant ? '900 36px system-ui, sans-serif' : '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = isGiant ? 7.5 : 6;
    ctx.strokeStyle = '#000e';
    const labelTxt = isGiant ? `⛰️ ${m.name} (Núi Cao −52%)` : `⛰️ ${m.name}`;
    ctx.strokeText(labelTxt, 0, m.r * 0.54);
    ctx.fillStyle = isGiant ? '#fff2c2' : '#f2e8ce';
    ctx.fillText(labelTxt, 0, m.r * 0.54);
    ctx.restore();
  }
}

/**
 * Vẽ 8 hiệu ứng Thời Tiết Động (Bão Tuyết, Bão Cát, Lũ Mưa, Mưa Phùn, Sương Mù, Nước Ròng, Gió Đông) siêu nhẹ 60fps!
 */
export function drawDynamicWeatherOverlay(ctx, W, H, weather, elapsed = 0, isMobile = false) {
  if (!weather || weather.code === 'QUANG_DANG') return;
  const count = isMobile ? 16 : 32;
  ctx.save();
  if (weather.code === 'BAO_TUYET') {
    ctx.fillStyle = 'rgba(180, 225, 255, 0.12)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(240, 250, 255, 0.82)';
    for (let i = 0; i < count; i += 1) {
      const sx = ((i * 211 + elapsed * (-220 - (i % 5) * 35)) % W + W) % W;
      const sy = ((i * 157 + elapsed * (240 + (i % 4) * 45)) % H + H) % H;
      ctx.beginPath(); ctx.arc(sx, sy, 3.5 + (i % 4), 0, Math.PI * 2); ctx.fill();
    }
  } else if (weather.code === 'BAO_CAT') {
    ctx.fillStyle = 'rgba(196, 146, 62, 0.18)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(248, 210, 128, 0.48)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const sx = ((i * 193 + elapsed * (540 + (i % 5) * 65)) % W + W) % W;
      const sy = ((i * 139 + Math.sin(elapsed * 2 + i) * 35) % H + H) % H;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 75 + (i % 3) * 30, sy + 8);
    }
    ctx.stroke();
  } else if (weather.code === 'NUOC_LEN' || weather.code === 'MUA_PHUN') {
    const heavy = weather.code === 'NUOC_LEN';
    ctx.fillStyle = heavy ? 'rgba(24, 62, 98, 0.13)' : 'rgba(62, 88, 112, 0.08)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = heavy ? 'rgba(165, 228, 255, 0.45)' : 'rgba(190, 225, 245, 0.34)';
    ctx.lineWidth = heavy ? 2.4 : 1.7;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const sx = ((i * 173 - elapsed * (heavy ? 150 : 80)) % W + W) % W;
      const sy = ((i * 127 + elapsed * (heavy ? 700 : 460)) % H + H) % H;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - (heavy ? 12 : 6), sy + (heavy ? 36 : 22));
    }
    ctx.stroke();
  } else if (weather.code === 'SUONG_MU') {
    ctx.fillStyle = 'rgba(210, 226, 238, 0.14)';
    ctx.fillRect(0, 0, W, H);
    const fogCount = isMobile ? 8 : 14;
    ctx.fillStyle = 'rgba(225, 238, 248, 0.13)';
    for (let i = 0; i < fogCount; i += 1) {
      const fx = ((i * 347 + elapsed * (28 + (i % 3) * 14)) % (W + 500)) - 250;
      const fy = (i * 197) % H;
      ctx.beginPath(); ctx.ellipse(fx, fy, 260 + (i % 3) * 70, 95 + (i % 2) * 35, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (weather.code === 'NUOC_RONG') {
    ctx.fillStyle = 'rgba(255, 224, 152, 0.06)';
    ctx.fillRect(0, 0, W, H);
  } else if (weather.code === 'GIO_DONG' || weather.code === 'THUAN_PHONG') {
    ctx.strokeStyle = 'rgba(210, 255, 226, 0.38)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < Math.floor(count * 0.6); i += 1) {
      const sx = ((i * 251 + elapsed * 640) % W + W) % W;
      const sy = ((i * 149) % H + H) % H;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 115, sy - 6);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Vẽ Đạo Quân Mai Phục ven đường (ẩn trong bụi cây/đá; chỉ hiện với phe ta & đồng minh, HOẶC Người Quan Sát thấy 100% kèm tên phe!)
 */
export function drawAmbushSquad(ctx, am, elapsed = 0, isSelected = false, hasNearbyEnemy = false, ownerLabel = '') {
  const x = am.x;
  const y = am.y;
  const isHidden = am.status === 'HIDDEN';

  ctx.save();
  if (isSelected || hasNearbyEnemy) {
    const pulse = 0.4 + Math.abs(Math.sin(elapsed * 6)) * 0.45;
    ctx.strokeStyle = hasNearbyEnemy ? `rgba(255, 118, 48, ${pulse})` : 'rgba(116, 245, 168, 0.55)';
    ctx.lineWidth = hasNearbyEnemy ? 5 : 3.4;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.arc(x, y, am.strikeRange || 380, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.translate(x, y);
  ctx.scale(1.42, 1.42);
  ctx.translate(-x, -y);

  ctx.fillStyle = isHidden ? 'rgba(28, 62, 36, 0.82)' : 'rgba(34, 26, 18, 0.85)';
  ctx.strokeStyle = isSelected ? '#ffe878' : hasNearbyEnemy ? '#ff7c36' : am.color;
  ctx.lineWidth = isSelected ? 4.2 : 3;
  ctx.beginPath(); ctx.arc(x, y, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  if (isHidden) {
    ctx.fillStyle = '#336b38';
    for (let k = 0; k < 5; k += 1) {
      const a = k * 1.25 + 0.2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 8.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.font = '24px Segoe UI Emoji, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🥷', x, y - 2);

  const label = ownerLabel
    ? `${isHidden ? '🥷' : '🏃'} ${ownerLabel} · ${Math.floor(am.troops)}`
    : (isHidden ? `🥷 ${Math.floor(am.troops)}` : `🏃 ${Math.floor(am.troops)}`);
  ctx.font = '900 20px system-ui, sans-serif';
  const boxW = Math.max(108, Math.ceil(ctx.measureText(label).width + 24));
  ctx.fillStyle = 'rgba(10, 8, 6, 0.94)';
  ctx.strokeStyle = hasNearbyEnemy ? '#ff7c36' : isSelected ? '#ffe878' : (ownerLabel ? am.color : '#74f5a8');
  ctx.lineWidth = 2.4;
  ctx.fillRect(x - boxW / 2, y - 60, boxW, 30);
  ctx.strokeRect(x - boxW / 2, y - 60, boxW, 30);
  ctx.fillStyle = '#fff5cf';
  ctx.fillText(label, x, y - 45);

  if (hasNearbyEnemy && isHidden) {
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000e';
    ctx.strokeText('⚔️ ĐỊCH NGANG QUA!', x, y + 44);
    ctx.fillStyle = '#ffae52';
    ctx.fillText('⚔️ ĐỊCH NGANG QUA!', x, y + 44);
  }
  ctx.restore();
}

/**
 * Vẽ Hệ Thống Quan Đạo Uốn Lượn Thực Tế (RÕ NÉT, NỔI BẬT TRÊN BẢN ĐỒ GỐC):
 * - Đường bộ: Quan Đạo nền nâu sẫm viền sáng + lối đá vàng đất dễ nhìn 100%
 * - Đường biển: Thủy Lộ nét đứt xanh ngọc viền vàng
 * - Nút giao Ngã 3 / Ngã 4 / Ngã 5 có mốc đá giao lộ
 * - Nổi bật tuyến đang hành quân & tuyến bị Cự Mã chặn!
 */
export function drawCurvedRoadNetwork(ctx, {
  edgeMeta = [],
  edgeWaypoints = {},
  edgeSeaFlags = {},
  junctions = [],
  nodeByCode = {},
  activeRoadsSet = null,
  blockedRoadsSet = null,
  highlightPathEdges = null,
  elapsed = 0,
  staticOnly = false,
} = {}) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const tracePts = (pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k += 1) {
      ctx.lineTo(pts[k].x, pts[k].y);
    }
  };

  for (let i = 0; i < edgeMeta.length; i += 1) {
    const em = edgeMeta[i];
    const pts = edgeWaypoints[em.key] || (() => {
      const na = nodeByCode[em.a];
      const nb = nodeByCode[em.b];
      return na && nb ? [{ x: na.x, y: na.y }, { x: nb.x, y: nb.y }] : null;
    })();
    if (!pts || pts.length < 2) continue;
    const isSea = Boolean(edgeSeaFlags[em.key]);
    const isBlocked = !staticOnly && Boolean(blockedRoadsSet?.has(em.key));
    const isActive = !staticOnly && Boolean(activeRoadsSet?.has(em.key));
    const isHighlighted = !staticOnly && Boolean(highlightPathEdges?.has(em.key));

    if (isSea) {
      // Thủy lộ trên biển: mảnh gọn sắc nét
      tracePts(pts);
      ctx.strokeStyle = 'rgba(8, 34, 58, 0.62)';
      ctx.lineWidth = 16;
      ctx.setLineDash([]);
      ctx.stroke();

      tracePts(pts);
      ctx.strokeStyle = isHighlighted ? '#ffe97d' : '#7ae8ff';
      ctx.lineWidth = isHighlighted ? 9 : 6.5;
      ctx.setLineDash([26, 20]);
      ctx.lineDashOffset = staticOnly ? 0 : -elapsed * 16;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Quan Đạo đất liền gọn gàng, rõ lối đi, không rối mắt!
      tracePts(pts);
      ctx.strokeStyle = 'rgba(20, 13, 6, 0.78)';
      ctx.lineWidth = isHighlighted ? 26 : 19;
      ctx.setLineDash([]);
      ctx.stroke();

      tracePts(pts);
      ctx.strokeStyle = isHighlighted ? '#ffdc75' : '#cfa968';
      ctx.lineWidth = isHighlighted ? 16 : 10.5;
      ctx.stroke();

      tracePts(pts);
      ctx.strokeStyle = isHighlighted ? '#fff7d1' : 'rgba(255, 240, 200, 0.56)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([16, 18]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isBlocked) {
      tracePts(pts);
      ctx.strokeStyle = 'rgba(255, 92, 48, 0.9)';
      ctx.lineWidth = 10;
      ctx.setLineDash([18, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (isActive) {
      tracePts(pts);
      ctx.strokeStyle = 'rgba(255, 232, 120, 0.92)';
      ctx.lineWidth = 8.5;
      ctx.setLineDash([22, 18]);
      ctx.lineDashOffset = -elapsed * 42;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Mốc đá tại các Giao Lộ Ngã 4 cắt nhau ngoài chiến trường!
  for (let i = 0; i < junctions.length; i += 1) {
    const jn = junctions[i];
    if (jn.kind !== 'CROSSROAD') continue;
    ctx.fillStyle = '#332515';
    ctx.strokeStyle = '#f2cc78';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(jn.x, jn.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffeab0';
    ctx.beginPath();
    ctx.arc(jn.x, jn.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Lớp phủ Quan Đạo ĐỘNG siêu nhẹ (chỉ vẽ 1–6 tuyến đang hành quân / bị chặn / đang ngắm xuất quân mỗi frame,
 * còn toàn bộ 50+ quan đạo nền đã được bake sẵn vào staticSceneCanvas -> giữ 60fps mượt tuyệt đối!)
 */
export function drawDynamicRoadOverlays(ctx, {
  edgeMeta = [],
  edgeWaypoints = {},
  edgeSeaFlags = {},
  nodeByCode = {},
  activeRoadsSet = null,
  blockedRoadsSet = null,
  highlightPathEdges = null,
  elapsed = 0,
} = {}) {
  const hasActive = Boolean(activeRoadsSet?.size);
  const hasBlocked = Boolean(blockedRoadsSet?.size);
  const hasHighlight = Boolean(highlightPathEdges?.size);
  if (!hasActive && !hasBlocked && !hasHighlight) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < edgeMeta.length; i += 1) {
    const em = edgeMeta[i];
    const isBlocked = hasBlocked && blockedRoadsSet.has(em.key);
    const isActive = hasActive && activeRoadsSet.has(em.key);
    const isHighlighted = hasHighlight && highlightPathEdges.has(em.key);
    if (!isBlocked && !isActive && !isHighlighted) continue;

    const pts = edgeWaypoints[em.key] || (() => {
      const na = nodeByCode[em.a];
      const nb = nodeByCode[em.b];
      return na && nb ? [{ x: na.x, y: na.y }, { x: nb.x, y: nb.y }] : null;
    })();
    if (!pts || pts.length < 2) continue;

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k += 1) ctx.lineTo(pts[k].x, pts[k].y);

    if (isHighlighted) {
      ctx.strokeStyle = edgeSeaFlags[em.key] ? '#ffe97d' : '#ffdf78';
      ctx.lineWidth = 18;
      ctx.setLineDash([]);
      ctx.stroke();
    }
    if (isBlocked) {
      ctx.strokeStyle = 'rgba(255, 92, 48, 0.9)';
      ctx.lineWidth = 10;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = 0;
      ctx.stroke();
    } else if (isActive) {
      ctx.strokeStyle = 'rgba(255, 236, 138, 0.88)';
      ctx.lineWidth = 8;
      ctx.setLineDash([22, 18]);
      ctx.lineDashOffset = -elapsed * 38;
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

const rgbCache = new Map();
function hexToRgbTriplet(hex = '#d94d42') {
  if (rgbCache.has(hex)) return rgbCache.get(hex);
  const clean = String(hex).replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 180;
  const g = parseInt(full.slice(2, 4), 16) || 120;
  const b = parseInt(full.slice(4, 6), 16) || 80;
  const val = `${r}, ${g}, ${b}`;
  rgbCache.set(hex, val);
  return val;
}

/**
 * Tô màu nhẹ vùng ảnh hưởng của TỪNG THẾ LỰC ngay trong trận (cập nhật tức thì khi chiếm thành mới!)
 * Giúp người chơi liếc mắt phân biệt ngay phe Đỏ / Xanh / Lục / Tím mà vẫn giữ rõ địa hình bản đồ gốc!
 */
export function drawLiveFactionTerritoryTint(ctx, nodes = [], factionById = {}) {
  if (!nodes?.length) return;
  ctx.save();
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node.ownerId || node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) continue;
    const f = factionById[node.ownerId];
    if (!f?.color) continue;
    const rgb = hexToRgbTriplet(f.color);
    const radius = node.tier === 'DO_THANH'
      ? 490
      : node.tier === 'TRONG_TRAN'
        ? 400
        : node.tier === 'HUYEN_THANH'
          ? 330
          : 255;

    const grad = ctx.createRadialGradient(node.x, node.y, radius * 0.14, node.x, node.y, radius);
    grad.addColorStop(0, `rgba(${rgb}, 0.30)`);
    grad.addColorStop(0.52, `rgba(${rgb}, 0.17)`);
    grad.addColorStop(0.84, `rgba(${rgb}, 0.06)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Đường biên ảnh hưởng nét đứt nhẹ quanh từng thành của phe
    ctx.strokeStyle = `rgba(${rgb}, 0.36)`;
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Vẽ các DẤU ✕ MAI PHỤC tương tác dọc theo mọi tuyến đường tỏa ra từ thành đang chọn (kể cả thành ta & thành địch)!
 */
export function drawAmbushPlacementTargets(ctx, spots = [], elapsed = 0) {
  if (!spots?.length) return;
  ctx.save();
  const pulse = 1 + Math.sin(elapsed * 7) * 0.1;
  for (let i = 0; i < spots.length; i += 1) {
    const sp = spots[i];
    const r = (sp.inBush ? 36 : 31) * pulse;
    ctx.fillStyle = sp.inBush ? 'rgba(24, 92, 42, 0.88)' : 'rgba(130, 28, 22, 0.86)';
    ctx.strokeStyle = sp.inBush ? '#8effb2' : '#ffe066';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dấu ✕ nổi bật chính giữa
    const arm = r * 0.48;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sp.x - arm, sp.y - arm);
    ctx.lineTo(sp.x + arm, sp.y + arm);
    ctx.moveTo(sp.x + arm, sp.y - arm);
    ctx.lineTo(sp.x - arm, sp.y + arm);
    ctx.stroke();

    if (sp.inBush) {
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#000e';
      ctx.strokeText('🌿+15%', sp.x, sp.y - r - 14);
      ctx.fillStyle = '#9effbc';
      ctx.fillText('🌿+15%', sp.x, sp.y - r - 14);
    }
  }
  ctx.restore();
}
