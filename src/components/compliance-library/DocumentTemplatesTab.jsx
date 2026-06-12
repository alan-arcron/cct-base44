import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, FileText, Filter, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

import { COMPLIANCE_TEMPLATE_CATALOG, getCatalogStates, hasBuiltInTemplate } from '@/lib/complianceTemplateCatalog';
import TemplateCard from './TemplateCard';
import TemplateUploadDialog from './TemplateUploadDialog';
import NewTemplateUploadDialog from './NewTemplateUploadDialog';
import TemplatePlaceholdersDialog from './TemplatePlaceholdersDialog';
import TemplatePreviewDialog from './TemplatePreviewDialog';
import TemplateHistoryDialog from './TemplateHistoryDialog';
import EditPlaceholdersDialog from './EditPlaceholdersDialog';
import TemplateSettingsModal from './TemplateSettingsModal';

export default function DocumentTemplatesTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('__all__');
  const [categoryFilter, setCategoryFilter] = useState('__all__');

  // Modal state
  const [uploadTarget, setUploadTarget] = useState(null);
  const [showNewUpload, setShowNewUpload] = useState(false);
  const [placeholderTarget, setPlaceholderTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);  // { template, catalogEntry }
  const [historyTarget, setHistoryTarget] = useState(null);
  const [editPlaceholderTarget, setEditPlaceholderTarget] = useState(null); // template record
  const [settingsTarget, setSettingsTarget] = useState(null); // { template, catalogEntry }

  // Fetch all template records
  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['compliance-doc-templates'],
    queryFn: () => base44.entities.ComplianceDocTemplate.list('-created_date', 500),
  });

  // Merge catalog states with any custom-uploaded template states
  const states = useMemo(() => {
    const catalogStates = new Set(getCatalogStates());
    templates.forEach(t => {
      if (t.state_code && t.state_code !== 'ALL') catalogStates.add(t.state_code);
    });
    return [...catalogStates].sort();
  }, [templates]);
  const categories = useMemo(() => {
    const cats = new Set(COMPLIANCE_TEMPLATE_CATALOG.map(c => c.category));
    return [...cats].sort();
  }, []);

  // Filter catalog
  const filteredCatalog = useMemo(() => {
    return COMPLIANCE_TEMPLATE_CATALOG.filter(entry => {
      const matchState = stateFilter === '__all__' || entry.stateCode === stateFilter;
      const matchCat = categoryFilter === '__all__' || entry.category === categoryFilter;
      const matchSearch = !search ||
        entry.name.toLowerCase().includes(search.toLowerCase()) ||
        entry.templateCode.toLowerCase().includes(search.toLowerCase());
      return matchState && matchCat && matchSearch;
    });
  }, [stateFilter, categoryFilter, search]);

  // Helper: get all versions for a catalog entry
  const getVersions = (entry) => {
    return templates.filter(
      t => t.template_code === entry.templateCode && t.state_code === entry.stateCode
    );
  };

  // Helper: get active template for a catalog entry
  const getActive = (entry) => {
    return getVersions(entry).find(t => t.is_active) || null;
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['compliance-doc-templates'] });

  const handleDownload = (template) => {
    if (template?.file_url) {
      const a = document.createElement('a');
      a.href = template.file_url;
      a.download = template.file_name || 'template';
      a.target = '_blank';
      a.click();
    }
  };

  const handleReactivate = async (version) => {
    // Deactivate current active
    const allVersions = templates.filter(t => t.template_code === version.template_code && t.state_code === version.state_code);
    for (const v of allVersions) {
      if (v.is_active && v.id !== version.id) {
        await base44.entities.ComplianceDocTemplate.update(v.id, { is_active: false });
      }
    }
    await base44.entities.ComplianceDocTemplate.update(version.id, { is_active: true });
    toast.success(`v${version.version} reactivated`);
    refresh();
    setHistoryTarget(null);
  };

  // Group filtered catalog by state
  const groupedByState = useMemo(() => {
    const map = {};
    filteredCatalog.forEach(entry => {
      const key = entry.stateCode === 'ALL' ? 'Generic / Multi-State' : entry.stateCode;
      if (!map[key]) map[key] = [];
      map[key].push(entry);
    });
    return map;
  }, [filteredCatalog]);

  // Custom uploaded templates that aren't in the catalog — grouped into state sections
  const customByState = useMemo(() => {
    const catalogKeys = new Set(COMPLIANCE_TEMPLATE_CATALOG.map(c => `${c.stateCode}-${c.templateCode}`));
    const seen = new Set();
    const map = {};
    templates.forEach(t => {
      const key = `${t.state_code}-${t.template_code}`;
      if (catalogKeys.has(key)) return;
      if (seen.has(key)) return;
      if (!t.is_active) return;
      seen.add(key);
      // Apply search filter
      if (search && !t.doc_name?.toLowerCase().includes(search.toLowerCase()) && !t.template_code?.toLowerCase().includes(search.toLowerCase())) return;
      if (stateFilter !== '__all__' && t.state_code !== stateFilter && t.state_code !== 'ALL') return;
      if (categoryFilter !== '__all__') return; // custom templates have no catalog category
      const stateKey = t.state_code === 'ALL' ? 'Generic / Multi-State' : t.state_code;
      if (!map[stateKey]) map[stateKey] = [];
      map[stateKey].push(t);
    });
    return map;
  }, [templates, search, stateFilter, categoryFilter]);

  // All state keys across both catalog and custom uploads
  const allStateKeys = useMemo(() => {
    const catalogStates = new Set(Object.keys(groupedByState));
    Object.keys(customByState).forEach(k => catalogStates.add(k));
    // Sort: Generic last, rest alphabetically
    return [...catalogStates].sort((a, b) => {
      if (a === 'Generic / Multi-State') return 1;
      if (b === 'Generic / Multi-State') return -1;
      return a.localeCompare(b);
    });
  }, [groupedByState, customByState]);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-end">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or code…" className="pl-9 text-sm" />
        </div>
        <Button onClick={() => setShowNewUpload(true)} size="sm" className="bg-emerald-600 hover:bg-emerald-700 gap-1.5 h-9">
          <Plus className="w-3.5 h-3.5" /> Upload New Template
        </Button>
        <div>
          <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">State</label>
          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger className="w-[140px] text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">All States</SelectItem>
              {states.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
              <SelectItem value="ALL" className="text-xs">Generic</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">Category</label>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[180px] text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">All Categories</SelectItem>
              {categories.map(c => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-xs text-gray-500">
        <span><strong className="text-gray-800">{COMPLIANCE_TEMPLATE_CATALOG.length}</strong> document types in catalog</span>
        <span><strong className="text-gray-800">{COMPLIANCE_TEMPLATE_CATALOG.filter(e => hasBuiltInTemplate(e)).length}</strong> built-in</span>
        <span><strong className="text-gray-800">{templates.filter(t => t.is_active).length}</strong> uploaded overrides</span>
        <span><strong className="text-gray-800">{filteredCatalog.length}</strong> showing</span>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Loading templates…</div>
      ) : (
        <>
          {allStateKeys.map(stateLabel => {
            const catalogEntries = groupedByState[stateLabel] || [];
            const customEntries = customByState[stateLabel] || [];
            const totalCount = catalogEntries.length + customEntries.length;
            if (totalCount === 0) return null;
            return (
              <div key={stateLabel}>
                <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-400" />
                  {stateLabel}
                  <span className="text-xs font-normal text-gray-400">({totalCount} documents)</span>
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
                  {catalogEntries.map(entry => {
                    const key = `${entry.stateCode}-${entry.templateCode}`;
                    const versions = getVersions(entry);
                    const active = getActive(entry);
                    return (
                      <TemplateCard
                        key={key}
                        catalogEntry={entry}
                        activeTemplate={active}
                        versionCount={versions.length}
                        hasBuiltIn={hasBuiltInTemplate(entry)}
                        onUpload={() => setUploadTarget(entry)}
                        onPreview={() => active && setPreviewTarget({ template: active, catalogEntry: entry })}
                        onDownload={() => handleDownload(active)}
                        onPlaceholders={() => setPlaceholderTarget(entry)}
                        onEditPlaceholders={active ? () => setEditPlaceholderTarget(active) : undefined}
                        onHistory={() => setHistoryTarget(entry)}
                        onSettings={() => setSettingsTarget({ template: active, catalogEntry: entry })}
                        usageStats={active ? { times_used: active.times_used, last_used_at: active.last_used_at, last_used_project: active.last_used_project } : null}
                      />
                    );
                  })}
                  {customEntries.map(t => {
                    const syntheticEntry = { templateCode: t.template_code, name: t.doc_name, stateCode: t.state_code, category: 'Custom', placeholders: [] };
                    const versions = templates.filter(v => v.template_code === t.template_code && v.state_code === t.state_code);
                    return (
                      <TemplateCard
                        key={t.id}
                        catalogEntry={syntheticEntry}
                        activeTemplate={t}
                        versionCount={versions.length}
                        hasBuiltIn={false}
                        onUpload={() => setUploadTarget(syntheticEntry)}
                        onPreview={() => setPreviewTarget({ template: t, catalogEntry: syntheticEntry })}
                        onDownload={() => handleDownload(t)}
                        onPlaceholders={() => setPlaceholderTarget(syntheticEntry)}
                        onEditPlaceholders={() => setEditPlaceholderTarget(t)}
                        onHistory={() => setHistoryTarget(syntheticEntry)}
                        onSettings={() => setSettingsTarget({ template: t, catalogEntry: syntheticEntry })}
                        usageStats={{ times_used: t.times_used, last_used_at: t.last_used_at, last_used_project: t.last_used_project }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* Modals */}
      {showNewUpload && (
        <NewTemplateUploadDialog
          currentUser={user}
          onClose={() => setShowNewUpload(false)}
          onSaved={() => { setShowNewUpload(false); refresh(); }}
        />
      )}
      {uploadTarget && (
        <TemplateUploadDialog
          catalogEntry={uploadTarget}
          existingTemplate={getActive(uploadTarget)}
          allVersions={getVersions(uploadTarget)}
          currentUser={user}
          onClose={() => setUploadTarget(null)}
          onSaved={() => { setUploadTarget(null); refresh(); }}
        />
      )}
      {placeholderTarget && (
        <TemplatePlaceholdersDialog
          catalogEntry={placeholderTarget}
          onClose={() => setPlaceholderTarget(null)}
        />
      )}
      {previewTarget && (
        <TemplatePreviewDialog
          template={previewTarget.template}
          catalogEntry={previewTarget.catalogEntry}
          onClose={() => setPreviewTarget(null)}
          onDownload={() => handleDownload(previewTarget.template)}
        />
      )}
      {editPlaceholderTarget && (
        <EditPlaceholdersDialog
          template={editPlaceholderTarget}
          onClose={() => setEditPlaceholderTarget(null)}
          onSaved={() => { setEditPlaceholderTarget(null); refresh(); }}
        />
      )}
      {settingsTarget && (
        <TemplateSettingsModal
          template={settingsTarget.template}
          catalogEntry={settingsTarget.catalogEntry}
          onClose={() => setSettingsTarget(null)}
          onSaved={() => { setSettingsTarget(null); refresh(); }}
        />
      )}
      {historyTarget && (
        <TemplateHistoryDialog
          catalogEntry={historyTarget}
          versions={getVersions(historyTarget)}
          onClose={() => setHistoryTarget(null)}
          onPreview={(v) => {
            setHistoryTarget(null);
            const entry = historyTarget;
            setPreviewTarget({ template: v, catalogEntry: entry });
          }}
          onDownload={handleDownload}
          onActivate={handleReactivate}
        />
      )}
    </div>
  );
}