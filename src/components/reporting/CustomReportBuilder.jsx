import React, { useState, useMemo } from 'react';
import { Database, Plus, X, GripVertical, Play, Save, Download, ChevronDown, Columns, Filter, ArrowUpDown, BarChart3, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DATA_SOURCES, FILTER_OPERATORS, applyFilters, exportToCSV } from '@/lib/reportingConfig';
import ReportDataTable from './ReportDataTable';

export default function CustomReportBuilder({ allData = {}, onSaveReport }) {
  const [selectedSource, setSelectedSource] = useState('projects');
  const [selectedFields, setSelectedFields] = useState([]);
  const [filters, setFilters] = useState([]);
  const [sortField, setSortField] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [groupBy, setGroupBy] = useState('');
  const [reportName, setReportName] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [step, setStep] = useState('fields'); // fields | filters | preview

  const source = DATA_SOURCES[selectedSource];
  const sourceFields = source?.fields || [];

  const handleSourceChange = (key) => {
    setSelectedSource(key);
    setSelectedFields([]);
    setFilters([]);
    setSortField('');
    setGroupBy('');
    setShowPreview(false);
    setStep('fields');
  };

  const toggleField = (fieldKey) => {
    setSelectedFields(prev =>
      prev.includes(fieldKey) ? prev.filter(f => f !== fieldKey) : [...prev, fieldKey]
    );
  };

  const selectAllFields = () => setSelectedFields(sourceFields.map(f => f.key));
  const clearFields = () => setSelectedFields([]);

  const addFilter = () => {
    setFilters(prev => [...prev, { field: sourceFields[0]?.key || '', operator: 'equals', value: '' }]);
  };

  const updateFilter = (idx, updates) => {
    setFilters(prev => prev.map((f, i) => i === idx ? { ...f, ...updates } : f));
  };

  const removeFilter = (idx) => {
    setFilters(prev => prev.filter((_, i) => i !== idx));
  };

  // Compute preview data
  const rawData = allData[selectedSource] || [];
  const previewData = useMemo(() => {
    let rows = applyFilters(rawData, filters);
    if (sortField) {
      rows = [...rows].sort((a, b) => {
        const av = a[sortField] ?? '';
        const bv = b[sortField] ?? '';
        const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return rows;
  }, [rawData, filters, sortField, sortDir]);

  const previewColumns = selectedFields.map(key => sourceFields.find(f => f.key === key)).filter(Boolean);

  const handleRun = () => {
    setShowPreview(true);
    setStep('preview');
  };

  const handleSave = () => {
    if (!reportName.trim()) return;
    onSaveReport?.({
      name: reportName,
      category: 'custom',
      report_type: 'custom',
      config_json: JSON.stringify({
        source: selectedSource,
        fields: selectedFields,
        filters,
        sortField,
        sortDir,
        groupBy,
      }),
    });
  };

  const handleExport = () => {
    exportToCSV(previewData, previewColumns, reportName || 'custom_report');
  };

  return (
    <div className="space-y-5">
      {/* Builder Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-purple-600" />
              Custom Report Builder
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">Select a data source, pick fields, add filters, and run your report</p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={reportName}
              onChange={e => setReportName(e.target.value)}
              placeholder="Report name..."
              className="h-8 text-xs w-48"
            />
            <Button size="sm" variant="outline" onClick={handleSave} disabled={!reportName.trim() || selectedFields.length === 0} className="h-8 text-xs gap-1">
              <Save className="w-3.5 h-3.5" /> Save
            </Button>
          </div>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center gap-2 mb-5">
          {['fields', 'filters', 'preview'].map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                step === s ? 'bg-purple-100 text-purple-700' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                step === s ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-500'
              }`}>{i + 1}</span>
              {s === 'fields' ? 'Select Fields' : s === 'filters' ? 'Add Filters' : 'Preview & Export'}
            </button>
          ))}
        </div>

        {/* Data Source Selector */}
        <div className="mb-4">
          <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1.5 block">Data Source</label>
          <div className="flex flex-wrap gap-2">
            {Object.values(DATA_SOURCES).map(ds => (
              <button
                key={ds.key}
                onClick={() => handleSourceChange(ds.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedSource === ds.key
                    ? 'bg-purple-50 border-purple-300 text-purple-700'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <Database className="w-3 h-3" />
                {ds.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 1: Fields */}
        {step === 'fields' && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-semibold text-gray-400 uppercase flex items-center gap-1">
                <Columns className="w-3 h-3" /> Select Columns ({selectedFields.length}/{sourceFields.length})
              </label>
              <div className="flex gap-2">
                <button onClick={selectAllFields} className="text-[10px] text-purple-600 hover:underline">Select All</button>
                <button onClick={clearFields} className="text-[10px] text-gray-400 hover:underline">Clear</button>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
              {sourceFields.map(f => (
                <label
                  key={f.key}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    selectedFields.includes(f.key)
                      ? 'bg-purple-50 border-purple-300 text-purple-700'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedFields.includes(f.key)}
                    onChange={() => toggleField(f.key)}
                    className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                  />
                  {f.label}
                  <span className="ml-auto text-[9px] text-gray-400 capitalize">{f.type}</span>
                </label>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setStep('filters')} disabled={selectedFields.length === 0} className="gap-1 bg-[#7C3AED] hover:bg-[#6D28D9]">
                Next: Filters <ChevronDown className="w-3 h-3 rotate-[-90deg]" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Filters */}
        {step === 'filters' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-[10px] font-semibold text-gray-400 uppercase flex items-center gap-1">
                <Filter className="w-3 h-3" /> Filters ({filters.length})
              </label>
              <Button size="sm" variant="outline" onClick={addFilter} className="h-7 text-xs gap-1">
                <Plus className="w-3 h-3" /> Add Filter
              </Button>
            </div>
            {filters.length === 0 ? (
              <div className="text-center py-6 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-400">No filters added. Click "Add Filter" or skip to preview.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filters.map((f, idx) => {
                  const fieldDef = sourceFields.find(sf => sf.key === f.field);
                  const ops = FILTER_OPERATORS[fieldDef?.type || 'text'] || FILTER_OPERATORS.text;
                  return (
                    <div key={idx} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                      <Select value={f.field} onValueChange={v => updateFilter(idx, { field: v })}>
                        <SelectTrigger className="h-7 text-xs w-[160px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {sourceFields.map(sf => (
                            <SelectItem key={sf.key} value={sf.key} className="text-xs">{sf.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={f.operator} onValueChange={v => updateFilter(idx, { operator: v })}>
                        <SelectTrigger className="h-7 text-xs w-[140px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ops.map(op => (
                            <SelectItem key={op.key} value={op.key} className="text-xs">{op.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {!['is_blank', 'is_not_blank', 'last_7', 'last_30', 'last_90', 'this_month', 'this_year'].includes(f.operator) && (
                        fieldDef?.type === 'enum' ? (
                          <Select value={f.value || ''} onValueChange={v => updateFilter(idx, { value: v })}>
                            <SelectTrigger className="h-7 text-xs flex-1"><SelectValue placeholder="Select..." /></SelectTrigger>
                            <SelectContent>
                              {fieldDef.options?.map(o => (
                                <SelectItem key={o} value={o} className="text-xs capitalize">{o.replace(/_/g, ' ')}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            value={f.value || ''}
                            onChange={e => updateFilter(idx, { value: e.target.value })}
                            placeholder="Value..."
                            className="h-7 text-xs flex-1"
                            type={fieldDef?.type === 'number' ? 'number' : fieldDef?.type === 'date' ? 'date' : 'text'}
                          />
                        )
                      )}
                      <button onClick={() => removeFilter(idx)} className="p-1 text-gray-400 hover:text-red-500">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Sort */}
            <div className="mt-4 flex items-center gap-3">
              <label className="text-[10px] font-semibold text-gray-400 uppercase flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3" /> Sort By
              </label>
              <Select value={sortField || '__none__'} onValueChange={v => setSortField(v === '__none__' ? '' : v)}>
                <SelectTrigger className="h-7 text-xs w-[180px]"><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" className="text-xs">None</SelectItem>
                  {selectedFields.map(key => {
                    const f = sourceFields.find(sf => sf.key === key);
                    return f ? <SelectItem key={key} value={key} className="text-xs">{f.label}</SelectItem> : null;
                  })}
                </SelectContent>
              </Select>
              {sortField && (
                <Select value={sortDir} onValueChange={setSortDir}>
                  <SelectTrigger className="h-7 text-xs w-[100px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc" className="text-xs">Ascending</SelectItem>
                    <SelectItem value="desc" className="text-xs">Descending</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="mt-4 flex justify-between">
              <Button size="sm" variant="outline" onClick={() => setStep('fields')} className="text-xs">Back to Fields</Button>
              <Button size="sm" onClick={handleRun} disabled={selectedFields.length === 0} className="gap-1 bg-[#7C3AED] hover:bg-[#6D28D9]">
                <Play className="w-3 h-3" /> Run Report
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Preview */}
        {step === 'preview' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">{previewData.length.toLocaleString()} rows</span>
                {previewData.length > 1000 && (
                  <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    Large dataset — export may take a moment
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setStep('filters')} className="text-xs">Edit Filters</Button>
                <Button size="sm" variant="outline" onClick={handleExport} className="h-8 text-xs gap-1">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Preview Table */}
      {step === 'preview' && showPreview && (
        <ReportDataTable
          data={previewData}
          columns={previewColumns}
          title={reportName || 'Custom Report Preview'}
          exportFilename={reportName || 'custom_report'}
        />
      )}
    </div>
  );
}