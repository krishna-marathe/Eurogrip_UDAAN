import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Award,
  BarChart3,
  ShieldCheck,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { PublicLayout } from '../../layouts/RoleLayouts';

export function LandingPage() {
  const { t } = useTranslation();

  const pillars = [
    {
      icon: TrendingUp,
      title: 'Personalized Growth Passport',
      desc: 'Tracks workshop onboarding, verified equipment gaps, competency progression, and permanent Influence IDs—without sales quotas.',
    },
    {
      icon: Wrench,
      title: 'Needs-to-Value Allocation Engine',
      desc: 'Prioritizes functional tools (gauges, puncture kits, levers, rim protectors) under regional budgets with atomic reservations.',
    },
    {
      icon: Users,
      title: 'Dealer-Led Influence Network',
      desc: 'Empowers non-stocking puncture shops and stocking mechanics alike via single-use customer referral QRs and dealer verification.',
    },
    {
      icon: Award,
      title: 'Competency-Based Recognition',
      desc: 'Three proposed non-sales levels—Partner, Skilled, and Expert—with server-graded learning, practical rubrics, and public ID cards.',
    },
    {
      icon: BarChart3,
      title: 'Measurable Business Impact',
      desc: 'Difference-in-Differences (DiD) cohort tracking, interactive 10k-workshop financial simulator, and 3-year GTM stage-gates.',
    },
    {
      icon: ShieldCheck,
      title: 'Audit, Fraud & Offline Safety',
      desc: 'Immutable budget ledgers, independent fraud review, strict data classifications, and allowlisted offline PWA drafts.',
    },
  ];

  return (
    <PublicLayout>
      <section
        id="about"
        className="max-w-5xl mx-auto px-4 py-12 md:py-16 space-y-12"
      >
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-brand-orangeDark tracking-wide uppercase">
            {t('landing.tagline')}
          </p>
          <h1 className="mt-2 text-3xl md:text-4xl font-bold text-brand-charcoal tracking-tight">
            {t('landing.title')}
          </h1>
          <p className="mt-4 text-base text-brand-slate leading-relaxed">
            {t('landing.subtitle')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="min-h-[44px] inline-flex items-center px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
            >
              {t('landing.ctaLogin')}
            </Link>
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center px-5 rounded-md border border-gray-300 bg-white text-brand-charcoal text-sm font-semibold hover:bg-gray-50"
            >
              {t('signIn')}
            </Link>
          </div>
        </div>

        <div
          id="benefits"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="bg-white rounded-xl border border-gray-200 p-5 space-y-2 shadow-sm"
              >
                <Icon className="w-6 h-6 text-brand-orange" />
                <h2 className="text-base font-bold text-brand-charcoal">
                  {p.title}
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-gray-50 border border-gray-200 p-5 text-xs text-gray-600">
          <strong>Synthetic Data & Prototype Notice:</strong> Seeded workshops,
          budgets, analytics, and recognition records in this prototype are
          synthetic demonstration data, and financial projections are
          illustrative.
        </div>
      </section>
    </PublicLayout>
  );
}
