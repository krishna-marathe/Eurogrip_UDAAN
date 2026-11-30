import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, TrendingUp, Users, Wrench } from 'lucide-react';
import { PublicLayout } from '../../layouts/RoleLayouts';

export function LandingPage() {
  const { t } = useTranslation();

  const pillars = [
    {
      icon: TrendingUp,
      title: 'Growth Passport',
      desc: 'Workshop-level identity tracking verified onboarding, needs assessments, and skill credentials—independent of tyre sales.',
    },
    {
      icon: Wrench,
      title: 'Needs-to-Value Engine',
      desc: 'Transparent rubric-based tool allocation under regional budgets with concurrency-safe reservations.',
    },
    {
      icon: Users,
      title: 'Dealer-Led Network',
      desc: 'Connects both stocking and non-stocking workshops to local Dealer Hubs with verified purchase attribution.',
    },
    {
      icon: ShieldCheck,
      title: 'Audit & Evidence Integrity',
      desc: 'Immutable ledger, idempotent approvals, single-redemption tokens, and strict separation of operational vs demo metrics.',
    },
  ];

  return (
    <PublicLayout>
      <section className="max-w-5xl mx-auto px-4 py-12 md:py-16">
        <div className="max-w-3xl">
          <span className="inline-block px-3 py-1 rounded-full bg-orange-100 text-brand-orangeDark text-xs font-semibold mb-4">
            Eurogrip × Unstop Case Study 4 Prototype
          </span>
          <h1 className="text-3xl md:text-4xl font-bold text-brand-charcoal tracking-tight">
            {t('landing.title')}
          </h1>
          <p className="mt-4 text-base text-brand-slate leading-relaxed">
            {t('landing.subtitle')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
            >
              {t('landing.ctaLogin')}
            </Link>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-4">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-lg border border-gray-200 bg-white p-5"
              >
                <Icon className="h-6 w-6 text-brand-orange mb-3" />
                <h2 className="text-base font-semibold text-brand-charcoal">
                  {p.title}
                </h2>
                <p className="mt-1.5 text-sm text-gray-600">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}
