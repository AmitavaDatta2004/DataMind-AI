import React, { useState, useRef } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Upload, FileJson, Link as LinkIcon, Edit3, Image as ImageIcon, Loader2 } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { routeAITask } from '@/ai/aiRouter';

export default function DataIntake() {
  const { state, dispatch } = useAppContext();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rawData = state.dataset.raw;
  const hasUploaded = rawData && rawData.length > 0;
  const cols = hasUploaded ? Object.keys(rawData[0] || {}) : [];
  const previewRows = hasUploaded ? rawData.slice(0, 8) : [];

  const processRawData = (raw: any[]) => {
    if (!raw || raw.length === 0) {
      alert("No data found");
      setIsProcessing(false);
      return;
    }
    
    const columns = Object.keys(raw[0]);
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
        healthScore: Math.max(0, 100 - (Object.values(missingPercents).filter(v => v > 0).length * 10)),
        identityCard: { rows, columns: columns.length, types, missingPercents },
        issues: Object.entries(missingPercents).filter(([k, v]) => v > 0).map(([k, v]) => ({
          id: Math.random().toString(),
          type: 'missing_values',
          description: `${v.toFixed(1)}% missing values in column ${k}`,
          severity: v > 20 ? 'high' : 'medium'
        }))
      }
    });
    setIsProcessing(false);
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setIsProcessing(true);
    setLoadingText('Processing file...');
    
    try {
      if (file.name.endsWith('.csv')) {
        Papa.parse(file, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (results) => processRawData(results.data)
        });
      } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const raw = XLSX.utils.sheet_to_json(worksheet);
          processRawData(raw);
        };
        reader.readAsArrayBuffer(file);
      } else if (file.type.startsWith('image/')) {
        setLoadingText('Analyzing image with Gemini Vision...');
        const reader = new FileReader();
        reader.onload = async (e) => {
          const base64 = e.target?.result as string;
          const prompt = "Extract the tabular data from this image and return ONLY a valid JSON array of objects. Do not include markdown formatting or backticks. Just the raw JSON array.";
          const res = await routeAITask('classification', prompt, { imageBase64: base64 });
          try {
            const cleanStr = res.replace(/```json/g, '').replace(/```/g, '').trim();
            const raw = JSON.parse(cleanStr);
            processRawData(raw);
          } catch (err) {
            alert('Failed to parse data from image.');
            setIsProcessing(false);
          }
        };
        reader.readAsDataURL(file);
      } else {
        alert('Unsupported file type');
        setIsProcessing(false);
      }
    } catch (err) {
      console.error(err);
      setIsProcessing(false);
    }
  };

  const handleSyntheticData = async () => {
    const desc = window.prompt("Describe the dataset you want to generate (e.g. 'A dataset of 50 customers with age, income, and whether they churned'):");
    if (!desc) return;
    
    setIsProcessing(true);
    setLoadingText('Generating synthetic data...');
    try {
      const prompt = `Generate a realistic synthetic dataset based on this description: "${desc}". Return ONLY a valid JSON array of objects with about 20 rows. Do not include markdown formatting. Just the raw JSON array.`;
      const res = await routeAITask('classification', prompt);
      const cleanStr = res.replace(/```json/g, '').replace(/```/g, '').trim();
      const raw = JSON.parse(cleanStr);
      processRawData(raw);
    } catch (err) {
      alert('Failed to generate data.');
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 h-full relative z-10">
      {hasUploaded ? (
        <div className="max-w-4xl w-full space-y-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Title */}
          <div className="border-4 border-black p-6 bg-primary text-black brutal-shadow mb-4">
            <h2 className="text-3xl font-black uppercase">
              🎉 Dataset Loaded Successfully!
            </h2>
            <p className="font-bold mt-2 text-sm">
              Review your raw data structure below before starting the AI cleaning pipeline.
            </p>
          </div>

          {/* Dataset Stats Summary */}
          <div className="flex flex-wrap gap-4 justify-center">
            <span className="px-4 py-2 bg-accent border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0_0_#000]">
              📊 Rows: {state.dataset.identityCard.rows}
            </span>
            <span className="px-4 py-2 bg-white border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0_0_#000]">
              🔠 Columns: {state.dataset.identityCard.columns}
            </span>
            <span className="px-4 py-2 bg-yellow-100 border-2 border-black font-black uppercase text-xs shadow-[2px_2px_0_0_#000]">
              🧬 Initial Health: {state.dataset.healthScore}%
            </span>
          </div>

          {/* Preview Table */}
          <div className="brutal-card bg-white p-6 brutal-shadow text-left">
            <h3 className="text-xl font-black uppercase mb-4 border-b-2 border-black pb-2 flex justify-between items-center">
              <span>Raw Data Preview (First 8 Rows)</span>
              <button 
                onClick={() => dispatch({ type: 'SET_DATASET', payload: { raw: [] } })}
                className="text-xs bg-red-500 text-white font-black uppercase px-3 py-1 border-2 border-black shadow-[1px_1px_0_0_#000] hover:bg-red-600 transition-colors"
              >
                Upload Different File
              </button>
            </h3>

            <div className="overflow-x-auto border-2 border-black max-h-[300px] custom-scrollbar">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b-2 border-black">
                    {cols.map(c => (
                      <th key={c} className="p-3 font-black uppercase border-r-2 border-black bg-accent text-black min-w-[120px]">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, idx) => (
                    <tr key={idx} className="border-b border-black hover:bg-gray-50">
                      {cols.map(c => (
                        <td key={c} className="p-3 font-bold border-r border-black truncate max-w-[180px]">
                          {row[c] !== null && row[c] !== undefined ? '' + row[c] : <span className="text-red-500 italic font-black">NULL</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Proceed Button */}
          <div className="pt-6">
            <button
              onClick={() => dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'cleaning' })}
              className="w-full sm:w-auto bg-accent text-black font-black uppercase px-12 py-5 border-4 border-black shadow-[6px_6px_0_0_#000] hover:-translate-y-1 hover:shadow-[8px_8px_0_0_#000] active:translate-y-0 transition-all text-lg flex items-center justify-center gap-2 mx-auto"
            >
              Confirm & Proceed to Cleaning →
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl w-full space-y-8 text-center">
          <div className="space-y-4">
            <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-foreground uppercase drop-shadow-[4px_4px_0_rgba(0,206,203,1)]">
              Tell me your data problem.<br/>
              <span className="bg-primary text-black px-2 inline-block transform -rotate-1 mt-2 shadow-[4px_4px_0_0_#000]">I'll handle the rest.</span>
            </h1>
            <p className="text-xl font-bold bg-white text-black inline-block px-4 py-2 brutal-border shadow-[4px_4px_0_0_#000]">
              Upload a CSV, paste JSON, or describe your dataset.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-16">
            {/* Upload Card */}
            <div 
              className={`p-8 brutal-card transition-all cursor-pointer flex flex-col items-center gap-4 bg-white hover:bg-accent brutal-shadow-hover
                ${isDragging ? 'bg-accent scale-[1.02]' : ''}`}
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
              <div className="p-4 bg-primary brutal-border text-black shadow-[2px_2px_0_0_#000]">
                {isProcessing ? <Loader2 className="w-10 h-10 animate-spin" /> : <Upload className="w-10 h-10" strokeWidth={2.5} />}
              </div>
              <div>
                <h3 className="font-black text-xl text-black uppercase">{isProcessing ? loadingText : 'Upload CSV, Excel, or Image'}</h3>
                <p className="font-bold text-gray-800 mt-2 border-t-2 border-black pt-2">{isProcessing ? 'Please wait...' : 'Drag and drop or click to browse'}</p>
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".csv, .xlsx, .xls, image/*"
                onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])}
                disabled={isProcessing}
              />
            </div>

            <div className="grid grid-rows-3 gap-4">
              <button className="flex items-center gap-4 p-4 brutal-card bg-white hover:bg-primary transition-all text-left brutal-shadow-hover group" onClick={() => fileInputRef.current?.click()}>
                <div className="p-2 bg-accent brutal-border shadow-[2px_2px_0_0_#000] text-black">
                  <ImageIcon className="w-6 h-6 group-hover:scale-110 transition-transform" />
                </div>
                <div>
                  <h4 className="font-black text-black uppercase tracking-tight">Screenshot / Image</h4>
                  <p className="font-bold text-sm text-gray-800">Gemini Vision extracts tables</p>
                </div>
              </button>
              <button className="flex items-center gap-4 p-4 brutal-card bg-white hover:bg-secondary transition-all text-left opacity-50 cursor-not-allowed">
                <div className="p-2 bg-gray-200 brutal-border text-black">
                  <LinkIcon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-black text-black uppercase tracking-tight">Google Sheets URL</h4>
                  <p className="font-bold text-sm text-gray-800">Coming soon</p>
                </div>
              </button>
              <button 
                onClick={handleSyntheticData}
                disabled={isProcessing}
                className="flex items-center gap-4 p-4 brutal-card bg-white hover:bg-accent transition-all text-left brutal-shadow-hover group"
              >
                <div className="p-2 bg-primary brutal-border shadow-[2px_2px_0_0_#000] text-black">
                  <Edit3 className="w-6 h-6 group-hover:scale-110 transition-transform" />
                </div>
                <div>
                  <h4 className="font-black text-black uppercase tracking-tight">Describe Problem</h4>
                  <p className="font-bold text-sm text-gray-800">Generate synthetic sample data</p>
                </div>
              </button>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t-4 border-black flex flex-col md:flex-row items-center justify-between gap-6 bg-white p-6 brutal-shadow">
            <div className="font-black text-lg uppercase text-black">Select your expertise level:</div>
            <div className="flex flex-wrap gap-2">
              {['beginner', 'student', 'professional', 'researcher'].map(level => (
                <button 
                  key={level}
                  onClick={() => dispatch({ type: 'SET_USER_LEVEL', payload: level as any })}
                  className="px-4 py-2 brutal-btn bg-gray-100 hover:bg-secondary text-black focus:bg-primary focus:text-black focus:translate-y-1 focus:shadow-none"
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
