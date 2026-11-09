import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 bg-white rounded-3xl border border-[#E5DED0] my-4 shadow-xs">
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-[#E7F3EC] text-[#0E7A4F] flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-extrabold text-[#14231C] mb-1.5">{title}</h3>
      <p className="text-xs text-[#4A5A52] max-w-xs mb-5 leading-relaxed">{description}</p>
      
      <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full max-w-xs">
        {actionLabel && onAction && (
          <Button fullWidth variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryActionLabel && onSecondaryAction && (
          <Button fullWidth variant="secondary" size="md" onClick={onSecondaryAction}>
            {secondaryActionLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
