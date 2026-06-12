import React from 'react';
import { Lock } from 'lucide-react';
import { Button } from "@/components/ui/button";

export default function ModuleLockedScreen({ moduleName }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <div className="w-16 h-16 rounded-2xl bg-[var(--cct-navy)]/5 flex items-center justify-center mb-6">
        <Lock className="w-8 h-8 text-[var(--cct-text-muted)]" />
      </div>
      <h2 className="text-xl font-semibold text-[var(--cct-text)] mb-2">
        {moduleName} Module
      </h2>
      <p className="text-sm text-[var(--cct-text-secondary)] max-w-md mb-6">
        Contact your administrator to enable this module for your organization.
      </p>
      <Button variant="outline" className="text-sm">
        Request Access
      </Button>
    </div>
  );
}