// src/pyodide/pyodideLoader.ts
// Handles loading Pyodide WebAssembly and Python packages

export let pyodideInstance: any = null;
export let isPyodideLoading = false;

export const loadPyodideEngine = async () => {
  if (pyodideInstance) return pyodideInstance;
  if (isPyodideLoading) {
    // Wait for it to finish loading if already in progress
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        if (pyodideInstance) {
          clearInterval(interval);
          resolve(pyodideInstance);
        }
      }, 100);
    });
  }

  isPyodideLoading = true;
  console.log('Loading Pyodide WebAssembly...');

  try {
    // Load the main Pyodide script
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
    document.body.appendChild(script);

    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
    });

    // @ts-ignore
    pyodideInstance = await loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/'
    });

    console.log('Pyodide loaded. Installing packages...');
    
    // Install required scientific libraries
    await pyodideInstance.loadPackage(['pandas', 'scikit-learn', 'numpy', 'xgboost']);
    
    console.log('Python environment ready!');
    isPyodideLoading = false;
    return pyodideInstance;
  } catch (err) {
    console.error('Failed to load Pyodide', err);
    isPyodideLoading = false;
    throw err;
  }
};
