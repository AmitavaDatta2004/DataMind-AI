import React, { useState, useEffect, useMemo } from 'react';
import { useAppContext } from '@/context/AppContext';
import { CheckCircle2, AlertTriangle, XCircle, ArrowRight, Loader2, Play, Table as TableIcon, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { routeAITask } from '@/ai/aiRouter';
import { runMLTask } from '@/pyodide/mlRunner';

export default function HealthDashboard() {
  const { state, dispatch } = useAppContext();
  const ds = state.dataset;
  const score = ds.healthScore || 0;
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleaningStatus, setCleaningStatus] = useState('');
  const [showData, setShowData] = useState(true);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState<number>(0);

  const currentDataset = ds.cleaned.length > 0 ? ds.cleaned : ds.raw;
  const totalRows = currentDataset.length;
  const effectivePageSize = pageSize === 'all' ? totalRows : pageSize;
  const totalPages = Math.ceil(totalRows / (effectivePageSize || 10));

  const pagedRows = useMemo(() => {
    if (pageSize === 'all') return currentDataset;
    const startIdx = currentPage * pageSize;
    return currentDataset.slice(startIdx, startIdx + pageSize);
  }, [currentDataset, pageSize, currentPage]);

  useEffect(() => {
    setCurrentPage(0);
  }, [pageSize, ds.raw.length, ds.cleaned.length]);

  let healthColor = 'text-green-500';
  if (score < 60) healthColor = 'text-red-500';
  else if (score < 85) healthColor = 'text-yellow-500';

  const handleAICleaning = async () => {
    setIsCleaning(true);
    setCleaningStatus('AI is analyzing dataset issues...');
    
    try {
      const prompt = `
        Analyze this dataset health report and write Python code to clean it.
        Issues detected: ${JSON.stringify(ds.issues)}
        Columns: ${JSON.stringify(ds.identityCard.columns)}
        
        Requirements:
        1. Use ONLY pandas and numpy (already imported).
        2. Handle missing values: For numeric columns, use df[col].fillna(df[col].median(), inplace=True). For categorical, use mode.
        3. Standardize column names: df.columns = [c.lower().replace(' ', '_') for c in df.columns].
        4. Remove exact duplicates: df.drop_duplicates(inplace=True).
        5. Return ONLY valid python code that operates on a DataFrame named 'df'.
        6. At the end, MUST populate:
           ml_results['transformations'] = ["Imputed missing values", "Standardized column names", ...]
           ml_results['cleaned_data'] = df.to_dict(orient='records')
        
        CRITICAL: Do not use markdown backticks. Start directly with the code.
      `;

      let cleanPyCode = '';
      try {
        const aiCode = await routeAITask('classification', prompt);
        if (aiCode.includes('⚠️') || aiCode.length < 30) {
          throw new Error(aiCode);
        }
        cleanPyCode = aiCode.replace(/```(?:python)?\s*([\s\S]*?)```/i, '$1').trim();
      } catch (aiErr) {
        console.warn('AI call failed or rate limited, falling back to local deterministic cleaning pipeline:', aiErr);
        setCleaningStatus('AI rate limited. Applying local deterministic cleaning fallback...');
        
        // Generate a highly robust fallback Python cleaning block
        cleanPyCode = `
# Local Deterministic Cleaning Pipeline (Fallback)
# 1. Standardize column names
df.columns = [str(c).lower().strip().replace(' ', '_').replace('.', '_') for c in df.columns]

# 2. Impute missing values
for col in df.columns:
    if df[col].dtype in ['float64', 'int64', 'float32', 'int32']:
        median_val = df[col].median()
        if pd.isna(median_val):
            df[col] = df[col].fillna(0)
        else:
            df[col] = df[col].fillna(median_val)
    else:
        # Categorical columns
        if not df[col].empty:
            mode_series = df[col].mode()
            if not mode_series.empty:
                df[col] = df[col].fillna(mode_series[0])
            else:
                df[col] = df[col].fillna('Unknown')
        else:
            df[col] = df[col].fillna('Unknown')

# 3. Remove exact duplicates
df.drop_duplicates(inplace=True)

# Populate ml_results
ml_results['transformations'] = [
    "AI Rate Limited: Switched to Local Deterministic Pipeline",
    "Imputed missing numeric values with Median",
    "Imputed missing categorical values with Mode",
    "Removed duplicate rows",
    "Standardized column names to lowercase snake_case"
]
ml_results['cleaned_data'] = df.to_dict(orient='records')
`;
      }
      
      setCleaningStatus('Executing cleaning pipeline in WebAssembly...');
      
      const results = await runMLTask(ds.raw, cleanPyCode);
      
      if (results.cleaned_data) {
        dispatch({
          type: 'SET_DATASET',
          payload: {
            cleaned: results.cleaned_data,
            healthScore: 100,
            issues: []
          }
        });
        dispatch({
          type: 'SET_ANALYSIS',
          payload: { transformations: results.transformations || ['Standard cleaning performed'] }
        });
      }
    } catch (err: any) {
      console.error(err);
      dispatch({
        type: 'ADD_TOAST',
        payload: {
          type: 'error',
          message: `Data cleaning failed: ${err.message || 'Unknown error'}. Please try again.`
        }
      });
    } finally {
      setIsCleaning(false);
      setCleaningStatus('');
    }
  };

  const proceedToSetup = () => {
    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'eda' });
  };

  return (
    <div className="flex flex-col gap-6 w-full py-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-6 brutal-border brutal-shadow gap-4">
        <div>
          <h2 className="text-4xl font-black text-black uppercase tracking-tight flex items-center gap-3">
            <Sparkles className="w-10 h-10 text-primary" />
            🩺 Data Auditor Agent
          </h2>
          <p className="text-gray-800 font-bold mt-1">Inspecting {ds.identityCard?.rows} rows and {ds.identityCard?.columns} columns.</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <button 
            onClick={() => setShowData(!showData)}
            className="flex-grow md:flex-none flex items-center justify-center gap-2 bg-accent text-black px-6 py-3 brutal-btn hover:bg-white font-black uppercase"
          >
            <TableIcon className="w-5 h-5" />
            {showData ? 'Hide Data' : 'View Data'}
          </button>
          {ds.cleaned.length > 0 && (
            <button 
              onClick={() => setShowCompareModal(true)}
              className="flex-grow md:flex-none flex items-center justify-center gap-2 bg-primary text-black px-6 py-3 brutal-btn hover:bg-accent font-black uppercase shadow-[2px_2px_0_0_#000]"
            >
              <Sparkles className="w-5 h-5" />
              Compare Raw vs Clean
            </button>
          )}
          <button 
            onClick={proceedToSetup}
            disabled={score < 80 && ds.cleaned.length === 0}
            className={`flex-grow md:flex-none flex items-center justify-center gap-2 px-8 py-3 brutal-btn text-lg font-black uppercase ${score >= 80 || ds.cleaned.length > 0 ? 'bg-primary text-black hover:bg-accent' : 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'}`}
          >
            Next Step <ArrowRight className="w-6 h-6" strokeWidth={3} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Score & AI Fix */}
        <div className="brutal-card p-6 flex flex-col items-center justify-center text-center bg-white">
          <div className="relative mb-6">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle cx="64" cy="64" r="56" stroke="#eee" strokeWidth="8" fill="transparent" />
              <motion.circle 
                initial={{ strokeDasharray: "0 1000" }}
                animate={{ strokeDasharray: `${(score / 100) * 351} 1000` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" 
                className={healthColor} 
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className={`text-4xl font-black ${healthColor} drop-shadow-[2px_2px_0_rgba(0,0,0,1)]`}>{score}</span>
              <span className="text-xs text-black font-bold uppercase tracking-widest mt-1">Health</span>
            </div>
          </div>
          <h3 className="text-xl font-black text-black uppercase">Data Quality Score</h3>
          <button 
            onClick={handleAICleaning}
            disabled={isCleaning || score === 100}
            className={`mt-6 w-full flex items-center justify-center gap-2 px-6 py-4 brutal-btn font-black uppercase transition-all ${score === 100 ? 'bg-green-100 text-green-700 opacity-50 cursor-default' : 'bg-secondary text-black hover:bg-primary'}`}
          >
            {isCleaning ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : score === 100 ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <Sparkles className="w-6 h-6" />
            )}
            {isCleaning ? 'Auditing & Imputing...' : score === 100 ? 'Data Fully Audited' : 'Activate Auditor Agent'}
          </button>
          {isCleaning && (
            <p className="mt-4 text-xs font-bold uppercase text-primary animate-pulse">{cleaningStatus}</p>
          )}
        </div>

        {/* Issues & Transformations */}
        <div className="lg:col-span-2 brutal-card p-6 flex flex-col bg-accent">
          <div className="flex justify-between items-center mb-6 border-b-4 border-black pb-4">
            <h3 className="text-2xl font-black text-black uppercase">
              {state.analysis.transformations.length > 0 ? '🩺 Auditor Imputation & Clean Log' : 'Detected Issues'}
            </h3>
          </div>
          
          <div className="space-y-4 overflow-y-auto max-h-[300px] pr-2 custom-scrollbar">
            {state.analysis.transformations.length > 0 ? (
              state.analysis.transformations.map((t, i) => (
                <div key={i} className="flex items-center gap-4 p-4 bg-white brutal-border shadow-[2px_2px_0_0_#000]">
                  <CheckCircle2 className="w-6 h-6 text-green-500" strokeWidth={3} />
                  <p className="text-md font-bold text-black uppercase">{t}</p>
                </div>
              ))
            ) : ds.issues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-black font-bold bg-white brutal-border p-4">
                <CheckCircle2 className="w-16 h-16 text-green-500 mb-4" strokeWidth={3} />
                <p className="uppercase text-xl">Perfect Data Quality!</p>
              </div>
            ) : (
              ds.issues.map((issue: any) => (
                <div key={issue.id} className="flex items-start gap-4 p-4 bg-white brutal-border shadow-[2px_2px_0_0_#000]">
                  {issue.severity === 'high' ? (
                    <XCircle className="w-6 h-6 text-red-500 mt-0.5 shrink-0" strokeWidth={3} />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-yellow-500 mt-0.5 shrink-0" strokeWidth={3} />
                  )}
                  <div className="flex-grow">
                    <p className="text-md font-bold text-black uppercase">{issue.description}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showData && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="brutal-card bg-white overflow-x-auto p-0 border-t-4 border-black">
              <div className="p-4 border-b-4 border-black bg-secondary flex flex-col sm:flex-row justify-between items-center gap-3">
                <h3 className="text-xl font-black text-black uppercase flex items-center gap-2">
                  <TableIcon className="w-6 h-6" />
                  Dataset Preview
                </h3>
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase text-gray-700">Rows to Show:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageSize(val === 'all' ? 'all' : Number(val));
                      }}
                      className="bg-white border-2 border-black p-1 text-xs font-black uppercase cursor-pointer focus:outline-none"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value="all">All ({totalRows})</option>
                    </select>
                  </div>

                  {pageSize !== 'all' && totalPages > 1 && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                        disabled={currentPage === 0}
                        className="px-2 py-1 bg-white border-2 border-black text-xs font-black uppercase disabled:opacity-40 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="text-xs font-black uppercase">
                        {currentPage + 1} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                        disabled={currentPage === totalPages - 1}
                        className="px-2 py-1 bg-white border-2 border-black text-xs font-black uppercase disabled:opacity-40 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  )}

                  <span className="text-xs font-bold uppercase bg-white px-2 py-1 border-2 border-black">
                    Total: {totalRows} Rows
                  </span>
                </div>
              </div>
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-100 border-b-4 border-black">
                  <tr>
                    {currentDataset.slice(0, 1).map((row) => 
                      Object.keys(row).map(col => (
                        <th key={col} className="p-4 text-sm font-black uppercase tracking-tight border-r-2 border-black last:border-0">{col}</th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((row, i) => (
                    <tr key={i} className="border-b-2 border-black last:border-0 hover:bg-primary/10">
                      {Object.values(row).map((val: any, j) => (
                        <td key={j} className="p-4 text-sm font-bold text-gray-800 border-r-2 border-black last:border-0 truncate max-w-[200px]">
                          {val?.toString() || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="brutal-card p-6 bg-secondary">
        <h3 className="text-2xl font-black text-black uppercase mb-6 bg-white inline-block px-4 py-2 brutal-border shadow-[4px_4px_0_0_#000]">Schema Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Object.entries(ds.identityCard.types).map(([col, type]) => (
            <div key={col} className="p-4 bg-white brutal-border shadow-[2px_2px_0_0_#000] hover:-translate-y-1 hover:shadow-[4px_4px_0_0_#000] transition-all">
              <div className="text-[10px] text-gray-600 font-black uppercase truncate mb-1 border-b border-black pb-1">{type as string}</div>
              <div className="text-sm font-black text-black truncate uppercase">{col}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Premium Side-by-Side Comparison Modal */}
      <AnimatePresence>
        {showCompareModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white brutal-border brutal-shadow w-full max-w-7xl h-[85vh] flex flex-col text-black overflow-hidden relative"
            >
              {/* Header */}
              <div className="p-6 border-b-4 border-black bg-secondary flex justify-between items-center shrink-0">
                <div>
                  <h3 className="text-3xl font-black uppercase tracking-tight flex items-center gap-2">
                    <TableIcon className="w-8 h-8" />
                    Data Comparison Matrix
                  </h3>
                  <p className="font-bold text-sm text-gray-700 mt-1 uppercase">Side-by-side analysis of transformations applied by the cleaning pipeline</p>
                </div>
                <button 
                  onClick={() => setShowCompareModal(false)}
                  className="p-3 bg-red-400 border-2 border-black font-black uppercase hover:bg-red-500 hover:-translate-y-0.5 hover:shadow-[2px_2px_0_0_#000] active:translate-y-0 transition-all shadow-none"
                >
                  <X className="w-6 h-6" strokeWidth={3} />
                </button>
              </div>

              {/* Stats Banner */}
              <div className="bg-primary border-b-4 border-black p-4 grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0 text-center">
                <div className="bg-white p-2 border-2 border-black">
                  <div className="text-[10px] font-black text-gray-500 uppercase">Original Rows</div>
                  <div className="text-xl font-black">{ds.raw.length}</div>
                </div>
                <div className="bg-white p-2 border-2 border-black">
                  <div className="text-[10px] font-black text-gray-500 uppercase">Cleaned Rows</div>
                  <div className="text-xl font-black">{ds.cleaned.length}</div>
                </div>
                <div className="bg-white p-2 border-2 border-black">
                  <div className="text-[10px] font-black text-gray-500 uppercase">Original Columns</div>
                  <div className="text-xl font-black">{ds.identityCard.columns}</div>
                </div>
                <div className="bg-white p-2 border-2 border-black">
                  <div className="text-[10px] font-black text-gray-500 uppercase">Cleaned Columns</div>
                  <div className="text-xl font-black">{ds.cleaned.length > 0 ? Object.keys(ds.cleaned[0]).length : ds.identityCard.columns}</div>
                </div>
              </div>

              {/* Side-by-Side Tables */}
              <div className="flex-grow overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-gray-50">
                {/* Raw Side */}
                <div className="brutal-card bg-white flex flex-col h-full overflow-hidden border-2 border-black">
                  <div className="p-3 bg-red-100 border-b-2 border-black flex justify-between items-center shrink-0">
                    <span className="font-black text-sm uppercase text-red-800">Raw Data (Original)</span>
                    <span className="text-[10px] font-bold uppercase bg-white px-2 py-0.5 border border-black">Showing first 20 rows</span>
                  </div>
                  <div className="flex-grow overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-gray-100 border-b-2 border-black sticky top-0 z-10">
                        <tr>
                          {ds.raw.slice(0, 1).map((row) => 
                            Object.keys(row).map(col => (
                              <th key={col} className="p-3 text-[10px] font-black uppercase tracking-tight border-r border-black last:border-0">{col}</th>
                            ))
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {ds.raw.slice(0, 20).map((row, i) => (
                          <tr key={i} className="border-b border-black last:border-0 hover:bg-red-50/50">
                            {Object.entries(row).map(([col, val]: any, j) => {
                              const isMissing = val === null || val === undefined || val === '';
                              return (
                                <td key={j} className={`p-3 text-[11px] font-bold border-r border-black last:border-0 truncate max-w-[150px] ${isMissing ? 'bg-red-100 text-red-800 italic font-black animate-pulse' : 'text-gray-800'}`}>
                                  {isMissing ? 'NULL / MISSING' : val.toString()}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Cleaned Side */}
                <div className="brutal-card bg-white flex flex-col h-full overflow-hidden border-2 border-black">
                  <div className="p-3 bg-green-100 border-b-2 border-black flex justify-between items-center shrink-0">
                    <span className="font-black text-sm uppercase text-green-800">Cleaned Data (Processed)</span>
                    <span className="text-[10px] font-bold uppercase bg-white px-2 py-0.5 border border-black">Fully Imputed & Normalized</span>
                  </div>
                  <div className="flex-grow overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-gray-100 border-b-2 border-black sticky top-0 z-10">
                        <tr>
                          {ds.cleaned.slice(0, 1).map((row) => 
                            Object.keys(row).map(col => (
                              <th key={col} className="p-3 text-[10px] font-black uppercase tracking-tight border-r border-black last:border-0">{col}</th>
                            ))
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {ds.cleaned.slice(0, 20).map((row, i) => (
                          <tr key={i} className="border-b border-black last:border-0 hover:bg-green-50/50">
                            {Object.entries(row).map(([col, val]: any, j) => {
                              const originalRow = ds.raw[i];
                              const origColName = Object.keys(originalRow || {}).find(k => k.toLowerCase().replace(' ', '_').replace('.', '_') === col);
                              const wasMissing = origColName ? (originalRow[origColName] === null || originalRow[origColName] === undefined || originalRow[origColName] === '') : false;
                              
                              return (
                                <td key={j} className={`p-3 text-[11px] font-bold border-r border-black last:border-0 truncate max-w-[150px] ${wasMissing ? 'bg-green-100 text-green-950 font-black' : 'text-gray-800'}`}>
                                  {val?.toString() || '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
