import React, { useRef, useState } from 'react';
import { Upload, FileText, X } from 'lucide-react';

export default function FileDropzone({ onFile, accept = '.pdf,.doc,.docx,.jpg,.png', label, sublabel }) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const inputRef = useRef();

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) { setFile(f); onFile && onFile(f); }
  };

  const handleChange = (e) => {
    const f = e.target.files[0];
    if (f) { setFile(f); onFile && onFile(f); }
  };

  const clear = () => { setFile(null); onFile && onFile(null); };

  if (file) {
    return (
      <div className="border-2 border-dashed border-[#7C3AED]/40 rounded-lg p-4 flex items-center justify-between bg-purple-50/40">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-[#7C3AED]" />
          <div>
            <p className="text-sm font-medium text-gray-800">{file.name}</p>
            <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
        </div>
        <button onClick={clear} className="text-gray-400 hover:text-gray-600">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
        dragging ? 'border-[#7C3AED] bg-purple-50/50' : 'border-gray-200 hover:border-gray-300 bg-gray-50/50'
      }`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
      <p className="text-sm font-medium text-gray-700">{label || 'Click to upload or drag and drop'}</p>
      <p className="text-xs text-gray-400 mt-1">{sublabel || 'PDF, DOC, DOCX, JPG, PNG'}</p>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleChange} />
    </div>
  );
}