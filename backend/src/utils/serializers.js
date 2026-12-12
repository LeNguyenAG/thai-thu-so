export function serializeThanh(thanh) {
  if (!thanh) return thanh;
  return {
    ...thanh,
    thueSuat: Number(thanh.thueSuat),
  };
}

export function serializeDashboard(payload) {
  return {
    ...payload,
    thanh: serializeThanh(payload.thanh),
  };
}
