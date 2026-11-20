const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { homedir } = require('node:os');
const configCache = new Map();
async function enabled(kind, environment) {
  if (environment === 'sandbox') return true;
  if (environment !== 'production') return false;
  try { const flags = JSON.parse(await readFile(join(homedir(), '.petvoyage-checkout-production-enabled'), 'utf8')); return flags[kind] === true; }
  catch { return false; }
}
async function apiKey(environment) {
  if (!['production', 'sandbox'].includes(environment)) throw Error('Invalid booking environment.');
  const key = (await readFile(join(homedir(), '.petvoyage-nuitee-' + environment), 'utf8')).trim();
  if (!(environment === 'production' ? /^prod[_-]/ : /^sand(?:box)?[_-]/).test(key)) throw Error('The selected booking environment is unavailable.');
  return key;
}
class ProviderError extends Error {
  constructor(message, status, code, uncertain = false) { super(message); this.status = status; this.code = code; this.uncertain = uncertain; }
}
async function request(kind, environment, endpoint, body, method = 'POST') {
  const key = await apiKey(environment);
  const origin = kind === 'hotel' ? 'https://book.liteapi.travel' : 'https://api.liteapi.travel';
  const suffix = kind === 'flight' && endpoint === 'bookings' ? 'bookings/' : endpoint;
  let url = new URL('/v3.0/' + (kind === 'flight' ? 'flights/' : '') + suffix, origin);
  const headers = { 'X-API-Key': key, 'Content-Type': 'application/json', Accept: 'application/json' };
  let response;
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      response = await fetch(url, { method, redirect: 'manual', signal: AbortSignal.timeout(endpoint.includes('book') ? 120000 : 30000), headers,
        ...(method === 'GET' || body === null ? {} : { body: JSON.stringify(body) }) });
      if (![301, 302, 307, 308].includes(response.status)) break;
      if (method !== 'GET' && ![307, 308].includes(response.status)) throw Error('Unexpected booking redirect');
      const next = new URL(response.headers.get('location'), url);
      if (next.origin !== origin || !next.pathname.startsWith('/v3.0/') || attempt === 2) throw Error('Unexpected booking redirect');
      url = next;
    }
  } catch { throw new ProviderError('The booking provider connection was interrupted. Your saved checkout can be reviewed here.', 0, null, true); }
  let payload;
  try { payload = await response.json(); }
  catch { throw new ProviderError('The booking provider returned an incomplete response. Your checkout is saved.', response.status, null, true); }
  if (!response.ok || payload.error) {
    const code = payload.error?.code;
    const offerUnavailable=kind==='hotel'&&endpoint==='rates/prebook'&&Number(code)===2001;
    const message = offerUnavailable?'The selected hotel room rate is no longer available. Search for a fresh room offer.':response.status === 403 ? 'This booking capability is not enabled on the provider account.' :
      response.status === 404 ? 'This offer or booking could not be found. It may have expired.' :
        'The provider could not complete this step' + (code ? ' (code ' + String(code).replace(/[^0-9]/g, '') + ')' : '') + '.';
    throw new ProviderError(message, response.status, code, !offerUnavailable&&(response.status === 409 || response.status >= 500));
  }
  if (environment === 'production' && payload.sandbox === true) throw new ProviderError('The provider returned test data for a live request. Payment is blocked.', 0, null, true);
  if (payload.data === undefined || payload.data === null) throw new ProviderError('The provider returned no checkout data.', response.status, null, true);
  return payload.data;
}
async function paymentConfig(environment) {
  const cached = configCache.get(environment);
  if (cached && Date.now() - cached.time < 900000) return cached.value;
  const response = await fetch('https://payment-wrapper.liteapi.travel/config', { method: 'POST', redirect: 'error',
    signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ publicKey: environment === 'production' ? 'live' : 'sandbox' }) });
  if (!response.ok) throw Error('The secure payment service is unavailable.');
  const value = await response.json();
  const expected = environment === 'production' ? /^pk_live_/ : /^pk_test_/;
  if (!expected.test(value.publicKey || '')) throw Error('The payment environment could not be verified.');
  configCache.set(environment, { value, time: Date.now() }); return value;
}
async function verifyPayment(item) {
  if (typeof item.secretKey !== 'string' || !/^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9_]+$/.test(item.secretKey)) throw Error('The saved payment session is invalid.');
  const intentId = item.secretKey.split('_secret_')[0];
  if (intentId !== item.paymentIntentId) throw Error('The payment session does not match this checkout.');
  const config = await paymentConfig(item.environment);
  const url = new URL('https://api.stripe.com/v1/payment_intents/' + intentId); url.searchParams.set('client_secret', item.secretKey);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Bearer ' + config.publicKey } });
  if (!response.ok) throw Error('Payment status could not be verified. No booking was submitted.');
  const intent = await response.json();
  if (intent.id !== intentId || intent.livemode !== (item.environment === 'production') || intent.currency !== item.currency.toLowerCase() ||
      intent.amount !== Math.round(item.total * 100)) throw Error('Payment does not match the saved checkout total. Booking is blocked.');
  return { status: intent.status, ready: ['succeeded', 'requires_capture'].includes(intent.status), id: intent.id };
}
module.exports = { request, enabled, verifyPayment, paymentConfig, ProviderError };
