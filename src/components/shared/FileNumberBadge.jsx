import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

/**
 * ProjectTitle - Renders "PA-0003 — Project Name" as one inline primary identifier.
 * The file number portion is clickable to copy to clipboard.
 *
 * Props:
 *   jobNumber   {string}   - e.g. "PA-0001"
 *   projectName {string}   - e.g. "White Residence"
 *   onClick     {function} - optional click handler for the whole title
 *   className   {string}   - extra classes on the wrapper
 *   size        {"sm"|"md"|"lg"}
 */
export function ProjectTitle({ jobNumber, projectName, onClick, className = '', size = 'md' }) {
  const [copied, setCopied] = useState(false);

  const handleCopyNumber = (e) => {
    if (!jobNumber) return;
    e.stopPropagation();
    navigator.clipboard.writeText(jobNumber).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const sizeClass = {
    sm: 'text-sm',
    md: 'text-sm',
    lg: 'text-base',
  }[size] || 'text-sm';

  return (
    <span className={`inline-flex items-center gap-1 flex-wrap ${sizeClass} ${className}`}>
      {jobNumber && (
        <span className="group inline-flex items-center gap-0.5">
          <button
            onClick={handleCopyNumber}
            title="Click to copy file number"
            className="font-bold font-mono text-gray-900 hover:text-indigo-700 transition-colors"
          >
            {jobNumber}
          </button>
          <span className="opacity-0 group-hover:opacity-60 transition-opacity">
            {copied
              ? <Check className="w-3 h-3 text-green-600" />
              : <Copy className="w-3 h-3 text-gray-500" />
            }
          </span>
          <span className="text-gray-400 font-normal mx-0.5">—</span>
        </span>
      )}
      <span
        onClick={onClick}
        className={`font-semibold text-gray-800 ${onClick ? 'cursor-pointer hover:text-teal-700 hover:underline' : ''}`}
      >
        {projectName}
      </span>
    </span>
  );
}

// Legacy default export kept for any remaining usage
export default function FileNumberBadge({ jobNumber }) {
  return <ProjectTitle jobNumber={jobNumber} projectName="" size="sm" />;
}