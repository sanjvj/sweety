import { throttle } from './security.js';
import { recovery, delivery } from './recovery.js';
import { changeSamples, demosAvailable, hostedDemos, restoreDemos } from './demo.js';
import { demoAction, demoLogin, demoResult, demoRoster } from '@sweety/shared';
import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import bcrypt from 'bcrypt';
import { PrismaClient, Prisma } from '@sweety/database';
import { registerInput, loginInput, viewer } from '@sweety/shared';

const profile = {
  demoKey: true,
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
export function auth(db: PrismaClient, deliver = delivery()): express.Router {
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
  router.use('/login', throttle(20));
  router.use('/register', throttle(10));
  router.use(recovery(db, deliver));
  async function signIn(id: string, res: express.Response, expectedHash?: string) {
    const token = randomBytes(32).toString('hex');
    const row = await db.$transaction(async (tx) => {
      if (expectedHash) {
        const locked = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM "User" WHERE id=${id}::uuid AND "passwordHash"=${expectedHash} FOR UPDATE`;
        if (!locked.length) return null;
      }
      return tx.session.create({
        data: {
          digest: hash(token),
          userId: id,
          expiresAt: new Date(Date.now() + lifetime),
        },
        select: { user: { select: profile } },
      });
    });
    if (!row) {
      res.status(401).json({ message: 'Password changed. Sign in again.' });
      return;
    }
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
    // Match the bcrypt cost on unknown accounts without using a shared password.
    if (!user || user.demoKey) await bcrypt.hash(input.data.password, 12);
    if (
      !user ||
      user.demoKey ||
      !(await bcrypt.compare(input.data.password, user.passwordHash))
    ) {
      res.status(401).json({ message: 'Incorrect email or password.' });
      return;
    }
    await signIn(user.id, res, user.passwordHash);
  });
  router.get('/me', async (req, res) => {
    const row = await db.session.findFirst({
      where: sessionFilter(req),
      select: { user: { select: profile } },
    });
    res.json(viewer.nullable().parse(row?.user ?? null));
  });
  router.post('/logout', async (req, res) => {
    await db.session.deleteMany({ where: { digest: digest(req) } });
    res.clearCookie('sweety', cookieOptions).json(null);
  });
  router.get('/demo', (_req, res) => {
    res.json(demosAvailable());
  });
  if (demosAvailable()) {
    if (hostedDemos()) router.use('/demo', throttle(60));
    router.post('/demo', async (req, res) => {
      const input = demoLogin.safeParse(req.body);
      if (!input.success) {
        res.status(400).json({ message: 'Choose a demo role.' });
        return;
      }
      if (hostedDemos()) await restoreDemos(db);
      const user = await db.user.findUnique({
        where: { demoKey: input.data.role },
        select: { id: true },
      });
      if (!user) {
        res
          .status(503)
          .json({ message: 'The demo is unavailable. Please try again later.' });
        return;
      }
      await signIn(user.id, res);
    });
    router.post('/demo/readings', async (req, res) => {
      const input = demoAction.safeParse(req.body);
      if (!input.success) {
        res.status(400).json({ message: 'Choose Load or Clear.' });
        return;
      }
      const session = await db.session.findFirst({
        where: {
          digest: digest(req),
          expiresAt: { gt: new Date() },
          user: { demoKey: 'patient' },
        },
        select: { userId: true },
      });
      if (!session) {
        res.status(403).json({ message: 'Open the patient demo first.' });
        return;
      }
      res.json(
        demoResult.parse(
          await db.$transaction((tx) =>
            changeSamples(tx, session.userId, input.data.action),
          ),
        ),
      );
    });
    router.get('/demo/patients', async (req, res) => {
      const now = new Date();
      const session = await db.session.findFirst({
        where: {
          digest: digest(req),
          expiresAt: { gt: now },
          user: { demoKey: 'doctor' },
        },
        select: { userId: true },
      });
      if (!session) {
        res.status(403).json({ message: 'Open the doctor demo first.' });
        return;
      }
      const grants = await db.accessGrant.findMany({
        where: {
          doctorId: session.userId,
          status: 'approved',
          patient: { user: { demoKey: { not: null } } },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { primary: 'desc' },
        select: {
          primary: true,
          temporary: true,
          patient: {
            select: {
              user: { select: { name: true } },
              _count: { select: { readings: true } },
            },
          },
        },
      });
      res.json(
        demoRoster.parse(
          grants.map(({ primary, temporary, patient }) => ({
            primary,
            temporary,
            name: patient.user.name,
            count: patient._count.readings,
          })),
        ),
      );
    });
  }
  return router;
}

export function digest(req: express.Request) {
  return hash(
    req.headers.cookie?.match(/(?:^|;\s*)sweety=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '',
  );
}

export function sessionFilter(req: express.Request): Prisma.SessionWhereInput {
  return {
    digest: digest(req),
    expiresAt: { gt: new Date() },
    ...(!demosAvailable() ? { user: { demoKey: null } } : {}),
  };
}
