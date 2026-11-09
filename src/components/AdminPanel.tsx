import React, { useState } from 'react';
import { ReportItem, Business } from '../types';
import { 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  UserCheck, 
  UserX, 
  X, 
  AlertTriangle,
  Search
} from 'lucide-react';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  reports: ReportItem[];
  onDismissReport: (id: string) => void;
  businesses: Business[];
  onToggleBlockUser: (businessId: string) => void;
  onApproveVerification: (businessId: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  reports,
  onDismissReport,
  businesses,
  onToggleBlockUser,
  onApproveVerification,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'verification' | 'users'>('reports');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl bg-[#F6F1E7] rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0] flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#0E7A4F] text-white flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold">Handy Man Admin Panel</h2>
              <p className="text-[11px] text-slate-400">For Jerry Only · /admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            aria-label="Close admin panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="flex bg-white p-1 border-b border-[#E5DED0]">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
              activeTab === 'reports' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
            }`}
          >
            Reports Queue ({reports.filter((r) => r.status === 'open').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('verification')}
            className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
              activeTab === 'verification' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
            }`}
          >
            Verification Review ({businesses.filter((b) => b.completedJobs >= 5 && !b.verified).length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
              activeTab === 'users' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
            }`}
          >
            User List & Blocks ({businesses.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          
          {/* TAB 1: REPORTS QUEUE (Section 5.6 & 5.12) */}
          {activeTab === 'reports' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="p-8 text-center bg-white rounded-2xl border border-[#E5DED0] text-xs text-[#4A5A52]">
                  No open reports. All marketplace interactions in Ikorodu are in good standing!
                </div>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-4 bg-white rounded-2xl border border-[#E5DED0] shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                          Open Report
                        </span>
                        <h4 className="text-sm font-extrabold text-[#14231C] mt-1">
                          {rep.targetBusinessName}
                        </h4>
                        <p className="text-xs text-[#4A5A52]">Reported by {rep.reporterName}</p>
                      </div>
                      <span className="text-[10px] text-[#4A5A52]">{rep.createdAt}</span>
                    </div>

                    <div className="p-2.5 bg-red-50/50 rounded-xl border border-red-100 text-xs">
                      <p className="font-bold text-red-900">Reason: {rep.reason}</p>
                      <p className="text-red-800 text-[11px] mt-0.5">{rep.details}</p>
                    </div>

                    <div className="pt-2 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onDismissReport(rep.id)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
                      >
                        Dismiss Report
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleBlockUser(rep.targetBusinessId);
                          onDismissReport(rep.id);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                      >
                        Block Target User
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: VERIFICATION REVIEW (Section 5.6: 5+ completed jobs, 4+ rating, 0 open reports) */}
          {activeTab === 'verification' && (
            <div className="space-y-3">
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-900">
                <strong>Rule:</strong> Verified badge is awarded automatically or manually confirmed when an artisan achieves 5+ completed jobs, average rating ≥ 4.0, and 0 open reports.
              </div>

              {businesses.map((biz) => (
                <div
                  key={biz.id}
                  className="p-3.5 bg-white rounded-2xl border border-[#E5DED0] flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-xs font-extrabold text-[#14231C]">{biz.brandName}</h4>
                    <p className="text-[11px] text-[#4A5A52]">
                      {biz.completedJobs} completed jobs · {biz.ratingAvg}★ rating · {biz.openReportsCount} reports
                    </p>
                  </div>

                  {biz.verified ? (
                    <span className="px-2.5 py-1 bg-emerald-50 text-[#0E7A4F] text-xs font-extrabold rounded-lg flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onApproveVerification(biz.id)}
                      className="px-3 py-1.5 bg-[#0E7A4F] text-white text-xs font-bold rounded-xl hover:bg-[#0A5E3C]"
                    >
                      Verify Badge
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: USER LIST WITH BLOCK & UNBLOCK */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#4A5A52] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter users by name or area..."
                  className="w-full pl-9 pr-4 py-2 bg-white rounded-xl border border-[#E5DED0] text-xs font-medium"
                />
              </div>

              {businesses
                .filter((b) => b.brandName.toLowerCase().includes(searchQuery.toLowerCase()))
                .map((b) => (
                  <div
                    key={b.id}
                    className="p-3 bg-white rounded-2xl border border-[#E5DED0] flex items-center justify-between"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-[#14231C]">{b.brandName}</h4>
                      <p className="text-[11px] text-[#4A5A52]">{b.publicAreaName} · Mode: {b.locationMode}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleBlockUser(b.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        b.status === 'offline'
                          ? 'bg-slate-200 text-slate-800'
                          : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      {b.status === 'offline' ? 'Unblock' : 'Block User'}
                    </button>
                  </div>
                ))}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-[#E5DED0] text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Close Admin
          </button>
        </div>

      </div>
    </div>
  );
};
