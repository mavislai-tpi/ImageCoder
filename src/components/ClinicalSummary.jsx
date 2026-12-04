import React, { useState, useEffect } from 'react';
import FHIR from 'fhirclient';

export default function ClinicalSummary({ client }) {
    const [conditions, setConditions] = useState([]);
    const [observations, setObservations] = useState({});
    const [loading, setLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false); // Default to collapsed

    useEffect(() => {
        if (!client) return;

        const fetchData = async () => {
            try {
                setLoading(true);

                // 1. Fetch Active Conditions
                const conditionQuery = new URLSearchParams();
                conditionQuery.set("patient", client.patient.id);
                // Ideally filter by clinical-status=active, but SMART sandbox sometimes varies.
                // We'll fetch all and filter client-side for safety based on the raw JSON seen.

                const conditionData = await client.request(`Condition?patient=${client.patient.id}`, {
                    pageLimit: 0,
                    flat: true
                });

                const activeConditions = conditionData.filter(c =>
                    c.clinicalStatus?.coding?.some(code => code.code === 'active')
                );
                setConditions(activeConditions);

                // 2. Fetch Observations (Vitals & Labs)
                // We will fetch by patient and then process locally to find latest unique codes
                const observationData = await client.request(`Observation?patient=${client.patient.id}&_sort=-date`, {
                    pageLimit: 0,
                    flat: true
                });

                const latestObs = processObservations(observationData);
                setObservations(latestObs);

                setLoading(false);
            } catch (err) {
                console.error("Error fetching clinical summary:", err);
                setLoading(false);
            }
        };

        fetchData();
    }, [client]);

    const processObservations = (allObs) => {
        const targetCodes = {
            '55284-4': 'Blood Pressure',
            '8302-2': 'Body Height',
            '29463-7': 'Body Weight',
            '39156-5': 'BMI',
            '8867-4': 'Heart Rate',
            '718-7': 'Hemoglobin',
            '33914-3': 'eGFR',
            '2093-3': 'Cholesterol',
            '2085-9': 'HDL',
            '18262-6': 'LDL',
            '2571-8': 'Triglycerides',
            '4544-3': 'Hematocrit'
        };

        const result = {};

        // Data is already sorted by date desc if server supports it, but let's be safe
        const sorted = allObs.sort((a, b) => {
            const dateA = new Date(a.effectiveDateTime || a.issued);
            const dateB = new Date(b.effectiveDateTime || b.issued);
            return dateB - dateA;
        });

        for (const obs of sorted) {
            const code = obs.code?.coding?.find(c => targetCodes[c.code])?.code;
            if (code && !result[code]) {
                result[code] = obs;
            }
        }
        return result;
    };

    const formatValue = (obs) => {
        if (!obs) return '--';
        if (obs.valueQuantity) {
            return `${obs.valueQuantity.value.toFixed(1)} ${obs.valueQuantity.unit}`;
        }
        if (obs.component) {
            // Special handling for BP
            const systolic = obs.component.find(c => c.code.coding.some(x => x.code === '8480-6'))?.valueQuantity?.value;
            const diastolic = obs.component.find(c => c.code.coding.some(x => x.code === '8462-4'))?.valueQuantity?.value;
            if (systolic && diastolic) {
                return `${systolic.toFixed(0)}/${diastolic.toFixed(0)} mmHg`;
            }
        }
        return '--';
    };

    return (
        <div className="card fade-in">
            <div
                className="card-header"
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    userSelect: 'none'
                }}
            >
                <span>Patient Clinical Summary</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {isOpen ? '▼' : '▶'}
                </span>
            </div>

            {isOpen && (
                <div className="card-body">
                    {loading ? (
                        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                            Loading clinical summary...
                        </div>
                    ) : (
                        <div className="split-container">
                            {/* Active Problems */}
                            <div className="split-panel" style={{ flex: 1 }}>
                                <h4 style={{
                                    marginTop: 0,
                                    color: 'var(--primary-color)',
                                    fontSize: '1rem',
                                    fontWeight: '600',
                                    marginBottom: '16px'
                                }}>
                                    Active Problems
                                </h4>
                                {conditions.length > 0 ? (
                                    <ul style={{ paddingLeft: '20px', margin: 0 }}>
                                        {conditions.map((c, i) => (
                                            <li key={i} style={{ marginBottom: '8px', color: 'var(--text-dark)', fontWeight: '500' }}>
                                                {c.code?.text || c.code?.coding?.[0]?.display || 'Unknown Condition'}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <div style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No active problems found</div>
                                )}
                            </div>

                            {/* Vitals & Labs */}
                            <div className="split-panel" style={{ flex: 1.5 }}>
                                <h4 style={{
                                    marginTop: 0,
                                    color: 'var(--primary-color)',
                                    fontSize: '1rem',
                                    fontWeight: '600',
                                    marginBottom: '16px'
                                }}>
                                    Recent Vitals & Labs
                                </h4>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '16px' }}>
                                    <MetricBox label="Blood Pressure" value={formatValue(observations['55284-4'])} />
                                    <MetricBox label="Heart Rate" value={formatValue(observations['8867-4'])} />
                                    <MetricBox label="Weight" value={formatValue(observations['29463-7'])} />
                                    <MetricBox label="BMI" value={formatValue(observations['39156-5'])} />
                                    <MetricBox label="Hemoglobin" value={formatValue(observations['718-7'])} />
                                    <MetricBox label="eGFR" value={formatValue(observations['33914-3'])} />
                                    <MetricBox label="Cholesterol" value={formatValue(observations['2093-3'])} />
                                    <MetricBox label="LDL" value={formatValue(observations['18262-6'])} />
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function MetricBox({ label, value }) {
    return (
        <div style={{
            background: '#f8fafc',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            textAlign: 'center'
        }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
                {label}
            </div>
            <div style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--primary-color)' }}>
                {value}
            </div>
        </div>
    );
}
