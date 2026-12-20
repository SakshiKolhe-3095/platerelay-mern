import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { StatusBadge, UrgentBadge } from './listingUi';
import { Badge } from './ui';
import { DIETARY_TYPES, FOOD_CATEGORIES, labelOf } from '../utils/constants';
import { formatQuantity, isUrgent, timeLeft } from '../utils/format';
import { cx } from '../utils/cx';

export default function ListingCard({ listing: l, now, showStatus = false }) {
  const urgent = isUrgent(l, now);
  return (
    <Link
      to={`/listings/${l._id}`}
      className={cx(
        'flex h-full flex-col rounded-xl border bg-white p-5 shadow-sm transition hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
        urgent ? 'border-red-200 hover:border-red-300' : 'border-slate-200 hover:border-emerald-300'
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <UrgentBadge listing={l} now={now} />
        {showStatus && <StatusBadge listing={l} now={now} />}
        <Badge tone="slate">{labelOf(FOOD_CATEGORIES, l.category)}</Badge>
        <Badge tone="green">{labelOf(DIETARY_TYPES, l.dietary)}</Badge>
      </div>

      <h3 className="font-semibold text-slate-900">{l.title}</h3>
      <p className="mt-1 text-sm text-slate-500">{l.donor?.orgName}</p>
      <p className="mt-3 text-lg font-bold text-emerald-700">{formatQuantity(l.quantity)}</p>

      <div className="mt-auto space-y-1 pt-4 text-sm text-slate-500">
        <p className={cx('inline-flex items-center gap-1.5', urgent && 'font-medium text-red-600')}>
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {timeLeft(l.expiresAt, now)}
        </p>
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{l.pickupAddress}</span>
        </p>
      </div>
    </Link>
  );
}