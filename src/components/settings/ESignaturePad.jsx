import React, { useRef, useState, useEffect } from 'react';
import { Pen, Trash2, Upload, Check, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * E-Signature Pad
 * Allows user to draw a signature on a canvas or upload an image.
 * Calls onSave(dataUrl) when done.
 */
export default function ESignaturePad({ existingSignature, onSave }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [mode, setMode] = useState('draw'); // 'draw' | 'type' | 'upload'
  const [preview, setPreview] = useState(existingSignature || null);
  const [saved, setSaved] = useState(false);
  const [typedName, setTypedName] = useState('');

  useEffect(() => {
    if (mode === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#0A1628';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [mode]);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    e.preventDefault();
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setPreview(null);
    setSaved(false);
  };

  const handleSaveDraw = () => {
    const canvas = canvasRef.current;
    const dataUrl = canvas.toDataURL('image/png');
    setPreview(dataUrl);
    setSaved(false);
    onSave(dataUrl);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setPreview(dataUrl);
      setSaved(false);
      onSave(dataUrl);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    };
    reader.readAsDataURL(file);
  };

  const handleClearSaved = () => {
    setPreview(null);
    setSaved(false);
    onSave(null);
  };

  const handleSaveTyped = () => {
    if (!typedName.trim()) return;
    const canvas = document.createElement('canvas');
    canvas.width = 460;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'transparent';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '64px Dancing Script, cursive';
    ctx.fillStyle = '#0A1628';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName, 20, 65);
    const dataUrl = canvas.toDataURL('image/png');
    setPreview(dataUrl);
    setSaved(false);
    onSave(dataUrl);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // Load cursive font
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600&display=swap';
    document.head.appendChild(link);
  }, []);

  return (
    <div className="space-y-3">
      {/* Mode toggle */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setMode('draw')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            mode === 'draw'
              ? 'bg-[#0A1628] text-white border-[#0A1628]'
              : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
          }`}
        >
          <Pen className="w-3 h-3" /> Draw
        </button>
        <button
          onClick={() => setMode('type')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            mode === 'type'
              ? 'bg-[#0A1628] text-white border-[#0A1628]'
              : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
          }`}
        >
          <Type className="w-3 h-3" /> Type Name
        </button>
        <button
          onClick={() => setMode('upload')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            mode === 'upload'
              ? 'bg-[#0A1628] text-white border-[#0A1628]'
              : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
          }`}
        >
          <Upload className="w-3 h-3" /> Upload Image
        </button>
      </div>

      {/* Current saved signature preview */}
      {preview && (
        <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
          <p className="text-xs text-gray-500 mb-2 font-medium">Saved Signature</p>
          <img src={preview} alt="Saved signature" className="h-12 object-contain" />
          <button
            onClick={handleClearSaved}
            className="mt-2 flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
          >
            <Trash2 className="w-3 h-3" /> Remove
          </button>
        </div>
      )}

      {mode === 'draw' && (
        <div>
          <p className="text-xs text-gray-500 mb-1.5">Draw your signature below:</p>
          <div className="border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-white relative">
            <canvas
              ref={canvasRef}
              width={460}
              height={120}
              className="w-full touch-none cursor-crosshair"
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={endDraw}
            />
            <div className="absolute bottom-2 left-3 right-3 border-t border-gray-300 pointer-events-none" />
            <p className="absolute bottom-1 left-3 text-[10px] text-gray-400 pointer-events-none select-none">Sign here</p>
          </div>
          <div className="flex gap-2 mt-2">
            <button
              onClick={clearCanvas}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded"
            >
              <Trash2 className="w-3 h-3" /> Clear
            </button>
            <Button
              size="sm"
              onClick={handleSaveDraw}
              disabled={!hasDrawn}
              className="text-xs bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
            >
              {saved ? <><Check className="w-3 h-3 mr-1" /> Saved</> : 'Save Signature'}
            </Button>
          </div>
        </div>
      )}

      {mode === 'type' && (
        <div>
          <p className="text-xs text-gray-500 mb-1.5">Enter your name to generate a cursive signature:</p>
          <input
            type="text"
            value={typedName}
            onChange={e => setTypedName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 mb-2"
          />
          {typedName && (
            <div className="border border-gray-200 rounded-lg px-4 py-3 bg-white mb-2">
              <p style={{ fontFamily: "'Dancing Script', cursive", fontSize: '2.5rem', color: '#0A1628', lineHeight: 1.2 }}>
                {typedName}
              </p>
            </div>
          )}
          <Button
            size="sm"
            onClick={handleSaveTyped}
            disabled={!typedName.trim()}
            className="text-xs bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
          >
            {saved ? <><Check className="w-3 h-3 mr-1" /> Saved</> : 'Save Signature'}
          </Button>
        </div>
      )}

      {mode === 'upload' && (
        <div>
          <p className="text-xs text-gray-500 mb-1.5">Upload a signature image (PNG or JPG, transparent background preferred):</p>
          <label className="flex flex-col items-center justify-center gap-2 w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 bg-white transition-colors">
            <Upload className="w-5 h-5 text-gray-400" />
            <span className="text-xs text-gray-500">Click to upload</span>
            <input type="file" accept="image/png,image/jpeg,image/gif" className="hidden" onChange={handleUpload} />
          </label>
        </div>
      )}
    </div>
  );
}