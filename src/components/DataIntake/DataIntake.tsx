import React, { useState, useRef } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Upload, FileJson, Link as LinkIcon, Edit3 } from 'lucide-react';
import Papa from 'papaparse';

export default function DataIntake() {
  const { dispatch } = useAppContext();
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (file: File) => {
    if (!file) return;
    
    // Parse CSV
    if (file.name.endsWith('.csv')) {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          const raw = results.data;
          
          // Generate identity card
          const columns = results.meta.fields || [];
          const rows = raw.length;
          const types: Record<string, string> = {};
          const missingPercents: Record<string, number> = {};
          
          columns.forEach(col => {
            let missing = 0;
            let type = 'unknown';
            
            raw.forEach((row: any) => {
              if (row[col] === null || row[col] === undefined || row[col] === '') missing++;
              if (type === 'unknown' && row[col] !== null && row[col] !== undefined && row[col] !== '') {
                type = typeof row[col];
              }
            });
            
            types[col] = type;
            missingPercents[col] = (missing / rows) * 100;
          });

          dispatch({
            type: 'SET_DATASET',
            payload: {
              raw,
              healthScore: 100 - (Object.values(missingPercents).filter(v => v > 0).length * 10), // dummy score logic
              identityCard: { rows, columns: columns.length, types, missingPercents },
              issues: Object.entries(missingPercents).filter(([k, v]) => v > 0).map(([k, v]) => ({
                id: Math.random().toString(),
                type: 'missing_values',
                description: `${v.toFixed(1)}% missing values in column ${k}`,
                severity: v > 20 ? 'high' : 'medium'
              }))
            }
          });
        }
      });
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 h-full">
      <div className="max-w-3xl w-full space-y-8 text-center">
        <div className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground">
            Tell me your data problem.<br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">I'll handle the rest.</span>
          </h1>
          <p className="text-lg text-gray-400">
            Upload a CSV, paste JSON, or describe your dataset.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-12">
          {/* Upload Card */}
          <div 
            className={`p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center gap-4 bg-card hover:bg-secondary
              ${isDragging ? 'border-primary bg-primary/10 scale-[1.02]' : 'border-border'}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files[0];
              handleFileUpload(file);
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="p-4 bg-primary/20 rounded-full text-primary">
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-semibold text-lg text-foreground">Upload CSV or Excel</h3>
              <p className="text-sm text-gray-400 mt-1">Drag and drop or click to browse</p>
            </div>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".csv"
              onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])}
            />
          </div>

          <div className="grid grid-rows-3 gap-4">
            <button className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left">
              <FileJson className="w-6 h-6 text-accent" />
              <div>
                <h4 className="font-medium text-foreground">Paste JSON Data</h4>
                <p className="text-xs text-gray-400">Paste directly into a text box</p>
              </div>
            </button>
            <button className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left">
              <LinkIcon className="w-6 h-6 text-green-500" />
              <div>
                <h4 className="font-medium text-foreground">Google Sheets URL</h4>
                <p className="text-xs text-gray-400">Paste a viewable link</p>
              </div>
            </button>
            <button className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left">
              <Edit3 className="w-6 h-6 text-orange-400" />
              <div>
                <h4 className="font-medium text-foreground">Describe Problem</h4>
                <p className="text-xs text-gray-400">Generate synthetic sample data</p>
              </div>
            </button>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-sm text-gray-400">Select your expertise level:</div>
          <div className="flex bg-secondary p-1 rounded-lg border border-border">
            {['beginner', 'student', 'professional', 'researcher'].map(level => (
              <button 
                key={level}
                onClick={() => dispatch({ type: 'SET_USER_LEVEL', payload: level as any })}
                className="px-4 py-1.5 text-sm rounded-md capitalize hover:bg-white/5 transition-colors focus:bg-primary focus:text-white"
              >
                {level}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
