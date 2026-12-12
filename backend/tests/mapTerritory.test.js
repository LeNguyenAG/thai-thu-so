import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPointToTerritory, isPointInTerritory, territoryAt } from '../src/services/mapTerritory.rules.js';

test('tâm mỗi châu luôn thuộc đúng châu đó', () => {
  assert.equal(territoryAt(88, 72), 'U_CHAU');
  assert.equal(territoryAt(72, 61), 'KY_CHAU');
});

test('tọa độ sai được kéo vào đúng vùng nhưng không dồn cứng vào tâm', () => {
  const fitted = fitPointToTerritory('U_CHAU', 20, 20);
  assert.equal(isPointInTerritory('U_CHAU', fitted.x, fitted.y), true);
  assert.equal(fitted.x === 88 && fitted.y === 72, false);
});
