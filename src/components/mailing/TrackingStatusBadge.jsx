import React from 'react';
import { Truck, CheckCircle2, PackageX, Clock, CircleDot, AlertTriangle, Package } from 'lucide-react';

const STATUS_CONFIG = {
  pre_transit:       { label: 'Pre-Transit',        color: 'bg-gray-50 text-gray-600 border-gray-200',    icon: Clock },
  in_transit:        { label: 'In Transit',          color: 'bg-blue-50 text-blue-700 border-blue-200',    icon: Truck },
  out_for_delivery:  { label: 'Out for Delivery',    color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Package },
  delivered:         { label: 'Delivered',            color: 'bg-green-50 text-green-700 border-green-200', icon: CheckCircle2 },
  return_to_sender:  { label: 'Returned',             color: 'bg-red-50 text-red-700 border-red-200',       icon: PackageX },
  failure:           { label: 'Delivery Failed',      color: 'bg-red-50 text-red-700 border-red-200',       icon: AlertTriangle },
  cancelled:         { label: 'Cancelled',            color: 'bg-gray-50 text-gray-500 border-gray-200',    icon: CircleDot },
  error:             { label: 'Error',                color: 'bg-red-50 text-red-600 border-red-200',       icon: AlertTriangle },
  unknown:           { label: 'Pending',              color: 'bg-gray-50 text-gray-500 border-gray-200',    icon: Clock },
};

export default function TrackingStatusBadge({ status, size = 'sm' }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unknown;
  const Icon = cfg.icon;
  const sizeClasses = size === 'sm'
    ? 'px-2 py-0.5 text-[10px]'
    : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold border ${cfg.color} ${sizeClasses}`}>
      <Icon className={size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      {cfg.label}
    </span>
  );
}

export { STATUS_CONFIG };