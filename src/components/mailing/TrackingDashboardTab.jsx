import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search, Truck, CheckCircle2, PackageX, Clock, Loader2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { toast } from 'sonner';
import TrackingStatusBadge from './TrackingStatusBadge';
import TrackingEventsModal from './TrackingEventsModal';

const STATUS_FILTER_OPTIONS = [
  { value: '__all__', label: 'All Statuses' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'return_to_sender', label: 'Returned' },
  { value: 'failure', label: 'Failed' },
  { value: 'pre_transit', label: 'Pre-Transit' },
  { value: 'unknown', label: 'Pending' },
];

export default function TrackingDashboardTab({ projects = [], documents = [] }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('__all__');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [viewingTracker, setViewingTracker] = useState(null);
  const [refreshingOne, setRefreshingOne] = useState(null);

  const { data: trackers = [], isLoading } = useQuery({
    queryKey: ['mailing-trackers'],
    queryFn: () => base44.entities.MailingTracker.list('-created_date', 500),
  });

  const filtered = useMemo(() => {
    return trackers.filter(t => {
      const matchStatus = statusFilter === '__all__' || t.status === statusFilter;
      const project = projects.find(p => p.id === t.project_id);
      const doc = documents.find(d => d.id === t.document_id);
      const matchSearch = !search ||
        t.tracking_number?.toLowerCase().includes(search.toLowerCase()) ||
        t.recipient_name?.toLowerCase().includes(search.toLowerCase()) ||
        project?.name?.toLowerCase().includes(search.toLowerCase()) ||
        doc?.title?.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [trackers, statusFilter, search, projects, documents]);

  // Summary counts
  const counts = useMemo(() => {
    const c = { in_transit: 0, delivered: 0, returned: 0, other: 0 };
    trackers.forEach(t => {
      if (t.status === 'in_transit' || t.status === 'out_for_delivery') c.in_transit++;
      else if (t.status === 'delivered') c.delivered++;
      else if (t.status === 'return_to_sender' || t.status === 'failure') c.returned++;
      else c.other++;
    });
    return c;
  }, [trackers]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    const res = await base44.functions.invoke('refreshAllTrackers', {});
    const data = res.data;
    toast.success(data.message || 'Tracking statuses refreshed');
    queryClient.invalidateQueries({ queryKey: ['mailing-trackers'] });
    setRefreshing(false);
  };

  const handleRefreshOne = async (tracker) => {
    if (!tracker.easypost_tracker_id) { toast.error('No EasyPost tracker ID'); return; }
    setRefreshingOne(tracker.id);
    const res = await base44.functions.invoke('trackShipment', {
      action: 'refresh',
      tracker_id: tracker.easypost_tracker_id,
    });
    const data = res.data;
    if (data.error) { toast.error(data.error); setRefreshingOne(null); return; }

    await base44.entities.MailingTracker.update(tracker.id, {
      status: data.status,
      status_detail: data.status_detail,
      est_delivery_date: data.est_delivery_date || '',
      delivered_at: data.delivered_at || '',
      last_event_at: data.last_event_at || '',
      last_event_location: data.last_event_location || '',
      events_json: data.events_json || '[]',
    });

    queryClient.invalidateQueries({ queryKey: ['mailing-trackers'] });
    toast.success('Tracking updated');
    setRefreshingOne(null);
  };

  const getProjectName = (pid) => projects.find(p => p.id === pid)?.name || '—';
  const getDocTitle = (did) => {
    const d = documents.find(doc => doc.id === did);
    return d?.title || d?.type?.replace(/_/g, ' ') || '—';
  };

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard icon={Truck} label="In Transit" count={counts.in_transit} color="text-blue-600 bg-blue-50 border-blue-200" />
        <SummaryCard icon={CheckCircle2} label="Delivered" count={counts.delivered} color="text-green-600 bg-green-50 border-green-200" />
        <SummaryCard icon={PackageX} label="Returned" count={counts.returned} color="text-red-600 bg-red-50 border-red-200" />
        <SummaryCard icon={Clock} label="Other/Pending" count={counts.other} color="text-gray-600 bg-gray-50 border-gray-200" />
      </div>

      {/* Filters and actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tracking, project, recipient…" className="pl-9 text-sm" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUS_FILTER_OPTIONS.map(o => <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={handleRefreshAll} disabled={refreshing} className="gap-1.5">
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh All
        </Button>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Document</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Project</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Tracking #</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Carrier</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Last Update</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Location</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />Loading trackers…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400">No tracking records found.</td></tr>
              ) : (
                filtered.map(t => (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 truncate max-w-[180px]">{getDocTitle(t.document_id)}</p>
                      {t.recipient_name && <p className="text-[10px] text-gray-400">To: {t.recipient_name}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{getProjectName(t.project_id)}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-gray-600">{t.tracking_number}</td>
                    <td className="px-4 py-3 text-gray-600">{t.carrier}</td>
                    <td className="px-4 py-3"><TrackingStatusBadge status={t.status} /></td>
                    <td className="px-4 py-3 text-gray-500">
                      {t.last_event_at ? format(new Date(t.last_event_at), 'MMM d, h:mm a') : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 truncate max-w-[140px]">{t.last_event_location || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setViewingTracker(t)}
                          className="p-1 text-gray-400 hover:text-blue-600"
                          title="View events"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRefreshOne(t)}
                          disabled={refreshingOne === t.id}
                          className="p-1 text-gray-400 hover:text-blue-600"
                          title="Refresh"
                        >
                          {refreshingOne === t.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <RefreshCw className="w-3.5 h-3.5" />
                          }
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewingTracker && (
        <TrackingEventsModal tracker={viewingTracker} onClose={() => setViewingTracker(null)} />
      )}
    </div>
  );
}

function SummaryCard({ icon: Icon, label, count, color }) {
  return (
    <div className={`border rounded-xl px-4 py-3 flex items-center gap-3 ${color}`}>
      <Icon className="w-5 h-5" />
      <div>
        <p className="text-lg font-bold">{count}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wide">{label}</p>
      </div>
    </div>
  );
}