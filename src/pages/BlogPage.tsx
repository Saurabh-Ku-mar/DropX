import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, BookOpen} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {BLOG_ARTICLES, BLOG_HERO_IMAGE} from '../data/blogArticles';
import {useI18n} from '../lib/i18n';

export const BlogPage: React.FC = () => {
  const {localizePath} = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const categories = ['All', ...Array.from(new Set(BLOG_ARTICLES.map((a) => a.category)))];

  const visible =
    selectedCategory === 'All'
      ? BLOG_ARTICLES
      : BLOG_ARTICLES.filter((a) => a.category === selectedCategory);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'Guides & Blog'}]} />

      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <p className="text-xs font-semibold text-cyan-600 dark:text-[#06B6D4]">
            DROPX Knowledge Hub
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl text-balance dark:text-[#F8FAFC]">
            Peer-to-Peer File Sharing Guides & Architecture
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            Practical tutorials on transferring large files without cloud storage, configuring local Wi-Fi transfers, scanning QR codes, and understanding WebRTC encryption.
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#070B14] dark:border-slate-800">
            <img
              src={BLOG_HERO_IMAGE}
              alt="Isometric diagram of two devices exchanging encrypted peer-to-peer streams directly across a dark network grid"
              referrerPolicy="no-referrer"
              className="aspect-video w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5 dark:border-slate-800 dark:bg-[#0B1220]">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101A2B] dark:text-[#F8FAFC]'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Articles Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {visible.map((article) => (
          <article
            key={article.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-cyan-500/40 dark:border-slate-800/90 dark:bg-[#101A2B]"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                <span className="font-medium text-cyan-600 dark:text-[#06B6D4]">{article.category}</span>
                <span aria-hidden="true">·</span>
                <span>{article.readTime}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {article.updatedAt}</span>
              </div>

              <h2 className="mt-2.5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                <Link
                  to={localizePath(`/blog/${article.slug}`)}
                  className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors"
                >
                  {article.title}
                </Link>
              </h2>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {article.excerpt}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <Link
                to={localizePath(`/blog/${article.slug}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Read Guide</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
