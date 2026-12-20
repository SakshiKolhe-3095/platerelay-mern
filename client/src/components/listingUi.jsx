import { Flame } from 'lucide-react';
import { Badge } from './ui';
import { effectiveStatus, isUrgent } from '../utils/format';

const STATUS = {
  available: { tone: 'green', label: 'Available' },
  claimed: { tone: 'amber', label: 'Claimed' },
  completed: { tone: 'blue', label: 'Completed' },
  cancelled: { tone: 'slate', label: 'Cancelled' },
  expired: { tone: 'slate', label: 'Expired' },
};

export function StatusBadge({ listing, now }) {
  const s = STATUS[effectiveStatus(listing, now)] || STATUS.available;
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function UrgentBadge({ listing, now }) {
  if (!isUrgent(listing, now)) return null;
  return (
    <Badge tone="red">
      <Flame className="h-3 w-3" aria-hidden="true" /> Urgent
    </Badge>
  );
}