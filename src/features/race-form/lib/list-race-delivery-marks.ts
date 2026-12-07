import { doc, getDoc } from 'firebase/firestore';
import type { FirebaseContext } from '@/shared/firebase';
import type { DeliverMode } from '../model/types';

export interface RaceDeliveryMark {
  id: string;
  /** Miles when deliverMode is mile. */
  mileTrigger?: number;
  /** Seconds when deliverMode is time. */
  timeTrigger?: number;
}

function readTriggers(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (item): item is number => typeof item === 'number' && Number.isFinite(item)
  );
}

/**
 * Loads taken delivery points from `raceDeliveryMarks/{raceId}`, a public
 * mirror of the race's event triggers (event content stays private).
 */
export async function listRaceDeliveryMarks(
  firebaseCtx: FirebaseContext | null,
  raceId: string,
  deliverMode: DeliverMode
): Promise<RaceDeliveryMark[]> {
  const trimmedRaceId = raceId.trim();

  if (!firebaseCtx || !trimmedRaceId) {
    return [];
  }

  const snapshot = await getDoc(
    doc(firebaseCtx.db, 'raceDeliveryMarks', trimmedRaceId)
  );

  if (!snapshot.exists()) {
    return [];
  }

  const data = snapshot.data() as Record<string, unknown>;

  if (deliverMode === 'time') {
    return readTriggers(data.timeTriggers).map((timeTrigger, index) => ({
      id: `time-${index}`,
      timeTrigger
    }));
  }

  return readTriggers(data.mileTriggers).map((mileTrigger, index) => ({
    id: `mile-${index}`,
    mileTrigger
  }));
}
