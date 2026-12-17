// Read-only verification. No account creation or fixture changes on hosted services.
import assert from 'node:assert/strict';

const [target, expected] = process.argv.slice(2);
const { origin, protocol, hostname } = new URL(target);
assert.ok(protocol === 'https:' || (protocol === 'http:' && hostname === '127.0.0.1'));
assert.equal(origin, target);
assert.match(expected, /^[0-9a-f]{40}$/);
async function get(path) {
  const response = await fetch(origin + path, {
    signal: AbortSignal.timeout(30000),
    redirect: 'error',
    cache: 'no-store',
  });
  assert.equal(response.status, 200, path + ' unavailable');
  return response;
}
const release = await (await get('/release')).json();
assert.equal(release.commit, expected, 'Wrong deployed revision');
assert.equal((await (await get('/health')).json()).status, 'ok');
assert.equal(await (await get('/auth/demo')).json(), process.env.HOSTED_DEMOS !== '0');
assert.equal(await (await get('/auth/me')).json(), null);
const home = await get('/');
assert.match(home.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
const html = await home.text();
const bundle = html.match(/src="(\/assets\/[\w-]+\.js)"/)?.[1];
assert.ok(bundle);
assert.match((await get(bundle)).headers.get('content-type') ?? '', /javascript/);
console.log('Verified application, API and revision ' + expected);
