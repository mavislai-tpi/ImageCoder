import React, { useState, useEffect, useRef } from 'react';
import { useEhr } from '../context/EhrContext';

export default function Header() {
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef(null);
    const { ehrStatus, patientName } = useEhr();

    const handleLogout = () => {
        // Redirect to SMART Health IT launcher
        window.location.href = 'http://launch.smarthealthit.org/';
    };

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [dropdownRef]);

    // 根據連線狀態決定顯示內容
    const getStatusConfig = () => {
        switch (ehrStatus) {
            case 'connected':
                return { status: 'connected', label: patientName ? `EHR • ${patientName}` : 'EHR Connected' };
            case 'mock':
                return { status: 'mock', label: 'Mock Mode' };
            default:
                return { status: 'disconnected', label: 'Not Connected' };
        }
    };

    const statusConfig = getStatusConfig();

    return (
        <header style={{
            background: 'white',
            borderBottom: '1px solid var(--border-color)',
            padding: '0 24px',
            zIndex: 100,
            boxShadow: 'var(--shadow-sm)'
        }}>
            <div style={{
                width: '100%',
                maxWidth: '100%',
                padding: '0 32px',
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                height: '64px',
                boxSizing: 'border-box'
            }}>
                {/* Logo & Title */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <a href={import.meta.env.BASE_URL} title="Go to Home" style={{ display: 'flex' }}>
                        <img
                            src={`${import.meta.env.BASE_URL}ImageCoder.png`}
                            alt="ImageCoder Logo"
                            style={{
                                width: '40px',
                                height: '40px',
                                objectFit: 'contain',
                                cursor: 'pointer',
                                transition: 'transform 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
                            onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
                        />
                    </a>
                    <div>
                        <h1 style={{
                            margin: 0,
                            fontSize: '1.125rem',
                            fontWeight: '600',
                            color: '#f26e22',
                            letterSpacing: '-0.02em'
                        }}>
                            ImageCoder
                        </h1>
                        <span style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            letterSpacing: '0.5px'
                        }}>
                            AI-POWERED ICD-10-PCS DECISION SUPPORT
                        </span>
                    </div>
                </div>

                {/* Navigation / Status */}
                <nav style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                    <StatusIndicator status={statusConfig.status} label={statusConfig.label} />

                    {/* User Menu Container */}
                    <div className="user-menu-container" ref={dropdownRef}>
                        {/* User Avatar */}
                        <div
                            style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                background: 'var(--primary-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--primary-color)',
                                border: `1px solid ${showDropdown ? 'var(--primary-color)' : 'var(--border-color)'}`,
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onClick={() => setShowDropdown(!showDropdown)}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                <circle cx="12" cy="7" r="4"></circle>
                            </svg>
                        </div>

                        {/* Dropdown Menu */}
                        {showDropdown && (
                            <div className="user-dropdown-menu">
                                <div className="user-dropdown-header">
                                    <span className="user-role-label">Role</span>
                                    <span className="user-name-display">Practitioner</span>
                                </div>
                                <button className="user-dropdown-item" onClick={handleLogout}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                        <polyline points="16 17 21 12 16 7"></polyline>
                                        <line x1="21" y1="12" x2="9" y2="12"></line>
                                    </svg>
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </nav>
            </div>
        </header>
    );
}

function StatusIndicator({ status, label }) {
    // 根據狀態決定顏色配置
    const getStatusStyles = () => {
        switch (status) {
            case 'connected':
                return {
                    background: '#f0fdf4',
                    border: '#bbf7d0',
                    dotColor: '#22c55e',
                    textColor: '#166534',
                    glow: '0 0 8px rgba(34, 197, 94, 0.5)'
                };
            case 'mock':
                return {
                    background: '#fefce8',
                    border: '#fef08a',
                    dotColor: '#eab308',
                    textColor: '#854d0e',
                    glow: '0 0 8px rgba(234, 179, 8, 0.5)'
                };
            default: // disconnected
                return {
                    background: '#fef2f2',
                    border: '#fecaca',
                    dotColor: '#ef4444',
                    textColor: '#991b1b',
                    glow: 'none'
                };
        }
    };

    const styles = getStatusStyles();

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 12px',
            background: styles.background,
            borderRadius: '6px',
            border: `1px solid ${styles.border}`
        }}>
            <div style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: styles.dotColor,
                boxShadow: styles.glow
            }} />
            <span style={{
                fontSize: '0.75rem',
                fontWeight: '500',
                color: styles.textColor,
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
            }}>
                {label}
            </span>
        </div>
    );
}
