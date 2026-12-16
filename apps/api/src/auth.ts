import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import bcrypt from 'bcrypt';
import { PrismaClient, Prisma } from '@sweety/database';
import { registerInput, loginInput, viewer } from '@sweety/shared';

const profile = {
  name: true,
  patient: { select: { code: true } },
  doctor: { select: { id: true } },
} as const;
const lifetime = 7 * 86400000;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};
export function auth(db: PrismaClient): express.Router {
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use((req, res, next) => {
    if (req.method === 'POST' && !req.is('application/json')) {
      res.sendStatus(415);
      return;
    }
    next();
  });
  async function signIn(id: string, res: express.Response) {
    const token = randomBytes(32).toString('hex');
    const row = await db.session.create({
      data: {
        digest: hash(token),
        userId: id,
        expiresAt: new Date(Date.now() + lifetime),
      },
      select: { user: { select: profile } },
    });
    res
      .cookie('sweety', token, { ...cookieOptions, maxAge: lifetime })
      .json(viewer.parse(row.user));
  }
  router.post('/register', async (req, res) => {
    const input = registerInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ message: input.error.issues[0]?.message });
      return;
    }
    const { name, email, password, timezone } = input.data;
    const code = randomBytes(6).toString('hex').toUpperCase();
    try {
      const user = await db.user.create({
        data: {
          name,
          email,
          timezone,
          passwordHash: await bcrypt.hash(password, 12),
          patient: { create: { code: 'SW-' + code.slice(0, 6) + '-' + code.slice(6) } },
        },
        select: { id: true },
      });
      await signIn(user.id, res);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        res.status(409).json({ message: 'Account already exists. Try signing in.' });
        return;
      }
      throw error;
    }
  });
  router.post('/login', async (req, res) => {
    const input = loginInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ message: 'Enter a valid email and password.' });
      return;
    }
    const user = await db.user.findUnique({ where: { email: input.data.email } });
    if (!user || !(await bcrypt.compare(input.data.password, user.passwordHash))) {
      res.status(401).json({ message: 'Incorrect email or password.' });
      return;
    }
    await signIn(user.id, res);
  });
  function digest(req: express.Request) {
    return hash(
      req.headers.cookie?.match(/(?:^|;\s*)sweety=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '',
    );
  }
  router.get('/me', async (req, res) => {
    const row = await db.session.findFirst({
      where: { digest: digest(req), expiresAt: { gt: new Date() } },
      select: { user: { select: profile } },
    });
    res.json(viewer.nullable().parse(row?.user ?? null));
  });
  router.post('/logout', async (req, res) => {
    await db.session.deleteMany({ where: { digest: digest(req) } });
    res.clearCookie('sweety', cookieOptions).json(null);
  });
  return router;
}
