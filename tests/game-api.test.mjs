import test from 'node:test';
import assert from 'node:assert/strict';
import {gameApiUrl} from '../game-api.js';

test('GitHub Pages uses the shared game API', () => {
  assert.equal(gameApiUrl('race?id=123','asosab.github.io'),
    'https://api.statetty.com/api/ring-racer/api/race?id=123');
});

test('the game server keeps its relative API route', () => {
  assert.equal(gameApiUrl('status','api.statetty.com'),'./api/status');
  assert.equal(gameApiUrl('status','localhost'),'./api/status');
});
