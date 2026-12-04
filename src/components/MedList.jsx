import React, { useState, useMemo } from 'react';

export default function MedList({ meds }) {
    const [sortField, setSortField] = useState('authoredOn');
    const [sortDirection, setSortDirection] = useState('desc');
    const [searchTerm, setSearchTerm] = useState('');

    const getMedName = (resource) => {
        if (resource.medicationCodeableConcept?.text) return resource.medicationCodeableConcept.text;
        if (resource.medicationCodeableConcept?.coding?.[0]?.display) return resource.medicationCodeableConcept.coding[0].display;
        if (resource.medicationReference?.display) return resource.medicationReference.display;
        return "Unknown Medication";
    };

    const displayMeds = useMemo(() => {
        if (!meds) return [];

        let filtered = [...meds];

        // Search Filter
        if (searchTerm.trim()) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(entry => {
                const name = getMedName(entry.resource).toLowerCase();
                return name.includes(term);
            });
        }

        // Sort
        return filtered.sort((a, b) => {
            let valA, valB;
            const resA = a.resource;
            const resB = b.resource;

            if (sortField === 'medication') {
                valA = getMedName(resA).toLowerCase();
                valB = getMedName(resB).toLowerCase();
            } else if (sortField === 'authoredOn') {
                valA = resA.authoredOn || '';
                valB = resB.authoredOn || '';
            } else if (sortField === 'status') {
                valA = resA.status || '';
                valB = resB.status || '';
            }

            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [meds, sortField, sortDirection, searchTerm]);

    if (!meds || meds.length === 0) return (
        <div className="card fade-in">
            <div className="card-header">
                <span style={{ fontWeight: '600', color: 'var(--primary-color)' }}>
                    Medication List
                </span>
            </div>
            <div className="card-body" style={{
                textAlign: 'center',
                color: 'var(--text-muted)',
                padding: '40px 20px'
            }}>
                <span>No medication records found</span>
            </div>
        </div>
    );

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDirection('desc'); // Default to newest first when switching columns usually better
        }
    };

    const SortIcon = ({ field }) => {
        if (sortField !== field) return null;
        return <span style={{ marginLeft: '4px' }}>{sortDirection === 'asc' ? '↑' : '↓'}</span>;
    };

    return (
        <div className="card fade-in">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontWeight: '600', color: 'var(--primary-color)' }}>
                        Medication List
                    </span>
                    <span style={{
                        fontSize: '0.75rem',
                        padding: '4px 12px',
                        background: 'var(--primary-light)',
                        color: 'var(--primary-color)',
                        borderRadius: '4px',
                        fontWeight: '600'
                    }}>
                        {meds.length}
                    </span>
                </div>
                <div>
                    <input
                        type="text"
                        placeholder="Search medications..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.85rem',
                            width: '200px',
                            outline: 'none'
                        }}
                    />
                </div>
            </div>
            {/* Added max-height constraint */}
            <div className="table-responsive" style={{ maxHeight: '550px', overflowY: 'auto' }}>
                <table className="med-table">
                    <thead>
                        <tr>
                            <th onClick={() => handleSort('medication')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Medication <SortIcon field="medication" />
                            </th>
                            <th onClick={() => handleSort('authoredOn')} style={{ cursor: 'pointer', userSelect: 'none', width: '200px' }}>
                                Date Prescribed <SortIcon field="authoredOn" />
                            </th>
                            <th onClick={() => handleSort('status')} style={{ cursor: 'pointer', userSelect: 'none', width: '120px' }}>
                                Status <SortIcon field="status" />
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {displayMeds.length > 0 ? (
                            displayMeds.map((entry, index) => {
                                const res = entry.resource;
                                const isActive = res.status === 'active';

                                // Format date to YYYY/MM/DD HH:mm
                                let dateDisplay = "-";
                                if (res.authoredOn) {
                                    const dateObj = new Date(res.authoredOn);
                                    if (!isNaN(dateObj)) {
                                        dateDisplay = dateObj.toLocaleString('en-GB', {
                                            year: 'numeric',
                                            month: '2-digit',
                                            day: '2-digit',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            hour12: false
                                        }).replace(',', '');
                                    } else {
                                        dateDisplay = res.authoredOn;
                                    }
                                }

                                return (
                                    <tr key={index}>
                                        <td style={{ fontWeight: '500' }}>{getMedName(res)}</td>
                                        <td style={{
                                            color: 'var(--text-gray)',
                                            fontFamily: 'monospace',
                                            fontSize: '0.8125rem',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            {dateDisplay}
                                        </td>
                                        <td>
                                            <span style={{
                                                background: isActive ? '#f0fdf4' : '#f8fafc',
                                                color: isActive ? '#166534' : 'var(--text-gray)',
                                                padding: '4px 10px',
                                                borderRadius: '4px',
                                                fontSize: '0.75rem',
                                                fontWeight: '600',
                                                border: `1px solid ${isActive ? '#bbf7d0' : '#e2e8f0'}`,
                                                textTransform: 'uppercase',
                                                letterSpacing: '0.5px'
                                            }}>
                                                {res.status}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="3" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                                    No medications match your search.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
