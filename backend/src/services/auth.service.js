import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const activeSessions = new Map(); // String(userId) -> sid
const replaceListeners = new Set();

export function onSessionReplaced(listener) {
  replaceListeners.add(listener);
  return () => replaceListeners.delete(listener);
}

export function setActiveSession(userId, sid) {
  const uid = String(userId || '').trim();
  if (!uid || !sid) return;
  const prevSid = activeSessions.get(uid);
  activeSessions.set(uid, sid);
  if (prevSid && prevSid !== sid) {
    for (const fn of replaceListeners) {
      try { fn(uid, sid, prevSid); } catch { /* ignore */ }
    }
  }
}

export function isSessionValid(userId, sid) {
  const uid = String(userId || '').trim();
  if (!uid) return false;
  const activeSid = activeSessions.get(uid);
  // Nếu server vừa khởi động lại chưa có bản ghi sid trong RAM -> chấp nhận và đăng ký luôn làm phiên hiện hành
  if (!activeSid) {
    if (sid) activeSessions.set(uid, sid);
    return true;
  }
  return Boolean(sid && activeSid === sid);
}

export function clearActiveSession(userId, sid = null) {
  const uid = String(userId || '').trim();
  if (!uid) return;
  if (!sid || activeSessions.get(uid) === sid) activeSessions.delete(uid);
}

export function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signToken(user) {
  const sid = crypto.randomUUID();
  setActiveSession(user.id, sid);
  return jwt.sign(
    { sub: user.id, role: user.systemRole, name: user.displayName, sid },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function __resetSessionsForTests() {
  activeSessions.clear();
}
