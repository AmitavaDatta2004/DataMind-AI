import React, { useState, useRef } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Upload, FileJson, Link as LinkIcon, Edit3, Image as ImageIcon, Loader2 } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { routeAITask } from '@/ai/aiRouter';

export default function DataIntake() {
  const { dispatch } = useAppContext();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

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
              {isProcessing ? <Loader2 className="w-8 h-8 animate-spin" /> : <Upload className="w-8 h-8" />}
            </div>
            <div>
              <h3 className="font-semibold text-lg text-foreground">{isProcessing ? loadingText : 'Upload CSV, Excel, or Image'}</h3>
              <p className="text-sm text-gray-400 mt-1">{isProcessing ? 'Please wait...' : 'Drag and drop or click to browse'}</p>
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
            <button className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left group" onClick={() => fileInputRef.current?.click()}>
              <ImageIcon className="w-6 h-6 text-accent group-hover:scale-110 transition-transform" />
              <div>
                <h4 className="font-medium text-foreground">Screenshot / Image</h4>
                <p className="text-xs text-gray-400">Gemini Vision extracts tables</p>
              </div>
            </button>
            <button className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left opacity-50 cursor-not-allowed">
              <LinkIcon className="w-6 h-6 text-green-500" />
              <div>
                <h4 className="font-medium text-foreground">Google Sheets URL</h4>
                <p className="text-xs text-gray-400">Coming soon</p>
              </div>
            </button>
            <button 
              onClick={handleSyntheticData}
              disabled={isProcessing}
              className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/50 transition-all text-left group"
            >
              <Edit3 className="w-6 h-6 text-orange-400 group-hover:scale-110 transition-transform" />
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
