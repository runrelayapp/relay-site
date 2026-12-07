import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp
} from 'firebase/firestore';
import type { FirebaseContext } from '@/shared/firebase';
import { ADMIN_CACHE_KEYS, readAdminCache } from '../lib/adminCache';
import { filterAdminReport } from '../lib/adminTableFilter';
import { scanFirestoreCollection } from '../lib/adminScanCollection';
import type { AdminReport, AdminReportPerson } from '../model/types';
import { ADMIN_PAGE_SIZE, toPageResult, type AdminPageResult } from './adminRacesRepository';

const COLLECTION = 'reports';

function toMillis(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as Timestamp).toMillis === 'function'
  ) {
    return (value as Timestamp).toMillis();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function emptyPerson(uid: string): AdminReportPerson {
  return {
    uid,
    username: null,
    fullName: null,
    email: null
  };
}

function mapReport(id: string, data: DocumentData): AdminReport {
  return {
    id,
    reason: typeof data.reason === 'string' ? data.reason.trim() : '',
    details: typeof data.details === 'string' ? data.details.trim() : '',
    createdAtMs: toMillis(data.createdAt),
    reporter: emptyPerson(typeof data.reporterUid === 'string' ? data.reporterUid : ''),
    target: emptyPerson(typeof data.targetUid === 'string' ? data.targetUid : '')
  };
}

async function enrichReports(
  firebaseCtx: FirebaseContext,
  reports: AdminReport[]
): Promise<AdminReport[]> {
  if (reports.length === 0) {
    return [];
  }

  const userIds = [
    ...new Set(
      reports.flatMap((item) => [item.reporter.uid, item.target.uid]).filter(Boolean)
    )
  ];

  const users = await Promise.all(
    userIds.map(async (userId) => {
      try {
        const snap = await getDoc(doc(firebaseCtx.db, 'users', userId));
        if (!snap.exists()) {
          return [userId, null] as const;
        }
        const data = snap.data();
        return [
          userId,
          {
            username: typeof data.username === 'string' ? data.username : '',
            fullName: typeof data.fullName === 'string' ? data.fullName : '',
            email: typeof data.email === 'string' ? data.email : null
          }
        ] as const;
      } catch {
        return [userId, null] as const;
      }
    })
  );

  const usersById = new Map(users);

  const withProfile = (person: AdminReportPerson): AdminReportPerson => {
    const user = usersById.get(person.uid);
    if (!user) {
      return person;
    }
    return {
      uid: person.uid,
      username: user.username || null,
      fullName: user.fullName || null,
      email: user.email
    };
  };

  return reports.map((report) => ({
    ...report,
    reporter: withProfile(report.reporter),
    target: withProfile(report.target)
  }));
}

export async function listRecentAdminReportsPage(
  firebaseCtx: FirebaseContext,
  pageSize = ADMIN_PAGE_SIZE,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null
): Promise<AdminPageResult<AdminReport>> {
  const fetchLimit = pageSize + 1;

  try {
    const reportsQuery = cursor
      ? query(
          collection(firebaseCtx.db, COLLECTION),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(fetchLimit)
        )
      : query(
          collection(firebaseCtx.db, COLLECTION),
          orderBy('createdAt', 'desc'),
          limit(fetchLimit)
        );
    const snap = await getDocs(reportsQuery);
    const page = toPageResult(snap.docs, pageSize, (item) =>
      mapReport(item.id, item.data())
    );
    return {
      ...page,
      items: await enrichReports(firebaseCtx, page.items)
    };
  } catch {
    const reportsQuery = cursor
      ? query(collection(firebaseCtx.db, COLLECTION), startAfter(cursor), limit(fetchLimit))
      : query(collection(firebaseCtx.db, COLLECTION), limit(fetchLimit));
    const snap = await getDocs(reportsQuery);
    const page = toPageResult(snap.docs, pageSize, (item) =>
      mapReport(item.id, item.data())
    );
    return {
      ...page,
      items: await enrichReports(firebaseCtx, page.items)
    };
  }
}

async function searchAdminReportsUncached(
  firebaseCtx: FirebaseContext,
  rawQuery: string
): Promise<AdminReport[]> {
  const q = rawQuery.trim();
  if (!q) {
    return [];
  }

  const docs = await scanFirestoreCollection(firebaseCtx, COLLECTION);
  const mapped = docs.map((item) => mapReport(item.id, item.data));
  const enriched = await enrichReports(firebaseCtx, mapped);
  const matches = enriched.filter((item) => filterAdminReport(item, q));

  return matches.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
}

export async function searchAdminReports(
  firebaseCtx: FirebaseContext,
  rawQuery: string
): Promise<AdminReport[]> {
  const q = rawQuery.trim();
  if (!q) {
    return [];
  }

  return readAdminCache(ADMIN_CACHE_KEYS.reportsSearch(q), () =>
    searchAdminReportsUncached(firebaseCtx, q)
  );
}
