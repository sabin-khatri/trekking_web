import React from 'react';
import { Link } from 'react-router-dom';
import { RandomLetterSwap } from './RandomLetterSwap';

const defaultLinks = [
  { label: 'Home', to: '/' },
  { label: 'Packages', to: '/packages' },
  { label: 'About', to: '/about' },
  { label: 'Guides', to: '/blog' },
  { label: 'Contact', to: '/contact' },
];

export default function RandomLetterSwapNav({ links = defaultLinks }) {
  return (
    <div className="flex min-h-20 items-center justify-center px-6">
      <nav aria-label="Secondary navigation" className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
        {links.map((item) => {
          const label = typeof item === 'string' ? item : item.label;
          const to = typeof item === 'string' ? '/' : item.to;

          return (
            <Link
              key={label}
              to={to}
              className="cursor-pointer font-medium text-slate-600 text-sm hover:text-slate-900 transition-colors"
            >
              <RandomLetterSwap
                label={label}
                staggerDuration={0.025}
                transition={{ duration: 0.6, type: 'spring' }}
              />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
