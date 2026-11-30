import React from 'react';
import {Link} from 'react-router-dom';
import {ChevronRight} from 'lucide-react';
import {useI18n} from '../lib/i18n';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export const Breadcrumbs: React.FC<{items: BreadcrumbItem[]}> = ({items}) => {
  const {localizePath} = useI18n();

  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-[#94A3B8]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            {item.to && !isLast ? (
              <Link
                to={localizePath(item.to)}
                className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'font-medium text-slate-900 dark:text-[#F8FAFC]' : undefined}>
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
