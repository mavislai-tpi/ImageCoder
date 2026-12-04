// src/pages/Admin.jsx
// 管理員工具頁面 - 整合 Inspector、Diag Verifier、FHIR Fetcher

import React from 'react';

const Admin = () => {
    const tools = [
        {
            id: 'inspector',
            title: 'Data Inspector',
            description: 'View raw FHIR data and patient resources from the EHR system.',
            path: '/inspector',
            icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            )
        },
        {
            id: 'verifier',
            title: 'Diagnostic Verifier',
            description: 'Validate DiagnosticReport JSON and generate Source Report preview.',
            path: '/diagnostic-verifier',
            icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 11 12 14 22 4"></polyline>
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
            )
        },
        {
            id: 'fetcher',
            title: 'FHIR Fetcher',
            description: 'Query FHIR servers directly and explore resource data.',
            path: '/fhir-fetcher',
            icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
            )
        }
    ];

    return (
        <div className="container fade-in" style={{ maxWidth: '900px', margin: '0 auto', padding: '40px 24px' }}>
            <div style={{ marginBottom: '32px' }}>
                <h1 style={{
                    margin: '0 0 8px 0',
                    fontSize: '1.75rem',
                    fontWeight: '600',
                    color: 'var(--text-dark)'
                }}>
                    Developer Tools
                </h1>
                <p style={{
                    margin: 0,
                    color: 'var(--text-gray)',
                    fontSize: '0.9375rem'
                }}>
                    Internal tools for debugging and FHIR data exploration.
                </p>
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '20px'
            }}>
                {tools.map(tool => (
                    <a
                        key={tool.id}
                        href={tool.path}
                        style={{
                            display: 'block',
                            padding: '24px',
                            background: 'white',
                            borderRadius: '12px',
                            border: '1px solid var(--border-color)',
                            textDecoration: 'none',
                            transition: 'all 0.2s ease',
                            boxShadow: 'var(--shadow-sm)'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = 'var(--primary-color)';
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 86, 179, 0.15)';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = 'var(--border-color)';
                            e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                            e.currentTarget.style.transform = 'translateY(0)';
                        }}
                    >
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            marginBottom: '12px'
                        }}>
                            <div style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '10px',
                                background: 'var(--primary-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--primary-color)'
                            }}>
                                {tool.icon}
                            </div>
                            <h3 style={{
                                margin: 0,
                                fontSize: '1.0625rem',
                                fontWeight: '600',
                                color: 'var(--text-dark)'
                            }}>
                                {tool.title}
                            </h3>
                        </div>
                        <p style={{
                            margin: 0,
                            fontSize: '0.875rem',
                            color: 'var(--text-gray)',
                            lineHeight: '1.5'
                        }}>
                            {tool.description}
                        </p>
                    </a>
                ))}
            </div>

            <div style={{
                marginTop: '32px',
                textAlign: 'center',
                paddingTop: '24px',
                borderTop: '1px solid var(--border-color)'
            }}>
                <a
                    href={import.meta.env.BASE_URL}
                    style={{
                        color: 'var(--primary-color)',
                        textDecoration: 'none',
                        fontSize: '0.875rem',
                        fontWeight: '500'
                    }}
                >
                    ← Back to Home
                </a>
            </div>
        </div>
    );
};

export default Admin;
