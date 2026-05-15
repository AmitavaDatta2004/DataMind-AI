import { loadPyodideEngine } from './pyodideLoader';

/**
 * Executes machine learning Python code using Pyodide
 * @param dataset The JSON array dataset
 * @param pythonCode The scikit-learn Python string to run
 * @returns JSON results from the Python execution
 */
export const runMLTask = async (dataset: any[], pythonCode: string) => {
  const pyodide = await loadPyodideEngine();
  
  try {
    // Expose the JSON dataset to Python via window object or pyodide globals
    (window as any).currentDataset = JSON.stringify(dataset);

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
${pythonCode.split('\\n').map(line => '    ' + line).join('\\n')}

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
