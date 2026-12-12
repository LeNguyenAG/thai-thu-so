import test from 'node:test';
import assert from 'node:assert/strict';
import { climateAt } from '../src/services/climate.rules.js';

const winter = { year: 1, season: 4 };
const summer = { year: 1, season: 2 };
const slot = new Date('2026-01-01T12:00:00.000Z');

test('phuong bac lanh hon phuong nam trong cung mot mua va moc gio', () => {
  const north = climateAt({ id: 1, chau: 'U_CHAU', loaiDiaHinh: 'DONG_BANG', toaDoY: 85 }, winter, slot);
  const south = climateAt({ id: 2, chau: 'GIAO_CHAU', loaiDiaHinh: 'DONG_BANG', toaDoY: 20 }, winter, slot);
  assert.ok(north.temperature < south.temperature - 15);
});

test('mua ha nong hon mua dong tai cung mot thanh', () => {
  const city = { id: 3, chau: 'KY_CHAU', loaiDiaHinh: 'DONG_BANG', toaDoY: 70 };
  assert.ok(climateAt(city, summer, slot).temperature > climateAt(city, winter, slot).temperature + 10);
});

test('khi hau luon tra ve thoi tiet va he so san xuat hop le', () => {
  const climate = climateAt({ id: 4, chau: 'DUONG_CHAU', loaiDiaHinh: 'BIEN', toaDoY: 25 }, summer, slot);
  assert.ok(climate.weatherLabel);
  assert.ok(climate.productionFactor >= .8 && climate.productionFactor <= 1.08);
  assert.ok(climate.intensity >= 1 && climate.intensity <= 3);
});

test('thoi tiet bien doi nhieu nhung lap lai on dinh theo cung moc gio', () => {
  const city = { id: 11, chau: 'GIAO_CHAU', loaiDiaHinh: 'SONG', toaDoY: 18 };
  const weather = new Set();
  for (let hour = 0; hour < 48; hour += 1) {
    const time = new Date(Date.UTC(2026, 0, 1, hour));
    const period = { year: 1, season: Math.floor((hour % 24) / 6) + 1 };
    const first = climateAt(city, period, time);
    const second = climateAt(city, period, time);
    assert.deepEqual(first, second);
    weather.add(first.weather);
  }
  assert.ok(weather.size >= 3);
});
