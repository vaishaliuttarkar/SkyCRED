import assert from 'node:assert/strict';
import test from 'node:test';
import { POPULAR_CITIES, findPopularCity, normalizeCity } from '../public/js/cities.js';

test('popular cities match the PRD list and order', () => {
  assert.deepEqual(POPULAR_CITIES, [
    'Mumbai',
    'Delhi',
    'Bengaluru',
    'Hyderabad',
    'Chennai',
    'Kolkata',
    'Pune',
    'Ahmedabad',
    'New York',
    'London'
  ]);
});

test('common aliases resolve to their popular city chip', () => {
  assert.equal(findPopularCity('Mumbai'), 'Mumbai');
  assert.equal(findPopularCity('Bombay'), 'Mumbai');
  assert.equal(findPopularCity('New Delhi'), 'Delhi');
  assert.equal(findPopularCity('Bangalore'), 'Bengaluru');
  assert.equal(findPopularCity('Madras'), 'Chennai');
  assert.equal(findPopularCity('Calcutta'), 'Kolkata');
  assert.equal(findPopularCity('Poona'), 'Pune');
  assert.equal(findPopularCity('New York, NY'), 'New York');
  assert.equal(findPopularCity('london'), 'London');
  assert.equal(findPopularCity('Nowhere'), null);
  assert.equal(findPopularCity(''), null);
});

test('normalization is case, accent, punctuation and region insensitive', () => {
  assert.equal(normalizeCity('  NEW   YORK, NY '), 'new york');
  assert.equal(normalizeCity('Bengalūru'), 'bengaluru');
  assert.equal(normalizeCity('São Paulo'), 'sao paulo');
  assert.equal(normalizeCity('St. Louis'), 'st louis');
  assert.equal(normalizeCity('A & B'), 'a and b');
});
