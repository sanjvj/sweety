import { afterEach, expect, it, vi } from 'vitest';
import { delivery } from '../src/recovery.js';

const token = 'a'.repeat(64);
function configure() {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('APP_ORIGIN', 'https://dev.example.org');
  vi.stubEnv('RESET_FROM', 'reset@example.org');
  vi.stubEnv('RESEND_API_KEY', 'unit-test');
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('disables recovery without a complete hosted configuration', () => {
  configure();
  vi.stubEnv('RESEND_API_KEY', ' ');
  expect(delivery()).toBeUndefined();
});
it('sends both formats through Resend with one recipient and the configured origin', async () => {
  configure();
  const post = vi.fn().mockResolvedValue(Response.json({ id: 'receipt' }));
  vi.stubGlobal('fetch', post);
  const send = delivery();
  if (!send) throw Error('Missing delivery');
  await send('patient@example.org', token);
  const link = 'https://dev.example.org/#reset=' + token;
  expect(post).toHaveBeenCalledWith(
    'https://api.resend.com/emails',
    expect.objectContaining({
      method: 'POST',
      redirect: 'error',
      headers: expect.objectContaining({ Authorization: 'Bearer unit-test' }),
      body: expect.stringContaining(link),
    }),
  );
  const payload: unknown = JSON.parse(post.mock.calls[0]?.[1].body);
  expect(payload).toMatchObject({
    from: 'Sweety <reset@example.org>',
    to: ['patient@example.org'],
    text: expect.stringContaining(link),
    html: expect.stringContaining('href="' + link + '"'),
  });
});
it.each([403, 429, 500, 200])(
  'rejects failures or missing receipts (%i)',
  async (status) => {
    configure();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ error: 'invalid' }, { status })),
    );
    const send = delivery();
    if (!send) throw Error('Missing delivery');
    await expect(send('patient@example.org', token)).rejects.toThrow(
      'Mail delivery failed',
    );
  },
);
