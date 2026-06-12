import React, { useState } from 'react';
import { AlertTriangle, Info, Clock, ChevronRight, Lock, X, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format, parseISO, differenceInDays } from 'date-fns';
import { WORKFLOW, DOC_TYPES } from './complianceRules';

// Per-doc-type color config
const DOC_COLOR_MAP = {
  [DOC_TYPES.PRELIM_NOTICE]: {
    bg: 'bg-amber-50', border: 'border-amber-200', hoverBorder: 'hover:border-amber-300', iconColor: 'text-amber-500', Icon: AlertTriangle,
  },
  al_public_prelim: {
    bg: 'bg-amber-50', border: 'border-amber-200', hoverBorder: 'hover:border-amber-300', iconColor: 'text-amber-500', Icon: AlertTriangle,
  },
  [DOC_TYPES.NOTICE_TO_OWNER_PRIOR]: {
    bg: 'bg-amber-50', border: 'border-amber-200', hoverBorder: 'hover:border-amber-300', iconColor: 'text-amber-500', Icon: AlertTriangle,
  },
  [DOC_TYPES.NOTICE_UNPAID_BALANCE]: {
    bg: 'bg-yellow-50', border: 'border-yellow-200', hoverBorder: 'hover:border-yellow-300', iconColor: 'text-yellow-600', Icon: AlertTriangle,
  },
  [DOC_TYPES.CLAIM_OF_LIEN]: {
    bg: 'bg-red-50', border: 'border-red-200', hoverBorder: 'hover:border-red-300', iconColor: 'text-red-400', Icon: Info,
  },
  [DOC_TYPES.LIEN_RELEASE]: {
    bg: 'bg-green-50', border: 'border-green-200', hoverBorder: 'hover:border-green-300', iconColor: 'text-green-500', Icon: Info,
  },
  [DOC_TYPES.BOND_PRELIM]: {
    bg: 'bg-blue-50', border: 'border-blue-200', hoverBorder: 'hover:border-blue-300', iconColor: 'text-blue-400', Icon: Info,
  },
  [DOC_TYPES.BOND_CLAIM]: {
    bg: 'bg-orange-50', border: 'border-orange-200', hoverBorder: 'hover:border-orange-300', iconColor: 'text-orange-500', Icon: AlertTriangle,
  },
  [DOC_TYPES.NOTICE_NONPAYMENT]: {
    bg: 'bg-orange-50', border: 'border-orange-200', hoverBorder: 'hover:border-orange-300', iconColor: 'text-orange-500', Icon: AlertTriangle,
  },
};

const FALLBACK_COLOR = {
  bg: 'bg-blue-50',
  border: 'border-blue-200',
  hoverBorder: 'hover:border-blue-300',
  iconColor: 'text-blue-400',
  Icon: Info,
};

function DeadlinePill({ deadline, deadlineLabel, followUp, followUpLabel, statutoryDeadline }) {
  const today = new Date();

  const renderDate = (dateStr, label, isHard, isStatutory = false) => {
    if (!dateStr) return null;
    let daysLeft = null;
    try { daysLeft = differenceInDays(parseISO(dateStr), today); } catch { return null; }

    const isOverdue = isHard && daysLeft < 0;
    const isUrgent = daysLeft >= 0 && daysLeft <= 21;
    const color = isStatutory
      ? 'text-gray-500'
      : isOverdue
        ? 'text-red-600'
        : isUrgent
          ? 'text-amber-600'
          : isHard
            ? 'text-red-500'
            : 'text-blue-500';

    return (
      <div className={`flex items-center gap-1 text-xs font-medium mt-0.5 ${color}`}>
        <Clock className="w-3 h-3 flex-shrink-0" />
        {isStatutory ? 'Statutory deadline:' : isHard ? 'File by:' : 'Follow-up by:'} {format(parseISO(dateStr), 'MMM d, yyyy')}
      </div>
    );
  };

  if (!deadline && !statutoryDeadline) return null;
  return (
    <>
      {deadline && renderDate(deadline, deadlineLabel || 'Deadline', true, false)}
      {statutoryDeadline && renderDate(statutoryDeadline, 'Statutory deadline', false, true)}
    </>
  );
}

export default function ComplianceTile({ doc, status, onClick, isBlocked, blockedByTitle, id, onOptOut, showProcessingButton, onRequestProcessing, documentId, projectId, organizationId, crmApprovalStatus, hasMissingInfo, onApprovalChange, currentUser, isInternalUser, mailedAt, mailingHistory, onReMail, onBypassBondBlock }) {
  // Derive mailing info from mailingHistory (preferred) or fall back to mailedAt
  const mailings = mailingHistory && mailingHistory.length > 0
    ? mailingHistory.sort((a, b) => new Date(b.served_at || b.updated_date) - new Date(a.served_at || a.updated_date))
    : mailedAt ? [{ served_at: mailedAt }] : [];
  const latestMailedAt = mailings.length > 0 ? (mailings[0].served_at || mailings[0].updated_date) : null;
  const mailingCount = mailings.length;
  const colorCfg = DOC_COLOR_MAP[doc.id] || FALLBACK_COLOR;
  const { bg, border, hoverBorder, iconColor, Icon } = colorCfg;
  const isRecorded = doc.workflow === WORKFLOW.RECORDED;
  const queryClient = useQueryClient();
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagNote, setFlagNote] = useState('');

  const statusCfg = {
    created_for_service: { label: 'Created for Service', color: 'bg-teal-100 text-teal-700 border-teal-200' },
    submitted_for_prep: { label: 'Submitted for Prep', color: 'bg-purple-100 text-purple-700 border-purple-200' },
    draft_previewed: { label: 'Draft Previewed', color: 'bg-gray-100 text-gray-600 border-gray-200' },
    missing_info: { label: 'Missing Info', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  };
  const statusDisplay = status ? statusCfg[status] : null;

  const handleApprove = async () => {
    if (hasMissingInfo) {
      toast.error('Cannot approve — document has missing required information.');
      return;
    }
    setApprovalLoading(true);
    try {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: projectId,
        action: 'CRM_DOCUMENT_APPROVED',
        user_email: currentUser?.email || 'unknown',
        details: `doc_type:${doc.id} | CRM approved: ${doc.title}. Approved by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: organizationId,
      });
      onApprovalChange?.(doc.id, 'approved');
      toast.success(`${doc.title} approved for client.`);
    } catch (error) {
      toast.error('Failed to approve document.');
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleFlag = async () => {
    if (!flagNote.trim()) {
      toast.error('Please provide a note about the issue.');
      return;
    }
    setApprovalLoading(true);
    try {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: projectId,
        action: 'CRM_DOCUMENT_FLAGGED',
        user_email: currentUser?.email || 'unknown',
        details: `doc_type:${doc.id} | CRM flagged: ${doc.title}. Issue: ${flagNote.trim()}. Flagged by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: organizationId,
      });
      onApprovalChange?.(doc.id, 'flagged', flagNote.trim());
      toast.success(`${doc.title} flagged for review.`);
      setShowFlagModal(false);
      setFlagNote('');
    } catch (error) {
      toast.error('Failed to flag document.');
    } finally {
      setApprovalLoading(false);
    }
  };

  // Client-side lock: non-agency users cannot generate until CRM approves
  const clientLocked = !isInternalUser && crmApprovalStatus !== 'approved';

  // Blocked state overrides colors
  const tileBg = isBlocked || clientLocked ? 'bg-gray-50' : bg;
  const tileBorder = isBlocked || clientLocked ? 'border-gray-200' : border;
  const tileHover = isBlocked || clientLocked ? '' : hoverBorder;

  const crmApproved = crmApprovalStatus === 'approved';
  const crmFlagged = crmApprovalStatus === 'flagged';
  const crmRevoked = crmApprovalStatus === 'revoked';
  const crmExpired = crmApprovalStatus === 'expired';

  return (
    <div id={id} className={`w-full ${tileBg} border ${tileBorder} rounded-xl px-4 py-3 transition-all ${isBlocked || crmFlagged ? '' : ''}`}>
      <button
        onClick={clientLocked ? undefined : onClick}
        disabled={clientLocked}
        className={`w-full text-left transition-all group ${!isBlocked && !clientLocked ? 'hover:shadow-sm' : 'opacity-60 cursor-not-allowed'}`}
      >
      <div className="flex items-start gap-3">
        {isBlocked || clientLocked
          ? <Lock className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
          : <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${iconColor}`} />
        }

        <div className="flex-1 min-w-0">
          {/* Title row */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-sm font-semibold ${isBlocked || clientLocked ? 'text-gray-400' : 'text-gray-800'}`}>{doc.title}</span>

            {hasMissingInfo && !isBlocked && !clientLocked && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-3 h-3" /> Missing Info
              </span>
            )}

            {clientLocked ? (
              <span className="text-xs font-semibold text-gray-400 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
                🔒 Pending Agency Approval
              </span>
            ) : isBlocked ? (
              <span className="text-xs font-semibold text-gray-400 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
                🔒 Prior Document Must Be Mailed/Recorded
              </span>
            ) : (
              <>
                {doc.required ? (
                  <span className="text-xs font-bold text-red-600 uppercase tracking-wide">Required</span>
                ) : (
                  <span className="text-xs font-semibold text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">Optional</span>
                )}
                <span className="text-xs text-gray-400 italic">
                  (click to preview &amp; {isRecorded ? 'submit' : 'approve'})
                </span>
                {statusDisplay && (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${statusDisplay.color}`}>
                    {statusDisplay.label}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Blocked helper text */}
          {isBlocked && blockedByTitle ? (
            <>
              <p className="text-xs text-gray-400 mt-0.5 leading-snug">
                <span className="font-medium">{blockedByTitle}</span> must be mailed or recorded before this document can proceed.
              </p>
              <DeadlinePill
                deadline={doc.deadline}
                deadlineLabel={doc.deadlineLabel}
                followUp={doc.followUp}
                followUpLabel={doc.followUpLabel}
                statutoryDeadline={doc.statutoryDeadline}
              />
            </>
          ) : (
            <>
              <p className="text-xs text-gray-600 mt-0.5 leading-snug">
                {doc.requirementNote || doc.description}
              </p>
              {doc.code && !latestMailedAt && (
                <p className="text-[10px] text-blue-600 font-medium mt-1">
                  Will generate using: {doc.code}
                </p>
              )}
              <DeadlinePill
                deadline={doc.deadline}
                deadlineLabel={doc.deadlineLabel}
                followUp={doc.followUp}
                followUpLabel={doc.followUpLabel}
                statutoryDeadline={doc.statutoryDeadline}
              />
              {!doc.required && onOptOut && (
                <button
                  onClick={(e) => { e.stopPropagation(); onOptOut(doc.id); }}
                  className="mt-1.5 flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" /> Don't track this optional notice
                </button>
              )}
            </>
          )}
        </div>

        <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0 mt-0.5 group-hover:text-gray-500 transition-colors" />
      </div>
      </button>

      {/* Mailed status display */}
      {latestMailedAt && (
        <div className="mt-3 pt-3 border-t border-green-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded-full">
                <CheckCircle2 className="w-3 h-3" />
                {mailingCount > 1 ? `Mailed ${mailingCount}x` : 'Mailed'} — Most recent: {format(new Date(latestMailedAt), 'MMM d, yyyy')}
              </span>
              {mailingCount > 1 && (
                <span className="text-[10px] text-gray-400">First mailed: {format(new Date(mailings[mailings.length - 1].served_at || mailings[mailings.length - 1].updated_date), 'MMM d, yyyy')}</span>
              )}
            </div>
            {onReMail && crmApproved && (
              <button
                onClick={(e) => { e.stopPropagation(); onReMail(doc.id); }}
                className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 bg-white rounded px-2 py-0.5"
              >
                ↺ Re-mail
              </button>
            )}
          </div>
        </div>
      )}

      {/* CRM Approval Status & Controls (shown only to agency users) */}
      {currentUser && isInternalUser && !isBlocked && (
        <div className={`mt-3 pt-3 border-t ${crmFlagged ? 'border-red-200' : 'border-gray-100'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {crmApprovalStatus === 'approved' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded-full">
                  <CheckCircle2 className="w-3 h-3" /> Approved
                </span>
              )}
              {crmApprovalStatus === 'flagged' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded-full">
                  <AlertTriangle className="w-3 h-3" /> CRM Flagged
                </span>
              )}
              {crmApprovalStatus === 'revoked' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 bg-orange-100 px-2 py-1 rounded-full">
                  <AlertTriangle className="w-3 h-3" /> Approval Revoked
                </span>
              )}
              {crmApprovalStatus === 'expired' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded-full">
                  <AlertTriangle className="w-3 h-3" /> Approval Expired
                </span>
              )}
              {!crmApprovalStatus && (
                <span className="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-1 rounded-full">Pending Review</span>
              )}
            </div>
            {['crm','master_admin','admin'].includes(currentUser?.role) && (
              <div className="flex flex-col gap-1.5 items-end">
                {hasMissingInfo && !crmApproved && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                    ⚠ Missing required info — approval blocked
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                {crmApproved && (
                  <Button
                    size="sm"
                    onClick={(e) => { e.stopPropagation(); onApprovalChange?.(doc.id, 'revoked'); }}
                    disabled={approvalLoading}
                    variant="outline"
                    className="h-6 text-xs border-orange-200 text-orange-600 hover:bg-orange-50 px-2"
                  >
                    Revoke
                  </Button>
                )}
                {!crmApproved && status !== 'missing_info' && (
                  <>
                    <Button
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); handleApprove(); }}
                      disabled={approvalLoading || hasMissingInfo}
                      title={hasMissingInfo ? 'Cannot approve — document has missing required fields' : ''}
                      className={`h-6 text-xs px-2 transition-all ${
                        approvalLoading
                          ? 'bg-green-400 text-white cursor-wait'
                          : hasMissingInfo
                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                      }`}
                    >
                      {approvalLoading ? (
                        <span className="flex items-center gap-1"><span className="w-3 h-3 border-2 border-white/50 border-t-white rounded-full animate-spin inline-block" /> Approving…</span>
                      ) : hasMissingInfo ? 'Missing Info' : 'Approve'}
                    </Button>
                    <Button
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); setShowFlagModal(true); }}
                      disabled={approvalLoading}
                      variant="outline"
                      className="h-6 text-xs border-red-200 text-red-600 hover:bg-red-50 px-2"
                    >
                      Flag
                    </Button>
                  </>
                )}
                </div>
              </div>
            )}
            </div>
            </div>
            )}

                {/* Bond block bypass option */}
      {onBypassBondBlock && isInternalUser && (
        <div className="mt-2 pl-7">
          <button
            onClick={(e) => { e.stopPropagation(); onBypassBondBlock(); }}
            className="text-xs text-amber-700 hover:text-amber-900 border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg transition-colors font-medium"
          >
            ⚠ Proceed without bond info
          </button>
        </div>
      )}

      {/* Processing Request Button */}
      {showProcessingButton && status === 'created_for_service' && onRequestProcessing && (
        <div className="mt-2 pl-7">
          <button
            onClick={(e) => { e.stopPropagation(); onRequestProcessing(doc); }}
            className="text-xs font-medium bg-purple-600 hover:bg-purple-700 text-white px-3 py-1.5 rounded-lg transition-colors"
          >
            Request Processing →
          </button>
        </div>
      )}

      {/* Flag Issue Modal */}
      {showFlagModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
            <div className="p-6">
              <h3 className="text-base font-bold text-gray-900 mb-1">Flag Document for Review</h3>
              <p className="text-xs text-gray-500 mb-4">{doc.title}</p>
              <textarea
                autoFocus
                value={flagNote}
                onChange={(e) => setFlagNote(e.target.value)}
                placeholder="Describe the issue or what needs to be corrected…"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-red-200 h-24 mb-3"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => { setShowFlagModal(false); setFlagNote(''); }} size="sm">
                  Cancel
                </Button>
                <Button
                  onClick={handleFlag}
                  disabled={!flagNote.trim() || approvalLoading}
                  className="bg-red-600 hover:bg-red-700 text-white"
                  size="sm"
                >
                  {approvalLoading ? 'Flagging…' : 'Flag Document'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}