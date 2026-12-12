import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDeclarationValue } from '../src/services/ranking.service.js';

test('bản khai được phép giấu bớt nhưng không thể khai cao hơn thực lực', () => {
  assert.equal(validateDeclarationValue(3000, 1000), 1000);
  assert.equal(validateDeclarationValue(3000, 3000), 3000);
  assert.throws(() => validateDeclarationValue(3000, 5000), /không thể khai khống/i);
});
