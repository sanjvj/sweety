import type { Prisma } from '@sweety/database';
import type { Notice } from '@sweety/shared';
type Pair = {
  patientId: string;
  doctorId: string;
  version: string;
  expiresAt: Date | null;
};
export async function notifyCare(
  tx: Prisma.TransactionClient,
  grant: Pair,
  kind: Notice['kind'],
) {
  const { patientId, doctorId, version, expiresAt } = grant;
  const pair = { patientId, doctorId };
  const now = new Date();
  // A revoked or superseded grant cannot expire again later.
  await tx.notification.deleteMany({
    where: { ...pair, kind: 'expired', visibleAt: { gt: now } },
  });
  const event = { ...pair, version };
  await tx.notification.createMany({
    skipDuplicates: true,
    data: [
      {
        ...event,
        kind,
        recipientId: kind === 'pending' || kind === 'cancelled' ? patientId : doctorId,
        visibleAt: now,
      },
      ...(kind === 'approved' && expiresAt
        ? [patientId, doctorId].map((recipientId) => ({
            ...event,
            recipientId,
            kind: 'expired',
            visibleAt: expiresAt,
          }))
        : []),
    ],
  });
}
