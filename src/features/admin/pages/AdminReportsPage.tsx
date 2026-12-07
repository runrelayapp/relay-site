import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFirebaseContext } from '@/shared/firebase';
import { t, type MessageKey } from '@/shared/lib/i18n';
import consoleStyles from '@/shared/styles/console.module.css';
import { SkeletonStack } from '@/shared/ui/skeleton';
import { listRecentAdminReportsPage, searchAdminReports } from '../api/adminReportsRepository';
import { ADMIN_PAGE_SIZE } from '../api/adminRacesRepository';
import { useAdminFirestoreTable } from '../hooks/useAdminFirestoreTable';
import type { AdminReport, AdminReportPerson } from '../model/types';
import { AdminConsoleModal } from '../ui/AdminConsoleModal';
import { AdminShell } from '../ui/AdminShell';
import styles from '../styles/admin.module.css';

const DETAILS_PREVIEW_CHARS = 72;

const REASON_KEYS: Record<string, MessageKey> = {
  spam: 'admin.reports.reason.spam',
  harassment: 'admin.reports.reason.harassment',
  inappropriate: 'admin.reports.reason.inappropriate',
  other: 'admin.reports.reason.other'
};

function formatReportDate(ms: number | null): string {
  if (ms == null) {
    return t('admin.reports.noDate');
  }
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function reasonLabel(reason: string): string {
  const key = REASON_KEYS[reason];
  if (key) {
    return t(key);
  }
  return reason || t('admin.reports.reason.unknown');
}

function previewDetails(details: string): string {
  if (!details) {
    return t('admin.reports.field.noDetails');
  }
  if (details.length <= DETAILS_PREVIEW_CHARS) {
    return details;
  }
  return `${details.slice(0, DETAILS_PREVIEW_CHARS).trimEnd()}…`;
}

function personLabel(person: AdminReportPerson): string {
  return person.fullName || person.username || person.uid || '—';
}

function personSecondary(person: AdminReportPerson): string {
  if (person.email) {
    return person.email;
  }
  if (person.fullName && person.username) {
    return person.username;
  }
  return person.uid;
}

function resolveTableError(code: string, loadErrorKey: MessageKey): string {
  if (code === 'search_failed') {
    return t('admin.search.error');
  }
  if (code === 'load_failed') {
    return t(loadErrorKey);
  }
  return '';
}

export function AdminReportsPage(): React.JSX.Element {
  const navigate = useNavigate();
  const [selectedReport, setSelectedReport] = useState<AdminReport | null>(null);
  const [unavailableError, setUnavailableError] = useState('');

  const loadPage = useCallback(
    (cursor: Parameters<typeof listRecentAdminReportsPage>[2]) => {
      const firebaseCtx = getFirebaseContext();
      if (!firebaseCtx) {
        setUnavailableError(t('admin.unavailable'));
        return Promise.reject(new Error('unavailable'));
      }
      setUnavailableError('');
      return listRecentAdminReportsPage(firebaseCtx, ADMIN_PAGE_SIZE, cursor);
    },
    []
  );

  const searchAll = useCallback((query: string) => {
    const firebaseCtx = getFirebaseContext();
    if (!firebaseCtx) {
      setUnavailableError(t('admin.unavailable'));
      return Promise.reject(new Error('unavailable'));
    }
    setUnavailableError('');
    return searchAdminReports(firebaseCtx, query);
  }, []);

  const {
    rows: visibleReports,
    searchQuery,
    setSearchQuery,
    isLoading,
    isLoadingMore,
    isSearching,
    listError,
    hasMore,
    loadMore,
    isSearchActive
  } = useAdminFirestoreTable({
    pageSize: ADMIN_PAGE_SIZE,
    loadPage,
    searchAll
  });

  const tableError = resolveTableError(listError, 'admin.reports.listError');
  const showTableLoading = isLoading || isSearching;

  const openUser = (uid: string): void => {
    if (!uid) {
      return;
    }
    setSelectedReport(null);
    void navigate(`/admin/users?q=${encodeURIComponent(uid)}`);
  };

  return (
    <AdminShell title={t('admin.reports.title')} lede={t('admin.reports.lede')}>
      <div className={consoleStyles.panel}>
        <div className={consoleStyles.panelHead}>
          <h3>
            {t('admin.reports.listTitle')}{' '}
            <span className={consoleStyles.panelCount}>{visibleReports.length}</span>
          </h3>
          <div className={consoleStyles.tableTools}>
            <input
              className={consoleStyles.tableSearch}
              placeholder={t('admin.reports.liveSearchPlaceholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label={t('admin.reports.liveSearchPlaceholder')}
            />
          </div>
        </div>
        {unavailableError ? (
          <p className={`${styles.error} ${consoleStyles.panelEmpty}`}>{unavailableError}</p>
        ) : null}
        {tableError ? (
          <p className={`${styles.error} ${consoleStyles.panelEmpty}`}>{tableError}</p>
        ) : null}
        {showTableLoading ? (
          <div className={consoleStyles.panelBody}>
            <SkeletonStack count={5} label={t('admin.loading')} />
          </div>
        ) : null}
        {!showTableLoading && visibleReports.length === 0 ? (
          <p className={`${styles.muted} ${consoleStyles.panelEmpty}`}>
            {isSearchActive ? t('admin.reports.emptySearch') : t('admin.reports.emptyList')}
          </p>
        ) : null}
        {!showTableLoading && visibleReports.length > 0 ? (
          <div className={consoleStyles.tableWrap}>
            <table className={consoleStyles.dataTable}>
              <thead>
                <tr>
                  <th>{t('admin.reports.table.reported')}</th>
                  <th>{t('admin.reports.table.reporter')}</th>
                  <th>{t('admin.reports.table.reason')}</th>
                  <th>{t('admin.reports.table.details')}</th>
                  <th>{t('admin.reports.table.date')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleReports.map((report) => (
                  <tr
                    key={report.id}
                    className={consoleStyles.clickableRow}
                    onClick={() => setSelectedReport(report)}
                  >
                    <td>
                      <div className={consoleStyles.person}>
                        <div>
                          <strong>{personLabel(report.target)}</strong>
                          <div className={consoleStyles.rowMuted}>
                            {personSecondary(report.target)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={consoleStyles.person}>
                        <div>
                          <strong>{personLabel(report.reporter)}</strong>
                          <div className={consoleStyles.rowMuted}>
                            {personSecondary(report.reporter)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{reasonLabel(report.reason)}</td>
                    <td>
                      <span className={consoleStyles.rowMuted}>
                        {previewDetails(report.details)}
                      </span>
                    </td>
                    <td>{formatReportDate(report.createdAtMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {!showTableLoading && hasMore ? (
          <div className={consoleStyles.panelFooter}>
            <button
              className={consoleStyles.secondary}
              disabled={isLoadingMore}
              type="button"
              onClick={() => void loadMore()}
            >
              {isLoadingMore ? t('admin.loadingMore') : t('admin.loadMore')}
            </button>
          </div>
        ) : null}
      </div>

      <AdminConsoleModal
        hideFooter
        isOpen={selectedReport != null}
        title={t('admin.reports.modalTitle')}
        onClose={() => setSelectedReport(null)}
      >
        {selectedReport ? (
          <>
            <div className={consoleStyles.modalHero}>
              <div>
                <div className={consoleStyles.modalHeroTitle}>
                  {reasonLabel(selectedReport.reason)}
                </div>
                <div className={consoleStyles.rowMuted}>
                  {formatReportDate(selectedReport.createdAtMs)}
                </div>
              </div>
            </div>
            <div className={consoleStyles.detailGrid}>
              <div className={`${consoleStyles.detail} ${styles.reportDetails}`}>
                <small>{t('admin.reports.field.details')}</small>
                <strong>
                  {selectedReport.details || t('admin.reports.field.noDetails')}
                </strong>
              </div>
              <div className={consoleStyles.detail}>
                <small>{t('admin.reports.field.reported')}</small>
                <strong>{personLabel(selectedReport.target)}</strong>
              </div>
              <div className={consoleStyles.detail}>
                <small>{t('admin.reports.field.reportedId')}</small>
                <strong>{selectedReport.target.uid || '—'}</strong>
              </div>
              <div className={consoleStyles.detail}>
                <small>{t('admin.reports.field.reporter')}</small>
                <strong>{personLabel(selectedReport.reporter)}</strong>
              </div>
              <div className={consoleStyles.detail}>
                <small>{t('admin.reports.field.reporterId')}</small>
                <strong>{selectedReport.reporter.uid || '—'}</strong>
              </div>
              <div className={consoleStyles.detail}>
                <small>{t('admin.reports.field.date')}</small>
                <strong>{formatReportDate(selectedReport.createdAtMs)}</strong>
              </div>
            </div>
            <div className={consoleStyles.formActions}>
              {selectedReport.target.uid ? (
                <button
                  className={consoleStyles.secondary}
                  type="button"
                  onClick={() => openUser(selectedReport.target.uid)}
                >
                  {t('admin.reports.viewReported')}
                </button>
              ) : null}
              {selectedReport.reporter.uid ? (
                <button
                  className={consoleStyles.secondary}
                  type="button"
                  onClick={() => openUser(selectedReport.reporter.uid)}
                >
                  {t('admin.reports.viewReporter')}
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </AdminConsoleModal>
    </AdminShell>
  );
}
