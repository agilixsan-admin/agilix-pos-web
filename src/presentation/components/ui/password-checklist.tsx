import React from 'react';
import { Check, X } from 'lucide-react';
import { getPasswordChecks } from '@domain/utils/validators';

export interface PasswordChecklistProps {
  password: string;
  className?: string;
}

/** Live ✓/✗ checklist for the shared password policy. */
export const PasswordChecklist: React.FC<PasswordChecklistProps> = ({ password, className = '' }) => (
  <ul className={`grid grid-cols-2 gap-x-3 gap-y-1 mt-1.5 ${className}`} aria-live="polite">
    {getPasswordChecks(password).map((check) => (
      <li
        key={check.key}
        className={`flex items-center gap-1 text-[11px] font-medium ${
          check.passed ? 'text-emerald-600' : 'text-slate-400'
        }`}
      >
        {check.passed ? (
          <Check className="w-3.5 h-3.5 shrink-0" aria-label="terpenuhi" />
        ) : (
          <X className="w-3.5 h-3.5 shrink-0" aria-label="belum terpenuhi" />
        )}
        {check.label}
      </li>
    ))}
  </ul>
);
