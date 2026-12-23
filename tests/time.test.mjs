import {test} from 'node:test';
import assert from 'node:assert/strict';
import {time} from '../dist/time.mjs';

test('timeline and GitHub timestamps keep total minutes on long recordings',()=>{
  assert.equal(time(0),'00:00');
  assert.equal(time(3599.99),'59:59');
  assert.equal(time(3605.3),'60:05');
  assert.equal(time(7201),'120:01');
});
