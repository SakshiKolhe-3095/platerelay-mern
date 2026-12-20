import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, Package, Plus } from 'lucide-react';
import { fetchMine } from '../api/listings';
import { fetchMyStats } from '../api/stats';
import { useAuth } from '../hooks/useAuth';
import { useNow } from '../hooks/useNow';
import { useResource } from '../hooks/useResource';
import { StatusBadge, UrgentBadge } from '../components/listingUi';
import { Button, Card, EmptyState, PageSpinner } from '../components/ui';
import { DIETARY_TYPES, FOOD_CATEGORIES, labelOf } from '../utils/constants';
import { cx } from '../utils/cx';
import { formatDateTime, formatQuantity, timeLeft } from '../utils/format';

const LIMIT = 8;
const TABS = [
  { value: '', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'claimed', label: 'Claimed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function StatCard({ label, value, sub }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

function Row({ l, now }) {
  return (
    <Link
      to={`/listings/${l._id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{l.title}</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {formatQuantity(l.quantity)} · {labelOf(FOOD_CATEGORIES, l.category)} · {labelOf(DIETARY_TYPES, l.dietary)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <UrgentBadge listing={l} now={now} />
          <StatusBadge listing={l} now={now} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {l.status === 'available' || l.status === 'claimed'
            ? `${timeLeft(l.expiresAt, now)} (${formatDateTime(l.expiresAt)})`
            : formatDateTime(l.completedAt || l.cancelledAt || l.expiresAt)}
        </span>
        {l.status === 'claimed' && l.claimedBy && <span>Claimed by {l.claimedBy.orgName}</span>}
      </div>
    </Link>
  );
}

export default function DonorDashboard() {
  const { user } = useAuth();
  const now = useNow();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const stats = useResource(fetchMyStats, []);
  const list = useResource(() => fetchMine({ status: status || undefined, page, limit: LIMIT }), [status, page]);

  const changeTab = (value) => {
    setStatus(value);
    setPage(1);
  };

  const s = stats.data;
  const donated = s
    ? Object.entries(s.quantityByUnit).filter(([, n]) => n > 0).map(([u, n]) => `${n} ${u}`).join(' · ') || 'Nothing completed yet'
    : '';
  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.total / LIMIT)) : 1;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your listings</h1>
          <p className="text-sm text-slate-500">{user.orgName}</p>
        </div>
        <Link
          to="/donor/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> New listing
        </Link>
      </div>

      <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total listings" value={s ? s.total : '—'} />
        <StatCard label="Available now" value={s ? s.statusCounts.available : '—'} />
        <StatCard label="Awaiting pickup" value={s ? s.statusCounts.claimed : '—'} />
        <StatCard label="Completed" value={s ? s.statusCounts.completed : '—'} sub={donated} />
      </section>

      <section aria-label="Listings">
        <div className="mb-4 flex flex-wrap gap-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={status === t.value}
              onClick={() => changeTab(t.value)}
              className={cx(
                'rounded-full px-4 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                status === t.value ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {list.loading && <PageSpinner label="Loading listings" />}
        {list.error && <EmptyState icon={Package} title="Could not load listings" text={list.error.message} action={<Button onClick={list.reload}>Try again</Button>} />}
        {list.data && list.data.items.length === 0 && (
          <EmptyState
            icon={Package}
            title="No listings here yet"
            text="Publish surplus food and nearby receivers can claim it before it spoils."
            action={
              <Link to="/donor/new" className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700">
                Publish your first listing
              </Link>
            }
          />
        )}
        {list.data && list.data.items.length > 0 && (
          <>
            <div className="space-y-3">
              {list.data.items.map((l) => <Row key={l._id} l={l} now={now} />)}
            </div>
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-4">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
                </Button>
                <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
                <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}