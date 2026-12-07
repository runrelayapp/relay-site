import { collection, doc, getDoc, getDocs, type Firestore } from 'firebase/firestore';

function isExpoPushToken(token: string): boolean {
  return (
    token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[')
  );
}

function readExpoPushToken(value: unknown): string | null {
  return typeof value === 'string' && isExpoPushToken(value) ? value : null;
}

function readUpdatedAtMillis(value: unknown): number {
  if (!value || typeof value !== 'object' || !('toMillis' in value)) {
    return 0;
  }

  const toMillis = value.toMillis;

  if (typeof toMillis !== 'function') {
    return 0;
  }

  const millis = toMillis.call(value);
  return typeof millis === 'number' && Number.isFinite(millis) ? millis : 0;
}

export async function resolveNotifyTokens(
  db: Firestore,
  raceUserId: unknown
): Promise<string[]> {
  if (typeof raceUserId !== 'string' || raceUserId.length === 0) {
    return [];
  }

  const userSnap = await getDoc(doc(db, 'users', raceUserId));

  if (!userSnap.exists()) {
    return [];
  }

  const user = userSnap.data() as Record<string, unknown>;
  const notificationSettings = user.notificationSettings;
  const supporterRelays =
    notificationSettings &&
    typeof notificationSettings === 'object' &&
    'supporterRelays' in notificationSettings
      ? (notificationSettings as { supporterRelays?: unknown }).supporterRelays
      : undefined;

  if (supporterRelays === false) {
    return [];
  }

  const currentToken = readExpoPushToken(user.expoPushToken);

  if (currentToken) {
    return [currentToken];
  }

  try {
    const tokensSnap = await getDocs(
      collection(db, 'users', raceUserId, 'pushTokens')
    );
    let newest: { token: string; updatedAt: number } | null = null;

    for (const tokenDoc of tokensSnap.docs) {
      const data = tokenDoc.data() as { token?: unknown; updatedAt?: unknown };
      const token = readExpoPushToken(data.token);

      if (!token) {
        continue;
      }

      const updatedAt = readUpdatedAtMillis(data.updatedAt);

      if (!newest || updatedAt >= newest.updatedAt) {
        newest = { token, updatedAt };
      }
    }

    return newest ? [newest.token] : [];
  } catch {
    return [];
  }
}
