import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Activity, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

export default function AdminActivityLog() {
  const navigate = useNavigate();
  const [actionFilter, setActionFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');

  const { data: auditEvents = [] } = useQuery({ 
    queryKey: ['audit_events'], 
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 500) 
  });
  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 300) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });

  const enrichedEvents = auditEvents.map(e => {
    const project = allProjects.find(p => p.id === e.entity_id);
    const user = allUsers.find(u => u.email === e.user_email);
    return { ...e, project, user };
  });

  const filtered = enrichedEvents.filter(e => {
    const matchesAction = actionFilter === 'all' || e.action === actionFilter;
    const matchesRole = roleFilter === 'all' || e.user?.role === roleFilter;
    return matchesAction && matchesRole;
  });

  const actionTypes = [...new Set(auditEvents.map(e => e.action))].sort();

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Activity Log</h1>
          <p className="text-xs text-gray-400">Internal audit visibility and system action history</p>
        </div>
      </div>

      <div className="p-8 max-w-[1600px]">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Events</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{auditEvents.length}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-purple-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Assignments</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {auditEvents.filter(e => e.action?.includes('ASSIGNED')).length}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-teal-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Status Changes</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {auditEvents.filter(e => e.action?.includes('APPROVED') || e.action?.includes('COMPLETED')).length}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-orange-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Escalations</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {auditEvents.filter(e => e.action === 'ESCALATED_TO_CRM').length}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-2 gap-3">
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Action Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {actionTypes.map(a => (
                  <SelectItem key={a} value={a}>{a.replace(/_/g, ' ')}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="crm">CRM</SelectItem>
                <SelectItem value="researcher">Researcher</SelectItem>
                <SelectItem value="client_admin">Client Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Events Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Timestamp</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Action Type</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">File #</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Project</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">User</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Role</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Notes</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(e => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-900">{format(new Date(e.created_date), 'MMM d, h:mm a')}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border bg-blue-50 text-blue-700 border-blue-200">
                      {e.action?.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs font-mono text-gray-900">{e.project?.job_number || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm font-medium text-gray-900">{e.project?.name || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-900">{e.user?.full_name || e.user_email}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs capitalize text-gray-600">{e.user?.role?.replace(/_/g, ' ') || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-xs text-gray-600 max-w-md truncate">{e.details || '—'}</p>
                  </td>
                  <td className="px-5 py-4">
                    {e.project && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${e.project.id}`))}
                      >
                        View <ChevronRight className="w-3 h-3 ml-0.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}