import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

// Only run on the disposable database created by Compose.
describe.skipIf(process.env.SWEETY_DB_TEST !== '1')('PostgreSQL invariants', () => {
  const db = new PrismaClient();
  afterAll(async () => {
    await db.$disconnect();
  });
  async function profile(role: 'patient' | 'doctor') {
    const id = randomUUID();
    await db.user.create({
      data: {
        id,
        name: 'Constraint test',
        email: id + '@example.invalid',
        passwordHash: 'unusable',
        timezone: 'Asia/Kolkata',
        ...(role === 'patient'
          ? { patient: { create: { code: id } } }
          : { doctor: { create: {} } }),
      },
    });
    return id;
  }
  it('serializes duplicate inserts and scopes slots to patients', async () => {
    const patientId = await profile('patient');
    const data = {
      patientId,
      date: new Date('2026-10-15'),
      slot: 'lunch' as const,
      value: 40,
    };
    const results = await Promise.allSettled([
      db.reading.create({ data }),
      db.reading.create({ data }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      code: 'P2002',
    });
    await db.reading.create({
      data: { ...data, patientId: await profile('patient'), value: 600 },
    });
    const other = await db.reading.create({ data: { ...data, slot: 'dinner' } });
    await expect(
      db.reading.update({ where: { id: other.id }, data: { slot: 'lunch' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(await db.reading.count({ where: { patientId } })).toBe(2);
    for (const value of [39, 601])
      await expect(
        db.reading.create({ data: { ...data, slot: 'fasting', value } }),
      ).rejects.toThrow(/glucose_range/);
  });
  it('limits primary status to one approved ongoing doctor', async () => {
    const patientId = await profile('patient');
    const data = {
      patientId,
      doctorId: await profile('doctor'),
      temporary: false,
      primary: true,
    };
    await expect(db.accessGrant.create({ data })).rejects.toThrow(/valid_access/);
    const approved = { ...data, status: 'approved' as const, approvedAt: new Date() };
    await db.accessGrant.create({ data: approved });
    const doctorId = await profile('doctor');
    await expect(
      db.accessGrant.create({ data: { ...approved, doctorId } }),
    ).rejects.toMatchObject({ code: 'P2002' });
    const temporary = { ...approved, doctorId, temporary: true, primary: false };
    await expect(db.accessGrant.create({ data: temporary })).rejects.toThrow(
      /valid_access/,
    );
    await db.accessGrant.create({
      data: {
        ...temporary,
        expiresAt: new Date(approved.approvedAt.getTime() + 86400000),
      },
    });
  });
});
