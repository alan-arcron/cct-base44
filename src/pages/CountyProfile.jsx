import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { 
  ArrowLeft, MapPin, Phone, Globe, FileText, DollarSign, 
  Upload, ExternalLink, AlertTriangle, StickyNote, Link as LinkIcon,
  Mail, Trash2, Plus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { isResearcher, isCompliance, isCRM, isAdmin, isMasterAdmin } from '@/lib/rbac';

export default function CountyProfile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const params = new URLSearchParams(window.location.search);
  const countyId = params.get('id');

  const [uploading, setUploading] = useState(false);
  const [editingFees, setEditingFees] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [feesValue, setFeesValue] = useState('');
  const [notesValue, setNotesValue] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkType, setNewLinkType] = useState('research');

  const { data: county } = useQuery({
    queryKey: ['county_recorder', countyId],
    queryFn: () => base44.entities.CountyRecorder.filter({ id: countyId }),
    select: (res) => Array.isArray(res) ? res[0] : res,
    enabled: !!countyId,
  });

  const { data: enrichment } = useQuery({
    queryKey: ['county_enrichment', countyId],
    queryFn: () => base44.entities.CountyLibraryEnrichment.filter({ county_recorder_id: countyId }),
    select: (res) => Array.isArray(res) ? res[0] : res,
    enabled: !!countyId,
  });

  const createEnrichmentMutation = useMutation({
    mutationFn: (data) => base44.entities.CountyLibraryEnrichment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['county_enrichment', countyId] });
    },
  });

  const updateEnrichmentMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CountyLibraryEnrichment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['county_enrichment', countyId] });
    },
  });

  const canEdit = isCRM(user) || isAdmin(user) || isMasterAdmin(user);
  const canViewRejects = !isResearcher(user);
  const canViewNotes = !isResearcher(user);
  const showResearchLinks = !isCompliance(user);

  const formatPhone = (phone) => {
    if (!phone) return '—';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  const handleFileUpload = async (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      const newFile = {
        file_name: file.name,
        file_url,
        uploaded_by: user?.email || 'unknown',
        uploaded_date: new Date().toISOString(),
      };

      if (type === 'reject') {
        newFile.reject_reason = '';
        newFile.reject_date = new Date().toISOString().split('T')[0];
      } else if (type === 'document') {
        newFile.document_type = 'general';
      }

      const currentData = enrichment || { county_recorder_id: countyId };
      const fieldName = type === 'cover' ? 'cover_sheets' : type === 'document' ? 'county_documents' : 'past_rejects';
      const updated = {
        ...currentData,
        [fieldName]: [...(currentData[fieldName] || []), newFile],
      };

      if (enrichment?.id) {
        await updateEnrichmentMutation.mutateAsync({ id: enrichment.id, data: updated });
      } else {
        await createEnrichmentMutation.mutateAsync(updated);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSaveFees = async () => {
    const data = enrichment?.id 
      ? { id: enrichment.id, data: { recording_fees: feesValue } }
      : { county_recorder_id: countyId, recording_fees: feesValue };

    if (enrichment?.id) {
      await updateEnrichmentMutation.mutateAsync(data);
    } else {
      await createEnrichmentMutation.mutateAsync(data);
    }
    setEditingFees(false);
  };

  const handleSaveNotes = async () => {
    const data = enrichment?.id
      ? { id: enrichment.id, data: { internal_notes: notesValue } }
      : { county_recorder_id: countyId, internal_notes: notesValue };

    if (enrichment?.id) {
      await updateEnrichmentMutation.mutateAsync(data);
    } else {
      await createEnrichmentMutation.mutateAsync(data);
    }
    setEditingNotes(false);
  };

  const handleAddLink = async () => {
    if (!newLinkLabel || !newLinkUrl) return;

    const currentData = enrichment || { county_recorder_id: countyId };
    const newLink = { label: newLinkLabel, url: newLinkUrl, link_type: newLinkType };
    const updated = {
      ...currentData,
      additional_links: [...(currentData.additional_links || []), newLink],
    };

    if (enrichment?.id) {
      await updateEnrichmentMutation.mutateAsync({ id: enrichment.id, data: updated });
    } else {
      await createEnrichmentMutation.mutateAsync(updated);
    }

    setNewLinkLabel('');
    setNewLinkUrl('');
    setNewLinkType('research');
  };

  const handleDeleteFile = async (type, index) => {
    if (!enrichment?.id) return;

    const fieldName = type === 'cover' ? 'cover_sheets' : type === 'document' ? 'county_documents' : 'past_rejects';
    const updated = {
      ...enrichment,
      [fieldName]: enrichment[fieldName].filter((_, i) => i !== index),
    };

    await updateEnrichmentMutation.mutateAsync({ id: enrichment.id, data: updated });
  };

  if (!county) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <p className="text-gray-400">Loading county...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-900">{county.county_name}, {county.state_abbr}</span>
      </div>

      <div className="p-8 max-w-[1200px] space-y-6">
        {/* Basic Info */}
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-teal-600" />
            Basic Information
          </h2>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">State</p>
              <p className="text-sm text-gray-900">{county.state_name} ({county.state_abbr})</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">County</p>
              <p className="text-sm text-gray-900">{county.county_name}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Address</p>
              <p className="text-sm text-gray-900">{county.address || '—'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Phone</p>
              <p className="text-sm text-gray-900">{formatPhone(county.phone)}</p>
            </div>
            {county.email && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Email</p>
                <a href={`mailto:${county.email}`} className="text-sm text-blue-600 hover:underline">{county.email}</a>
              </div>
            )}
            {county.website && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Website</p>
                <a href={county.website} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                  Visit Website <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {county.cities_served && county.cities_served.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Cities Served</p>
              <div className="flex flex-wrap gap-1.5">
                {county.cities_served.map((city, idx) => (
                  <span key={idx} className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded">
                    {city}
                  </span>
                ))}
              </div>
            </div>
          )}

          {county.filing_tips && county.filing_tips.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Filing Tips</p>
              <ul className="space-y-1.5">
                {county.filing_tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="text-amber-500 mt-1">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Links */}
        {showResearchLinks && (
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Globe className="w-5 h-5 text-purple-600" />
              Links & Resources
            </h2>
            <div className="space-y-3">
              {county.source_url && (
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-gray-400" />
                  <a href={county.source_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                    Source Reference
                  </a>
                </div>
              )}
              {enrichment?.additional_links?.map((link, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-gray-400" />
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                      {link.label}
                    </a>
                    <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">{link.link_type}</span>
                  </div>
                  {canEdit && (
                    <button onClick={() => handleDeleteFile('link', idx)} className="text-xs text-red-600 hover:text-red-700">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="grid grid-cols-3 gap-2">
                    <Input placeholder="Label" value={newLinkLabel} onChange={(e) => setNewLinkLabel(e.target.value)} />
                    <Input placeholder="URL" value={newLinkUrl} onChange={(e) => setNewLinkUrl(e.target.value)} />
                    <div className="flex gap-2">
                      <select 
                        value={newLinkType} 
                        onChange={(e) => setNewLinkType(e.target.value)}
                        className="flex-1 h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      >
                        <option value="research">Research</option>
                        <option value="recording">Recording</option>
                        <option value="compliance">Compliance</option>
                        <option value="other">Other</option>
                      </select>
                      <Button size="sm" onClick={handleAddLink}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recording Info */}
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-600" />
              Recording Information
            </h2>
            {canEdit && !editingFees && (
              <Button size="sm" variant="outline" onClick={() => { setEditingFees(true); setFeesValue(enrichment?.recording_fees || ''); }}>
                Edit
              </Button>
            )}
          </div>
          {editingFees ? (
            <div className="space-y-3">
              <Textarea 
                value={feesValue} 
                onChange={(e) => setFeesValue(e.target.value)}
                placeholder="Enter recording fees and pricing details..."
                className="h-32"
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditingFees(false)}>Cancel</Button>
                <Button size="sm" onClick={handleSaveFees}>Save</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{enrichment?.recording_fees || 'No recording fee information available.'}</p>
          )}
        </div>

        {/* Documents */}
        {!isResearcher(user) && (
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Documents
            </h2>
            
            {/* Cover Sheets */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-700">Cover Sheets</p>
                {canEdit && (
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'cover')} disabled={uploading} />
                    <Button size="sm" variant="outline" disabled={uploading}>
                      <Upload className="w-3 h-3 mr-1.5" /> Upload
                    </Button>
                  </label>
                )}
              </div>
              {enrichment?.cover_sheets?.length > 0 ? (
                <div className="space-y-2">
                  {enrichment.cover_sheets.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <a href={file.file_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                        {file.file_name}
                      </a>
                      {canEdit && (
                        <button onClick={() => handleDeleteFile('cover', idx)} className="text-xs text-red-600 hover:text-red-700">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">No cover sheets uploaded</p>
              )}
            </div>

            {/* County Documents */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-700">County-Specific Documents</p>
                {canEdit && (
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'document')} disabled={uploading} />
                    <Button size="sm" variant="outline" disabled={uploading}>
                      <Upload className="w-3 h-3 mr-1.5" /> Upload
                    </Button>
                  </label>
                )}
              </div>
              {enrichment?.county_documents?.length > 0 ? (
                <div className="space-y-2">
                  {enrichment.county_documents.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <a href={file.file_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                        {file.file_name}
                      </a>
                      {canEdit && (
                        <button onClick={() => handleDeleteFile('document', idx)} className="text-xs text-red-600 hover:text-red-700">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">No county documents uploaded</p>
              )}
            </div>
          </div>
        )}

        {/* Reject History */}
        {canViewRejects && (
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Past Rejects
              </h2>
              {canEdit && (
                <label className="cursor-pointer">
                  <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'reject')} disabled={uploading} />
                  <Button size="sm" variant="outline" disabled={uploading}>
                    <Upload className="w-3 h-3 mr-1.5" /> Upload Reject
                  </Button>
                </label>
              )}
            </div>
            {enrichment?.past_rejects?.length > 0 ? (
              <div className="space-y-3">
                {enrichment.past_rejects.map((reject, idx) => (
                  <div key={idx} className="p-3 bg-red-50 border border-red-100 rounded">
                    <div className="flex items-center justify-between mb-2">
                      <a href={reject.file_url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-red-700 hover:underline">
                        {reject.file_name}
                      </a>
                      {canEdit && (
                        <button onClick={() => handleDeleteFile('reject', idx)} className="text-xs text-red-600 hover:text-red-700">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {reject.reject_reason && (
                      <p className="text-xs text-red-600">{reject.reject_reason}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">{reject.reject_date}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">No reject records</p>
            )}
          </div>
        )}

        {/* Internal Notes */}
        {canViewNotes && (
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <StickyNote className="w-5 h-5 text-amber-600" />
                Internal Notes
              </h2>
              {canEdit && !editingNotes && (
                <Button size="sm" variant="outline" onClick={() => { setEditingNotes(true); setNotesValue(enrichment?.internal_notes || ''); }}>
                  Edit
                </Button>
              )}
            </div>
            {editingNotes ? (
              <div className="space-y-3">
                <Textarea 
                  value={notesValue} 
                  onChange={(e) => setNotesValue(e.target.value)}
                  placeholder="Add internal notes about this county..."
                  className="h-32"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingNotes(false)}>Cancel</Button>
                  <Button size="sm" onClick={handleSaveNotes}>Save</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{enrichment?.internal_notes || 'No internal notes.'}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}