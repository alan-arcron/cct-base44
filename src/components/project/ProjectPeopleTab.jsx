import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Building2, ChevronRight, Star, ChevronDown, Check } from 'lucide-react';
import { PARTY_ROLES, ROLE_LABELS, ROLE_COLORS, HIERARCHY_RANK } from '@/components/shared/partyRoles';
import { base44 } from '@/api/base44Client';

// Portal-rendered floating role editor — escapes all container clipping
function RoleBadge({ pp, onRoleChanged }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const role = pp.role_on_project || 'other';

  const openPopover = useCallback((e) => {
    e.stopPropagation();
    if (saving) return;
    const rect = btnRef.current.getBoundingClientRect();
    // Position panel below the badge, right-aligned
    setPopoverPos({
      top: rect.bottom + window.scrollY + 6,
      left: rect.right + window.scrollX,
    });
    setOpen(o => !o);
  }, [saving]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const handleClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target) && !btnRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [open]);

  const handleSelect = async (newRole) => {
    if (newRole === role) { setOpen(false); return; }
    setSaving(true);
    try {
      await base44.entities.ProjectParty.update(pp.id, { role_on_project: newRole });
      const user = await base44.auth.me().catch(() => null);
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: pp.project_id,
        action: 'ROLE_UPDATED',
        user_email: user?.email || 'unknown',
        details: `Updated project role for ${pp.party?.company_name || 'party'}: ${ROLE_LABELS[role] || role} → ${ROLE_LABELS[newRole] || newRole}`,
        organization_id: pp.organization_id,
      });
      onRoleChanged(pp.id, newRole);
    } finally {
      setSaving(false);
      setOpen(false);
    }
  };

  const panel = open && createPortal(
    <div
      ref={panelRef}
      style={{
        position: 'absolute',
        top: popoverPos.top,
        left: popoverPos.left,
        transform: 'translateX(-100%)',
        zIndex: 9999,
      }}
    >
      {/* Arrow */}
      <div style={{ position: 'absolute', top: -6, right: 16, width: 12, height: 6, overflow: 'hidden' }}>
        <div style={{ width: 10, height: 10, background: 'white', border: '1px solid #E7EDF5', transform: 'rotate(45deg)', marginTop: 3, marginLeft: 1 }} />
      </div>
      <div
        style={{
          background: 'white',
          border: '1px solid #E7EDF5',
          borderRadius: 12,
          boxShadow: '0 10px 30px rgba(15, 23, 42, 0.12)',
          padding: '8px 0',
          minWidth: 190,
        }}
      >
        <p style={{ fontSize: 10, fontWeight: 600, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '4px 14px 8px' }}>
          Change Project Role
        </p>
        {PARTY_ROLES.map(r => {
          const isSelected = r.value === role;
          return (
            <button
              key={r.value}
              onClick={() => handleSelect(r.value)}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 14px',
                background: isSelected ? '#F8FAFC' : 'transparent',
                border: 'none',
                cursor: 'pointer',
                transition: 'background 0.12s',
              }}
              onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#F8FAFC'; }}
              onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
            >
              <span className={`text-xs border px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[r.value]}`}>
                {r.label}
              </span>
              {isSelected && <Check style={{ width: 13, height: 13, color: '#0D9488', flexShrink: 0 }} />}
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );

  return (
    <>
      <button
        ref={btnRef}
        onClick={openPopover}
        disabled={saving}
        className={`flex items-center gap-1 text-xs border px-2 py-0.5 rounded-full font-medium cursor-pointer hover:ring-2 hover:ring-offset-1 hover:ring-gray-300 transition-all ${ROLE_COLORS[role] || ROLE_COLORS.other}`}
        title="Click to edit project role"
      >
        {saving ? 'Saving…' : (ROLE_LABELS[role] || role)}
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>
      {panel}
    </>
  );
}

function PartyRow({ pp, navigate, onRoleChanged }) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
      {/* Left: clickable party name → Party Profile */}
      <div
        className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
        onClick={() => navigate(createPageUrl(`PartyProfile?id=${pp.party.id}`))}
      >
        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
          <Building2 className="w-4 h-4 text-gray-400" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#0D9488] hover:underline truncate">{pp.party.company_name}</p>
          {pp.party.contact_name && (
            <p className="text-xs text-gray-400 mt-0.5">{pp.party.contact_name}</p>
          )}
        </div>
      </div>

      {/* Right: badges + role editor (NOT a navigation target) */}
      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
        {pp.is_primary_customer && (
          <span className="text-xs bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full font-medium">
            Primary Customer
          </span>
        )}
        <RoleBadge pp={pp} onRoleChanged={onRoleChanged} />
        <ChevronRight
          className="w-4 h-4 text-gray-300 cursor-pointer"
          onClick={() => navigate(createPageUrl(`PartyProfile?id=${pp.party.id}`))}
        />
      </div>
    </div>
  );
}

export default function ProjectPeopleTab({ projectParties, allParties, onProjectUpdated }) {
  const navigate = useNavigate();

  // Local copy of projectParties so we can update roles immediately
  const [localPPs, setLocalPPs] = useState(
    () => projectParties.map(pp => ({ ...pp, party: allParties.find(p => p.id === pp.party_id) })).filter(pp => pp.party)
  );

  // Keep in sync if parent re-fetches
  useEffect(() => {
    setLocalPPs(
      projectParties.map(pp => ({ ...pp, party: allParties.find(p => p.id === pp.party_id) })).filter(pp => pp.party)
    );
  }, [projectParties, allParties]);

  const handleRoleChanged = (ppId, newRole) => {
    setLocalPPs(prev => prev.map(pp => pp.id === ppId ? { ...pp, role_on_project: newRole } : pp));
    onProjectUpdated && onProjectUpdated();
  };

  if (localPPs.length === 0) {
    return (
      <div className="text-center py-10 text-gray-400 text-sm">
        No parties linked to this project yet.
      </div>
    );
  }

  const debtorParty = localPPs
    .filter(pp => pp.is_primary_customer)
    .sort((a, b) => (HIERARCHY_RANK[b.role_on_project] || 0) - (HIERARCHY_RANK[a.role_on_project] || 0))[0];

  const remaining = localPPs
    .filter(pp => pp !== debtorParty)
    .sort((a, b) => (HIERARCHY_RANK[a.role_on_project] || 0) - (HIERARCHY_RANK[b.role_on_project] || 0));

  const remainingGrouped = [];
  const seenRoles = [];
  remaining.forEach(pp => {
    const role = pp.role_on_project || 'other';
    if (!seenRoles.includes(role)) {
      seenRoles.push(role);
      remainingGrouped.push({ role, items: [] });
    }
    remainingGrouped.find(g => g.role === role).items.push(pp);
  });

  return (
    <div className="space-y-4">
      {debtorParty && (
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 px-1">
            Job Customer / Debtor
          </p>
          <div className="border-2 border-teal-200 rounded-xl overflow-hidden bg-teal-50/30">
            <div className="bg-teal-50 px-4 py-2.5 border-b border-teal-100 flex items-center gap-2">
              <Star className="w-3.5 h-3.5 text-teal-600" />
              <p className="text-xs font-semibold text-teal-700 uppercase tracking-wide">
                {ROLE_LABELS[debtorParty.role_on_project] || 'Customer'} — Upstream Paying Party
              </p>
            </div>
            <PartyRow pp={debtorParty} navigate={navigate} onRoleChanged={handleRoleChanged} />
          </div>
        </div>
      )}

      {remainingGrouped.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 px-1">
            Other Project Parties
          </p>
          <div className="space-y-3">
            {remainingGrouped.map(({ role, items }) => (
              <div key={role} className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-100">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {ROLE_LABELS[role] || role}
                  </p>
                </div>
                <div>
                  {items.map(pp => (
                    <PartyRow key={pp.id} pp={pp} navigate={navigate} onRoleChanged={handleRoleChanged} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}