import React, { useEffect, useState } from 'react';
import './patient-id.css';

export function PatientId({ code, hint }: { code: string; hint?: string }) {
  const [status, setStatus] = useState<'idle' | 'success' | 'failed'>('idle');
  useEffect(() => {
    if (status !== 'success') return;
    const timer = setTimeout(() => setStatus('idle'), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('success');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <div>
      <div className="patient-id">
        <div>
          Your patient ID<strong>{code}</strong>
        </div>
        <button type="button" onClick={() => void copy()}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="8" y="7" width="12" height="14" rx="3" />
            <path d="M6 16Q3 16 3 13V6Q3 3 6 3H13Q16 3 16 5" />
          </svg>
          {status === 'success' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div role="status">
        {status === 'failed'
          ? 'Select the ID above to copy it manually.'
          : status === 'success'
            ? 'Patient ID copied.'
            : hint}
      </div>
    </div>
  );
}
