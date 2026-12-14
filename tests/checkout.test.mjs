import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {delivery,propose} from '../dist/checkout.mjs';
import {patch} from '../dist/patch.mjs';
const base=JSON.parse(readFileSync('dist/checkout.json'));
const {cards}=JSON.parse(readFileSync('dist/checkout-analysis.json'));
test('the checkout fix calculates the total for different carts',()=>{
  const draft=propose(base,cards);
  assert.equal(delivery(draft,true).total,26100);
  assert.equal(delivery(draft,false).total,24900);
  assert.equal(delivery(draft,true,1200).total,2400);
  assert.equal(draft.button,'Continue to payment');
  assert.match(draft.express,/15–16/);
  assert.match(draft.standard,/17–19/);
});
test('ignore unrelated settings and reject unsafe patch paths',()=>{
  assert.deepEqual(propose(base,[{target:'other',replacement:'value'}]),base);
  assert.throws(()=>patch('../outside.js','a','b'));
  assert.throws(()=>patch('x/.git/config','a','b'));
  assert.match(patch('a.js','old','new'),/No newline/);
});
