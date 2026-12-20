
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  HeartHandshake,
  MapPinned,
  ShieldCheck,
} from 'lucide-react';

import { fetchPublicStats } from '../api/stats';
import { Card } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

const STEPS = [
  {
    icon: MapPinned,
    title: 'Donors list surplus',
    text: 'Restaurants, caterers and hostels post available food with pickup details and an expiry time.',
  },
  {
    icon: HeartHandshake,
    title: 'Receivers claim it',
    text: 'NGOs and shelters browse available food. Atomic claiming ensures that only one receiver can claim each listing.',
  },
  {
    icon: ShieldCheck,
    title: 'Handover is verified',
    text: 'The receiver gets a six-digit pickup code. The donor enters it at pickup to complete the donation.',
  },
];

function Stat({ label, value }) {
  return (
    <div className="text-center">
      <div className="text-3xl font-bold text-emerald-700">
        {value}
      </div>
      <div className="mt-1 text-sm text-slate-500">
        {label}
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;

    fetchPublicStats()
      .then((s) => {
        if (active) setStats(s);
      })
      .catch(() => {
        // Landing page remains usable if statistics are unavailable.
      });

    return () => {
      active = false;
    };
  }, []);

  const fmt = (n) =>
    n === undefined || n === null
      ? '—'
      : n.toLocaleString('en-IN');

  return (
    <div className="space-y-16">
      <section className="py-8 text-center sm:py-14">
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Food is time-sensitive. So is PlateRelay.
        </p>

        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Surplus food, matched to need, before it spoils.
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          PlateRelay connects donors with surplus food to registered
          receivers nearby, with an exclusive claim, a pickup code,
          and a full audit trail.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
            >
              Go to your dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
              >
                Join as donor or receiver
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                to="/login"
                className="rounded-lg border border-slate-300 bg-white px-6 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Try the demo
              </Link>
            </>
          )}
        </div>
      </section>

      <section aria-label="Impact so far">
        <Card className="grid grid-cols-1 gap-8 p-8 sm:grid-cols-3">
          <Stat
            label="Donations completed"
            value={fmt(stats?.completedDonations)}
          />

          <Stat
            label="Servings redistributed"
            value={fmt(stats?.quantityByUnit?.servings)}
          />

          <Stat
            label="Listings available now"
            value={fmt(stats?.activeListings)}
          />
        </Card>
      </section>

      <section aria-labelledby="how">
        <h2
          id="how"
          className="mb-8 text-center text-2xl font-bold text-slate-900"
        >
          How it works
        </h2>

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step, i) => {
            const StepIcon = step.icon;

            return (
              <Card key={step.title} className="p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                    <StepIcon
                      className="h-5 w-5"
                      aria-hidden="true"
                    />
                  </span>

                  <span className="text-sm font-semibold text-slate-400">
                    Step {i + 1}
                  </span>
                </div>

                <h3 className="font-semibold text-slate-900">
                  {step.title}
                </h3>

                <p className="mt-2 text-sm text-slate-600">
                  {step.text}
                </p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
