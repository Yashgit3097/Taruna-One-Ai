import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const styles = {
  error: {
    container: 'border-red-200 bg-red-50 text-red-800',
    Icon: AlertCircle,
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2,
  },
  info: {
    container: 'border-slate-200 bg-slate-50 text-slate-800',
    Icon: Info,
  },
};

export function Alert({ variant = 'info', title, children, className = '' }) {
  const { container, Icon } = styles[variant] || styles.info;
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${container} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        {title && <p className="font-medium">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
