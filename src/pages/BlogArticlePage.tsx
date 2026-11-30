import React from 'react';
import {Link, useParams} from 'react-router-dom';
import {ArrowRight, HelpCircle} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {BLOG_HERO_IMAGE, getBlogArticle} from '../data/blogArticles';
import {useI18n} from '../lib/i18n';
import {NotFoundPage} from './NotFoundPage';

export const BlogArticlePage: React.FC = () => {
  const {slug} = useParams<{slug: string}>();
  const {localizePath} = useI18n();
  const article = slug ? getBlogArticle(slug) : undefined;

  if (!article) {
    return <NotFoundPage />;
  }

  const related = article.relatedSlugs
    .map((s) => getBlogArticle(s))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  return (
    <article className="mx-auto max-w-4xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          {label: 'Home', to: '/'},
          {label: 'Blog', to: '/blog'},
          {label: article.title},
        ]}
      />

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <span className="font-semibold text-cyan-600 dark:text-[#06B6D4]">{article.category}</span>
          <span aria-hidden="true">·</span>
          <span>{article.readTime}</span>
          <span aria-hidden="true">·</span>
          <span>Published {article.publishedAt}</span>
          <span aria-hidden="true">·</span>
          <span>Updated {article.updatedAt}</span>
        </div>

        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl text-balance dark:text-[#F8FAFC]">
          {article.title}
        </h1>

        <p className="text-base leading-relaxed text-slate-600 sm:text-lg dark:text-[#94A3B8]">
          {article.excerpt}
        </p>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#070B14] dark:border-slate-800">
          <img
            src={BLOG_HERO_IMAGE}
            alt={`Visual diagram illustrating ${article.title}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="aspect-video w-full object-cover"
          />
        </div>
      </header>

      <div className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800/90 dark:bg-[#101A2B]">
        {article.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
              {section.heading}
            </h2>
            {section.paragraphs.map((p, i) => (
              <p key={i} className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {p}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8]">
                {section.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {article.faqs && article.faqs.length > 0 && (
          <section className="space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="space-y-4">
              {article.faqs.map((faq) => (
                <div key={faq.question} className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {faq.question}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Article CTA */}
      <div className="flex flex-col gap-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            Ready to transfer files directly?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
            No registration, no cloud storage, and SHA-256 verified integrity.
          </p>
        </div>
        <Link
          to={localizePath(article.ctaPath)}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
        >
          <span>{article.ctaLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
            Related Guides
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {related.map((rel) => (
              <Link
                key={rel.slug}
                to={localizePath(`/blog/${rel.slug}`)}
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#101A2B]"
              >
                <p className="text-xs font-medium text-cyan-600 dark:text-[#06B6D4]">{rel.category}</p>
                <h3 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {rel.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">{rel.readTime}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
