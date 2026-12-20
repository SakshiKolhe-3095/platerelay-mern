import { formatDateTime } from '../utils/format';

const LABELS = {
  listing_created: 'Listing created',
  listing_updated: 'Listing edited',
  listing_claimed: 'Claimed by a receiver',
  claim_released: 'Claim released',
  verification_failed: 'Wrong pickup code entered',
  listing_completed: 'Handover verified, donation completed',
  listing_cancelled: 'Listing cancelled',
  listing_expired: 'Listing expired',
};

export default function Timeline({ events }) {
  if (!events.length) return <p className="text-sm text-slate-500">No activity yet.</p>;
  return (
    <ol className="space-y-4 border-l border-slate-200 pl-5">
      {events.map((e) => (
        <li key={e._id} className="relative">
          <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-white" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">
            {LABELS[e.type] || e.type}
            {e.attemptNumber ? ` (attempt ${e.attemptNumber})` : ''}
          </p>
          <p className="text-xs text-slate-500">
            {formatDateTime(e.at)}
            {e.actor ? ` · ${e.actor.orgName || e.actor.name}` : ' · System'}
          </p>
        </li>
      ))}
    </ol>
  );
}