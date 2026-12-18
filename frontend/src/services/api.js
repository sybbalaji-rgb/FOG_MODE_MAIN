const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function checkBackendHealth() {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Backend unreachable');
    return res.json();
}