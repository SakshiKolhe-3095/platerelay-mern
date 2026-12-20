import { useState } from 'react';
import { Package, Search } from 'lucide-react';
import { browseListings, fetchMine } from '../api/listings';
import { fetchMyStats } from '../api/stats';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { useNow } from '../hooks/useNow';
import { useResource } from '../hooks/useResource';
import ListingCard from '../components/ListingCard';
import Pager from '../components/Pager';
import { Button, Card, EmptyState, PageSpinner, Select } from '../components/ui';
import { DIETARY_TYPES, FOOD_CATEGORIES } from '../utils/constants';
import { cx } from '../utils/cx';

const BROWSE_LIMIT = 9;
const CLAIMS_LIMIT = 9;
const CLAIM_TABS = [
  { value: '', label: 'All' },
  { value: 'claimed', label: 'Awaiting pickup' },
  { value: 'completed', label: 'Completed' },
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

function TabButton({ active, onClick, children }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'rounded-full px-4 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
        active ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50'
      )}
    >
      {children}
    </button>
  );
}

function Grid({ children }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

function Browse({ now }) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [dietary, setDietary] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [sort, setSort] = useState('expiring');
  const [page, setPage] = useState(1);
  const dq = useDebounce(q.trim());

  const { data, error, loading, reload } = useResource(
    () =>
      browseListings({
        q: dq || undefined,
        category: category || undefined,
        dietary: dietary || undefined,
        urgent: urgent ? 'true' : undefined,
        sort,
        page,
        limit: BROWSE_LIMIT,
      }),
    [dq, category, dietary, urgent, sort, page]
  );

  const filtered = Boolean(dq || category || dietary || urgent);
  // Any filter change returns to page 1.
  const change = (setter) => (e) => {
    setter(e.target.type === 'checkbox' ? e.target.checked : e.target.value);
    setPage(1);
  };
  const clear = () => {
    setQ('');
    setCategory('');
    setDietary('');
    setUrgent(false);
    setPage(1);
  };

  return (
    <div>
      <Card className="mb-6 p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="search" className="mb-1.5 block text-sm font-medium text-slate-700">Search food</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                id="search"
                type="search"
                value={q}
                onChange={change(setQ)}
                placeholder="e.g. biryani"
                maxLength={80}
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>
          <Select className="md:col-span-2" label="Category" name="category" value={category} onChange={change(setCategory)}>
            <option value="">All</option>
            {FOOD_CATEGORIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Select className="md:col-span-2" label="Dietary" name="dietary" value={dietary} onChange={change(setDietary)}>
            <option value="">All</option>
            {DIETARY_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Select className="md:col-span-2" label="Sort by" name="sort" value={sort} onChange={change(setSort)}>
            <option value="expiring">Expiring soonest</option>
            <option value="newest">Newest</option>
          </Select>
          <div className="flex items-end md:col-span-2">
            <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={urgent} onChange={change(setUrgent)} className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600" />
              Urgent only
            </label>
          </div>
        </div>
      </Card>

      {loading && <PageSpinner label="Finding food" />}
      {error && (
        <EmptyState icon={Package} title="Could not load listings" text={error.message} action={<Button onClick={reload}>Try again</Button>} />
      )}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={Package}
          title={filtered ? 'Nothing matches these filters' : 'No food available right now'}
          text={filtered ? 'Try removing a filter or searching for something else.' : 'New listings appear here as donors publish them. Check back soon.'}
          action={filtered ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : undefined}
        />
      )}
      {data && data.items.length > 0 && (
        <>
          <p className="mb-3 text-sm text-slate-500" aria-live="polite">{data.total} listing(s) available</p>
          <Grid>{data.items.map((l) => <ListingCard key={l._id} listing={l} now={now} />)}</Grid>
          <Pager page={page} total={data.total} limit={BROWSE_LIMIT} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function MyClaims({ now, onBrowse }) {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useResource(
    () => fetchMine({ status: status || undefined, page, limit: CLAIMS_LIMIT }),
    [status, page]
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Claim status">
        {CLAIM_TABS.map((t) => (
          <TabButton key={t.value} active={status === t.value} onClick={() => { setStatus(t.value); setPage(1); }}>
            {t.label}
          </TabButton>
        ))}
      </div>
      {loading && <PageSpinner label="Loading your claims" />}
      {error && <EmptyState icon={Package} title="Could not load claims" text={error.message} action={<Button onClick={reload}>Try again</Button>} />}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={Package}
          title="No claims here yet"
          text="Claim available food and it will show up here with your pickup code."
          action={<Button onClick={onBrowse}>Browse available food</Button>}
        />
      )}
      {data && data.items.length > 0 && (
        <>
          <Grid>{data.items.map((l) => <ListingCard key={l._id} listing={l} now={now} showStatus />)}</Grid>
          <Pager page={page} total={data.total} limit={CLAIMS_LIMIT} onChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function ReceiverDashboard() {
  const { user } = useAuth();
  const now = useNow();
  const [tab, setTab] = useState('browse');
  const stats = useResource(fetchMyStats, []);
  const s = stats.data;
  const received = s
    ? Object.entries(s.quantityByUnit).filter(([, n]) => n > 0).map(([u, n]) => `${n} ${u}`).join(' · ') || 'Nothing collected yet'
    : '';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Find food</h1>
        <p className="text-sm text-slate-500">{user.orgName}</p>
      </div>

      <section aria-label="Your impact" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total claims" value={s ? s.total : '—'} />
        <StatCard label="Awaiting pickup" value={s ? s.statusCounts.claimed : '—'} />
        <StatCard label="Pickups completed" value={s ? s.statusCounts.completed : '—'} />
        <StatCard label="Food received" value={s ? (s.statusCounts.completed ? received.split(' · ')[0] : '0') : '—'} sub={s && s.statusCounts.completed ? received : undefined} />
      </section>

      <section aria-label="Listings">
        <div className="mb-5 flex gap-2" role="tablist">
          <TabButton active={tab === 'browse'} onClick={() => setTab('browse')}>Browse food</TabButton>
          <TabButton active={tab === 'claims'} onClick={() => setTab('claims')}>My claims</TabButton>
        </div>
        {tab === 'browse' ? <Browse now={now} /> : <MyClaims now={now} onBrowse={() => setTab('browse')} />}
      </section>
    </div>
  );
}