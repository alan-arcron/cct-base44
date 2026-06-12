import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, Trash2, ZoomIn, X, FileText, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';

function isImage(fileName) {
  return /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(fileName || '');
}

export default function JobsiteResearchImages({ project, canEdit, group, onCountChange }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [editingCaption, setEditingCaption] = useState(null); // imageId
  const [captionDraft, setCaptionDraft] = useState('');
  const [lightbox, setLightbox] = useState(null); // file_url

  const { data: allImages = [] } = useQuery({
    queryKey: ['jobsite_research_images', project.id],
    queryFn: () => base44.entities.JobsiteResearchImage.filter({ project_id: project.id }),
  });

  const images = group ? allImages.filter(i => i.source_group === group) : allImages;

  React.useEffect(() => {
    onCountChange?.(images.length);
  }, [images.length]);

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.JobsiteResearchImage.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jobsite_research_images', project.id] }),
  });

  const updateCaptionMutation = useMutation({
    mutationFn: ({ id, caption }) => base44.entities.JobsiteResearchImage.update(id, { caption }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobsite_research_images', project.id] });
      setEditingCaption(null);
    },
  });

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    const currentUser = await base44.auth.me().catch(() => null);
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.JobsiteResearchImage.create({
        project_id: project.id,
        organization_id: project.organization_id,
        file_url,
        file_name: file.name,
        caption: '',
        source_group: group || null,
        uploaded_by_name: currentUser?.full_name || currentUser?.email || 'Unknown',
        uploaded_by_email: currentUser?.email || '',
      });
    }
    queryClient.invalidateQueries({ queryKey: ['jobsite_research_images', project.id] });
    setUploading(false);
    e.target.value = '';
  };

  return (
    <div className="border border-gray-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">📎 Research Attachments</p>
          <p className="text-xs text-gray-400 mt-0.5">Screenshots, documents, and source proof from research</p>
        </div>
        {canEdit && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : 'Upload Images'}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
          </>
        )}
      </div>

      {images.length === 0 ? (
        <div
          onClick={canEdit ? () => fileInputRef.current?.click() : undefined}
          className={`border-2 border-dashed border-gray-200 rounded-lg p-8 text-center ${canEdit ? 'cursor-pointer hover:border-gray-300 hover:bg-gray-50 transition-colors' : ''}`}
        >
          <Upload className="w-6 h-6 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-400">
            {canEdit ? 'Click to upload screenshots or documents as proof of research findings' : 'No research attachments uploaded yet'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((img) => (
            <div key={img.id} className="group relative border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
              {isImage(img.file_name) ? (
                <div className="relative aspect-video cursor-pointer" onClick={() => setLightbox(img.file_url)}>
                  <img
                    src={img.file_url}
                    alt={img.file_name || 'Research image'}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              ) : (
                <a href={img.file_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 px-3 py-4 hover:bg-gray-100 transition-colors">
                  <FileText className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span className="text-xs text-gray-700 truncate flex-1">{img.file_name || 'Document'}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                </a>
              )}

              {/* Info row */}
              <div className="p-2">
                {editingCaption === img.id ? (
                  <div className="flex gap-1">
                    <Input
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      placeholder="Add caption..."
                      className="h-7 text-xs"
                      autoFocus
                    />
                    <Button size="sm" className="h-7 px-2 text-xs" onClick={() => updateCaptionMutation.mutate({ id: img.id, caption: captionDraft })}>
                      Save
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setEditingCaption(null)}>
                      ✕
                    </Button>
                  </div>
                ) : (
                  <p
                    className={`text-xs truncate ${canEdit ? 'cursor-pointer hover:text-blue-600' : ''} ${img.caption ? 'text-gray-700' : 'text-gray-400 italic'}`}
                    onClick={canEdit ? () => { setEditingCaption(img.id); setCaptionDraft(img.caption || ''); } : undefined}
                  >
                    {img.caption || (canEdit ? 'Add caption...' : 'No caption')}
                  </p>
                )}
                <p className="text-[10px] text-gray-400 mt-0.5">
                  {img.uploaded_by_name && <span>{img.uploaded_by_name} · </span>}
                  {img.created_date && format(new Date(img.created_date), 'MMM d, yyyy')}
                </p>
              </div>

              {/* Delete button */}
              {canEdit && (
                <button
                  onClick={() => deleteMutation.mutate(img.id)}
                  className="absolute top-1.5 right-1.5 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button className="absolute top-4 right-4 text-white" onClick={() => setLightbox(null)}>
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightbox}
            alt="Preview"
            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}