import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcrypt';
import type { PrismaClient } from '@sweety/database';
import { forgotInput, resetInput, mailConfig, portSchema } from '@sweety/shared';
import express from 'express';

type Deliver = (email: string, token: string) => Promise<void>;
const lifetime = 15 * 60_000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export function delivery(): Deliver | undefined {
  const config = mailConfig.safeParse(process.env);
  if (config.success) {
    const { APP_ORIGIN, RESEND_API_KEY, RESET_FROM } = config.data;
    return async (email, token) => {
      // https://resend.com/docs/api-reference/emails/send-email
      const result = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: 'Bearer ' + RESEND_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: RESET_FROM,
          to: [email],
          subject: 'Reset your Sweety password',
          text:
            'Open this link within 15 minutes to choose a new password. If you did not request this, ignore this email.\n\n' +
            APP_ORIGIN +
            '/#reset=' +
            token,
        }),
      });
      if (!result.ok) throw new Error('Mail delivery failed');
    };
  }
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.RESEND_API_KEY ||
    process.env.APP_ORIGIN ||
    process.env.RESET_FROM
  )
    return;
  return async (email, token) => {
    const dir = join(homedir(), '.sweety', 'mail');
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const file = join(dir, randomUUID() + '.txt');
    await writeFile(
      file,
      email +
        '\nhttp://localhost:' +
        portSchema.parse(process.env.LOCAL_WEB_PORT ?? 5173) +
        '/#reset=' +
        token +
        '\n',
      {
        flag: 'wx',
        mode: 0o600,
      },
    );
    setTimeout(
      () => void rm(file, { force: true }).catch(() => undefined),
      lifetime,
    ).unref();
  };
}

export function recovery(db: PrismaClient, deliver = delivery()): express.Router {
  const router = express.Router();
  const attempts = new Map<string, { count: number; until: number }>();
  router.use(['/forgot', '/reset'], (req, res, next) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const bucket = attempts.get(key);
    if (!bucket || bucket.until <= now) {
      for (const [ip, item] of attempts) if (item.until <= now) attempts.delete(ip);
      attempts.set(key, { count: 1, until: now + lifetime });
    } else if (++bucket.count > 20) {
      res.status(429).json({ message: 'Too many attempts. Try again in 15 minutes.' });
      return;
    }
    next();
  });
  // https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
  router.post('/forgot', async (req, res) => {
    const input = forgotInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ message: 'Enter a valid email address.' });
      return;
    }
    if (!deliver) {
      res.status(503).json({ message: 'Password recovery is temporarily unavailable.' });
      return;
    }
    const { email } = input.data;
    const token = randomBytes(32).toString('hex');
    const resetDigest = digest(token);
    const now = Date.now();
    const issued = await db.user.updateMany({
      where: {
        email,
        demoKey: null,
        OR: [
          { resetExpires: null },
          { resetExpires: { lte: new Date(now + lifetime - 60000) } },
        ],
      },
      data: { resetDigest, resetExpires: new Date(now + lifetime) },
    });
    res.json(null);
    if (issued.count) {
      try {
        await deliver(email, token);
      } catch {
        console.error('Password reset delivery failed.');
        await db.user.updateMany({
          where: { resetDigest },
          data: { resetDigest: null, resetExpires: null },
        });
      }
    }
  });
  router.post('/reset', async (req, res) => {
    const input = resetInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ message: input.error.issues[0]?.message });
      return;
    }
    const resetDigest = digest(input.data.token);
    const user = await db.user.findFirst({
      where: { resetDigest, resetExpires: { gt: new Date() }, demoKey: null },
      select: { id: true },
    });
    const invalid = () =>
      res
        .status(400)
        .json({ message: 'This link is invalid or expired. Request a new one.' });
    if (!user) {
      invalid();
      return;
    }
    const passwordHash = await bcrypt.hash(input.data.password, 12);
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: {
          id: user.id,
          resetDigest,
          resetExpires: { gt: new Date() },
          demoKey: null,
        },
        data: { passwordHash, resetDigest: null, resetExpires: null },
      });
      if (!result.count) return false;
      await tx.session.deleteMany({ where: { userId: user.id } });
      return true;
    });
    if (!updated) {
      invalid();
      return;
    }
    res.json(null);
  });
  return router;
}
