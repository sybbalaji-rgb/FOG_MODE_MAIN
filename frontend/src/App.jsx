import { useEffect, useState } from 'react';
import { checkBackendHealth } from './services/api';

export default function App() {
  const [status, setStatus] = useState('Checking backend...');
  const [ok, setOk] = useState(false);

  useEffect(() => {
    checkBackendHealth()
      .then((data) => {
        setStatus(`Connected: ${data.service}`);
        setOk(true);
      })
      .catch(() => {
        setStatus('Backend not reachable (is server running on port 5000?)');
        setOk(false);
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="bg-slate-900/70 border border-slate-700/60 backdrop-blur-md rounded-2xl p-8 max-w-md w-full text-center space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Fog Mode</h1>
        <p className="text-slate-400 text-sm">Predict. Alert. Protect.</p>
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border ${
            ok
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {status}
        </div>
      </div>
    </div>
  );
}