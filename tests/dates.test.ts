import test from 'node:test';
import assert from 'node:assert/strict';
import { currentPeriod, isValidISODate, validatePeriod, buildCalendarCells } from '../lib/dates';

test('currentPeriod uses November when server date is in November', () => {
  assert.deepEqual(currentPeriod(new Date('2026-11-24T12:00:00Z')), {
    from: '2026-11-01',
    to: '2026-11-30',
  });
});

test('currentPeriod handles leap February', () => {
  assert.deepEqual(currentPeriod(new Date('2024-02-10T12:00:00Z')), {
    from: '2024-02-01',
    to: '2024-02-29',
  });
});

test('currentPeriod handles December', () => {
  assert.deepEqual(currentPeriod(new Date('2026-12-31T12:00:00Z')), {
    from: '2026-12-01',
    to: '2026-12-31',
  });
});

test('currentPeriod switches to November at the Kyiv month boundary', () => {
  assert.deepEqual(currentPeriod(new Date('2026-10-31T23:00:00Z')), {
    from: '2026-11-01',
    to: '2026-11-30',
  });
});

test('isValidISODate rejects impossible calendar dates', () => {
  assert.equal(isValidISODate('2026-11-30'), true);
  assert.equal(isValidISODate('2026-11-31'), false);
  assert.equal(isValidISODate('2026-13-01'), false);
  assert.equal(isValidISODate('<img src=x>'), false);
});

test('validatePeriod rejects reversed and invalid ranges', () => {
  assert.equal(validatePeriod('2026-12-01', '2026-11-01').ok, false);
  assert.equal(validatePeriod('2026-11-31', '2026-12-01').ok, false);
  assert.deepEqual(validatePeriod('2026-11-01', '2026-11-30'), {
    ok: true,
    from: '2026-11-01',
    to: '2026-11-30',
  });
});

test('buildCalendarCells carries full ISO dates for adjacent months', () => {
  const cells = buildCalendarCells(2026, 3); // April 2026 starts on Wednesday
  assert.equal(cells[0].dim, true);
  assert.equal(cells[0].iso, '2026-03-30');
  assert.ok(cells.some((cell) => cell.iso === '2026-04-30' && !cell.dim));
  assert.ok(cells.some((cell) => cell.iso === '2026-05-01' && cell.dim));
});
