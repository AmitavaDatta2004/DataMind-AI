import { loadPyodideEngine } from './pyodideLoader';

/**
 * Executes machine learning Python code using Pyodide
 * @param dataset The JSON array dataset
 * @param pythonCode The scikit-learn Python string to run
 * @returns JSON results from the Python execution
 */
export const runMLTask = async (dataset: any[], pythonCode: string) => {
  const pyodide = await loadPyodideEngine();
  
  // Dynamic loading of common ML libraries if AI decides to use them
  if (pythonCode.includes('import xgboost') || pythonCode.includes('from xgboost')) {
    await pyodide.loadPackage('xgboost');
  }
  
  try {
    // Check if the dataset is large (e.g., > 5000 rows) and sample to ensure fast, stable browser execution
    let processedDataset = dataset;
    if (dataset.length > 5000) {
      console.log(`[WASM Execution] Large dataset detected (${dataset.length} rows). Auto-sampling to 5000 rows for browser performance.`);
      // Random representative sampling
      processedDataset = [...dataset].sort(() => 0.5 - Math.random()).slice(0, 5000);
    }

    // Expose the JSON dataset to Python via window object or pyodide globals
    (window as any).currentDataset = JSON.stringify(processedDataset);

    // Python wrapper to load data, run user code, and return JSON string
    const fullCode = `
import json
import js
import pandas as pd
import numpy as np
from sklearn.metrics import accuracy_score, f1_score, mean_squared_error, r2_score

# Load data
data_str = js.currentDataset
df = pd.read_json(data_str)

# Global results dictionary that the user code should populate
ml_results = {}

# Execute the provided user code
${pythonCode}

# Return as JSON string
json.dumps(ml_results)
`;

    const resultStr = await pyodide.runPythonAsync(fullCode);
    return JSON.parse(resultStr);
  } catch (error) {
    console.error("ML Execution Error:", error);
    throw error;
  }
};
