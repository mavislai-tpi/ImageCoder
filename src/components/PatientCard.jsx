import React from 'react';

export default function PatientCard({ patient }) {
    if (!patient) return null;

    const getName = (pt) => {
        if (pt.name && pt.name.length > 0) {
            const entry = pt.name[0];
            return `${entry.given ? entry.given.join(" ") : ""} ${entry.family || ""}`;
        }
        return "Unknown";
    };

    const getInitials = (pt) => {
        if (pt.name && pt.name.length > 0) {
            const entry = pt.name[0];
            // If prefix exists (e.g., "Mr.", "Mrs."), use it
            if (entry.prefix && entry.prefix.length > 0) {
                return entry.prefix[0];
            }
            // Fallback to initials
            const first = entry.given?.[0]?.[0] || '';
            const last = entry.family?.[0] || '';
            return (first + last).toUpperCase() || '?';
        }
        return '?';
    };

    const getMRN = (pt) => {
        const mrnEntry = pt.identifier?.find(i =>
            i.type?.coding?.some(c => c.code === 'MR') ||
            i.type?.text === 'Medical Record Number'
        );
        return mrnEntry ? mrnEntry.value : 'N/A';
    };

    const getPhone = (pt) => {
        const phoneEntry = pt.telecom?.find(t => t.system === 'phone');
        return phoneEntry ? phoneEntry.value : 'N/A';
    };

    const getAddress = (pt) => {
        const addr = pt.address?.[0];
        if (!addr) return 'Unknown';
        const line = addr.line?.join(", ") || "";
        return `${line}, ${addr.city || ""}, ${addr.state || ""} ${addr.postalCode || ""}`;
    };

    const isDeceased = !!patient.deceasedDateTime;

    return (
        <div className="card fade-in" style={{ borderLeft: '4px solid var(--primary-color)' }}>
            <div className="card-body" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                    {/* Top Section: Identity & Status */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center', justifyContent: 'space-between' }}>
                        {/* Avatar & Name */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{
                                width: '56px',
                                height: '56px',
                                borderRadius: '50%',
                                background: isDeceased ? '#64748b' : 'var(--primary-color)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontSize: '1.1rem',
                                fontWeight: '600',
                                flexShrink: 0,
                                letterSpacing: '1px'
                            }}>
                                {getInitials(patient)}
                            </div>
                            <div>
                                <h2 style={{
                                    margin: '0 0 4px 0',
                                    color: 'var(--text-dark)',
                                    fontSize: '1.5rem',
                                    fontWeight: '700',
                                    letterSpacing: '-0.02em',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px'
                                }}>
                                    {getName(patient)}
                                    {isDeceased && (
                                        <span style={{
                                            fontSize: '0.75rem',
                                            background: '#fef2f2',
                                            color: '#991b1b',
                                            border: '1px solid #fecaca',
                                            padding: '2px 8px',
                                            borderRadius: '12px',
                                            fontWeight: '600'
                                        }}>
                                            DECEASED
                                        </span>
                                    )}
                                </h2>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                                    <span title="Medical Record Number">
                                        MRN: <strong style={{ color: 'var(--text-dark)' }}>{getMRN(patient)}</strong>
                                    </span>
                                    <span style={{ opacity: 0.3 }}>|</span>
                                    <span style={{ fontFamily: 'monospace' }} title="FHIR Resource ID">
                                        ID: {patient.id}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Badges removed from here */}
                    </div>

                    {/* Divider */}
                    <div style={{ height: '1px', background: 'var(--border-color)', width: '100%', opacity: 0.5 }}></div>

                    {/* Bottom Section: Contact Info (Gender/DOB moved here) */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', fontSize: '0.9rem' }}>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                                background: '#f1f5f9',
                                padding: '6px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="12" cy="7" r="4"></circle>
                                </svg>
                            </span>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', lineHeight: 1.2 }}>Gender</div>
                                <div style={{ fontWeight: '500', color: 'var(--text-dark)', lineHeight: 1.2, textTransform: 'capitalize' }}>{patient.gender}</div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                                background: '#f1f5f9',
                                padding: '6px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="16" y1="2" x2="16" y2="6"></line>
                                    <line x1="8" y1="2" x2="8" y2="6"></line>
                                    <line x1="3" y1="10" x2="21" y2="10"></line>
                                </svg>
                            </span>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', lineHeight: 1.2 }}>DOB</div>
                                <div style={{ fontWeight: '500', color: 'var(--text-dark)', lineHeight: 1.2 }}>{patient.birthDate}</div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                                background: '#f1f5f9',
                                padding: '6px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.05 12.05 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.03 12.03 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                                </svg>
                            </span>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Phone</div>
                                <div style={{ fontWeight: '500', color: 'var(--text-dark)' }}>{getPhone(patient)}</div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                                background: '#f1f5f9',
                                padding: '6px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                    <circle cx="12" cy="10" r="3"></circle>
                                </svg>
                            </span>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Address</div>
                                <div style={{ fontWeight: '500', color: 'var(--text-dark)' }}>{getAddress(patient)}</div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}

// 小元件：資訊標籤
function InfoBadge({ label, value, variant }) {
    const variants = {
        default: {
            bg: '#f8fafc',
            color: '#334155',
            border: '#e2e8f0'
        },
        success: {
            bg: '#f0fdf4',
            color: '#166534',
            border: '#bbf7d0'
        },
        error: {
            bg: '#fef2f2',
            color: '#991b1b',
            border: '#fecaca'
        }
    };

    const style = variants[variant] || variants.default;

    return (
        <div style={{
            background: style.bg,
            padding: '8px 16px',
            borderRadius: '6px',
            fontSize: '0.8125rem',
            color: style.color,
            fontWeight: '500',
            border: `1px solid ${style.border}`,
            display: 'flex',
            alignItems: 'baseline',
            gap: '6px'
        }}>
            <span style={{
                color: 'var(--text-muted)',
                fontWeight: '400',
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
            }}>
                {label}
            </span>
            <span style={{ fontWeight: '600' }}>{value}</span>
        </div>
    );
}
