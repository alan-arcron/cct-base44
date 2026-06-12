import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, User, Save, PenLine, Layers } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import PageHeader from '../components/shared/PageHeader';
import ESignaturePad from '../components/settings/ESignaturePad';
import SubsidiaryManagement from '../components/settings/SubsidiaryManagement';

export default function Settings() {
  const [orgForm, setOrgForm] = useState({ name: '', address: '', address_line2: '', city: '', state: '', zip: '', phone: '', website: '', default_labor_and_materials: '', signature_data_url: '' });
  const [saved, setSaved] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const { data: orgs = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => base44.entities.Organization.list(),
  });

  const org = currentUser?.organization_id
    ? orgs.find(o => o.id === currentUser.organization_id) || orgs[0]
    : orgs[0];

  useEffect(() => {
    if (org) setOrgForm({
      name: org.name || '',
      address: org.address || '',
      address_line2: org.address_line2 || '',
      city: org.city || '',
      state: org.state || '',
      zip: org.zip || '',
      phone: org.phone || '',
      website: org.website || '',
      default_labor_and_materials: org.default_labor_and_materials || '',
      signature_data_url: org.signature_data_url || '',
    });
  }, [org]);

  const saveOrg = useMutation({
    mutationFn: async (data) => {
      if (org) return base44.entities.Organization.update(org.id, data);
      return base44.entities.Organization.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const modules = [
    { key: 'compliance', label: 'Compliance', desc: 'Lien & bond rights tracking, deadline management' },
    { key: 'collections', label: 'Collections', desc: 'Payment recovery workflows and demand management' },
    { key: 'accounting', label: 'Accounting / AR', desc: 'Accounts receivable and invoice tracking' },
    { key: 'legal', label: 'Legal Hub', desc: 'Attorney management and legal matter tracking' },
    { key: 'cct_complete', label: 'CCT Complete', desc: 'AI analysis, trust scores, and party intelligence' },
  ];

  const enabledModules = org?.enabled_modules || [];

  const toggleModule = async (key) => {
    const current = org?.enabled_modules || [];
    const updated = current.includes(key) ? current.filter(m => m !== key) : [...current, key];
    if (org) {
      await base44.entities.Organization.update(org.id, { enabled_modules: updated });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
    }
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your organization and platform configuration" />

      <Tabs defaultValue="organization">
        <TabsList className="mb-6">
          <TabsTrigger value="organization">Organization</TabsTrigger>
          <TabsTrigger value="subsidiaries">Subsidiaries</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <TabsContent value="organization">
          <div className="max-w-xl space-y-4">
            {/* Company Info */}
            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Building2 className="w-4 h-4" /> Company Profile</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div><Label>Company Name <span className="text-red-500">*</span></Label><Input value={orgForm.name} onChange={e => setOrgForm({ ...orgForm, name: e.target.value })} placeholder="Your company name" /></div>

                <div className="space-y-2">
                  <Label>Mailing Address</Label>
                  <Input value={orgForm.address} onChange={e => setOrgForm({ ...orgForm, address: e.target.value })} placeholder="Street Address Line 1" />
                  <Input value={orgForm.address_line2} onChange={e => setOrgForm({ ...orgForm, address_line2: e.target.value })} placeholder="Suite, Unit, etc. (optional)" />
                  <div className="grid grid-cols-3 gap-2">
                    <Input className="col-span-1" value={orgForm.city} onChange={e => setOrgForm({ ...orgForm, city: e.target.value })} placeholder="City" />
                    <Input value={orgForm.state} onChange={e => setOrgForm({ ...orgForm, state: e.target.value })} placeholder="State" maxLength={2} />
                    <Input value={orgForm.zip} onChange={e => setOrgForm({ ...orgForm, zip: e.target.value })} placeholder="ZIP" />
                  </div>
                </div>

                <div><Label>Phone <span className="text-red-500">*</span></Label><Input value={orgForm.phone} onChange={e => setOrgForm({ ...orgForm, phone: e.target.value })} placeholder="+1 (555) 000-0000" /></div>
                <div><Label>Website</Label><Input value={orgForm.website} onChange={e => setOrgForm({ ...orgForm, website: e.target.value })} placeholder="https://yourcompany.com" /></div>

                <div>
                  <Label>Default Labor and/or Materials Provided</Label>
                  <p className="text-xs text-[var(--cct-text-muted)] mb-1.5">Used as a fallback on new projects when no project-specific value is set.</p>
                  <textarea
                    className="w-full px-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    rows={2}
                    placeholder="e.g. labor and materials, framing labor, electrical materials"
                    value={orgForm.default_labor_and_materials}
                    onChange={e => setOrgForm({ ...orgForm, default_labor_and_materials: e.target.value })}
                  />
                </div>

                <Button
                  onClick={() => saveOrg.mutate(orgForm)}
                  disabled={!orgForm.name || saveOrg.isPending}
                  className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {saved ? 'Saved!' : 'Save Changes'}
                </Button>
              </CardContent>
            </Card>

            {/* E-Signature */}
            <Card className="border-[var(--cct-border)]">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <PenLine className="w-4 h-4" /> E-Signature
                </CardTitle>
                <p className="text-xs text-[var(--cct-text-muted)] mt-1">
                  Your default signature for compliance documents. Used on the claimant signature line of all service documents.
                </p>
              </CardHeader>
              <CardContent>
                <ESignaturePad
                  existingSignature={org?.signature_data_url || null}
                  onSave={(dataUrl) => {
                    if (org) {
                      base44.entities.Organization.update(org.id, { signature_data_url: dataUrl || '' });
                      queryClient.invalidateQueries({ queryKey: ['organizations'] });
                    }
                  }}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="subsidiaries">
          <div className="max-w-2xl">
            <Card className="border-[var(--cct-border)]">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Layers className="w-4 h-4" /> Subsidiaries & Divisions</CardTitle>
                <p className="text-xs text-[var(--cct-text-muted)] mt-1">Manage the entities under your account. Projects can be tagged to a specific subsidiary.</p>
              </CardHeader>
              <CardContent>
                <SubsidiaryManagement organization={org} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="modules">
          <div className="max-w-xl space-y-3">
            <p className="text-sm text-[var(--cct-text-muted)] mb-4">Enable or disable platform modules for your organization.</p>
            {modules.map(m => (
              <Card key={m.key} className="border-[var(--cct-border)]">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <p className="text-sm font-medium">{m.label}</p>
                    <p className="text-xs text-[var(--cct-text-muted)]">{m.desc}</p>
                  </div>
                  <Switch
                    checked={enabledModules.includes(m.key)}
                    onCheckedChange={() => toggleModule(m.key)}
                    disabled={!org}
                  />
                </CardContent>
              </Card>
            ))}
            {!org && <p className="text-xs text-[var(--cct-text-muted)]">Save your organization profile first to enable modules.</p>}
          </div>
        </TabsContent>

        <TabsContent value="account">
          <div className="max-w-xl">
            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><User className="w-4 h-4" /> Account</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-[var(--cct-text-secondary)] mb-4">Manage your user account and authentication settings.</p>
                <Button variant="outline" onClick={() => base44.auth.logout()}>Sign Out</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}