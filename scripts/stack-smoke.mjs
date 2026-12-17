import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const origin = process.argv[2] ?? 'http://127.0.0.1:8080';
let cookie = '';
async function api(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(origin + path, {
    method,
    headers: {
      'content-type': 'application/json',
      cookie,
      origin: process.env.APP_ORIGIN || new URL(origin).origin,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  assert.ok(response.ok, method + ' ' + path + ' returned ' + response.status);
  cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  return response.status === 204 ? null : response.json();
}

const home = await fetch(origin);
assert.equal(home.status, 200);
assert.match(home.headers.get('content-security-policy') ?? '', /frame-ancestors .none./);
assert.equal(home.headers.get('x-frame-options'), 'DENY');
const html = await home.text();
assert.match(html, /<title>Sweety<\/title>/);
const asset = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(asset);
assert.equal((await fetch(origin + asset)).status, 200);
const missing = await fetch(origin + '/missing/page', {
  headers: { accept: 'text/html' },
});
assert.equal(missing.status, 404);
assert.match(await missing.text(), /id="root"/);
assert.equal((await api('/health')).status, 'ok');
assert.equal(await api('/auth/me'), null);
const password = randomUUID();
const registered = await api('/auth/register', {
  name: 'Stack check',
  email: randomUUID() + '@example.invalid',
  password,
  confirmPassword: password,
  timezone: 'UTC',
});
assert.ok((await api('/auth/me')).patient);
const date = '2026-01-01';
const entry = await api('/readings', { date, slot: 'fasting', value: 102 });
const report = () => api('/reports?period=daily&date=' + date);
assert.equal((await report()).average, 102);
await api('/readings/' + entry.id, { value: 115 }, 'PATCH');
assert.equal((await report()).average, 115);
await api('/readings/' + entry.id, undefined, 'DELETE');
assert.equal((await report()).count, 0);
await api('/auth/logout', {});
assert.equal(await api('/auth/me'), null);
console.log('Web assets, missing page, auth, readings and reports passed.');

if (process.env.CHECK_HOSTED_DEMOS === '1') {
  const patient = await api('/auth/demo', { role: 'patient' });
  assert.equal(patient.demoKey, 'patient');
  assert.ok((await api('/readings?page=1&limit=1')).total > 300);
  await api('/auth/logout', {});
  const doctor = await api('/auth/demo', { role: 'doctor' });
  assert.equal(doctor.demoKey, 'doctor');
  const roster = await api('/auth/demo/patients');
  assert.equal(roster.length, 2);
  assert.ok(roster.every((person) => person.count > 300));
  const blocked = await fetch(origin + '/care/requests', {
    method: 'POST',
    headers: {
      cookie,
      origin: process.env.APP_ORIGIN || new URL(origin).origin,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ patientCode: registered.patient.code, temporary: true }),
  });
  assert.equal(blocked.status, 409);
  await api('/auth/logout', {});
  console.log('Hosted patient and doctor demos and registered patient isolation passed.');
}
