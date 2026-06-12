import React, { useState, useEffect } from 'react';
import { loadSnapshot } from '@/lib/snapshotStorage';
import { renderDocumentTemplate, PreviewWatermark } from './DocumentTemplateRenderer';

export default function SavedDocumentRenderer({ savedDocument, doc, project, resolvedParties, organization }) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    loadSnapshot(savedDocument?.content_snapshot).then(data => {
      if (!cancelled) {
        setSnapshot(data);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) {
        setError(true);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [savedDocument?.content_snapshot]);

  if (loading) {
    return (
      <>
        <PreviewWatermark />
        <div className="relative z-10 bg-white shadow-lg rounded p-8 text-center">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-gray-500">Loading saved document…</p>
        </div>
      </>
    );
  }

  if (error || !snapshot) {
    return (
      <>
        <PreviewWatermark />
        <div className="relative z-10 bg-white shadow-lg rounded p-8">
          <p className="text-sm text-gray-600">Unable to render saved document.</p>
        </div>
      </>
    );
  }

  return (
    <>
      <PreviewWatermark />
      <div className="relative z-10 bg-white shadow-lg rounded">
        <div className="px-4 py-3 bg-blue-50 border-b border-blue-200">
          <p className="text-xs font-semibold text-blue-700">✎ Edited Version — Saved to this file only.</p>
        </div>
        <div className="p-6">
          {snapshot.edited_html ? (
            <div
              className="ql-editor text-xs leading-relaxed"
              dangerouslySetInnerHTML={{ __html: snapshot.edited_html }}
            />
          ) : (
            (() => {
              const savedDoc = snapshot.doc_meta || doc;
              return renderDocumentTemplate(
                savedDoc,
                snapshot.project || project,
                snapshot.resolvedParties || resolvedParties,
                snapshot.extraValues || {},
                snapshot.organization || organization
              );
            })()
          )}
        </div>
      </div>
    </>
  );
}