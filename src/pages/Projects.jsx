import React, { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MapPin, FolderKanban, ChevronRight, Building2 } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { useSubsidiaries, isProjectVisible } from '@/hooks/useSubsidiaries';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const STATUS_STYLES = {
  future: 'bg-purple-50 text-purple-700 border-purple-200',
  active: 'bg-teal-50 text-teal-700 border-teal-200',
  on_hold: 'bg-amber-50 text-amber-700 border-amber-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
};

const STATUS_LABELS = {
  future: 'Future',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const WORKFLOW_STYLES = {
  research_in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  in_research_queue: 'bg-blue-50 text-blue-700 border-blue-200',
  in_research: 'bg-purple-50 text-purple-700 border-purple-200',
  pending_team_lead_review: 'bg-orange-50 text-orange-700 border-orange-200',
  ready_for_compliance: 'bg-green-50 text-green-700 border-green-200',
};

const WORKFLOW_LABELS = {
  research_in_progress: 'Research in Progress',
  in_research_queue: 'In Queue',
  in_research: 'In Research',
  pending_team_lead_review: 'Pending Review',
  ready_for_compliance: 'Ready',
};

const FILTER_TABS = [
  { key: 'all', label: 'All Projects' },
  { key: 'active', label: 'Active' },
  { key: 'future', label: 'Future' },
  { key: 'on_hold', label: 'On Hold' },
  { key: 'completed', label: 'Completed' },
];

export default function Projects() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const [showDialog, setShowDialog] = useState(false);
  const [activeFilter, setActiveFilter] = useState('active');
  const [search, setSearch] = useState('');
  const [subsidiaryFilter, setSubsidiaryFilter] = useState('all');
  const [form, setForm] = useState({ name: '', address: '', city: '', state: '', zip: '', status: 'active', total_contract_value: '', subsidiary_id: '' });
  const [showAddSubModal, setShowAddSubModal] = useState(false);
  const [newSubForm, setNewSubForm] = useState({ name: '', address: '', city: '', state: '', zip: '', phone: '' });
  const [addingSubsidiary, setAddingSubsidiary] = useState(false);
  const queryClient = useQueryClient();

  // Permission: only owner/admin clients can add subsidiaries
  const canAddSubsidiary = user?.role === 'admin' || user?.role === 'owner';

  const { subsidiaries, allSubsidiaries, includesParent } = useSubsidiaries(user);

  // On dialog open, default subsidiary_id to '' (parent)
  const openNewProject = () => {
    setForm({ name: '', address: '', city: '', state: '', zip: '', status: 'active', total_contract_value: '', subsidiary_id: '' });
    setShowDialog(true);
  };

  const { data: orgData = [] } = useQuery({
    queryKey: ['my-organization'],
    queryFn: () => base44.entities.Organization.list(),
    select: d => Array.isArray(d) ? d : [d],
  });
  const myOrg = user?.organization_id
    ? orgData.find(o => o.id === user.organization_id) || orgData[0]
    : orgData[0];

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 100),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Project.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setShowDialog(false);
      setForm({ name: '', address: '', city: '', state: '', zip: '', status: 'active', total_contract_value: '', subsidiary_id: '' });
    },
  });

  const accessibleSubIds = subsidiaries.map(s => s.id);

  const filteredProjects = projects
    .filter(p => myOrg ? p.organization_id === myOrg.id : false)
    .filter(p => isProjectVisible(p, user, accessibleSubIds, includesParent))
    .filter(p => {
      if (subsidiaryFilter === 'all') return true;
      if (subsidiaryFilter === '__parent__') return !p.subsidiary_id;
      return p.subsidiary_id === subsidiaryFilter;
    })
    .filter(p => activeFilter === 'all' || p.status === activeFilter)
    .filter(p => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.city?.toLowerCase().includes(q) ||
        p.state?.toLowerCase().includes(q) ||
        p.address?.toLowerCase().includes(q)
      );
    });

  const handleSubmit = () => {
    createMutation.mutate({
      ...form,
      organization_id: myOrg?.id,
      subsidiary_id: form.subsidiary_id || undefined,
      total_contract_value: form.total_contract_value ? parseFloat(form.total_contract_value) : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* Top bar */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900">Projects</h1>
          <p className="text-xs text-gray-400">Manage construction projects and track compliance</p>
        </div>
        <Button
          onClick={openNewProject}
          className="bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628] font-semibold"
        >
          <Plus className="w-4 h-4 mr-2" /> New Project
        </Button>
      </div>

      <div className="px-8 py-6 max-w-[1200px]">
        {/* Filter bar */}
        <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1">
            {FILTER_TABS.map(tab => {
              const baseFiltered = projects
                .filter(p => myOrg ? p.organization_id === myOrg.id : false)
                .filter(p => isProjectVisible(p, user, accessibleSubIds, includesParent))
                .filter(p => subsidiaryFilter === 'all' ? true : subsidiaryFilter === '__parent__' ? !p.subsidiary_id : p.subsidiary_id === subsidiaryFilter);
              const count = tab.key === 'all' ? baseFiltered.length : baseFiltered.filter(p => p.status === tab.key).length;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveFilter(tab.key)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                    activeFilter === tab.key
                      ? 'bg-gray-900 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  {tab.label}
                  <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${
                    activeFilter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {(allSubsidiaries.length > 0 || includesParent) && (
              <select
                value={subsidiaryFilter}
                onChange={e => setSubsidiaryFilter(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-gray-400 bg-white"
              >
                <option value="all">All Entities</option>
                {includesParent && <option value="__parent__">{myOrg?.name} (Parent)</option>}
                {subsidiaries.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="border border-gray-200 rounded-xl px-3.5 py-2 text-sm outline-none focus:border-gray-400 bg-white w-56"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
            <p className="text-sm text-gray-400">Loading projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-12 flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
              <FolderKanban className="w-7 h-7 text-gray-400" />
            </div>
            <div className="text-center">
              <p className="text-base font-semibold text-gray-700">
                {search || activeFilter !== 'all' ? 'No matching projects' : 'No projects yet'}
              </p>
              <p className="text-sm text-gray-400 mt-1">
                {search || activeFilter !== 'all'
                  ? 'Try adjusting your filter or search term.'
                  : 'Create your first project to begin tracking compliance and financials.'}
              </p>
            </div>
            {!search && activeFilter === 'all' && (
              <Button
                onClick={openNewProject}
                className="bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628] font-semibold mt-2"
              >
                <Plus className="w-4 h-4 mr-2" /> Create Project
              </Button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_32px] gap-4 px-5 py-3 border-b border-gray-100 bg-gray-50">
              {['Project', 'Location', 'Status', 'Contract Value', 'Created', ''].map(h => (
                <p key={h} className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</p>
              ))}
            </div>

            {/* Project rows */}
            {filteredProjects.map((project, idx) => (
              <div
                key={project.id}
                onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                className={`grid grid-cols-[2fr_1fr_1fr_1fr_1fr_32px] gap-4 px-5 py-4 items-center cursor-pointer hover:bg-gray-50 transition-colors ${idx < filteredProjects.length - 1 ? 'border-b border-gray-100' : ''}`}
              >
                {/* Project name */}
                <div>
                  <p className="text-sm font-semibold text-gray-900">{project.name}</p>
                  {project.subsidiary_id && (() => {
                    const sub = allSubsidiaries.find(s => s.id === project.subsidiary_id);
                    return sub ? <p className="text-[10px] text-blue-600 font-medium flex items-center gap-1"><Building2 className="w-2.5 h-2.5" />{sub.name}</p> : null;
                  })()}
                  {project.address && (
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {project.address}
                    </p>
                  )}
                </div>

                {/* Location */}
                <p className="text-sm text-gray-600">
                  {[project.city, project.state].filter(Boolean).join(', ') || '—'}
                </p>

                {/* Status */}
                <div className="flex flex-col gap-1">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border w-fit ${STATUS_STYLES[project.status] || STATUS_STYLES.active}`}>
                    {STATUS_LABELS[project.status] || project.status}
                  </span>
                  {project.workflow_status && WORKFLOW_LABELS[project.workflow_status] && (
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border w-fit ${WORKFLOW_STYLES[project.workflow_status] || 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                      {WORKFLOW_LABELS[project.workflow_status]}
                    </span>
                  )}
                </div>

                {/* Contract value */}
                <p className="text-sm font-semibold text-gray-800">
                  {project.total_contract_value ? `$${project.total_contract_value.toLocaleString()}` : '—'}
                </p>

                {/* Created date */}
                <p className="text-sm text-gray-400">
                  {project.created_date ? format(new Date(project.created_date), 'MMM d, yyyy') : '—'}
                </p>

                {/* Chevron */}
                <ChevronRight className="w-4 h-4 text-gray-300" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Project Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Project</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            {/* Submitting Entity — always shown, defaults to parent */}
            <div>
              <Label>Submitting Entity *</Label>
              <Select
                value={form.subsidiary_id || '__parent__'}
                onValueChange={v => {
                  if (v === '__add_new__') {
                    setShowAddSubModal(true);
                  } else {
                    setForm({ ...form, subsidiary_id: v === '__parent__' ? '' : v });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__parent__">{myOrg?.name || 'Parent Company'}</SelectItem>
                  {subsidiaries.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                  {canAddSubsidiary && (
                    <SelectItem value="__add_new__" className="text-teal-600 font-medium border-t mt-1 pt-1">
                      + Add New Subsidiary
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-400 mt-1">
                The legal entity submitting this project. Defaults to the parent company.
              </p>
            </div>

            <div>
              <Label>Project Name *</Label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Downtown Office Complex" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>City</Label>
                <Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label>State *</Label>
                <Select value={form.state} onValueChange={v => setForm({ ...form, state: v })}>
                  <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                  <SelectContent>
                    {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Address</Label>
              <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <Label>Contract Value</Label>
              <Input type="number" value={form.total_contract_value} onChange={e => setForm({ ...form, total_contract_value: e.target.value })} placeholder="0.00" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
              <Button
                onClick={handleSubmit}
                disabled={!form.name || !form.state || createMutation.isPending}
                className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]"
              >
                Create Project
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick-Add Subsidiary Modal */}
      <Dialog open={showAddSubModal} onOpenChange={setShowAddSubModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Subsidiary</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <p className="text-xs text-gray-400">Create a new subsidiary entity under {myOrg?.name}. Once saved, it will be selected automatically.</p>
            <div>
              <Label>Entity Name *</Label>
              <Input value={newSubForm.name} onChange={e => setNewSubForm({ ...newSubForm, name: e.target.value })} placeholder="e.g. ABC Construction - East Division" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>City</Label>
                <Input value={newSubForm.city} onChange={e => setNewSubForm({ ...newSubForm, city: e.target.value })} />
              </div>
              <div>
                <Label>State</Label>
                <Select value={newSubForm.state} onValueChange={v => setNewSubForm({ ...newSubForm, state: v })}>
                  <SelectTrigger><SelectValue placeholder="State" /></SelectTrigger>
                  <SelectContent>
                    {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Address</Label>
              <Input value={newSubForm.address} onChange={e => setNewSubForm({ ...newSubForm, address: e.target.value })} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={newSubForm.phone} onChange={e => setNewSubForm({ ...newSubForm, phone: e.target.value })} placeholder="(555) 000-0000" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => { setShowAddSubModal(false); }}>Cancel</Button>
              <Button
                disabled={!newSubForm.name || addingSubsidiary}
                onClick={async () => {
                  setAddingSubsidiary(true);
                  const created = await base44.entities.Subsidiary.create({
                    ...newSubForm,
                    organization_id: myOrg?.id,
                    is_active: true,
                  });
                  await queryClient.invalidateQueries();
                  setForm(f => ({ ...f, subsidiary_id: created.id }));
                  setNewSubForm({ name: '', address: '', city: '', state: '', zip: '', phone: '' });
                  setShowAddSubModal(false);
                  setAddingSubsidiary(false);
                }}
                className="bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
              >
                {addingSubsidiary ? 'Saving...' : 'Save & Select'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}