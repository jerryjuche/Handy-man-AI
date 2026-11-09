import React, { useState } from 'react';
import { Business } from '../types';
import { ShieldAlert, X, CheckCircle2 } from 'lucide-react';

interface ReportModalProps {
  business: Business | null;
  onClose: () => void;
  onSubmitReport: (businessId: string, reason: string, details: string) => void;
  onBlockBusiness: (businessId: string) => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  business,
  onClose,
  onSubmitReport,
  onBlockBusiness,
}) => {
  const [reason, setReason] = useState<string>('Unprofessional conduct');
  const [details, setDetails] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  if (!business) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitReport(business.id, reason, details);
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0]">
        
        {/* Header */}
        <div className="p-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <h3 className="text-sm font-extrabold text-red-950">
              Report or Block Artisan
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-red-800 hover:text-red-950 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSuccess ? (
          <div className="p-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#0E7A4F] mx-auto" />
            <h4 className="text-sm font-extrabold text-[#14231C]">Report Submitted to Admin</h4>
            <p className="text-xs text-[#4A5A52]">
              Jerry and the trust team will review this report within 24 hours.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
            <div>
              <span className="text-[#4A5A52] block">Target Business:</span>
              <span className="font-extrabold text-sm text-[#14231C]">{business.brandName}</span>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#14231C]">Reason for Report</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] text-xs font-medium"
              >
                <option value="Unprofessional conduct">Unprofessional conduct</option>
                <option value="No show on appointment">No show on appointment</option>
                <option value="Inaccurate catalogue pricing">Inaccurate catalogue pricing</option>
                <option value="Harassment or spam">Harassment or spam</option>
                <option value="Other grievance">Other grievance</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#14231C]">Additional Details (Optional)</label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                placeholder="Describe what occurred during the job or call..."
                className="w-full p-2.5 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] text-xs"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onBlockBusiness(business.id);
                  onClose();
                }}
                className="py-2.5 px-4 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200"
              >
                Block Profile
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 bg-red-600 text-white font-extrabold rounded-xl hover:bg-red-700 shadow-xs"
              >
                Submit Report to Jerry
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
