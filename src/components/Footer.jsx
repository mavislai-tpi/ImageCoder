import React from 'react';

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer style={{
            background: 'white',
            borderTop: '1px solid var(--border-color)',
            padding: '4px 24px',
            zIndex: 100,
            boxShadow: '0 -2px 10px rgba(0,0,0,0.05)'
        }}>
            <div style={{
                width: '100%',
                maxWidth: '100%',
                padding: '0 32px',
                margin: '0 auto',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                boxSizing: 'border-box'
            }}>
                {/* Copyright */}
                <div style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)'
                }}>
                    © 2026 <a href="https://www.tpisoftware.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', fontWeight: '500' }}>TPIsoftware</a>. All rights reserved.
                </div>
            </div>
        </footer>
    );
}

function FooterLink({ href, label }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            style={{
                fontSize: '0.8125rem',
                color: 'var(--text-gray)',
                textDecoration: 'none',
                transition: 'color 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.color = 'var(--primary-color)'}
            onMouseLeave={(e) => e.target.style.color = 'var(--text-gray)'}
        >
            {label}
        </a>
    );
}

function VersionBadge({ version }) {
    return (
        <span style={{
            fontSize: '0.6875rem',
            padding: '4px 8px',
            background: 'var(--bg-color)',
            color: 'var(--text-muted)',
            borderRadius: '4px',
            fontFamily: 'monospace',
            border: '1px solid var(--border-color)'
        }}>
            v{version}
        </span>
    );
}
