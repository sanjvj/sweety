// https://render.com/docs/deploy-hooks
// Never print the hook, its query string, or provider error responses.
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
const { RENDER_DEPLOY_HOOK, DEPLOY_ORIGIN, DEPLOY_SHA } = process.env;
if (
  !/^https:\/\/api\.render\.com\/deploy\/[a-zA-Z0-9_-]+\?key=[^\s#]+$/.test(
    RENDER_DEPLOY_HOOK ?? '',
  ) ||
  !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(DEPLOY_ORIGIN ?? '') ||
  !/^[0-9a-f]{40}$/.test(DEPLOY_SHA ?? '')
) {
  throw new Error(
    'Configure the Render deploy hook, HTTPS service origin and commit SHA.',
  );
}
const hook = new URL(RENDER_DEPLOY_HOOK);
hook.searchParams.set('ref', DEPLOY_SHA);
const response = await fetch(hook, {
  method: 'POST',
  redirect: 'error',
  signal: AbortSignal.timeout(30000),
}).catch(() => null);
if (!response?.ok)
  throw new Error(
    'Render rejected the deployment or could not be reached. Check the service dashboard.',
  );
console.log('Deploying ' + DEPLOY_SHA + ' to ' + DEPLOY_ORIGIN);
const deadline = Date.now() + 14 * 60_000;
while (Date.now() < deadline) {
  await sleep(15000);
  try {
    const release = await fetch(DEPLOY_ORIGIN + '/release', {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!release.ok || (await release.json()).commit !== DEPLOY_SHA) continue;
  } catch {
    continue;
  }
  execFileSync(
    process.execPath,
    ['scripts/verify-release.mjs', DEPLOY_ORIGIN, DEPLOY_SHA],
    { stdio: 'inherit', env: { PATH: process.env.PATH } },
  );
  process.exit(0);
}
throw new Error(
  'Deployment did not serve the tested revision in time. Check Render events.',
);
