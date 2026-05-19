'use client';

import React, { useState, useMemo } from 'react';
import { useAppContext } from '@/context/AppContext';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ScatterChart, Scatter, ZAxis, Cell } from 'recharts';
import { ChartBar, Grid3X3, Database, HelpCircle, ArrowRight, Table, Lightbulb, TrendingUp, AlertTriangle } from 'lucide-react';

export default function EDAPanel() {
  const { state, dispatch } = useAppContext();
  
  // Use cleaned data if available, otherwise raw
  const data = useMemo(() => {
    return state.dataset.cleaned.length > 0 ? state.dataset.cleaned : state.dataset.raw;
  }, [state.dataset.cleaned, state.dataset.raw]);

  const columns = useMemo(() => {
    if (data.length === 0) return [];
    return Object.keys(data[0] || {});
  }, [data]);

  // States
  const [selectedCol, setSelectedCol] = useState<string>(columns[0] || '');
  const [scatterX, setScatterX] = useState<string>('');
  const [scatterY, setScatterY] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'profile' | 'correlation' | 'bivariate'>('profile');

  // Auto-set scatter columns when data changes
  useMemo(() => {
    if (columns.length > 1) {
      // Find numeric columns
      const numericCols = columns.filter(col => {
        const val = data[0]?.[col];
        return typeof val === 'number';
      });
      if (numericCols.length >= 2) {
        setScatterX(numericCols[0]);
        setScatterY(numericCols[1]);
      } else {
        setScatterX(columns[0]);
        setScatterY(columns[1]);
      }
    }
    if (columns.length > 0 && !selectedCol) {
      setSelectedCol(columns[0]);
    }
  }, [columns, data]);

  // Compute stats for selected column
  const stats = useMemo(() => {
    if (!selectedCol || data.length === 0) return null;
    const values = data.map(d => d[selectedCol]).filter(v => v !== null && v !== undefined && v !== '');
    const isNum = values.every(v => typeof v === 'number' || !isNaN(Number(v)));
    const numValues = values.map(v => Number(v));

    const total = data.length;
    const missing = total - values.length;
    const missingPercent = (missing / total) * 100;
    const uniques = Array.from(new Set(values));
    
    if (isNum && values.length > 0) {
      const sum = numValues.reduce((a, b) => a + b, 0);
      const mean = sum / values.length;
      const sorted = [...numValues].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      const variance = numValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);

      // Pearson's moment coefficient of skewness
      let skewness = 0;
      if (stdDev > 0) {
        const cubedDiffs = numValues.reduce((a, b) => a + Math.pow(b - mean, 3), 0);
        skewness = cubedDiffs / (values.length * Math.pow(stdDev, 3));
      }

      return {
        type: 'Numeric',
        total,
        missing,
        missingPercent,
        uniqueCount: uniques.length,
        mean: mean.toFixed(2),
        median: median.toFixed(2),
        min: min.toFixed(2),
        max: max.toFixed(2),
        stdDev: stdDev.toFixed(2),
        skewness
      };
    } else {
      return {
        type: 'Categorical/Text',
        total,
        missing,
        missingPercent,
        uniqueCount: uniques.length,
        mean: 'N/A',
        median: 'N/A',
        min: 'N/A',
        max: 'N/A',
        stdDev: 'N/A',
        skewness: undefined
      };
    }
  }, [selectedCol, data]);

  // Compute distribution for chart
  const distributionData = useMemo(() => {
    if (!selectedCol || data.length === 0) return [];
    const values = data.map(d => d[selectedCol]).filter(v => v !== null && v !== undefined && v !== '');
    const isNum = values.every(v => typeof v === 'number' || !isNaN(Number(v)));

    if (isNum && values.length > 0) {
      const numValues = values.map(v => Number(v));
      const min = Math.min(...numValues);
      const max = Math.max(...numValues);
      
      if (min === max) {
        return [{ bin: `${min}`, count: numValues.length }];
      }

      // Create 10 bins
      const binCount = 10;
      const binWidth = (max - min) / binCount;
      const bins = Array(binCount).fill(0);
      
      numValues.forEach(val => {
        const binIndex = Math.min(Math.floor((val - min) / binWidth), binCount - 1);
        bins[binIndex]++;
      });

      return bins.map((count, idx) => {
        const start = min + idx * binWidth;
        const end = start + binWidth;
        return {
          bin: `${start.toFixed(1)} - ${end.toFixed(1)}`,
          count
        };
      });
    } else {
      // Frequency count for categories
      const counts: Record<string, number> = {};
      values.forEach(val => {
        const strVal = String(val);
        counts[strVal] = (counts[strVal] || 0) + 1;
      });

      return Object.entries(counts)
        .map(([key, count]) => ({ bin: key, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10); // top 10 categories
    }
  }, [selectedCol, data]);

  // Compute Box Plot Five-Number Summary
  const boxPlotData = useMemo(() => {
    if (!selectedCol || data.length === 0) return null;
    const values = data.map(d => d[selectedCol]).filter(v => v !== null && v !== undefined && v !== '');
    const isNum = values.every(v => typeof v === 'number' || !isNaN(Number(v)));
    if (!isNum || values.length === 0) return null;

    const sorted = values.map(v => Number(v)).sort((a, b) => a - b);
    const n = sorted.length;

    const getPercentile = (p: number) => {
      const pos = (n - 1) * p;
      const base = Math.floor(pos);
      const rest = pos - base;
      if (sorted[base + 1] !== undefined) {
        return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
      } else {
        return sorted[base];
      }
    };

    const minVal = sorted[0];
    const maxVal = sorted[n - 1];
    const q1 = getPercentile(0.25);
    const median = getPercentile(0.5);
    const q3 = getPercentile(0.75);
    const iqr = q3 - q1;
    
    const lowerWhiskerBound = q1 - 1.5 * iqr;
    const upperWhiskerBound = q3 + 1.5 * iqr;

    const lowerWhisker = Math.max(minVal, lowerWhiskerBound);
    const upperWhisker = Math.min(maxVal, upperWhiskerBound);

    const outliers = sorted.filter(v => v < lowerWhisker || v > upperWhisker);

    return {
      min: minVal,
      max: maxVal,
      q1,
      median,
      q3,
      iqr,
      lowerWhisker,
      upperWhisker,
      outliers
    };
  }, [selectedCol, data]);

  // Numeric column list for correlations
  const numericColumns = useMemo(() => {
    if (data.length === 0) return [];
    return columns.filter(col => {
      const nonNulls = data.map(d => d[col]).filter(v => v !== null && v !== undefined && v !== '');
      return nonNulls.length > 0 && nonNulls.every(v => typeof v === 'number' || !isNaN(Number(v)));
    });
  }, [columns, data]);

  // Compute pearson correlation matrix
  const correlationMatrix = useMemo(() => {
    if (numericColumns.length < 2) return [];
    
    const matrix: Array<{ col1: string; col2: string; r: number }> = [];
    
    for (let i = 0; i < numericColumns.length; i++) {
      for (let j = 0; j < numericColumns.length; j++) {
        const col1 = numericColumns[i];
        const col2 = numericColumns[j];
        
        const pairs = data
          .map(d => ({ x: Number(d[col1]), y: Number(d[col2]) }))
          .filter(p => !isNaN(p.x) && !isNaN(p.y));
        
        const n = pairs.length;
        if (n < 2) {
          matrix.push({ col1, col2, r: 0 });
          continue;
        }

        const meanX = pairs.reduce((sum, p) => sum + p.x, 0) / n;
        const meanY = pairs.reduce((sum, p) => sum + p.y, 0) / n;

        let num = 0;
        let denX = 0;
        let denY = 0;

        pairs.forEach(p => {
          const diffX = p.x - meanX;
          const diffY = p.y - meanY;
          num += diffX * diffY;
          denX += diffX * diffX;
          denY += diffY * diffY;
        });

        const r = denX === 0 || denY === 0 ? 0 : num / Math.sqrt(denX * denY);
        matrix.push({ col1, col2, r });
      }
    }
    
    return matrix;
  }, [numericColumns, data]);

  // Bivariate Scatter Plot data
  const scatterData = useMemo(() => {
    if (!scatterX || !scatterY || data.length === 0) return [];
    const targetCol = state.problem.targetColumn;
    return data
      .map(d => ({
        x: Number(d[scatterX]),
        y: Number(d[scatterY]),
        targetVal: targetCol ? d[targetCol] : undefined,
      }))
      .filter(p => !isNaN(p.x) && !isNaN(p.y));
  }, [scatterX, scatterY, data, state.problem.targetColumn]);

  // Color mapping for target classes
  const classColors = useMemo(() => {
    const targetCol = state.problem.targetColumn;
    if (!targetCol || data.length === 0) return {};
    const uniqueClasses = Array.from(new Set(
      data.map(d => d[targetCol]).filter(v => v !== null && v !== undefined && v !== '')
    ));
    const palette = [
      '#00CECB', // Cyan
      '#FF5E5B', // Red
      '#FFED66', // Yellow
      '#A1E887', // Green
      '#D81159', // Magenta
      '#FFB7C5', // Pink
      '#8F2D56', // Purple
      '#218380', // Teal
      '#FBB13C', // Orange
      '#73D2DE'  // Sky Blue
    ];
    const mapping: Record<string, string> = {};
    uniqueClasses.forEach((cls, idx) => {
      mapping[String(cls)] = palette[idx % palette.length];
    });
    return mapping;
  }, [data, state.problem.targetColumn]);

  // Compute correlation value for scatter plot
  const scatterCorrelation = useMemo(() => {
    if (!scatterX || !scatterY || data.length === 0) return 0;
    const cell = correlationMatrix.find(
      m => (m.col1 === scatterX && m.col2 === scatterY) || (m.col1 === scatterY && m.col2 === scatterX)
    );
    if (cell) return cell.r;

    // Direct calculation if matrix not populated
    const pairs = data
      .map(d => ({ x: Number(d[scatterX]), y: Number(d[scatterY]) }))
      .filter(p => !isNaN(p.x) && !isNaN(p.y));
    const n = pairs.length;
    if (n < 2) return 0;
    const meanX = pairs.reduce((sum, p) => sum + p.x, 0) / n;
    const meanY = pairs.reduce((sum, p) => sum + p.y, 0) / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    pairs.forEach(p => {
      const diffX = p.x - meanX;
      const diffY = p.y - meanY;
      num += diffX * diffY;
      denX += diffX * diffX;
      denY += diffY * diffY;
    });
    return denX === 0 || denY === 0 ? 0 : num / Math.sqrt(denX * denY);
  }, [scatterX, scatterY, correlationMatrix, data]);

  // Full statistics table values
  const summaryTableStats = useMemo(() => {
    return columns.map(col => {
      const values = data.map(d => d[col]).filter(v => v !== null && v !== undefined && v !== '');
      const isNum = values.every(v => typeof v === 'number' || !isNaN(Number(v)));
      const uniques = new Set(values).size;
      const nulls = data.length - values.length;
      const nullPercent = (nulls / data.length) * 100;
      
      return {
        column: col,
        type: isNum ? 'Numeric' : 'Categorical',
        uniques,
        nullPercent: nullPercent.toFixed(1) + '%'
      };
    });
  }, [columns, data]);

  // Dynamic Rule-Based Column Insights Generator
  const columnInsights = useMemo(() => {
    if (!selectedCol || !stats) return [];
    const insightsList: string[] = [];

    // Missing rate analysis
    if (stats.missingPercent > 15) {
      insightsList.push(`⚠️ Critical Missing rate (${stats.missingPercent.toFixed(1)}%) detected! This column needs major cleaning or drop consideration to avoid bias.`);
    } else if (stats.missingPercent > 0) {
      insightsList.push(`ℹ️ Light missing rate (${stats.missingPercent.toFixed(1)}%) will be safely imputed during the Data Auditor stage.`);
    }

    // Variance & uniqueness checks
    if (stats.uniqueCount === 1) {
      insightsList.push("⚠️ Zero Variance! This column is perfectly constant across the dataset, offering exactly zero predictive value.");
    } else if (stats.uniqueCount === data.length) {
      insightsList.push("⚠️ Suspected Row Identifier! The category count matches the total row count. This is likely an index, ID, or primary key and should be pruned before modeling.");
    }

    if (stats.type === 'Numeric') {
      // Skewness analysis
      const skew = stats.skewness;
      if (skew !== undefined) {
        if (skew > 1.0) {
          insightsList.push(`⚠️ Strong positive skewness (${skew.toFixed(3)}) detected. The tail extends far to the right. Applying a Log or Square Root transformation is highly advised to optimize parametric model fits.`);
        } else if (skew < -1.0) {
          insightsList.push(`⚠️ Strong negative skewness (${skew.toFixed(3)}) detected. The tail extends far to the left. Consider a reflect-log transformation.`);
        } else if (Math.abs(skew) <= 0.5) {
          insightsList.push(`✅ Symmetrical normal-like distribution (${skew.toFixed(3)}) verified. Standard linear and gradient estimators will model this feature easily without scaling.`);
        } else {
          insightsList.push(`ℹ️ Moderate skewness (${skew.toFixed(3)}) detected. Standard algorithms will handle this well, though trees may perform slightly better than raw linear estimators.`);
        }
      }

      // Range check
      const min = Number(stats.min);
      const max = Number(stats.max);
      if (max - min > 1000) {
        insightsList.push(`📈 Wide dynamic value range [${stats.min} to ${stats.max}] found. Robust StandardScaler or MinMaxScaler normalization is recommended to keep deep weights balanced.`);
      }
    } else {
      // Categorical checks
      if (stats.uniqueCount > 15) {
        insightsList.push(`⚠️ High Cardinality category (${stats.uniqueCount} distinct values) detected! One-hot encoding will severely explode feature space. Consider Frequency encoding or Target encoding.`);
      } else if (stats.uniqueCount === 2) {
        insightsList.push("✅ Symmetrical Binary Feature! Can be easily encoded as 0/1 without introducing dimensional overhead.");
      } else {
        insightsList.push(`ℹ️ Moderate categories count (${stats.uniqueCount}). Standard One-Hot Encoding is recommended for optimal algorithm ingestion.`);
      }
    }

    return insightsList;
  }, [selectedCol, stats, data]);

  // Multicollinearity insights
  const correlationInsights = useMemo(() => {
    if (numericColumns.length < 2) return ["No correlation insights available (requires at least 2 numeric fields)."];
    
    const highCorrPairs: Array<{ c1: string; c2: string; val: number }> = [];
    
    correlationMatrix.forEach(item => {
      // Only process unique pairs and exclude diagonal
      if (item.col1 < item.col2 && Math.abs(item.r) > 0.7) {
        highCorrPairs.push({ c1: item.col1, c2: item.col2, val: item.r });
      }
    });

    const list: string[] = [];

    if (highCorrPairs.length > 0) {
      highCorrPairs.forEach(pair => {
        list.push(
          `⚠️ Multicollinearity Alert! Columns "${pair.c1.toUpperCase()}" and "${pair.c2.toUpperCase()}" are highly correlated (|r| = ${Math.abs(pair.val).toFixed(3)}). This will destabilize linear regression algorithms. Consider dropping one during feature selection.`
        );
      });
    } else {
      list.push("✅ Perfect feature independence! No highly correlated numeric pairs (|r| > 0.7) were found, which reduces linear instability.");
    }

    return list;
  }, [numericColumns, correlationMatrix]);

  // Bivariate Scatter Insights
  const bivariateInsights = useMemo(() => {
    if (!scatterX || !scatterY) return [];
    const list: string[] = [];
    const r = scatterCorrelation;
    const absR = Math.abs(r);

    list.push(`🔍 Analyzing structural dependencies between "${scatterX.toUpperCase()}" and "${scatterY.toUpperCase()}"...`);

    if (absR >= 0.7) {
      list.push(
        `${r > 0 ? '📈' : '📉'} Strong linear correlation detected (|r| = ${absR.toFixed(3)}). A clear linear trend lines up the data points. These features explain a significant portion of each other's variance.`
      );
    } else if (absR >= 0.3) {
      list.push(
        `📈 Moderate relationship (|r| = ${absR.toFixed(3)}) identified. There is a perceptible trend, though variance or non-linear noise is present. Advanced non-linear models (like Random Forests) will extract the best signals.`
      );
    } else {
      list.push(
        `🔄 Weak to no linear correlation (|r| = ${absR.toFixed(3)}) found. Scatter plot is highly dispersed. Tree-based learners or deep neural nets will be required to discover complex interactions if these are combined.`
      );
    }

    return list;
  }, [scatterX, scatterY, scatterCorrelation]);

  if (data.length === 0) {
    return (
      <div className="brutal-card p-12 bg-white text-center brutal-shadow max-w-2xl mx-auto mt-12">
        <HelpCircle className="w-16 h-16 mx-auto mb-4 text-accent animate-bounce" />
        <h3 className="text-2xl font-black uppercase text-black">No Dataset Active</h3>
        <p className="font-bold text-gray-800 mt-2">
          Please upload or generate synthetic data in the Intake Agent step before starting Exploratory Data Analysis.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-6xl mx-auto py-4 animate-in fade-in zoom-in-95 duration-500">
      {/* Header Deck */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white p-6 brutal-border brutal-shadow gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-secondary brutal-border shadow-[2px_2px_0_0_#000]">
            <Grid3X3 className="w-8 h-8 text-black" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-black uppercase tracking-tight">Exploratory Data Analysis</h2>
            <p className="text-gray-800 font-bold uppercase text-xs">Visualize distributions, correlations, and profiling trends</p>
          </div>
        </div>

        <button
          onClick={() => dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'mining' })}
          className="flex items-center gap-2 bg-primary text-black px-6 py-3 border-2 border-black text-sm font-black uppercase shadow-[3px_3px_0_0_#000] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_#000] active:translate-y-0 transition-all cursor-pointer"
        >
          Proceed to Data Miner <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main Panel Steps Tabs */}
      <div className="flex space-x-2 border-b-4 border-black pb-px">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-6 py-3 font-black uppercase text-sm border-2 border-black border-b-0 translate-y-[3px] transition-colors cursor-pointer ${
            activeTab === 'profile' ? 'bg-primary text-black font-black' : 'bg-white text-gray-500 hover:bg-gray-100'
          }`}
        >
          📊 Column Profiler
        </button>
        <button
          onClick={() => setActiveTab('correlation')}
          className={`px-6 py-3 font-black uppercase text-sm border-2 border-black border-b-0 translate-y-[3px] transition-colors cursor-pointer ${
            activeTab === 'correlation' ? 'bg-primary text-black font-black' : 'bg-white text-gray-500 hover:bg-gray-100'
          }`}
        >
          🧬 Correlation Matrix
        </button>
        <button
          onClick={() => setActiveTab('bivariate')}
          className={`px-6 py-3 font-black uppercase text-sm border-2 border-black border-b-0 translate-y-[3px] transition-colors cursor-pointer ${
            activeTab === 'bivariate' ? 'bg-primary text-black font-black' : 'bg-white text-gray-500 hover:bg-gray-100'
          }`}
        >
          📈 Bivariate Scatter
        </button>
      </div>

      {/* Tab Contents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Column Profiler */}
        {activeTab === 'profile' && (
          <>
            <div className="lg:col-span-4 flex flex-col gap-6">
              {/* Select Column Card */}
              <div className="brutal-card p-6 bg-white flex flex-col">
                <h3 className="text-sm font-black text-black uppercase mb-3 flex items-center gap-2 border-b-2 border-black pb-2">
                  <Database className="w-4 h-4 text-black" />
                  Select Target Column
                </h3>
                
                <select
                  value={selectedCol}
                  onChange={(e) => setSelectedCol(e.target.value)}
                  className="w-full p-3 bg-gray-50 border-2 border-black font-black uppercase text-xs focus:outline-none focus:bg-white brutal-shadow-sm cursor-pointer"
                >
                  {columns.map(c => (
                    <option key={c} value={c}>{c.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              {/* Column Diagnostics Metrics Card */}
              {stats && (
                <div className="brutal-card p-6 bg-white flex-grow">
                  <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                    <Table className="w-4 h-4 text-black" />
                    Column Diagnostics
                  </h3>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                      <span className="text-[10px] font-black uppercase text-gray-600">Data Class:</span>
                      <span className="text-xs font-black bg-accent text-black px-2 py-0.5 border border-black">{stats.type}</span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                      <span className="text-[10px] font-black uppercase text-gray-600">Missing Rate:</span>
                      <span className={`text-xs font-black px-2 py-0.5 border border-black ${stats.missingPercent > 10 ? 'bg-red-400' : 'bg-green-400'}`}>
                        {stats.missingPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                      <span className="text-[10px] font-black uppercase text-gray-600">Unique Categories:</span>
                      <span className="text-xs font-black">{stats.uniqueCount}</span>
                    </div>
                    
                    {stats.type === 'Numeric' && (
                      <>
                        <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                          <span className="text-[10px] font-black uppercase text-gray-600">Mean / Average:</span>
                          <span className="text-xs font-black">{stats.mean}</span>
                        </div>
                        <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                          <span className="text-[10px] font-black uppercase text-gray-600">Median Value:</span>
                          <span className="text-xs font-black">{stats.median}</span>
                        </div>
                        <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                          <span className="text-[10px] font-black uppercase text-gray-600">Range [Min - Max]:</span>
                          <span className="text-xs font-black">[{stats.min} - {stats.max}]</span>
                        </div>
                        <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                          <span className="text-[10px] font-black uppercase text-gray-600">Std Deviation:</span>
                          <span className="text-xs font-black">{stats.stdDev}</span>
                        </div>
                        <div className="flex justify-between items-center bg-gray-50 p-2 border border-black">
                          <span className="text-[10px] font-black uppercase text-gray-600">Skewness Coefficient:</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black">{stats.skewness !== undefined ? stats.skewness.toFixed(3) : 'N/A'}</span>
                            {stats.skewness !== undefined && (
                              <span className={`text-[9px] px-1.5 py-0.5 border border-black font-black uppercase ${
                                Math.abs(stats.skewness) < 0.5 
                                  ? 'bg-green-400 text-black' 
                                  : Math.abs(stats.skewness) < 1.0 
                                    ? 'bg-yellow-400 text-black' 
                                    : 'bg-red-400 text-black'
                              }`}>
                                {Math.abs(stats.skewness) < 0.5 
                                  ? 'Symmetrical' 
                                  : Math.abs(stats.skewness) < 1.0 
                                    ? 'Moderate Skew' 
                                    : 'High Skew'}
                              </span>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 flex flex-col gap-6 animate-in slide-in-from-right-4 duration-300">
              {/* Distribution Plot Card */}
              <div className="brutal-card p-6 bg-white flex flex-col h-[320px]">
                <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                  <ChartBar className="w-4 h-4 text-black" />
                  Frequency Distribution Profile
                </h3>
                
                <div className="flex-grow w-full">
                  {distributionData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={distributionData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <XAxis 
                          dataKey="bin" 
                          stroke="#000000" 
                          tick={{ fontSize: 9, fontWeight: 'bold' }} 
                          angle={-12}
                          textAnchor="end"
                        />
                        <YAxis stroke="#000000" tick={{ fontSize: 9, fontWeight: 'bold' }} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#ffffff', border: '2px solid black', fontFamily: 'monospace', fontWeight: 'bold' }} 
                        />
                        <Bar dataKey="count" fill="#FFED66" stroke="#000000" strokeWidth={2} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center font-bold text-gray-400 italic">
                      Select a column to generate its profile histogram...
                    </div>
                  )}
                </div>
              </div>

              {/* Box Plot Card */}
              {stats && stats.type === 'Numeric' && boxPlotData && (
                <div className="brutal-card p-6 bg-white flex flex-col border-4 border-black shadow-[4px_4px_0_0_#000]">
                  <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                    <ChartBar className="w-4 h-4 text-black" strokeWidth={2.5} />
                    Box Plot & Five-Number Summary
                  </h3>
                  
                  {(() => {
                    const minVal = boxPlotData.min;
                    const maxVal = boxPlotData.max;
                    const range = maxVal - minVal;
                    const pad = range * 0.08 || 1.0;
                    const dataMin = minVal - pad;
                    const dataMax = maxVal + pad;
                    const toX = (val: number) => {
                      const pct = (val - dataMin) / (dataMax - dataMin);
                      return 30 + pct * 440; // Map to [30, 470] inside 500px viewBox
                    };

                    return (
                      <div className="flex flex-col md:flex-row items-center gap-6">
                        {/* Horizontal Box Plot SVG */}
                        <div className="w-full md:w-3/5">
                          <svg width="100%" height="90" className="overflow-visible" viewBox="0 0 500 90">
                            {/* Whisker line */}
                            <line 
                              x1={toX(boxPlotData.lowerWhisker)} 
                              y1="35" 
                              x2={toX(boxPlotData.upperWhisker)} 
                              y2="35" 
                              stroke="black" 
                              strokeWidth="2.5" 
                              strokeDasharray="4 4"
                            />
                            
                            {/* Lower Whisker cap */}
                            <line 
                              x1={toX(boxPlotData.lowerWhisker)} 
                              y1="20" 
                              x2={toX(boxPlotData.lowerWhisker)} 
                              y2="50" 
                              stroke="black" 
                              strokeWidth="3" 
                            />
                            
                            {/* Upper Whisker cap */}
                            <line 
                              x1={toX(boxPlotData.upperWhisker)} 
                              y1="20" 
                              x2={toX(boxPlotData.upperWhisker)} 
                              y2="50" 
                              stroke="black" 
                              strokeWidth="3" 
                            />

                            {/* Interquartile Range Box */}
                            <rect 
                              x={toX(boxPlotData.q1)} 
                              y="10" 
                              width={Math.max(2, toX(boxPlotData.q3) - toX(boxPlotData.q1))} 
                              height="50" 
                              fill="#FFED66" 
                              stroke="black" 
                              strokeWidth="3" 
                            />

                            {/* Median line */}
                            <line 
                              x1={toX(boxPlotData.median)} 
                              y1="10" 
                              x2={toX(boxPlotData.median)} 
                              y2="60" 
                              stroke="black" 
                              strokeWidth="4" 
                            />

                            {/* Outliers */}
                            {boxPlotData.outliers.map((val, idx) => (
                              <circle 
                                key={idx} 
                                cx={toX(val)} 
                                cy="35" 
                                r="5.5" 
                                fill="#FF5E5B" 
                                stroke="black" 
                                strokeWidth="2" 
                              />
                            ))}

                            {/* Labels axis */}
                            <g className="text-[10px] font-black" fill="black">
                              <text x={toX(boxPlotData.min)} y="78" textAnchor="middle">{boxPlotData.min.toFixed(2)}</text>
                              <text x={toX(boxPlotData.q1)} y="8" textAnchor="middle">{boxPlotData.q1.toFixed(2)}</text>
                              <text x={toX(boxPlotData.median)} y="78" textAnchor="middle">{boxPlotData.median.toFixed(2)} (Med)</text>
                              <text x={toX(boxPlotData.q3)} y="8" textAnchor="middle">{boxPlotData.q3.toFixed(2)}</text>
                              <text x={toX(boxPlotData.max)} y="78" textAnchor="middle">{boxPlotData.max.toFixed(2)}</text>
                            </g>
                          </svg>
                        </div>

                        {/* Numeric Stats Readout */}
                        <div className="w-full md:w-2/5 grid grid-cols-2 gap-2 text-[10px] font-black text-black">
                          <div className="bg-gray-50 p-2 border-2 border-black shadow-[1px_1px_0_0_#000]">
                            <span className="text-gray-500 block uppercase">Min Value</span>
                            <span className="text-xs">{boxPlotData.min.toFixed(3)}</span>
                          </div>
                          <div className="bg-gray-50 p-2 border-2 border-black shadow-[1px_1px_0_0_#000]">
                            <span className="text-gray-500 block uppercase">Max Value</span>
                            <span className="text-xs">{boxPlotData.max.toFixed(3)}</span>
                          </div>
                          <div className="bg-gray-50 p-2 border-2 border-black shadow-[1px_1px_0_0_#000]">
                            <span className="text-gray-500 block uppercase">Q1 (25th %)</span>
                            <span className="text-xs">{boxPlotData.q1.toFixed(3)}</span>
                          </div>
                          <div className="bg-gray-50 p-2 border-2 border-black shadow-[1px_1px_0_0_#000]">
                            <span className="text-gray-500 block uppercase">Q3 (75th %)</span>
                            <span className="text-xs">{boxPlotData.q3.toFixed(3)}</span>
                          </div>
                          <div className="bg-primary/20 p-2 border-2 border-black shadow-[2px_2px_0_0_#000] col-span-2 flex justify-between items-center">
                            <div>
                              <span className="text-gray-600 block uppercase">Median (50th %)</span>
                              <span className="text-xs font-black">{boxPlotData.median.toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-gray-600 block uppercase">IQR Range</span>
                              <span className="text-xs font-black">{boxPlotData.iqr.toFixed(3)}</span>
                            </div>
                          </div>
                          {boxPlotData.outliers.length > 0 && (
                            <div className="bg-red-50 p-2 border-2 border-red-500 col-span-2 text-red-700">
                              <span className="block font-black uppercase text-[9px]">Outliers Detected</span>
                              <span>{boxPlotData.outliers.length} points exceed whisker limits.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Column Insights Card */}
              <div className="brutal-card p-6 bg-white border-4 border-black shadow-[4px_4px_0_0_#000] relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-primary border-l-4 border-b-4 border-black px-4 py-1.5 font-black uppercase text-[10px] tracking-wider flex items-center gap-1.5 shadow-sm">
                  <Lightbulb className="w-3.5 h-3.5 text-black" /> Agent Insights
                </div>
                <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                  🧠 Structural Profile Diagnosis
                </h3>
                <div className="space-y-2">
                  {columnInsights.map((insight, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-gray-50 border-2 border-black shadow-[2px_2px_0_0_#000] text-xs font-bold leading-relaxed text-black">
                      <div className="mt-0.5">{insight.includes('⚠️') ? '⚠️' : insight.includes('✅') ? '✅' : '💡'}</div>
                      <p>{insight.replace(/^[⚠️✅💡ℹ️]\s*/, '')}</p>
                    </div>
                  ))}
                  {columnInsights.length === 0 && (
                    <div className="text-gray-400 italic text-xs py-4 text-center">
                      Diagnosing distribution trends...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Correlation Matrix */}
        {activeTab === 'correlation' && (
          <div className="lg:col-span-12 flex flex-col gap-6 animate-in slide-in-from-bottom-4 duration-300">
            <div className="brutal-card p-6 bg-white flex flex-col overflow-x-auto">
              <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                <Grid3X3 className="w-4 h-4 text-black" />
                Pearson Correlation Matrix Grid
              </h3>
              
              {numericColumns.length < 2 ? (
                <div className="py-12 text-center text-gray-400 font-bold italic">
                  EDA correlation calculation requires at least 2 numeric columns. Your dataset does not have enough numeric columns.
                </div>
              ) : (
                <table className="min-w-full text-xs border-2 border-black text-center font-bold">
                  <thead>
                    <tr className="bg-gray-100 border-b-2 border-black">
                      <th className="p-3 bg-accent text-black border-r-2 border-black uppercase font-black">Feature Name</th>
                      {numericColumns.map(col => (
                        <th key={col} className="p-3 bg-gray-50 border-r-2 border-black uppercase font-black min-w-[100px] truncate max-w-[130px]">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {numericColumns.map(col1 => (
                      <tr key={col1} className="border-b border-black">
                        <td className="p-3 bg-gray-50 border-r-2 border-black font-black uppercase text-left truncate max-w-[140px]">{col1}</td>
                        {numericColumns.map(col2 => {
                          const cell = correlationMatrix.find(m => m.col1 === col1 && m.col2 === col2);
                          const r = cell?.r ?? 0;
                          
                          // Absolute color heat index (positive correlation is green, negative is red)
                          let cellBg = 'bg-white';
                          if (r > 0) {
                            cellBg = `rgba(0, 206, 203, ${Math.abs(r)})`; // secondary color
                          } else if (r < 0) {
                            cellBg = `rgba(255, 94, 91, ${Math.abs(r)})`; // primary color
                          }
                          
                          return (
                            <td 
                              key={col2} 
                              style={{ backgroundColor: cellBg }}
                              className="p-3 border-r-2 border-black text-xs font-black border-b"
                              title={`${col1} x ${col2} = ${r.toFixed(4)}`}
                            >
                              {r.toFixed(3)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Multicollinearity Insights Card */}
            {numericColumns.length >= 2 && (
              <div className="brutal-card p-6 bg-white border-4 border-black shadow-[4px_4px_0_0_#000] relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-secondary border-l-4 border-b-4 border-black px-4 py-1.5 font-black uppercase text-[10px] tracking-wider flex items-center gap-1.5 shadow-sm">
                  <Grid3X3 className="w-3.5 h-3.5 text-black" /> Correlation Analyst
                </div>
                <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                  🧠 Correlation Insights & Multicollinearity Alerts
                </h3>
                <div className="space-y-2">
                  {correlationInsights.map((insight, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-gray-50 border-2 border-black shadow-[2px_2px_0_0_#000] text-xs font-bold leading-relaxed text-black">
                      <div className="mt-0.5">{insight.includes('⚠️') ? '⚠️' : '✅'}</div>
                      <p>{insight.replace(/^[⚠️✅]\s*/, '')}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bivariate Scatter Plotter */}
        {activeTab === 'bivariate' && (
          <>
            <div className="lg:col-span-4 flex flex-col gap-6">
              <div className="brutal-card p-6 bg-white flex flex-col gap-4">
                <h3 className="text-sm font-black text-black uppercase flex items-center gap-2 border-b-2 border-black pb-2">
                  <Database className="w-4 h-4 text-black" />
                  Scatter Dimension Selectors
                </h3>
                
                <div>
                  <label className="text-[10px] font-black uppercase text-gray-600 block mb-1">X-Axis Variable (Numeric)</label>
                  <select
                    value={scatterX}
                    onChange={(e) => setScatterX(e.target.value)}
                    className="w-full p-3 bg-gray-50 border-2 border-black font-black uppercase text-xs focus:outline-none focus:bg-white cursor-pointer"
                  >
                    {columns.map(c => (
                      <option key={c} value={c}>{c.toUpperCase()}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-gray-600 block mb-1">Y-Axis Variable (Numeric)</label>
                  <select
                    value={scatterY}
                    onChange={(e) => setScatterY(e.target.value)}
                    className="w-full p-3 bg-gray-50 border-2 border-black font-black uppercase text-xs focus:outline-none focus:bg-white cursor-pointer"
                  >
                    {columns.map(c => (
                      <option key={c} value={c}>{c.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-6 animate-in slide-in-from-right-4 duration-300">
              {/* Bivariate Point Map Plot */}
              <div className="brutal-card p-6 bg-white flex flex-col min-h-[380px]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-black pb-2 mb-4">
                  <h3 className="text-sm font-black text-black uppercase flex items-center gap-2">
                    <ChartBar className="w-4 h-4 text-black" />
                    Bivariate Point Map Plot
                  </h3>
                  {state.problem.targetColumn && Object.keys(classColors).length > 0 && (
                    <div className="flex flex-wrap gap-2.5 p-1.5 bg-gray-50 border border-black text-[10px] font-black uppercase">
                      <span className="text-gray-500 mr-1">Target ({state.problem.targetColumn}):</span>
                      {Object.entries(classColors).map(([cls, color]) => (
                        <div key={cls} className="flex items-center gap-1">
                          <span className="w-3.5 h-3.5 border border-black" style={{ backgroundColor: color }} />
                          <span className="text-black">{cls}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                <div className="flex-grow w-full h-[260px]">
                  {scatterData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 10, right: 20, left: -20, bottom: 20 }}>
                        <XAxis 
                          type="number" 
                          dataKey="x" 
                          name={scatterX} 
                          stroke="#000000" 
                          tick={{ fontSize: 9, fontWeight: 'bold' }} 
                        />
                        <YAxis 
                          type="number" 
                          dataKey="y" 
                          name={scatterY} 
                          stroke="#000000" 
                          tick={{ fontSize: 9, fontWeight: 'bold' }} 
                        />
                        <ZAxis range={[60, 60]} />
                        <Tooltip 
                          cursor={{ strokeDasharray: '3 3', stroke: '#000000' }}
                          contentStyle={{ backgroundColor: '#ffffff', border: '2px solid black', fontFamily: 'monospace', fontWeight: 'bold' }} 
                        />
                        <Scatter name={`${scatterX} vs ${scatterY}`} data={scatterData} stroke="#000000" strokeWidth={1}>
                          {scatterData.map((entry, idx) => {
                            const valStr = entry.targetVal !== undefined ? String(entry.targetVal) : '';
                            const color = classColors[valStr] || '#00CECB';
                            return <Cell key={`cell-${idx}`} fill={color} />;
                          })}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center font-bold text-gray-400 italic">
                      Provide numeric columns to generate the scatter plotter map...
                    </div>
                  )}
                </div>
              </div>

              {/* Bivariate Insights Card */}
              <div className="brutal-card p-6 bg-white border-4 border-black shadow-[4px_4px_0_0_#000] relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-accent border-l-4 border-b-4 border-black px-4 py-1.5 font-black uppercase text-[10px] tracking-wider flex items-center gap-1.5 shadow-sm">
                  <TrendingUp className="w-3.5 h-3.5 text-black" /> Trend Analyst
                </div>
                <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
                  🧠 Interactive Bivariate Trend Analysis
                </h3>
                <div className="space-y-2">
                  {bivariateInsights.map((insight, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-gray-50 border-2 border-black shadow-[2px_2px_0_0_#000] text-xs font-bold leading-relaxed text-black">
                      <div className="mt-0.5">{insight.includes('📈') ? '📈' : insight.includes('📉') ? '📉' : insight.includes('🔄') ? '🔄' : '🔍'}</div>
                      <p>{insight.replace(/^[📈📉🔄🔍]\s*/, '')}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

      </div>

      {/* Stats Summary Table Overview Grid */}
      <div className="brutal-card p-6 bg-white mt-6">
        <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
          <Table className="w-4 h-4 text-black" />
          General Field Summary Overview
        </h3>
        
        <div className="overflow-x-auto border-2 border-black max-h-[300px] custom-scrollbar">
          <table className="w-full text-xs text-left border-collapse font-bold">
            <thead>
              <tr className="bg-gray-100 border-b-2 border-black">
                <th className="p-3 bg-accent text-black border-r-2 border-black uppercase font-black">Column Name</th>
                <th className="p-3 bg-gray-50 border-r border-black uppercase font-black">Data Class Type</th>
                <th className="p-3 bg-gray-50 border-r border-black uppercase font-black">Unique Category Count</th>
                <th className="p-3 bg-gray-50 uppercase font-black">Missing Percentage</th>
              </tr>
            </thead>
            <tbody>
              {summaryTableStats.map((item, idx) => (
                <tr key={idx} className="border-b border-black hover:bg-gray-50">
                  <td className="p-3 border-r-2 border-black uppercase font-black">{item.column}</td>
                  <td className="p-3 border-r border-black font-black uppercase text-[10px]">{item.type}</td>
                  <td className="p-3 border-r border-black">{item.uniques}</td>
                  <td className="p-3">{item.nullPercent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
