import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Pencil, Search } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { isMasterAdmin, isAdmin, isCRM, isResearcher } from '@/lib/rbac';
import SuretyBondSection from './SuretyBondSection';
import JobsiteResearchImages from './JobsiteResearchImages';
import { upsertAddress } from '@/lib/addressHelpers';

function EditableInfoRow({ label, value, onEdit, canEdit, fieldName }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value || '');

  // Sync editValue with value prop when it changes
  useEffect(() => {
    setEditValue(value || '');
  }, [value]);

  const handleSave = () => {
    onEdit(fieldName, editValue);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(value || '');
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="py-2.5 border-b border-gray-50 last:border-0">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-gray-500">{label}</p>
          {canEdit && (
            <button onClick={() => { setEditValue(value || ''); setIsEditing(true); }} className="text-gray-400 hover:text-gray-600">
              <Pencil className="w-3 h-3" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Input
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={`Enter ${label.toLowerCase()}`}
            className="flex-1"
          />
          <Button size="sm" onClick={handleSave}>Save</Button>
          <Button size="sm" variant="outline" onClick={handleCancel}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-2.5 border-b border-gray-50 last:border-0">
      <div className="flex items-start justify-between mb-1">
        <p className="text-sm text-gray-500">{label}</p>
        {canEdit && (
          <button onClick={() => { setEditValue(value || ''); setIsEditing(true); }} className="text-gray-400 hover:text-gray-600">
            <Pencil className="w-3 h-3" />
          </button>
        )}
      </div>
      <p className={`text-sm ${value ? 'text-gray-800' : 'text-gray-300 italic'}`}>
        {value || 'Not set'}
      </p>
    </div>
  );
}

export default function ProjectJobsiteTab({ project, deadlines, onProjectUpdated }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const [editingAddress, setEditingAddress] = useState(false);
  const [editingLegalDesc, setEditingLegalDesc] = useState(false);
  const [editingNOC, setEditingNOC] = useState(false);
  const [editingCounty, setEditingCounty] = useState(false);
  const [selectedCountyId, setSelectedCountyId] = useState('');
  const [countySearchTerm, setCountySearchTerm] = useState('');
  const [showCountyDropdown, setShowCountyDropdown] = useState(false);

  // Fetch project site address from Address entity
  const { data: projectAddresses = [], refetch: refetchAddresses } = useQuery({
    queryKey: ['project_addresses', project.id],
    queryFn: () => base44.entities.Address.filter({ owner_id: project.id, owner_type: 'project' }),
    enabled: !!project.id,
  });
  const siteAddr = projectAddresses.find(a => a.type === 'site') || projectAddresses[0] || null;

  const [addressForm, setAddressForm] = useState({
    address: siteAddr?.street || project.address || '',
    city: siteAddr?.city || project.city || '',
    state: siteAddr?.state || project.state || '',
    zip: siteAddr?.zip || project.zip || '',
  });
  const [legalDesc, setLegalDesc] = useState(project.legal_description || '');
  const [nocForm, setNocForm] = useState({
    noc_recording_date: project.noc_recording_date || '',
    noc_recording_info: project.noc_recording_info || '',
  });

  // Sync state with project/address updates
  useEffect(() => {
    setAddressForm({
      address: siteAddr?.street || project.address || '',
      city: siteAddr?.city || project.city || '',
      state: siteAddr?.state || project.state || '',
      zip: siteAddr?.zip || project.zip || '',
    });
    setLegalDesc(project.legal_description || '');
    setNocForm({
      noc_recording_date: project.noc_recording_date || '',
      noc_recording_info: project.noc_recording_info || '',
    });
    setSelectedCountyId(project.county_recorder_id || '');
  }, [project, siteAddr?.id]);

  const canEdit = isMasterAdmin(user) || isAdmin(user) || isCRM(user) || isResearcher(user);
  const address = siteAddr
    ? [siteAddr.street, siteAddr.city, siteAddr.state, siteAddr.zip].filter(Boolean).join(', ')
    : [project.address, project.city, project.state, project.zip].filter(Boolean).join(', ');

  // Fetch county library records
  const { data: countyRecorders = [] } = useQuery({
    queryKey: ['county_recorders'],
    queryFn: () => base44.entities.CountyRecorder.list('-state_abbr', 5000),
  });

  // Group by county name to handle duplicates (multiple offices per county)
  const uniqueCounties = countyRecorders.reduce((acc, county) => {
    if (!acc.find(c => c.county_name === county.county_name && c.state_abbr === county.state_abbr)) {
      acc.push(county);
    }
    return acc;
  }, []).sort((a, b) => {
    if (a.state_abbr !== b.state_abbr) return a.state_abbr.localeCompare(b.state_abbr);
    return a.county_name.localeCompare(b.county_name);
  });

  // Filter counties based on search term
  const filteredCounties = countySearchTerm
    ? uniqueCounties.filter(c => 
        c.county_name.toLowerCase().includes(countySearchTerm.toLowerCase()) ||
        c.state_abbr.toLowerCase().includes(countySearchTerm.toLowerCase()) ||
        `${c.county_name}, ${c.state_abbr}`.toLowerCase().includes(countySearchTerm.toLowerCase())
      )
    : uniqueCounties;

  // Get current county record
  const currentCounty = project.county_recorder_id 
    ? countyRecorders.find(c => c.id === project.county_recorder_id)
    : null;

  const displayCounty = currentCounty 
    ? `${currentCounty.county_name}, ${currentCounty.state_abbr}`
    : project.county || null;

  const updateMutation = useMutation({
    mutationFn: async ({ field, oldValue, newValue }) => {
      const updates = {};
      if (field === 'address_block') {
        Object.assign(updates, addressForm);
      } else if (field === 'legal_description') {
        updates.legal_description = newValue;
      } else if (field === 'noc_block') {
        Object.assign(updates, nocForm);
      } else {
        updates[field] = newValue;
      }

      await base44.entities.Project.update(project.id, updates);

      // Audit log
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'JOBSITE_FIELD_UPDATED',
        user_email: user?.email || 'unknown',
        details: `${user?.full_name || user?.email} (${user?.role}) updated ${field}: "${oldValue || 'Not set'}" → "${newValue || JSON.stringify(updates)}"`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      onProjectUpdated?.();
    },
  });

  const handleFieldEdit = (fieldName, newValue) => {
    const oldValue = project[fieldName];
    updateMutation.mutate({ field: fieldName, oldValue, newValue });
  };

  const handleCountySelect = (countyId) => {
    setSelectedCountyId(countyId);
    const selectedCounty = countyRecorders.find(c => c.id === countyId);
    setCountySearchTerm(selectedCounty ? `${selectedCounty.county_name}, ${selectedCounty.state_abbr}` : '');
    setShowCountyDropdown(false);
  };

  const handleCountySave = async () => {
    const selectedCounty = countyRecorders.find(c => c.id === selectedCountyId);
    const oldCounty = displayCounty;
    const newCounty = selectedCounty ? `${selectedCounty.county_name}, ${selectedCounty.state_abbr}` : null;

    // Update project with county_recorder_id reference
    await base44.entities.Project.update(project.id, {
      county_recorder_id: selectedCountyId || null,
      county: selectedCounty ? selectedCounty.county_name : null,
    });

    // Audit log
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'JOBSITE_FIELD_UPDATED',
      user_email: user?.email || 'unknown',
      details: `${user?.full_name || user?.email} (${user?.role}) updated county: "${oldCounty || 'Not set'}" → "${newCounty}"`,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    onProjectUpdated?.();

    setEditingCounty(false);
    setCountySearchTerm('');
  };

  const handleAddressSave = async () => {
    // Write to both Project (for backwards compat with compliance renderers) and Address entity
    updateMutation.mutate({ 
      field: 'address_block', 
      oldValue: address, 
      newValue: JSON.stringify(addressForm) 
    });
    // Upsert to Address entity
    await upsertAddress({
      ownerId: project.id,
      ownerType: 'project',
      type: 'site',
      street: addressForm.address,
      street2: addressForm.address_line2 || '',
      city: addressForm.city,
      state: addressForm.state,
      zip: addressForm.zip,
    });
    refetchAddresses();
    setEditingAddress(false);
  };

  const handleLegalDescSave = () => {
    updateMutation.mutate({ 
      field: 'legal_description', 
      oldValue: project.legal_description, 
      newValue: legalDesc 
    });
    setEditingLegalDesc(false);
  };

  const handleNOCSave = () => {
    updateMutation.mutate({ 
      field: 'noc_block', 
      oldValue: `${project.noc_recording_date || ''} ${project.noc_recording_info || ''}`, 
      newValue: JSON.stringify(nocForm) 
    });
    setEditingNOC(false);
  };

  return (
    <div className="space-y-5">
      {/* Property Information */}
      <div className="border border-gray-200 rounded-xl p-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Property Information</p>
        <EditableInfoRow 
          label="Parcel Number(s)" 
          value={project.parcel_numbers} 
          onEdit={handleFieldEdit}
          canEdit={canEdit}
          fieldName="parcel_numbers"
        />
        {/* County - Library Lookup */}
        <div className="py-2.5 border-b border-gray-50">
          <div className="flex items-start justify-between mb-1">
            <p className="text-sm text-gray-500">County</p>
            {canEdit && !editingCounty && (
              <button onClick={() => setEditingCounty(true)} className="text-gray-400 hover:text-gray-600">
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </div>
          {editingCounty ? (
            <div className="flex gap-2 items-center relative">
              <div className="relative flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Search county..."
                    value={countySearchTerm}
                    onChange={(e) => {
                      setCountySearchTerm(e.target.value);
                      setShowCountyDropdown(true);
                    }}
                    onFocus={() => setShowCountyDropdown(true)}
                    className="pl-9"
                  />
                </div>
                {showCountyDropdown && (
                  <div className="absolute z-50 w-full mt-1 max-h-60 overflow-auto bg-white border border-gray-200 rounded-md shadow-lg">
                    {filteredCounties.length > 0 ? (
                      filteredCounties.map(county => (
                        <button
                          key={county.id}
                          onClick={() => handleCountySelect(county.id)}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 transition-colors"
                        >
                          {county.county_name}, {county.state_abbr}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-gray-400">No counties found</div>
                    )}
                  </div>
                )}
              </div>
              <Button size="sm" onClick={handleCountySave} disabled={!selectedCountyId}>Save</Button>
              <Button size="sm" variant="outline" onClick={() => { setEditingCounty(false); setCountySearchTerm(''); setShowCountyDropdown(false); }}>Cancel</Button>
            </div>
          ) : (
            <>
              {currentCounty ? (
                <button
                  onClick={() => navigate(createPageUrl(`CountyProfile?id=${currentCounty.id}`))}
                  className="text-sm text-blue-600 hover:underline"
                >
                  {displayCounty}
                </button>
              ) : (
                <p className="text-sm text-gray-300 italic">{displayCounty || 'Not set'}</p>
              )}
            </>
          )}
        </div>
        <div className="pt-2.5">
          <div className="flex items-start justify-between mb-1">
            <p className="text-sm text-gray-500">Legal Description</p>
            {canEdit && !editingLegalDesc && (
              <button onClick={() => setEditingLegalDesc(true)} className="text-gray-400 hover:text-gray-600">
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </div>
          {editingLegalDesc ? (
            <div className="space-y-2">
              <Textarea
                value={legalDesc}
                onChange={(e) => setLegalDesc(e.target.value)}
                placeholder="Enter legal description"
                className="h-24"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleLegalDescSave}>Save</Button>
                <Button size="sm" variant="outline" onClick={() => setEditingLegalDesc(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <p className={`text-sm ${project.legal_description ? 'text-gray-700' : 'text-gray-300 italic'}`}>
              {project.legal_description || 'Not set'}
            </p>
          )}
        </div>
      </div>

      {/* Jobsite address */}
      <div className="border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Jobsite Address</p>
          {canEdit && !editingAddress && (
            <button onClick={() => setEditingAddress(true)} className="text-gray-400 hover:text-gray-600">
              <Pencil className="w-3 h-3" />
            </button>
          )}
        </div>
        {editingAddress ? (
          <div className="space-y-3">
            <Input
              placeholder="Street Address"
              value={addressForm.address}
              onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })}
            />
            <Input
              placeholder="Address Line 2"
              value={addressForm.address_line2 || ''}
              onChange={(e) => setAddressForm({ ...addressForm, address_line2: e.target.value })}
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="City"
                value={addressForm.city}
                onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
              />
              <Input
                placeholder="State"
                value={addressForm.state}
                onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
              />
              <Input
                placeholder="ZIP"
                value={addressForm.zip}
                onChange={(e) => setAddressForm({ ...addressForm, zip: e.target.value })}
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAddressSave}>Save</Button>
              <Button size="sm" variant="outline" onClick={() => setEditingAddress(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-700">{address || 'Not set'}</p>
        )}
      </div>

      {/* Surety / Bond Information — public/DOT/federal only */}
      <SuretyBondSection project={project} onProjectUpdated={onProjectUpdated} />

      {/* Notice of Commencement — not applicable for Alabama */}
      {project.state?.toUpperCase() !== 'AL' && (
        <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">📋 Notice of Commencement</span>
              {project.state === 'FL' && (
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">(Required in {project.state})</span>
              )}
            </div>
            {canEdit && !editingNOC && (
              <button onClick={() => setEditingNOC(true)} className="text-blue-400 hover:text-blue-600">
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </div>
          {editingNOC ? (
            <div className="space-y-3">
              <Input
                type="date"
                placeholder="Recording Date"
                value={nocForm.noc_recording_date}
                onChange={(e) => setNocForm({ ...nocForm, noc_recording_date: e.target.value })}
              />
              <Input
                placeholder="Recording Info (Book/Page/Instrument)"
                value={nocForm.noc_recording_info}
                onChange={(e) => setNocForm({ ...nocForm, noc_recording_info: e.target.value })}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleNOCSave}>Save</Button>
                <Button size="sm" variant="outline" onClick={() => setEditingNOC(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <EditableInfoRow
                label="Recording Date"
                value={project.noc_recording_date}
                onEdit={() => {}}
                canEdit={false}
                fieldName="noc_recording_date"
              />
              <EditableInfoRow
                label="Recording Info"
                value={project.noc_recording_info}
                onEdit={() => {}}
                canEdit={false}
                fieldName="noc_recording_info"
              />
              {!project.noc_recording_date && !project.noc_recording_info && (
                <p className="text-xs text-amber-600 mt-2">No document uploaded yet</p>
              )}
            </>
          )}
        </div>
      )}

      {/* Jobsite Research Images */}
      <JobsiteResearchImages project={project} canEdit={canEdit} />

    </div>
  );
}