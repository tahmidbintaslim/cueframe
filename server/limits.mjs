import { createHmac } from 'node:crypto';
import { get, put } from '@vercel/blob';

// A single daily record keeps quotas consistent across serverless instances.
// The only data written are daily HMACs and counts. No video or feedback.
export async function reserve(ip, secret, store = {get,put}, now = new Date()) {
  const day = now.toISOString().slice(0,10);
  const path = 'quota/' + day + '.json';
  const visitor = createHmac('sha256',secret).update(day + '/' + ip).digest('hex');
  const existing = await store.get(path, {access:'private',useCache:false});
  const data = existing ? await new Response(existing.stream).json() : {total:0,requests:{}};
  if (data.total >= 24 || data.requests[visitor] >= 3) return false;
  data.total++;
  data.requests[visitor] = (data.requests[visitor] || 0) + 1;
  // If a competing write wins the slot, fail closed.
  await store.put(path, JSON.stringify(data), {
    access:'private', addRandomSuffix:false, ttlDays:2, contentType:'application/json',
    ...(existing ? {ifMatch:existing.blob.etag} : {allowOverwrite:false}),
  });
  return true;
}
