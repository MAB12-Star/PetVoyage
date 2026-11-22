const mongoose = require('mongoose');
const { randomUUID, randomBytes, createCipheriv, createDecipheriv } = require('node:crypto');
const { readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { homedir } = require('node:os');

let keyPromise;
async function key() {
  if (!keyPromise) keyPromise = (async () => {
    const file = join(homedir(), '.petvoyage-checkout-encryption-key');
    try { await writeFile(file, randomBytes(32).toString('base64'), { mode: 0o600, flag: 'wx' }); }
    catch (err) { if (err.code !== 'EEXIST') throw err; }
    const value = Buffer.from((await readFile(file, 'utf8')).trim(), 'base64');
    if (value.length !== 32) throw Error('Checkout storage key is unavailable.');
    return value;
  })().catch(err => { keyPromise = undefined; throw err; });
  return keyPromise;
}
const sessions = () => mongoose.connection.collection('travel_checkout_sessions');
const bookings = () => mongoose.connection.collection('travel_bookings');
async function encrypt(item) {
  const clean = { ...item }; delete clean._lease;
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', await key(), iv);
  cipher.setAAD(Buffer.from(item.id + '|' + item.owner));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(clean), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
}
async function decrypt(doc) {
  const bytes = Buffer.from(doc.payload, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', await key(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(doc._id + '|' + doc.owner));
  decipher.setAuthTag(bytes.subarray(12, 28));
  const item = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'));
  if (item.id !== doc._id || item.owner !== doc.owner || item.environment !== doc.environment || item.kind !== doc.kind) throw Error('Checkout record could not be verified.');
  return item;
}
async function create(req, selection) {
  if (!req.user || req.user.role !== 'admin' && (selection.environment !== 'production' || !await require('./customerTravelAccess').enabled(selection.kind))) throw Error('Customer checkout is not available.');
  const item = { ...selection, id: randomUUID(), owner: String(req.user._id), csrf: randomUUID(), returnNonce: randomUUID(),
    stage: 'review', expires: Date.now() + 20 * 60 * 1000, createdAt: new Date().toISOString() };
  await sessions().insertOne({ _id: item.id, owner: item.owner, kind: item.kind, environment: item.environment,
    stage: item.stage, payload: await encrypt(item), version: 0, createdAt: new Date(), updatedAt: new Date() });
  return item.id;
}
async function get(id, owner) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const doc = await sessions().findOne({ _id: id, owner: String(owner) });
  return doc ? decrypt(doc) : null;
}
async function claim(id, owner) {
  const token = randomUUID(), now = new Date();
  const doc = await sessions().findOneAndUpdate({ _id: id, owner: String(owner),
    $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lt: now } }] },
    { $set: { leaseToken: token, leaseUntil: new Date(Date.now() + 300000) } }, { returnDocument: 'after' });
  if (!doc) return null;
  const item = await decrypt(doc); item._lease = token; return item;
}
async function save(item, release = false) {
  if (!item._lease) throw Error('Checkout update requires a processing lock.');
  const update = { $set: { stage: item.stage, payload: await encrypt(item), updatedAt: new Date() }, $inc: { version: 1 } };
  if (release) update.$unset = { leaseToken: '', leaseUntil: '' };
  const result = await sessions().updateOne({ _id: item.id, owner: item.owner, leaseToken: item._lease }, update);
  if (result.matchedCount !== 1) throw Error('Checkout processing lock was lost.');
  if (release) delete item._lease;
}
async function release(item) {
  if (!item?._lease) return;
  await sessions().updateOne({ _id: item.id, owner: item.owner, leaseToken: item._lease }, { $unset: { leaseToken: '', leaseUntil: '' } });
  delete item._lease;
}
async function recordBooking(item) {
  if (!item.receipt?.id) throw Error('A provider booking ID is required.');
  await bookings().updateOne({ _id: item.id, owner: item.owner }, { $set: { kind: item.kind, environment: item.environment,
    providerBookingId: item.receipt.id, status: item.receipt.status, payload: await encrypt(item), updatedAt: new Date() },
    $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  try { await require('./tripEmail').observe(item); }
  catch { console.error('Trip notification could not be queued; booking remains saved.'); }
}
async function list(owner) {
  const docs = await sessions().find({ owner: String(owner), $or: [{ stage: { $ne: 'review' } }, { viewedAt: { $exists: true } }] }).sort({ updatedAt: -1 }).limit(30).toArray();
  return Promise.all(docs.map(decrypt));
}
async function touch(id, owner) { await sessions().updateOne({ _id: id, owner: String(owner) }, { $set: { viewedAt: new Date(), updatedAt: new Date() } }); }
module.exports = { create, get, claim, save, release, recordBooking, list, touch, encrypt, decrypt };
