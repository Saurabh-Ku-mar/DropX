import React from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle, ArrowRight, CheckCircle2, HelpCircle} from 'lucide-react';
import type {LandingPageData} from '../data/landingPages';
import {useI18n} from '../lib/i18n';
import {Breadcrumbs} from './Breadcrumbs';

export const SeoLandingLayout: React.FC<{data: LandingPageData}> = ({data}) => {
  const {lang, localizePath} = useI18n();
  const isHi = lang === 'hi';
  const copy = isHi ? data.hi : data.en;

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          {label: isHi ? 'होम' : 'Home', to: '/'},
          {label: copy.eyebrow},
        ]}
      />

      {/* HERO */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-cyan-600 dark:text-[#06B6D4]">
            {copy.eyebrow}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl text-balance dark:text-[#F8FAFC]">
            {copy.h1}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            {copy.intro}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={localizePath(data.primaryTo)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 dark:from-[#06B6D4] dark:to-[#2563EB]"
            >
              <span>{copy.primaryCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to={localizePath(data.secondaryTo)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            >
              <span>{copy.secondaryCta}</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#070B14] shadow-sm dark:border-slate-800">
            <img
              src={data.illustrationSrc}
              alt={isHi ? data.illustrationAltHi : data.illustrationAltEn}
              width={1200}
              height={630}
              loading="eager"
              decoding="async"
              className="aspect-[1200/630] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* WORKFLOW STEPS */}
      <section aria-labelledby="steps-heading" className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800/80">
        <h2 id="steps-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {copy.stepsHeading}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {copy.steps.map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]"
            >
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* HIGHLIGHTS */}
      <section aria-labelledby="highlights-heading" className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800/80">
        <h2 id="highlights-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {copy.highlightsHeading}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {copy.highlights.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]"
            >
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* HONEST AVAILABILITY VS PLANNED / LIMITS */}
      <section aria-labelledby="availability-heading" className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800/80">
        <h2 id="availability-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {copy.availabilityHeading}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
              <span>{isHi ? 'अभी उपलब्ध' : 'Available Now'}</span>
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {copy.availableNow.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              <AlertCircle className="h-5 w-5 text-amber-500" aria-hidden="true" />
              <span>{isHi ? 'सीमाएं और योजनाबद्ध सुविधाएं' : 'Boundaries & Planned Notes'}</span>
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {copy.plannedOrLimits.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQS */}
      <section aria-labelledby="landing-faq-heading" className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800/80">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" aria-hidden="true" />
          <h2 id="landing-faq-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {copy.faqHeading}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {copy.faqs.map((faq) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]"
            >
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {faq.q}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* RELATED INTERNAL LINKS */}
      <section aria-labelledby="related-heading" className="border-t border-slate-200 pt-10 dark:border-slate-800/80">
        <h2 id="related-heading" className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
          {copy.relatedHeading}
        </h2>
        <nav aria-label={copy.relatedHeading} className="mt-4 flex flex-wrap gap-2.5">
          {data.relatedPaths.map((link) => (
            <Link
              key={link.path}
              to={localizePath(link.path)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-200 dark:hover:text-[#06B6D4]"
            >
              <span>{isHi ? link.labelHi : link.labelEn}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
};
