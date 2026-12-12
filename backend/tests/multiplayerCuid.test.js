import test from 'node:test';
import assert from 'node:assert/strict';
import {
  __resetMultiplayerForTests,
  createMultiplayerRoom,
  deleteMultiplayerRoom,
  findActiveRoomForUser,
  joinMultiplayerRoom,
  sendRoomInvite,
  spectateMultiplayerRoom,
  startMultiplayerMatch,
  togglePlayerReady,
  updateRoomSlots,
} from '../src/services/multiplayer.service.js';
import {
  __resetSessionsForTests,
  isSessionValid,
  signToken,
  verifyToken,
} from '../src/services/auth.service.js';

test('Phòng Online hoạt động chuẩn với Prisma CUID String userId: Khách bấm Sẵn Sàng, đổi vùng/tổ đội, điền Bot AI và Khai Chiến', () => {
  __resetMultiplayerForTests();

  const hostUser = {
    id: 'cm4xhostcuid0001',
    email: 'admin@thaithuso.local',
    displayName: 'Đại Quản Trò',
    systemRole: 'ADMIN',
    assignments: [],
  };
  const guestUser = {
    id: 'cm4xguestcuid0002',
    email: 'hoangde@thaithuso.local',
    displayName: 'Cá Mập',
    systemRole: 'KING',
    assignments: [{ active: true, thanh: { id: 7, ten: 'Tương Dương', chau: 'KINH_CHAU' } }],
  };

  // 1. Chủ phòng tạo phòng 4 vùng chế độ 2 Liên Minh
  const room = createMultiplayerRoom({
    user: hostUser,
    gameType: 'CONQUEST',
    maxSlots: 4,
    teamMode: 'ALLIANCE_2',
    regionCode: 'KHUONG',
  });
  assert.equal(room.hostUserId, 'cm4xhostcuid0001');
  assert.equal(room.slots[0].userId, 'cm4xhostcuid0001');
  assert.equal(room.slots[0].ready, true);
  assert.equal(room.slots[0].teamId, 'TEAM_1');

  // 2. Gửi lời mời dùng CUID string
  const inv = sendRoomInvite({ roomId: room.id, fromUser: hostUser, toUserId: guestUser.id });
  assert.equal(inv.toUserId, 'cm4xguestcuid0002');

  // 3. Máy khác tham gia phòng
  const joined = joinMultiplayerRoom({ roomId: room.id, user: guestUser });
  assert.equal(joined.slots[1].kind, 'HUMAN');
  assert.equal(joined.slots[1].userId, 'cm4xguestcuid0002');
  assert.equal(joined.slots[1].ready, false);

  // 4. Máy khách tự đổi vùng & chuyển cùng Đội 1 (Đồng minh với Chủ phòng!)
  const guestUpdated = updateRoomSlots({
    roomId: room.id,
    user: guestUser,
    slotUpdates: [{ slotIdx: 1, regionCode: 'ICH_CHAU', teamId: 'TEAM_1' }],
  });
  assert.equal(guestUpdated.slots[1].regionCode, 'ICH_CHAU');
  assert.equal(guestUpdated.slots[1].teamId, 'TEAM_1');

  // 5. Máy khách bấm Sẵn Sàng -> PHẢI đổi thành true!
  const readyRoom = togglePlayerReady({ roomId: room.id, user: guestUser });
  assert.equal(readyRoom.slots[1].ready, true);

  // 6. Chủ phòng điền Bot AI cho 2 ô trống (Đội 2) và Khai Chiến!
  const filled = updateRoomSlots({
    roomId: room.id,
    user: hostUser,
    fillAi: true,
    slotUpdates: [
      { slotIdx: 2, teamId: 'TEAM_2' },
      { slotIdx: 3, teamId: 'TEAM_2' },
    ],
  });
  assert.equal(filled.slots[2].kind, 'AI');
  assert.equal(filled.slots[3].kind, 'AI');

  const started = startMultiplayerMatch({ roomId: room.id, user: hostUser });
  assert.equal(started.status, 'PLAYING');
});

test('Chế độ Khán giả (chỉ xem), tiếp quản phiên đăng nhập duy nhất và Admin xóa phòng Online', () => {
  __resetMultiplayerForTests();
  __resetSessionsForTests();

  const playerA = { id: 'cm4xuserA', displayName: 'Khương Vương', systemRole: 'GOVERNOR', assignments: [] };
  const spectatorUser = { id: 'cm4xspecB', displayName: 'Khán Giả', systemRole: 'GOVERNOR', assignments: [] };
  const adminUser = { id: 'cm4xadminC', displayName: 'Đại Quản Trò', systemRole: 'ADMIN', assignments: [] };

  // 1. Đăng nhập lần 1 -> sid1 hợp lệ; đăng nhập lần 2 cùng tài khoản -> sid1 bị vô hiệu, sid2 hợp lệ!
  const token1 = signToken(playerA);
  const p1 = verifyToken(token1);
  assert.equal(isSessionValid(playerA.id, p1.sid), true);

  const token2 = signToken(playerA);
  const p2 = verifyToken(token2);
  assert.equal(isSessionValid(playerA.id, p1.sid), false);
  assert.equal(isSessionValid(playerA.id, p2.sid), true);

  // 2. Tạo phòng + điền sẵn AI + Khai Chiến -> findActiveRoomForUser tìm thấy ngay trận đang đánh để máy mới tiếp tục!
  const room = createMultiplayerRoom({
    user: playerA,
    gameType: 'CONQUEST',
    maxSlots: 2,
    regionCode: 'KHUONG',
    opponentRegions: ['KY_CHAU'],
    fillAiOnCreate: true,
  });
  const started = startMultiplayerMatch({ roomId: room.id, user: playerA });
  assert.equal(started.status, 'PLAYING');

  const resume = findActiveRoomForUser(playerA.id);
  assert.equal(resume.room.id, room.id);
  assert.equal(resume.spectator, false);

  // 3. Khán giả vào xem trận đang diễn ra -> spectator = true, không chiếm slot người chơi!
  const specRes = spectateMultiplayerRoom({ roomId: room.id, user: spectatorUser });
  assert.equal(specRes.spectator, true);
  assert.equal(specRes.room.spectatorCount, 1);

  // 4. Admin xóa phòng đang chạy thành công
  const del = deleteMultiplayerRoom({ roomId: room.id, user: adminUser });
  assert.equal(del.ok, true);
  assert.equal(findActiveRoomForUser(playerA.id), null);
});
