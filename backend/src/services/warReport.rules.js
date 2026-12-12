export function sumArmy(army = {}) {
  return Object.values(army || {}).reduce((sum, amount) => sum + Number(amount || 0), 0);
}

export function battleForces(battle) {
  return {
    attacker: sumArmy(battle.lucLuongTanCong?.army) + sumArmy(battle.vienTroTanCong),
    defender: sumArmy(battle.lucLuongPhongThu?.army) + sumArmy(battle.vienTroPhongThu),
  };
}

export function battleLosses(battle) {
  return {
    attacker: Number(battle.baoCao?.casualties?.attacker || 0),
    defender: Number(battle.baoCao?.casualties?.defender || 0),
  };
}

export function buildWarOverview(battles = []) {
  const completed = battles.filter((battle) => battle.trangThai === 'DA_KET_THUC');
  const losses = completed.reduce((total, battle) => {
    const row = battleLosses(battle);
    total.attacker += row.attacker;
    total.defender += row.defender;
    return total;
  }, { attacker: 0, defender: 0 });
  return {
    total: battles.length,
    active: battles.filter((battle) => battle.trangThai === 'DANG_DIEN_RA').length,
    completed: completed.length,
    attackerWins: completed.filter((battle) => battle.ketQua === 'TAN_CONG').length,
    defenderWins: completed.filter((battle) => battle.ketQua === 'PHONG_THU').length,
    totalLosses: losses.attacker + losses.defender,
    losses,
  };
}

export function presentBattle(battle) {
  return {
    ...battle,
    forces: battleForces(battle),
    losses: battleLosses(battle),
    winnerSide: battle.ketQua === 'TAN_CONG' ? 'ATTACKER' : battle.ketQua === 'PHONG_THU' ? 'DEFENDER' : null,
    winnerCityId: battle.ketQua === 'TAN_CONG' ? battle.thanhTanCongId : battle.ketQua === 'PHONG_THU' ? battle.thanhPhongThuId : null,
  };
}
