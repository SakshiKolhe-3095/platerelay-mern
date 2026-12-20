import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Clock, MapPin, Package, Phone } from 'lucide-react';
import {
  cancelListing,
  claimListing,
  fetchEvents,
  fetchListing,
  fetchPickupCode,
  releaseListing,
  verifyPickup,
} from '../api/listings';
import { parseError } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useNow } from '../hooks/useNow';
import { useResource } from '../hooks/useResource';
import Modal from '../components/Modal';
import Timeline from '../components/Timeline';
import { StatusBadge, UrgentBadge } from '../components/listingUi';
import { Button, Card, EmptyState, Input, PageSpinner } from '../components/ui';
import { DIETARY_TYPES, FOOD_CATEGORIES, labelOf } from '../utils/constants';
import { effectiveStatus, formatDateTime, formatQuantity, remainingMs, timeLeft } from '../utils/format';

const MAX_ATTEMPTS = 5; // mirrors the server limit

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function VerifyForm({ listingId, attempts, onDone }) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = attempts >= MAX_ATTEMPTS;

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(code)) return setMessage('Enter the 6-digit code');
    setBusy(true);
    setMessage('');
    try {
      await verifyPickup(listingId, code);
      toast.success('Pickup verified. Donation completed.');
    } catch (err) {
      setMessage(parseError(err).message);
      setCode('');
    } finally {
      setBusy(false);
      onDone();
    }
    return undefined;
  };

  if (locked) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        Verification is locked after {MAX_ATTEMPTS} wrong attempts. The receiver must release the claim and claim again.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Input
        label="Pickup code from the receiver"
        name="code"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        error={message}
        hint={attempts > 0 ? `${MAX_ATTEMPTS - attempts} attempt(s) left` : 'Ask the receiver for their 6-digit code.'}
        className="max-w-xs"
      />
      <Button type="submit" loading={busy}>Verify and complete</Button>
    </form>
  );
}

function PickupCodeCard({ id, claimedAt }) {
  const { data, error, loading } = useResource(() => fetchPickupCode(id), [id, claimedAt]);
  if (loading) return <PageSpinner label="Loading your code" />;
  if (error) return <p role="alert" className="text-sm text-red-600">{error.message}</p>;
  return (
    <div className="rounded-xl bg-emerald-50 p-5 text-center ring-1 ring-emerald-600/20">
      <p className="text-sm font-medium text-emerald-800">Your pickup code</p>
      <p className="mt-2 font-mono text-4xl font-bold tracking-[0.35em] text-emerald-700" aria-label={`Code ${data.code.split('').join(' ')}`}>
        {data.code}
      </p>
      <p className="mt-2 text-xs text-emerald-800">Show this to the donor at pickup. Keep it private until then.</p>
    </div>
  );
}

function TimelineSection({ id, refreshKey }) {
  const { data, error, loading } = useResource(() => fetchEvents(id), [id, refreshKey]);
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-base font-semibold text-slate-900">Activity</h2>
      {loading && <PageSpinner label="Loading activity" />}
      {error && <p className="text-sm text-slate-500">Activity is not available.</p>}
      {data && <Timeline events={data} />}
    </Card>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const now = useNow();
  const { data: listing, error, loading, reload } = useResource(() => fetchListing(id), [id]);
  const [confirm, setConfirm] = useState(null); // 'cancel' | 'claim' | 'release'
  const [busy, setBusy] = useState(false);

  const back = user.role === 'donor' ? '/donor' : '/receiver';

  if (loading) return <PageSpinner label="Loading listing" />;
  if (error) {
    return (
      <EmptyState
        icon={Package}
        title={error.code === 'LISTING_NOT_FOUND' ? 'Listing not found' : 'Could not load listing'}
        text={error.message}
        action={<Link to={back} className="text-sm font-medium text-emerald-700 hover:underline">Back to dashboard</Link>}
      />
    );
  }

  const isDonor = listing.donor?._id === user._id;
  const isClaimant = listing.claimedBy?._id === user._id;
  const eff = effectiveStatus(listing, now);
  const expired = remainingMs(listing.expiresAt, now) <= 0;
  const involved = isDonor || isClaimant;

  const run = async (fn, okMessage) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMessage);
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setConfirm(null);
      setBusy(false);
      reload(); // always refresh: a conflict means the state has changed
    }
  };

  const CONFIRMS = {
    cancel: { title: 'Cancel this listing?', text: 'It will no longer be available. The record is kept.', label: 'Cancel listing', variant: 'danger', fn: () => run(() => cancelListing(id), 'Listing cancelled') },
    claim: { title: 'Claim this food?', text: 'It is reserved for you and you will get a pickup code. You can release it later.', label: 'Claim it', variant: 'primary', fn: () => run(() => claimListing(id), 'Claimed. Your pickup code is below.') },
    release: { title: 'Release your claim?', text: 'The listing becomes available to other receivers and your current code stops working.', label: 'Release claim', variant: 'danger', fn: () => run(() => releaseListing(id), 'Claim released') },
  };
  const c = confirm ? CONFIRMS[confirm] : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{listing.title}</h1>
            <p className="mt-1 text-sm text-slate-500">Shared by {listing.donor?.orgName}</p>
          </div>
          <div className="flex items-center gap-2">
            <UrgentBadge listing={listing} now={now} />
            <StatusBadge listing={listing} now={now} />
          </div>
        </div>

        {listing.description && <p className="mt-4 text-sm text-slate-600">{listing.description}</p>}

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <Detail label="Quantity">{formatQuantity(listing.quantity)}</Detail>
          <Detail label="Category">{labelOf(FOOD_CATEGORIES, listing.category)}</Detail>
          <Detail label="Dietary type">{labelOf(DIETARY_TYPES, listing.dietary)}</Detail>
          <Detail label="Expires">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDateTime(listing.expiresAt)} · {timeLeft(listing.expiresAt, now)}
            </span>
          </Detail>
          <Detail label="Pickup address">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {listing.pickupAddress}
            </span>
          </Detail>
          {involved && listing.donor?.phone && (
            <Detail label="Donor contact">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {listing.donor.name}, {listing.donor.phone}
              </span>
            </Detail>
          )}
          {involved && listing.claimedBy && (
            <Detail label="Receiver">
              {listing.claimedBy.orgName}, {listing.claimedBy.name}
              {listing.claimedBy.phone ? `, ${listing.claimedBy.phone}` : ''}
            </Detail>
          )}
        </dl>
      </Card>

      {/* Donor actions */}
      {isDonor && (
        <Card className="space-y-4 p-6">
          <h2 className="text-base font-semibold text-slate-900">Manage</h2>
          {eff === 'available' && (
            <div className="flex flex-wrap gap-3">
              <Link to={`/listings/${id}/edit`} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Edit listing
              </Link>
              <Button variant="danger" onClick={() => setConfirm('cancel')}>Cancel listing</Button>
            </div>
          )}
          {listing.status === 'claimed' && !expired && (
            <VerifyForm listingId={id} attempts={listing.verificationAttempts ?? 0} onDone={reload} />
          )}
          {listing.status === 'claimed' && expired && (
            <p className="text-sm text-slate-600">This listing expired before pickup, so verification is closed.</p>
          )}
          {listing.status === 'completed' && <p className="text-sm text-emerald-700">Handover verified. Thank you for donating.</p>}
          {eff === 'expired' && <p className="text-sm text-slate-600">This listing expired without being claimed.</p>}
          {listing.status === 'cancelled' && <p className="text-sm text-slate-600">You cancelled this listing.</p>}
        </Card>
      )}

      {/* Receiver actions */}
      {!isDonor && user.role === 'receiver' && (
        <Card className="space-y-4 p-6">
          {eff === 'available' && (
            <>
              <h2 className="text-base font-semibold text-slate-900">Want this food?</h2>
              <Button onClick={() => setConfirm('claim')}>Claim this listing</Button>
            </>
          )}
          {isClaimant && listing.status === 'claimed' && (
            <>
              <h2 className="text-base font-semibold text-slate-900">Your claim</h2>
              {expired ? (
                <p className="text-sm text-slate-600">This listing has expired, so pickup is closed.</p>
              ) : (
                <PickupCodeCard id={id} claimedAt={listing.claimedAt} />
              )}
              <Button variant="secondary" onClick={() => setConfirm('release')}>Release claim</Button>
            </>
          )}
          {isClaimant && listing.status === 'completed' && <p className="text-sm text-emerald-700">Pickup complete. Thank you.</p>}
          {!isClaimant && eff !== 'available' && <p className="text-sm text-slate-600">This listing is no longer available.</p>}
        </Card>
      )}

      {involved && <TimelineSection id={id} refreshKey={listing.updatedAt} />}

      <Modal open={Boolean(c)} title={c?.title} onClose={() => !busy && setConfirm(null)}>
        <p>{c?.text}</p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm(null)}>Keep as is</Button>
          <Button variant={c?.variant} loading={busy} onClick={c?.fn}>{c?.label}</Button>
        </div>
      </Modal>
    </div>
  );
}