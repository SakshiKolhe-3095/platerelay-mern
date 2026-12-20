import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Package } from 'lucide-react';
import { fetchListing, updateListing } from '../api/listings';
import { useResource } from '../hooks/useResource';
import ListingForm from '../components/ListingForm';
import { Card, EmptyState, PageSpinner } from '../components/ui';
import { effectiveStatus } from '../utils/format';

export default function EditListing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: listing, error, loading } = useResource(() => fetchListing(id), [id]);

  if (loading) return <PageSpinner label="Loading listing" />;
  if (error) return <EmptyState icon={Package} title="Could not load listing" text={error.message} />;
  if (effectiveStatus(listing) !== 'available') {
    return (
      <EmptyState
        icon={Package}
        title="This listing can no longer be edited"
        text="Only available, unexpired listings can be changed."
        action={<Link to={`/listings/${id}`} className="text-sm font-medium text-emerald-700 hover:underline">View listing</Link>}
      />
    );
  }

  const onSubmit = async (payload) => {
    await updateListing(id, payload);
    toast.success('Listing updated');
    navigate(`/listings/${id}`);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/listings/${id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to listing
      </Link>
      <Card className="p-6 sm:p-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Edit listing</h1>
        <ListingForm initial={listing} submitLabel="Save changes" onSubmit={onSubmit} />
      </Card>
    </div>
  );
}