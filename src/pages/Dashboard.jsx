import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import {
  FolderKanban, CheckCircle2, AlertCircle, DollarSign, Users2,
  Plus, FileText, Send, Banknote, Bell, Search,
} from 'lucide-react';
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format, differenceInDays } from 'date-fns';
import { createPageUrl } from '@/utils';
import { useNavigate } from 'react-router-dom';
import NewProjectIntake from '../components/intake/NewProjectIntake';
import AlertModal from '../components/dashboard/AlertModal';

/* ── Stat Card ── */
function StatCard({ label, value, icon: Icon, gradient, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 flex items-center justify-between gap-4 flex-1 transition-all duration-150 ${onClick ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-gray-200' : ''}`}
    >
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-1.5">{label}</p>
        <p className="text-3xl font-bold text-gray-900 leading-none">{value}</p>
      </div>
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: gradient }}
      >
        <Icon className="w-6 h-6 text-white" strokeWidth={2} />
      </div>
    </div>
  );
}

/* ── Action Button ── */
function ActionBtn({ icon: Icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-gray-700 shadow-sm transition-all"
    >
      <Icon className="w-4 h-4 text-gray-500" />
      {label}
    </button>
  );
}

/* ── Alert Pill ── */
function AlertPill({ text, alertKey, project, onAlertClick, severity = 'warning' }) {
  const colors = {
    critical: 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
    info: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
  };
  return (
    <button
      onClick={() => onAlertClick?.(alertKey, project)}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap transition-colors cursor-pointer ${colors[severity]}`}
    >
      ⚠ {text}
    </button>
  );
}

const DEADLINE_TYPE_LABELS = {
  preliminary_notice: 'Prelim Notice',
  lien_filing: 'Lien Filing',
  bond_claim: 'Bond Claim',
  lien_release: 'Lien Release',
  suit_deadline: 'Suit Deadline',
  other: 'Other',
};

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState('');
  const [showIntake, setShowIntake] = useState(false);
  const [activeAlert, setActiveAlert] = useState(null); // { key, project }
  const navigate = useNavigate();

  const handleAlertClick = (key, project) => setActiveAlert({ key, project });

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: orgData = [] } = useQuery({
    queryKey: ['my-organization'],
    queryFn: () => base44.entities.Organization.list(),
    select: d => Array.isArray(d) ? d : [d],
  });
  const myOrg = user?.organization_id
    ? orgData.find(o => o.id === user.organization_id) || orgData[0]
    : orgData[0];

  const { data: allProjects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 100),
  });
  const projects = myOrg ? allProjects.filter(p => p.organization_id === myOrg.id) : [];

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date', 100),
  });

  const { data: deadlines = [] } = useQuery({
    queryKey: ['deadlines'],
    queryFn: () => base44.entities.Deadline.list('-due_date', 50),
  });

  const { data: cases = [] } = useQuery({
    queryKey: ['collection_cases'],
    queryFn: () => base44.entities.CollectionCase.list('-created_date', 50),
  });

  const { data: projectParties = [] } = useQuery({
    queryKey: ['project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 200),
  });

  const { data: parties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  const activeProjects = projects.filter(p => p.status === 'active').length;
  const completedProjects = projects.filter(p => p.status === 'completed').length;
  const overdueInvoices = invoices.filter(i => i.status === 'overdue').length;
  const totalAR = invoices
    .filter(i => i.status !== 'paid')
    .reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  const activeCases = cases.filter(c => !['settled', 'closed'].includes(c.status)).length;

  const filteredProjects = projects.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.city?.toLowerCase().includes(search.toLowerCase())
  );

  const upcomingDeadlines = deadlines
    .filter(d => !['completed', 'waived'].includes(d.status))
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    .slice(0, 10);

  const deadlineUrgency = (d) => {
    const days = differenceInDays(new Date(d.due_date), new Date());
    if (days < 0) return { label: `${Math.abs(days)}d overdue`, cls: 'bg-red-50 text-red-700 border-red-200' };
    if (days <= 7) return { label: `${days}d left`, cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { label: `${days}d left`, cls: 'bg-blue-50 text-blue-700 border-blue-200' };
  };

  const firstName = user?.first_name || user?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="min-h-screen bg-[#F7F8FA]">

      {/* ── Top bar ── */}
      <div className="bg-white border-b border-gray-200 px-8 h-11 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-500">Dashboard</span>
        <button className="text-gray-400 hover:text-gray-600">
          <Bell className="w-4 h-4" />
        </button>
      </div>

      {/* ── Page content ── */}
      <div className="px-8 py-7 max-w-[1400px]">

        {/* Welcome */}
        <div className="mb-7">
          <h1 className="text-[28px] font-bold text-gray-900 leading-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-gray-500 text-sm mt-1">Here's your overview for today.</p>
        </div>

        {/* ── Stat cards ── */}
        <div className="flex gap-4 mb-6 flex-wrap">
          <StatCard
            label="Active Projects"
            value={activeProjects}
            icon={FolderKanban}
            gradient="linear-gradient(135deg, #2DD4BF, #0D9488)"
            onClick={() => navigate(createPageUrl('Projects') + '?status=active')}
          />
          <StatCard
            label="Completed"
            value={completedProjects}
            icon={CheckCircle2}
            gradient="linear-gradient(135deg, #60A5FA, #2563EB)"
            onClick={() => navigate(createPageUrl('Projects') + '?status=completed')}
          />
          <StatCard
            label="Overdue Invoices"
            value={overdueInvoices}
            icon={AlertCircle}
            gradient="linear-gradient(135deg, #F472B6, #E11D48)"
            onClick={() => navigate(createPageUrl('Accounting') + '?filter=overdue')}
          />
          <StatCard
            label="Outstanding AR"
            value={`$${totalAR.toLocaleString()}`}
            icon={DollarSign}
            gradient="linear-gradient(135deg, #FB923C, #EA580C)"
            onClick={() => navigate(createPageUrl('Accounting'))}
          />
          <StatCard
            label="Active Cases"
            value={activeCases}
            icon={Users2}
            gradient="linear-gradient(135deg, #A78BFA, #7C3AED)"
            onClick={() => navigate(createPageUrl('Collections'))}
          />
        </div>

        {/* ── Quick Actions ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-5 mb-6">
          <p className="text-sm font-semibold text-gray-800 mb-4">Quick Actions</p>
          <div className="flex flex-wrap gap-3">
            <ActionBtn icon={Plus} label="New Project" onClick={() => setShowIntake(true)} />
            <ActionBtn icon={FileText} label="New Invoice" onClick={() => navigate(createPageUrl('Accounting'))} />
            <ActionBtn icon={Send} label="Send AR Follow-ups" onClick={() => navigate(createPageUrl('Accounting'))} />
            <ActionBtn icon={Banknote} label="Manage Collections" onClick={() => navigate(createPageUrl('Collections'))} />
          </div>
        </div>

        {/* ── Tabbed table ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <Tabs defaultValue="projects">
            {/* Tab headers */}
            <div className="border-b border-gray-100 px-6">
              <TabsList className="h-12 bg-transparent p-0 gap-0">
                {[
                  { value: 'projects', label: 'Projects' },
                  { value: 'financials', label: 'Financials & Collections' },
                  { value: 'deadlines', label: 'Upcoming Deadlines' },
                ].map(tab => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="h-full px-5 text-sm rounded-none bg-transparent shadow-none border-b-2 border-transparent text-gray-500 font-medium
                      data-[state=active]:border-gray-900 data-[state=active]:text-gray-900 data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                  >
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* Projects */}
            <TabsContent value="projects" className="p-6 pt-5">
              <div className="flex items-center justify-between mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <Input
                    className="pl-9 h-8 w-56 text-sm bg-gray-50 border-gray-200"
                    placeholder="Search projects..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <span className="text-xs text-gray-400">
                  {filteredProjects.length} project{filteredProjects.length !== 1 ? 's' : ''}
                </span>
              </div>

              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Job #', 'Project', 'Customer', 'Status', 'Contract', 'Balance', 'Payments', 'Alerts'].map(h => (
                      <th key={h} className="text-left pb-2.5 pr-6 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-gray-400 text-sm">No projects found</td>
                    </tr>
                  ) : filteredProjects.map(p => {
                    const projInvoices = invoices.filter(i => i.project_id === p.id);
                    const billed = projInvoices.reduce((s, i) => s + (i.amount || 0), 0);
                    const paid = projInvoices.reduce((s, i) => s + (i.amount_paid || 0), 0);
                    const hasOverdue = projInvoices.some(i => i.status === 'overdue');
                    const noLastDate = !p.last_furnishing_date;
                    const noInvoices = projInvoices.length === 0 && (p.total_contract_value || 0) > 0;

                    return (
                      <tr
                        key={p.id}
                        className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors"
                      >
                        <td className="py-3.5 pr-6 text-xs text-gray-400 font-mono">{p.id?.slice(-8).toUpperCase()}</td>
                        <td className="py-3.5 pr-6">
                          <p
                            className="text-sm font-semibold text-[#0D9488] hover:underline cursor-pointer"
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                          >{p.name}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{p.state}{p.description ? ' · commercial' : ''}</p>
                        </td>
                        <td className="py-3.5 pr-6 text-sm text-gray-600">
                          {(() => {
                            const pp = projectParties.find(x => x.project_id === p.id && x.is_primary_customer);
                            if (!pp) {
                              const anyPp = projectParties.find(x => x.project_id === p.id);
                              if (!anyPp) return '—';
                              const party = parties.find(x => x.id === anyPp.party_id);
                              return party?.company_name || '—';
                            }
                            const party = parties.find(x => x.id === pp.party_id);
                            return party?.company_name || '—';
                          })()}
                        </td>
                        <td className="py-3.5 pr-6">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            p.status === 'active' ? 'bg-teal-50 text-teal-700 border-teal-200' :
                            p.status === 'completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            p.status === 'on_hold' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-gray-100 text-gray-500 border-gray-200'
                          }`}>
                            {p.status === 'active' ? 'Active' : p.status === 'on_hold' ? 'On Hold' :
                             p.status === 'completed' ? 'Completed' : p.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-6 text-sm font-semibold text-gray-800">
                          {p.total_contract_value ? `$${p.total_contract_value.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-3.5 pr-6 text-sm text-gray-600">
                          {p.balance_due != null && p.balance_due !== 0
                            ? `$${p.balance_due.toLocaleString()}`
                            : billed - paid
                            ? `$${(billed - paid).toLocaleString()}`
                            : p.total_contract_value
                            ? `$${p.total_contract_value.toLocaleString()}`
                            : '—'}
                        </td>
                        <td className="py-3.5 pr-6 text-sm text-gray-600">
                          {p.payments_received ? `$${p.payments_received.toLocaleString()}` : (paid ? `$${paid.toLocaleString()}` : '—')}
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {noLastDate && <AlertPill text="No last date of work" alertKey="no_last_date" project={p} onAlertClick={handleAlertClick} severity="warning" />}
                            {noInvoices && <AlertPill text="Balance due — no invoices" alertKey="balance_no_invoices" project={p} onAlertClick={handleAlertClick} severity="critical" />}
                            {hasOverdue && <AlertPill text="Overdue invoice" alertKey="overdue_invoice" project={p} onAlertClick={handleAlertClick} severity="critical" />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TabsContent>

            {/* Financials */}
            <TabsContent value="financials" className="p-6 pt-5">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Invoice #', 'Description', 'Amount', 'Paid', 'Balance', 'Due Date', 'Status'].map(h => (
                      <th key={h} className="text-left pb-2.5 pr-6 text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {invoices.length === 0 ? (
                    <tr><td colSpan={7} className="py-10 text-center text-gray-400 text-sm">No invoices</td></tr>
                  ) : invoices.slice(0, 10).map(inv => {
                    const balance = (inv.amount || 0) - (inv.amount_paid || 0);
                    return (
                      <tr key={inv.id} className="border-b border-gray-50 hover:bg-gray-50/60">
                        <td className="py-3.5 pr-6 text-sm font-medium text-gray-800">{inv.invoice_number}</td>
                        <td className="py-3.5 pr-6 text-sm text-gray-500 max-w-[160px] truncate">{inv.description || '—'}</td>
                        <td className="py-3.5 pr-6 text-sm font-semibold">${(inv.amount || 0).toLocaleString()}</td>
                        <td className="py-3.5 pr-6 text-sm text-gray-600">${(inv.amount_paid || 0).toLocaleString()}</td>
                        <td className="py-3.5 pr-6 text-sm font-medium" style={{ color: balance > 0 ? '#E11D48' : '#059669' }}>
                          ${balance.toLocaleString()}
                        </td>
                        <td className="py-3.5 pr-6 text-sm text-gray-500">
                          {inv.due_date ? format(new Date(inv.due_date), 'MMM d, yyyy') : '—'}
                        </td>
                        <td className="py-3.5">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            inv.status === 'paid' ? 'bg-green-50 text-green-700 border-green-200' :
                            inv.status === 'overdue' ? 'bg-red-50 text-red-700 border-red-200' :
                            inv.status === 'partial' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-gray-100 text-gray-500 border-gray-200'
                          }`}>{inv.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TabsContent>

            {/* Deadlines */}
            <TabsContent value="deadlines" className="p-6 pt-5">
              {upcomingDeadlines.length === 0 ? (
                <p className="text-center text-gray-400 py-10 text-sm">No upcoming deadlines</p>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100">
                      {['Type', 'Due Date', 'Urgency', 'Rule Source', 'Status', 'Notes'].map(h => (
                        <th key={h} className="text-left pb-2.5 pr-6 text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {upcomingDeadlines.map(d => {
                      const urg = deadlineUrgency(d);
                      return (
                        <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50/60">
                          <td className="py-3.5 pr-6 text-sm font-medium text-gray-800">{DEADLINE_TYPE_LABELS[d.type] || d.type}</td>
                          <td className="py-3.5 pr-6 text-sm text-gray-600">{d.due_date ? format(new Date(d.due_date), 'MMM d, yyyy') : '—'}</td>
                          <td className="py-3.5 pr-6">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${urg.cls}`}>{urg.label}</span>
                          </td>
                          <td className="py-3.5 pr-6 text-xs text-gray-400">{d.rule_source || '—'}</td>
                          <td className="py-3.5 pr-6">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              d.status === 'overdue' ? 'bg-red-50 text-red-700 border-red-200' :
                              d.status === 'due_soon' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              'bg-blue-50 text-blue-700 border-blue-200'
                            }`}>{d.status}</span>
                          </td>
                          <td className="py-3.5 text-xs text-gray-400 max-w-[180px] truncate">{d.notes || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <NewProjectIntake open={showIntake} onClose={() => setShowIntake(false)} />
      {activeAlert && (
        <AlertModal
          alert={activeAlert.key}
          project={activeAlert.project}
          onClose={() => setActiveAlert(null)}
          onResolved={() => setActiveAlert(null)}
        />
      )}
    </div>
  );
}