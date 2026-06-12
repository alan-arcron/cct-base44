import React from 'react';
import { X, AlertTriangle, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function FOIAConfirmationModal({ onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-orange-500" />
            <h3 className="font-semibold text-gray-900">FOIA Request Charges</h3>
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-4">
          <p className="text-sm text-orange-800 font-medium mb-2">
            You have selected to request bond/surety information via FOIA.
          </p>
          <p className="text-sm text-orange-700">
            Please be advised that FOIA requests may incur additional processing fees. These charges will be applied to your account and are non-refundable once the request has been submitted.
          </p>
        </div>
        <p className="text-xs text-gray-500 mb-5">
          By clicking "Accept & Create Project" you acknowledge and accept any charges associated with the FOIA request.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" className="bg-orange-600 hover:bg-orange-700 text-white" onClick={onConfirm}>
            Accept & Create Project
          </Button>
        </div>
      </div>
    </div>
  );
}

export function DeferredBondWarningModal({ onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h3 className="font-semibold text-gray-900">Limited Document Availability</h3>
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
          <p className="text-sm text-amber-800 font-medium mb-2">
            Bond/surety information has not been provided.
          </p>
          <p className="text-sm text-amber-700">
            Without bond/surety information, the following documents will be unavailable until the information is provided or a FOIA request is submitted:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-amber-700">
            <li className="flex items-center gap-1.5">• Bond Claim (Notice of Claim Under Bond)</li>
            <li className="flex items-center gap-1.5">• Notice of Nonpayment</li>
            <li className="flex items-center gap-1.5">• Notice to Contractor (Bond Prelim)</li>
          </ul>
        </div>
        <p className="text-xs text-gray-500 mb-5">
          You can provide bond information or request a FOIA at any time through the project's compliance workflow.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Go Back</Button>
          <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white" onClick={onConfirm}>
            Acknowledge & Create Project
          </Button>
        </div>
      </div>
    </div>
  );
}