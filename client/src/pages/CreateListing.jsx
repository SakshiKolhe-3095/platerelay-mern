import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { createListing } from '../api/listings';
import ListingForm from '../components/ListingForm';
import { Card } from '../components/ui';

export default function CreateListing() {
  const navigate = useNavigate();

  const onSubmit = async (payload) => {
    const listing = await createListing(payload);
    toast.success('Listing published');
    navigate(`/listings/${listing._id}`);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/donor" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
      </Link>
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Publish surplus food</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Receivers nearby can claim it until it expires.</p>
        <ListingForm submitLabel="Publish listing" onSubmit={onSubmit} />
      </Card>
    </div>
  );
}