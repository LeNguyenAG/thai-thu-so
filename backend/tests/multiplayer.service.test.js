import test from 'node:test';
import assert from 'node:assert/strict';
import {
  __resetMultiplayerForTests,
  createMultiplayerRoom,
  declineInvite,
  joinMultiplayerRoom,
  leaveMultiplayerRoom,
  listInvitesForUser,
  sendRoomInvite,
  startMultiplayerMatch,
  togglePlayerReady,
  updateRoomSlots,
} from '../src/services/multiplayer.service.js';

const userThanhDo = {
  id: 101,
  displayName: 'Lưu Bị',
  systemRole: 'PLAYER',
  assignments: [{ active: true, thanh: { id: 1, ten: 'Thành Đô', chau: 'ICH_CHAU' } }],
};

const userKhuong = {
  id: 202,
  displayName: 'Mã Siêu',
  systemRole: 'PLAYER',
  assignments: [{ active: true, thanh: { id: 2, ten: 'Vũ Uy', chau: 'KHUONG' } }],
};

test('Thái Thú Thành Đô (Ích Châu) lập phòng 6 vùng, mời Thái Thú Khương, lấp Bot AI và đợi tất cả Sẵn Sàng mới Khai Chiến', () => {
  __resetMultiplayerForTests();

  const room = createMultiplayerRoom({ user: userThanhDo, gameType: 'CONQUEST', maxSlots: 6 });
  assert.equal(room.maxSlots, 6);
  assert.equal(room.slots.length, 6);
  assert.equal(room.slots[0].regionCode, 'ICH_CHAU');
  assert.equal(room.slots[0].userId, '101');
  assert.equal(room.slots[0].ready, true);

  // Gửi lời mời đến Thái Thú Khương -> hiện ngay trong danh sách thông báo lời mời của Khương!
  const inv = sendRoomInvite({ roomId: room.id, fromUser: userThanhDo, toUserId: 202 });
  assert.equal(inv.fromRegionCode, 'ICH_CHAU');
  assert.equal(listInvitesForUser(202).length, 1);

  // Thái Thú Khương nhận lời & vào phòng -> tự động nhận đúng vùng KHUONG!
  const afterJoin = joinMultiplayerRoom({ roomId: room.id, user: userKhuong });
  const khuongSlot = afterJoin.slots.find((s) => s.userId === '202');
  assert.ok(khuongSlot);
  assert.equal(khuongSlot.regionCode, 'KHUONG');
  assert.equal(khuongSlot.ready, false);
  assert.equal(listInvitesForUser(202).length, 0);

  // Chưa Sẵn Sàng -> không cho Khai Chiến!
  assert.throws(() => startMultiplayerMatch({ roomId: room.id, user: userThanhDo }), /Sẵn Sàng/);

  // Khương bấm Sẵn Sàng -> Khai Chiến thành công, 4 ô trống còn lại tự lấp Bot AI đủ 6 vùng!
  togglePlayerReady({ roomId: room.id, user: userKhuong });
  const started = startMultiplayerMatch({ roomId: room.id, user: userThanhDo });
  assert.equal(started.status, 'PLAYING');
  assert.equal(started.slots.length, 6);
  assert.equal(started.slots.filter((s) => s.kind === 'HUMAN').length, 2);
  assert.equal(started.slots.filter((s) => s.kind === 'AI').length, 4);

  // Rời phòng chuyển chủ phòng an toàn
  const left = leaveMultiplayerRoom({ roomId: room.id, user: userThanhDo });
  assert.equal(left.ok, true);
  assert.equal(left.room.hostUserId, '202');
});

test('Chủ phòng chỉnh số vùng (2–6) và từ chối lời mời xóa khỏi danh sách thông báo', () => {
  __resetMultiplayerForTests();
  const room = createMultiplayerRoom({ user: userThanhDo, gameType: 'CONQUEST', maxSlots: 2 });
  const expanded = updateRoomSlots({ roomId: room.id, user: userThanhDo, slotCount: 5 });
  assert.equal(expanded.slots.length, 5);

  const inv = sendRoomInvite({ roomId: room.id, fromUser: userThanhDo, toUserId: 202 });
  assert.equal(listInvitesForUser(202).length, 1);
  declineInvite({ inviteId: inv.id, userId: 202 });
  assert.equal(listInvitesForUser(202).length, 0);
});
