import React, { useState, useMemo } from 'react';
import { Activity, Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ReportDataTable from './ReportDataTable';

const AUDIT_COLUMNS = [
  { key: 'created_date', label: 'Timestamp', type: 'date' },
  { key: 'user_email', label: 'User', type: 'text' },
  { key: 'action', label: 'Action', type: 'text' },
  { key: 'entity_type', label: 'Entity Type', type: 'text' },
  { key: 'entity_id', label: 'Entity ID', type: 'text' },
  { key: 'details', label: 'Details', type: 'text' },
];

export default function AuditActivityPanel({ auditEvents = [] }) {
  const [actionFilter, setActionFilter] = useState('__all__');
  const [entityFilter, setEntityFilter] = useState('__all__');

  const actions = useMemo(() => {
    const set = new Set(auditEvents.map(e => e.action).filter(Boolean));
    return [...set].sort();
  }, [auditEvents]);

  const entityTypes = useMemo(() => {
    const set = new Set(auditEvents.map(e => e.entity_type).filter(Boolean));
    return [...set].sort();
  }, [auditEvents]);

  const filtered = useMemo(() => {
    let rows = auditEvents;
    if (actionFilter !== '__all__') rows = rows.filter(e => e.action === actionFilter);
    if (entityFilter !== '__all__') rows = rows.filter(e => e.entity_type === entityFilter);
    return rows;
  }, [auditEvents, actionFilter, entityFilter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <Activity className="w-4 h-4 text-gray-400" />
          System Activity & Audit Log
        </h3>
        <span className="text-xs text-gray-400">{filtered.length.toLocaleString()} events</span>
      </div>

      <div className="flex items-center gap-3">
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Action</label>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="h-8 text-xs w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">All Actions</SelectItem>
              {actions.map(a => <SelectItem key={a} value={a} className="text-xs">{a}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Entity Type</label>
          <Select value={entityFilter} onValueChange={setEntityFilter}>
            <SelectTrigger className="h-8 text-xs w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">All Types</SelectItem>
              {entityTypes.map(t => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <ReportDataTable
        data={filtered}
        columns={AUDIT_COLUMNS}
        title="Audit Events"
        exportFilename="audit_activity_log"
      />
    </div>
  );
}