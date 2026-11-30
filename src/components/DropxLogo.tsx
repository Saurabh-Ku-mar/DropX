import React from 'react';

export const DropxLogo: React.FC<{className?: string}> = ({className = ''}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8"
          className="fill-[#0B1220] stroke-[#1E293B] dark:fill-[#101A2B] dark:stroke-cyan-500/30"
          strokeWidth="1.5"
        />
        <path
          d="M8.5 12.5H21.5L18.2 9.2"
          stroke="#06B6D4"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.5 19.5H10.5L13.8 22.8"
          stroke="#2563EB"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="8.5" cy="12.5" r="1.5" fill="#06B6D4" />
        <circle cx="23.5" cy="19.5" r="1.5" fill="#2563EB" />
      </svg>
      <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
        DROP<span className="text-cyan-600 dark:text-[#06B6D4]">X</span>
      </span>
    </span>
  );
};
