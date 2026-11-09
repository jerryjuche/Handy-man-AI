import React from 'react';

export type StatusType =
  | 'waiting'
  | 'quote_ready'
  | 'booked'
  | 'today'
  | 'on_the_way'
  | 'done'
  | 'please_rate'
  | 'cancelled';

interface StatusChipProps {
  status: StatusType | string;
  size?: 'sm' | 'md';
}

export const StatusChip: React.FC<StatusChipProps> = ({ status, size = 'md' }) => {
  const normalized = status.toLowerCase();

  let label = status;
  let bgClass = 'bg-slate-100 text-slate-700 border-slate-200';

  if (normalized.includes('waiting') || normalized === 'requested' || normalized === 'pending') {
    label = 'Waiting for reply';
    bgClass = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (normalized.includes('quote') || normalized === 'quote_ready') {
    label = 'Quote ready';
    bgClass = 'bg-blue-50 text-blue-800 border-blue-200';
  } else if (normalized === 'booked' || normalized === 'reminded') {
    label = 'Booked';
    bgClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (normalized === 'today') {
    label = 'Today';
    bgClass = 'bg-purple-50 text-purple-800 border-purple-200';
  } else if (normalized.includes('way') || normalized === 'arrived' || normalized === 'on_the_way') {
    label = 'On the way';
    bgClass = 'bg-orange-50 text-orange-800 border-orange-200';
  } else if (normalized === 'done' || normalized === 'completed' || normalized === 'delivered') {
    label = 'Done';
    bgClass = 'bg-emerald-100 text-emerald-900 border-emerald-300';
  } else if (normalized.includes('rate') || normalized === 'please_rate') {
    label = 'Please rate';
    bgClass = 'bg-amber-100 text-amber-900 border-amber-300';
  } else if (normalized.includes('cancel')) {
    label = 'Cancelled';
    bgClass = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  const sizeClass = size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span className={`inline-flex items-center font-bold rounded-lg border ${bgClass} ${sizeClass} select-none`}>
      {label}
    </span>
  );
};
