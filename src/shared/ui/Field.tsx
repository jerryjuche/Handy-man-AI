import React from 'react';

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
}

export const Field: React.FC<FieldProps> = ({
  label,
  helperText,
  error,
  id,
  className = '',
  ...props
}) => {
  const inputId = id || `field-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={inputId} className="text-xs font-bold text-[#14231C]">
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full px-3.5 py-2.5 bg-[#FAF8F5] border rounded-xl text-sm font-semibold text-[#14231C] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0E7A4F] focus:ring-2 focus:ring-[#0E7A4F]/20 transition-all ${
          error ? 'border-[#D9381E] bg-rose-50/30' : 'border-[#E5DED0]'
        } ${className}`}
        {...props}
      />
      {error ? (
        <span className="text-[11px] font-bold text-[#D9381E]">{error}</span>
      ) : helperText ? (
        <span className="text-[11px] text-[#4A5A52]">{helperText}</span>
      ) : null}
    </div>
  );
};
