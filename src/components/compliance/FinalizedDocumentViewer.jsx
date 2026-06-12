import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Lock, AlertTriangle } from 'lucide-react';
import { renderTexasNoticeTemplate } from './DocumentTemplateRenderer';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { loadSnapshot } from '@/lib/snapshotStorage';

/**
 * Opens a completed document.
 * - If content_snapshot exists: renders the frozen mailed copy exactly.
 * - If not (legacy record): fetches current project/party data and renders
 *   with a disclaimer that this is a reconstruction.
 */
export default function FinalizedDocumentViewer({ document: doc, onClose }) {
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotLoading, setSnapshotLoading] = useState(!!doc?.content_snapshot);

  useEffect(() => {
    if (!doc?.content_snapshot) { setSnapshotLoading(false); return; }
    loadSnapshot(doc.content_snapshot).then(s => {
      setSnapshot(s);
      setSnapshotLoading(false);
    });
  }, [doc?.content_snapshot]);

  const needsFallback = !snapshotLoading && !snapshot;

  // Always call hooks — gated by `enabled`
  const { data: projectArr = [] } = useQuery({
    queryKey: ['fv_project', doc?.project_id],
    queryFn: () => base44.entities.Project.filter({ id: doc.project_id }),
    enabled: needsFallback && !!doc?.project_id,
  });

  const { data: projectParties = [] } = useQuery({
    queryKey: ['fv_project_parties', doc?.project_id],
    queryFn: () => base44.entities.ProjectParty.filter({ project_id: doc.project_id }),
    enabled: needsFallback && !!doc?.project_id,
  });

  const { data: allParties = [] } = useQuery({
    queryKey: ['fv_all_parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
    enabled: needsFallback,
  });

  const { data: orgs = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => base44.entities.Organization.list(),
    enabled: needsFallback,
  });

  // Determine render data
  let renderData = null;
  let isLegacy = false;
  let isLoading = false;

  if (snapshot) {
    renderData = {
      doc_meta: snapshot.doc_meta,
      project: snapshot.project,
      resolvedParties: snapshot.resolvedParties,
      extraValues: snapshot.extraValues,
      organization: snapshot.organization,
    };
  } else if (needsFallback) {
    const project = projectArr[0] || null;
    if (!project) {
      isLoading = true;
    } else {
      isLegacy = true;
      const resolvedParties = projectParties.map(pp => ({
        ...pp,
        party: allParties.find(p => p.id === pp.party_id),
      }));
      renderData = {
        doc_meta: { id: doc.type, title: doc.title },
        project,
        resolvedParties,
        extraValues: {},
        organization: orgs[0] || null,
      };
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-2xl border border-gray-200 w-full max-w-3xl mx-4 flex flex-col max-h-[90vh] overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0 bg-gray-50">
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${isLegacy ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
              <Lock className={`w-3.5 h-3.5 ${isLegacy ? 'text-amber-600' : 'text-green-600'}`} />
              <span className={`text-xs font-semibold ${isLegacy ? 'text-amber-700' : 'text-green-700'}`}>
                {isLegacy ? 'Completed Document' : 'Finalized Mailed Copy'}
              </span>
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-base">{doc?.title}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {isLegacy
                  ? 'Reconstructed from current project data'
                  : 'Locked historical record — exact document as mailed'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Legacy disclaimer */}
        {isLegacy && (
          <div className="px-6 py-3 bg-amber-50 border-b border-amber-100 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              <strong>Legacy record:</strong> This document was completed before snapshot storage was introduced.
              The view below is reconstructed from current project data and may differ slightly from the original mailed version.
            </p>
          </div>
        )}

        {/* Document content */}
        <div className="flex-1 overflow-y-auto bg-gray-100 p-6">
          {(isLoading || snapshotLoading) ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
              Loading document data…
            </div>
          ) : renderData ? (
            <div className="bg-white shadow-lg rounded">
              {renderTexasNoticeTemplate(
                renderData.doc_meta,
                renderData.project,
                renderData.resolvedParties,
                renderData.extraValues,
                renderData.organization
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
              Unable to load document content.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <p className="text-xs text-gray-400 italic">
            {isLegacy
              ? 'Approximate reconstruction — original snapshot unavailable.'
              : 'This document is locked and cannot be modified.'}
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    window.document.body
  );
}