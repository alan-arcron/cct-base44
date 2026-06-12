import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Users, TrendingUp, Clock, AlertTriangle } from 'lucide-react';
import useCRMScope from '@/hooks/useCRMScope';

export default function CRMTeamPerformance() {
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      try {
        return await base44.entities.User.list('-created_date', 100);
      } catch {
        return [];
      }
    },
  });

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { scopedProjects } = useCRMScope(allProjects);
  const projects = scopedProjects;

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['all-audit-events'],
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 500),
  });

  const researchers = allUsers.filter(u => {
    const r = u.role;
    return r === 'researcher' || r === 'internal_researcher';
  });

  const getResearcherStats = (researcherEmail) => {
    const activeFiles = projects.filter(p => 
      p.assigned_researcher === researcherEmail && 
      ['in_research_queue', 'in_research'].includes(p.workflow_status)
    ).length;

    const completedFiles = projects.filter(p =>
      p.assigned_researcher === researcherEmail &&
      ['pending_team_lead_review', 'research_approved', 'ready_for_compliance'].includes(p.workflow_status)
    ).length;

    const escalations = auditEvents.filter(e =>
      e.action === 'ESCALATED_TO_CRM' && e.user_email === researcherEmail
    ).length;

    const totalAssigned = activeFiles + completedFiles;
    const escalationRate = totalAssigned > 0 ? ((escalations / totalAssigned) * 100).toFixed(1) : 0;

    // Calculate average turnaround (simplified - days from assignment to completion)
    const completedProjects = projects.filter(p =>
      p.assigned_researcher === researcherEmail &&
      ['research_approved', 'ready_for_compliance'].includes(p.workflow_status) &&
      p.assigned_at
    );

    let avgTurnaround = 0;
    if (completedProjects.length > 0) {
      const totalDays = completedProjects.reduce((sum, p) => {
        const assignedDate = new Date(p.assigned_at);
        const completedDate = new Date(p.updated_date);
        const days = Math.ceil((completedDate - assignedDate) / (1000 * 60 * 60 * 24));
        return sum + days;
      }, 0);
      avgTurnaround = (totalDays / completedProjects.length).toFixed(1);
    }

    return {
      activeFiles,
      completedFiles,
      escalationRate,
      avgTurnaround,
    };
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Team Performance</h1>
          <p className="text-xs text-gray-400">Researcher productivity and quality metrics</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 text-purple-700 border-purple-200">
          <Users className="w-3 h-3 mr-1.5" /> {researchers.length} Researcher{researchers.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {researchers.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
            <Users className="w-8 h-8 text-gray-300 mx-auto mb-3" />
            <p className="text-sm text-gray-500">No researchers found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {researchers.map(researcher => {
              const stats = getResearcherStats(researcher.email);
              return (
                <div key={researcher.id} className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center text-lg font-bold text-purple-700">
                      {(researcher.full_name || researcher.email)?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">{researcher.full_name || researcher.email}</h3>
                      <p className="text-xs text-gray-400">{researcher.email}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                        <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wide">Active Files</p>
                      </div>
                      <p className="text-2xl font-bold text-blue-900">{stats.activeFiles}</p>
                    </div>

                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <TrendingUp className="w-3.5 h-3.5 text-green-600" />
                        <p className="text-[10px] font-semibold text-green-600 uppercase tracking-wide">Completed</p>
                      </div>
                      <p className="text-2xl font-bold text-green-900">{stats.completedFiles}</p>
                    </div>

                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <Clock className="w-3.5 h-3.5 text-purple-600" />
                        <p className="text-[10px] font-semibold text-purple-600 uppercase tracking-wide">Avg Turnaround</p>
                      </div>
                      <p className="text-2xl font-bold text-purple-900">{stats.avgTurnaround}<span className="text-sm text-purple-600 ml-1">days</span></p>
                    </div>

                    <div className={`border rounded-lg p-4 ${
                      parseFloat(stats.escalationRate) > 20 
                        ? 'bg-red-50 border-red-200' 
                        : 'bg-amber-50 border-amber-200'
                    }`}>
                      <div className="flex items-center gap-2 mb-1">
                        <AlertTriangle className={`w-3.5 h-3.5 ${
                          parseFloat(stats.escalationRate) > 20 ? 'text-red-600' : 'text-amber-600'
                        }`} />
                        <p className={`text-[10px] font-semibold uppercase tracking-wide ${
                          parseFloat(stats.escalationRate) > 20 ? 'text-red-600' : 'text-amber-600'
                        }`}>Escalation Rate</p>
                      </div>
                      <p className={`text-2xl font-bold ${
                        parseFloat(stats.escalationRate) > 20 ? 'text-red-900' : 'text-amber-900'
                      }`}>{stats.escalationRate}<span className="text-sm ml-1">%</span></p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}