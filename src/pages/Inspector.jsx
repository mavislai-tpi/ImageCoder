import React, { useState } from 'react';
import DataInspector from '../components/DataInspector';
import SourceReportVerifier from '../components/SourceReportVerifier';

const Inspector = () => {
    const [mode, setMode] = useState('raw'); // 'raw' or 'verifier'

    return (
        <div className="container fade-in" style={{ paddingBottom: '50px' }}>
            <div style={{
                maxWidth: '1200px',
                margin: '0 auto',
                padding: '20px 24px 0',
                display: 'flex',
                gap: '10px'
            }}>
                <button
                    onClick={() => setMode('raw')}
                    style={{
                        padding: '8px 16px',
                        border: 'none',
                        background: mode === 'raw' ? '#2563eb' : '#e2e8f0',
                        color: mode === 'raw' ? 'white' : '#64748b',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '600'
                    }}
                >
                    Raw Data Inspector
                </button>
                <button
                    onClick={() => setMode('verifier')}
                    style={{
                        padding: '8px 16px',
                        border: 'none',
                        background: mode === 'verifier' ? '#2563eb' : '#e2e8f0',
                        color: mode === 'verifier' ? 'white' : '#64748b',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '600'
                    }}
                >
                    Source Report Verifier
                </button>
            </div>

            {mode === 'raw' ? <DataInspector /> : <SourceReportVerifier />}
        </div>
    );
};

export default Inspector;
