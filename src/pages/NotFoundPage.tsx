import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-semibold text-cyan-600 dark:text-[#06B6D4]">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-[#F8FAFC]">
        Page Not Found
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8]">
        The route or sharing page you requested does not exist.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return Home</span>
        </Link>
      </div>
    </div>
  );
};
