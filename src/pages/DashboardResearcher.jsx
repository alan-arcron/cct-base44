import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { getApplicableDocuments } from '../components/compliance/complianceRules';
import { createPageUrl } from '@/utils';
import { Search, AlertCircle, CheckCircle2, Clock, ChevronRight, Zap, RotateCcw, MessageSquare, Archive } from 'lucide-react';
import { differenceInDays, format } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Input } from '@/components/ui/input';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import CompletedFilesSection from '@/components/researcher/CompletedFilesSection';

// Priority categories
const PRIORITY = {
  RUSH: 'RUSH',       // 0-7 days
  UPCOMING: 'UPCOMING', // 8-14 days
  STANDARD: 'STANDARD', // 15+ days
};

// Color coding
const getDeadlineColor = (days) => {
  if (days < 0) return 'text-red-600 bg-red-50 border-red-200';
  if (days <= 7) return 'text-red-600 bg-red-50 border-red-200';
  if (days <= 14) return 'text-orange-600 bg-orange-50 border-orange-200';
  return 'text-green-600 bg-green-50 border-green-200';
};

const getCardBorderColor = (days) => {
  if (days < 0) return 'border-l-4 border-l-red-500';
  if (days <= 7) return 'border-l-4 border-l-red-500';
  if (days <= 14) return 'border-l-4 border-l-orange-500';
  return 'border-l-4 border-l-green-500';
};

const getPriorityCategory = (days) => {
  if (days <= 7) return PRIORITY.RUSH;
  if (days <= 14) return PRIORITY.UPCOMING;
  return PRIORITY.STANDARD;
};

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function DashboardResearcher() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const [actionLoading, setActionLoading] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'completed'

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 200) });
  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: allDeadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 500) });
  const { data: allAuditEvents = [] } = useQuery({ queryKey: ['researcher-audit-events'], queryFn: () => base44.entities.AuditEvent.filter({ action: 'CRM_SENT_BACK_TO_RESEARCH' }, '-created_date', 200) });

  const ACTIVE_RESEARCH_STATUSES = ['in_research_queue', 'in_research', 'research_in_progress'];
  const myProjects = allProjects.filter(p =>
    p.assigned_researcher === user?.email &&
    ACTIVE_RESEARCH_STATUSES.includes(p.workflow_status)
  );

  // Completed files: assigned to me but research phase is done
  const COMPLETED_RESEARCH_STATUSES = [
    'pending_crm_review', 'ready_for_compliance',
    'client_document_creation', 'ready_to_mail', 'in_compliance',
    'pending_client_review', 'compliance_post_signature',
    'submitted_for_recording', 'recording_complete', 'completed',
  ];
  const completedProjects = useMemo(() => {
    return allProjects
      .filter(p => p.assigned_researcher === user?.email && COMPLETED_RESEARCH_STATUSES.includes(p.workflow_status))
      .sort((a, b) => new Date(b.updated_date || b.created_date) - new Date(a.updated_date || a.created_date));
  }, [allProjects, user?.email]);

  // Enrich projects with deadline info and priority
  const enrichedProjects = useMemo(() => {
    return myProjects.map(p => {
      const pp = allProjectParties.find(x => x.project_id === p.id && x.is_primary_customer);
      const primaryCustomer = pp ? allParties.find(x => x.id === pp.party_id) : null;
      const clientName = '—';

      // Determine first applicable deadline from compliance rules engine
      // Only consider REQUIRED docs with a statutory deadline that are not yet completed
      const completedDocTypes = new Set(
        (allDeadlines || []).filter(d => d.project_id === p.id && d.status === 'completed').map(d => d.type)
      );

      const isPublic = ['public', 'dot', 'federal'].includes(p.project_type?.toLowerCase())
        || allProjectParties.some(pp2 => pp2.project_id === p.id && pp2.role_on_project === 'surety');

      let firstApplicableDeadline = null;
      try {
        const projectPPs = allProjectParties.filter(pp2 => pp2.project_id === p.id);
        const docs = getApplicableDocuments(p, projectPPs, isPublic);
        // Filter: required only, has a deadline, not completed
        const requiredWithDeadlines = docs.filter(d =>
          d.required &&
          d.deadline &&
          !completedDocTypes.has(d.id) &&
          !completedDocTypes.has(d.type)
        );
        // Pick earliest
        if (requiredWithDeadlines.length > 0) {
          requiredWithDeadlines.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
          firstApplicableDeadline = requiredWithDeadlines[0];
        }
      } catch {}

      let daysRemaining = null;
      let priorityCategory = PRIORITY.STANDARD;

      if (firstApplicableDeadline?.deadline) {
        daysRemaining = differenceInDays(new Date(firstApplicableDeadline.deadline), new Date());
        priorityCategory = getPriorityCategory(daysRemaining);
      }

      // Check if this project was returned from CRM
      const returnEvents = allAuditEvents.filter(e => e.entity_id === p.id);
      const latestReturn = returnEvents.length > 0 ? returnEvents[0] : null; // already sorted by -created_date
      const isReturned = !!latestReturn;

      return {
        ...p,
        firstApplicableDeadline,
        daysRemaining,
        priorityCategory,
        primaryCustomer,
        clientName,
        isReturned,
        returnNote: latestReturn?.details || null,
        returnDate: latestReturn?.created_date || null,
      };
    });
  }, [myProjects, allDeadlines, allProjectParties, allParties, allAuditEvents]);

  // Apply filters and sort by priority
  const filteredAndSortedProjects = useMemo(() => {
    let filtered = enrichedProjects;

    // Deadline filter
    if (deadlineFilter === 'due_7') {
      filtered = filtered.filter(p => p.daysRemaining !== null && p.daysRemaining <= 7);
    } else if (deadlineFilter === 'due_14') {
      filtered = filtered.filter(p => p.daysRemaining !== null && p.daysRemaining <= 14);
    } else if (deadlineFilter === 'due_month') {
      filtered = filtered.filter(p => p.daysRemaining !== null && p.daysRemaining <= 30);
    } else if (deadlineFilter === 'overdue') {
      filtered = filtered.filter(p => p.daysRemaining !== null && p.daysRemaining < 0);
    }

    // State filter
    if (stateFilter.length > 0) {
      filtered = filtered.filter(p => stateFilter.includes(p.state));
    }

    // Search filter
    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase();
      filtered = filtered.filter(p => 
        p.job_number?.toLowerCase().includes(query) ||
        p.name?.toLowerCase().includes(query) ||
        p.primaryCustomer?.company_name?.toLowerCase().includes(query) ||
        p.clientName?.toLowerCase().includes(query)
      );
    }

    // Sort by priority, then by deadline
    const priorityOrder = { [PRIORITY.RUSH]: 1, [PRIORITY.UPCOMING]: 2, [PRIORITY.STANDARD]: 3 };
    
    return filtered.sort((a, b) => {
      // Priority first
      const priorityDiff = priorityOrder[a.priorityCategory] - priorityOrder[b.priorityCategory];
      if (priorityDiff !== 0) return priorityDiff;
      
      // Then by deadline (closest first)
      if (a.daysRemaining !== null && b.daysRemaining !== null) {
        return a.daysRemaining - b.daysRemaining;
      }
      if (a.daysRemaining !== null) return -1;
      if (b.daysRemaining !== null) return 1;
      
      // Finally by created date
      return new Date(b.created_date) - new Date(a.created_date);
    });
  }, [enrichedProjects, deadlineFilter, stateFilter, searchTerm]);

  // Separate returned files from new files, then group by priority
  const returnedFiles = filteredAndSortedProjects.filter(p => p.isReturned);
  const newFiles = filteredAndSortedProjects.filter(p => !p.isReturned);
  const rushFiles = newFiles.filter(p => p.priorityCategory === PRIORITY.RUSH);
  const upcomingFiles = newFiles.filter(p => p.priorityCategory === PRIORITY.UPCOMING);
  const standardFiles = newFiles.filter(p => p.priorityCategory === PRIORITY.STANDARD);

  const handleMarkComplete = async (project) => {
    setActionLoading(project.id);
    await base44.entities.Project.update(project.id, { workflow_status: 'pending_crm_review' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RESEARCH_COMPLETED',
      user_email: user?.email || 'unknown',
      details: `Research marked complete by researcher ${user?.full_name || user?.email}. Awaiting CRM review.`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">My Assigned Work</h1>
          <p className="text-xs text-gray-400">Compliance research & document preparation</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-blue-50 text-blue-700 border-blue-200">
          Researcher
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            ...(returnedFiles.length > 0 ? [{ label: 'Returned for Revision', value: returnedFiles.length, color: 'bg-purple-50 border-purple-200 text-purple-700', icon: RotateCcw }] : []),
            { label: 'Rush (≤7 days)', value: rushFiles.length, color: 'bg-red-50 border-red-200 text-red-700', icon: AlertCircle },
            { label: 'Upcoming (8-14)', value: upcomingFiles.length, color: 'bg-orange-50 border-orange-200 text-orange-700', icon: Clock },
            { label: 'Standard (15+)', value: standardFiles.length, color: 'bg-green-50 border-green-200 text-green-700', icon: CheckCircle2 },
            { label: 'Total Assigned', value: myProjects.length, color: 'bg-blue-50 border-blue-200 text-blue-700', icon: CheckCircle2 },
          ].map(s => (
            <div key={s.label} className={`${s.color} border rounded-xl p-4`}>
              <div className="flex items-center gap-2 mb-1">
                <s.icon className="w-4 h-4" />
                <p className="text-xs font-medium uppercase tracking-wide">{s.label}</p>
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by job #, client, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={deadlineFilter} onValueChange={setDeadlineFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Deadline" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Deadlines</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="due_7">Due within 7 days</SelectItem>
                <SelectItem value="due_14">Due within 14 days</SelectItem>
                <SelectItem value="due_month">Due this month</SelectItem>
              </SelectContent>
            </Select>
            <Select value={stateFilter.length > 0 ? 'filtered' : 'all'} onValueChange={(v) => v === 'all' && setStateFilter([])}>
              <SelectTrigger>
                <SelectValue placeholder={stateFilter.length > 0 ? `${stateFilter.length} states selected` : 'All States'} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => (
                  <div key={s} className="px-2 py-1.5 hover:bg-gray-100 cursor-pointer text-sm" onClick={(e) => {
                    e.preventDefault();
                    setStateFilter(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
                  }}>
                    <input type="checkbox" checked={stateFilter.includes(s)} readOnly className="mr-2" />
                    {s}
                  </div>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Priority Groups */}
        {filteredAndSortedProjects.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-base font-semibold text-gray-600">No files match your filters</p>
            <p className="text-sm text-gray-400 mt-1">Try adjusting your search or filter criteria</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* RETURNED FILES */}
            {returnedFiles.length > 0 && (
              <div className="bg-white border-2 border-purple-300 rounded-xl overflow-hidden">
                <div className="bg-purple-50 border-b border-purple-200 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-purple-600" />
                    <h3 className="text-sm font-bold text-purple-700 uppercase tracking-wide">Returned for Revision</h3>
                  </div>
                  <span className="text-xs font-semibold text-purple-600">{returnedFiles.length} file{returnedFiles.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {returnedFiles.map(p => (
                    <FileCard key={p.id} project={p} onMarkComplete={handleMarkComplete} actionLoading={actionLoading} navigate={navigate} />
                  ))}
                </div>
              </div>
            )}

            {/* RUSH FILES */}
            {rushFiles.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-red-50 border-b border-red-100 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600" />
                    <h3 className="text-sm font-bold text-red-700 uppercase tracking-wide">Rush Files (Due within 7 days)</h3>
                  </div>
                  <span className="text-xs font-semibold text-red-600">{rushFiles.length} file{rushFiles.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {rushFiles.map(p => (
                    <FileCard key={p.id} project={p} onMarkComplete={handleMarkComplete} actionLoading={actionLoading} navigate={navigate} />
                  ))}
                </div>
              </div>
            )}

            {/* UPCOMING FILES */}
            {upcomingFiles.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-orange-50 border-b border-orange-100 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-orange-600" />
                    <h3 className="text-sm font-bold text-orange-700 uppercase tracking-wide">Upcoming Files (8-14 days)</h3>
                  </div>
                  <span className="text-xs font-semibold text-orange-600">{upcomingFiles.length} file{upcomingFiles.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {upcomingFiles.map(p => (
                    <FileCard key={p.id} project={p} onMarkComplete={handleMarkComplete} actionLoading={actionLoading} navigate={navigate} />
                  ))}
                </div>
              </div>
            )}

            {/* STANDARD FILES */}
            {standardFiles.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-green-50 border-b border-green-100 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    <h3 className="text-sm font-bold text-green-700 uppercase tracking-wide">Standard Files (15+ days)</h3>
                  </div>
                  <span className="text-xs font-semibold text-green-600">{standardFiles.length} file{standardFiles.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {standardFiles.map(p => (
                    <FileCard key={p.id} project={p} onMarkComplete={handleMarkComplete} actionLoading={actionLoading} navigate={navigate} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        
      </div>
    </div>
  );
}

// File Card Component
function FileCard({ project, onMarkComplete, actionLoading, navigate }) {
  const isOverdue = project.daysRemaining !== null && project.daysRemaining < 0;
  const isRush = project.daysRemaining !== null && project.daysRemaining <= 7;
  const borderColor = getCardBorderColor(project.daysRemaining || 999);
  const deadlineColor = getDeadlineColor(project.daysRemaining || 999);
  
  const statusLabel = {
    'in_research_queue': 'Assigned',
    'in_research': 'In Progress',
    'research_in_progress': 'Needs Revision',
    'pending_crm_review': 'Pending CRM Review',
    'ready_for_compliance': 'Approved',
  }[project.workflow_status] || project.workflow_status;

  const statusColor = {
    'in_research_queue': 'bg-blue-50 text-blue-700 border-blue-200',
    'in_research': 'bg-purple-50 text-purple-700 border-purple-200',
    'research_in_progress': 'bg-amber-50 text-amber-700 border-amber-200',
    'pending_crm_review': 'bg-orange-50 text-orange-700 border-orange-200',
    'ready_for_compliance': 'bg-green-50 text-green-700 border-green-200',
  }[project.workflow_status] || 'bg-gray-50 text-gray-600 border-gray-200';

  const isCompleted = ['pending_crm_review', 'ready_for_compliance'].includes(project.workflow_status);
  const canMarkComplete = ['in_research_queue', 'in_research', 'research_in_progress'].includes(project.workflow_status);

  // Extract return note text (strip the metadata prefix)
  const returnNoteText = project.returnNote
    ? project.returnNote.replace(/^Research sent back for corrections\.\s*Note:\s*/i, '').replace(/\.\s*Sent by:.*$/, '').trim()
    : null;

  return (
    <div className={`px-5 py-4 hover:bg-gray-50 transition-colors ${borderColor}`}>
      {/* Returned file banner */}
      {project.isReturned && returnNoteText && (
        <div className="mb-3 bg-purple-50 border border-purple-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2">
          <MessageSquare className="w-3.5 h-3.5 text-purple-500 mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-purple-600 uppercase tracking-wide mb-0.5">CRM Revision Note</p>
            <p className="text-xs text-purple-800 leading-relaxed">{returnNoteText}</p>
            {project.returnDate && (
              <p className="text-[10px] text-purple-400 mt-1">Returned {format(new Date(project.returnDate), 'MMM d, yyyy h:mm a')}</p>
            )}
          </div>
        </div>
      )}
      <div className="flex items-start justify-between gap-4">
        {/* Left section */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {project.isReturned && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-purple-100 text-purple-700 border border-purple-200">
                <RotateCcw className="w-3 h-3 mr-1" /> RETURNED
              </span>
            )}
            <ProjectTitle
              jobNumber={project.job_number}
              projectName={project.name}
              onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
              size="md"
            />
            {isRush && !isCompleted && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-red-600 text-white uppercase tracking-wider">
                <Zap className="w-3 h-3 mr-1" /> RUSH
              </span>
            )}
            {isOverdue && !isCompleted && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-red-600 text-white">
                <AlertCircle className="w-3 h-3 mr-1" /> OVERDUE
              </span>
            )}
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${statusColor}`}>
              {statusLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div>
              <span className="text-gray-400">Customer:</span>{' '}
              <span className="text-gray-700 font-medium">{project.primaryCustomer?.company_name || '—'}</span>
            </div>
            <div>
              <span className="text-gray-400">State:</span>{' '}
              <span className="text-gray-700 font-medium">{project.state || '—'}</span>
            </div>
            <div>
              <span className="text-gray-400">Type:</span>{' '}
              <span className="text-gray-700 font-medium capitalize">{project.project_type || 'Private'}</span>
            </div>
            {project.assigned_at && (
              <div>
                <span className="text-gray-400">Assigned:</span>{' '}
                <span className="text-gray-700 font-medium">{format(new Date(project.assigned_at), 'MMM d')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right section - Deadline */}
        <div className="flex flex-col items-end gap-2 flex-shrink-0">
          {project.firstApplicableDeadline && project.daysRemaining !== null ? (
            <div className={`text-right px-3 py-2 rounded-lg border ${deadlineColor}`}>
              <p className="text-sm font-bold">
                {format(new Date(project.firstApplicableDeadline.deadline), 'MMM d, yyyy')}
              </p>
            </div>
          ) : (
            <div className="text-right px-3 py-2 rounded-lg border border-gray-200 bg-gray-50">
              <p className="text-xs text-gray-400">No deadline applicable</p>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
              className="text-xs px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium flex items-center gap-1"
            >
              Open <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}