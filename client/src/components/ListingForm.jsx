import { useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin } from 'lucide-react';
import { parseError } from '../api/client';
import { Button, Input, Select } from './ui';
import { DIETARY_TYPES, FOOD_CATEGORIES, QUANTITY_UNITS } from '../utils/constants';
import { HOUR, PUNE_AREAS, toLocalInput } from '../utils/format';

const start = (l) => ({
  title: l?.title ?? '',
  description: l?.description ?? '',
  category: l?.category ?? 'prepared_meal',
  dietary: l?.dietary ?? 'vegetarian',
  amount: l ? String(l.quantity.amount) : '',
  unit: l?.quantity.unit ?? 'servings',
  pickupAddress: l?.pickupAddress ?? '',
  expiresAt: toLocalInput(l ? l.expiresAt : Date.now() + 4 * HOUR),
});

function validate(v) {
  const e = {};
  if (v.title.trim().length < 3) e.title = 'Title must be at least 3 characters';
  const amount = Number(v.amount);
  if (!v.amount || !(amount > 0) || amount > 10000) e['quantity.amount'] = 'Enter a quantity between 1 and 10,000';
  if (!v.pickupAddress.trim()) e.pickupAddress = 'Enter the pickup address';
  const t = new Date(v.expiresAt).getTime();
  if (!v.expiresAt || Number.isNaN(t)) e.expiresAt = 'Choose an expiry date and time';
  else if (t <= Date.now()) e.expiresAt = 'Expiry must be in the future';
  else if (t > Date.now() + 48 * HOUR) e.expiresAt = 'Expiry must be within 48 hours';
  return e;
}

// initial: existing listing (edit) or null (create). onSubmit(payload) may throw.
export default function ListingForm({ initial = null, submitLabel, onSubmit }) {
  const isEdit = Boolean(initial);
  const [initialValues] = useState(() => start(initial));
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [area, setArea] = useState('');
  const [coords, setCoords] = useState(null);
  const [locNote, setLocNote] = useState('');
  const [bounds] = useState(() => ({
    min: toLocalInput(Date.now()),
    max: toLocalInput(Date.now() + 48 * HOUR),
  }));

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const pickArea = (e) => {
    const a = PUNE_AREAS.find((x) => x.value === e.target.value);
    setArea(e.target.value);
    setCoords(a ? a.coords : null);
    setLocNote(a ? `Using ${a.label} (approximate)` : '');
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Location is not available in this browser');
    return navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.longitude, pos.coords.latitude]);
        setArea('');
        setLocNote('Using your current location');
      },
      () => toast.error('Could not get your location. Pick an area instead.'),
      { timeout: 8000 }
    );
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const found = validate(values);
    if (Object.keys(found).length) return setErrors(found);

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      dietary: values.dietary,
      quantity: { amount: Number(values.amount), unit: values.unit },
      pickupAddress: values.pickupAddress.trim(),
    };
    if (!isEdit || values.expiresAt !== initialValues.expiresAt) {
      payload.expiresAt = new Date(values.expiresAt).toISOString();
    }
    if (coords) payload.location = { type: 'Point', coordinates: coords };

    setBusy(true);
    setErrors({});
    try {
      return await onSubmit(payload);
    } catch (err) {
      const p = parseError(err);
      setErrors(p.fields);
      toast.error(p.message);
      return setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Input label="What food is available?" name="title" value={values.title} onChange={set('title')} error={errors.title} placeholder="e.g. Veg biryani, wedding leftovers" maxLength={80} />

      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">
          Details <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea
          id="description"
          rows={3}
          maxLength={500}
          value={values.description}
          onChange={set('description')}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          placeholder="Ingredients, packaging, how to collect"
        />
        {errors.description && <p role="alert" className="mt-1 text-sm text-red-600">{errors.description}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Category" name="category" value={values.category} onChange={set('category')} error={errors.category}>
          {FOOD_CATEGORIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        <Select label="Dietary type" name="dietary" value={values.dietary} onChange={set('dietary')} error={errors.dietary}>
          {DIETARY_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        <Input label="Quantity" name="amount" type="number" inputMode="decimal" min="0" step="any" value={values.amount} onChange={set('amount')} error={errors['quantity.amount']} />
        <Select label="Unit" name="unit" value={values.unit} onChange={set('unit')} error={errors['quantity.unit']}>
          {QUANTITY_UNITS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </div>

      <Input label="Pickup address" name="pickupAddress" value={values.pickupAddress} onChange={set('pickupAddress')} error={errors.pickupAddress} />

      <Input
        label="Expires at"
        name="expiresAt"
        type="datetime-local"
        min={bounds.min}
        max={bounds.max}
        value={values.expiresAt}
        onChange={set('expiresAt')}
        error={errors.expiresAt}
        hint="Receivers cannot claim after this time. Up to 48 hours from now."
      />

      <fieldset className="rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-medium text-slate-700">
          Location <span className="font-normal text-slate-400">(optional)</span>
        </legend>
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <Select label="Pick an area" name="area" value={area} onChange={pickArea}>
            <option value="">{isEdit ? 'Keep current location' : 'No location'}</option>
            {PUNE_AREAS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </Select>
          <Button variant="secondary" onClick={useMyLocation}>
            <MapPin className="h-4 w-4" aria-hidden="true" /> Use my current location
          </Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">{locNote || 'Stored for the upcoming nearby search.'}</p>
      </fieldset>

      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}