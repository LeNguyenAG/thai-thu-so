import test from 'node:test';
import assert from 'node:assert/strict';
import {
  __resetMultiplayerForTests,
  createMultiplayerRoom,
  joinMultiplayerRoom,
  sendRoomInvite,
  startMultiplayerMatch,
  togglePlayerReady,
  updateRoomSlots,
} from '../src/services/multiplayer.service.js';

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
