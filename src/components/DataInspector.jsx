import React, { useState, useEffect } from 'react';
import FHIR from 'fhirclient';

export default function DataInspector() {
    const [client, setClient] = useState(null);
    const [resourceType, setResourceType] = useState('Patient'); // Default
    const [rawData, setRawData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        // Assume context is already ready from parent or re-init here
        FHIR.oauth2.ready()
            .then(client => setClient(client))
            .catch(console.error);
    }, []);

    const fetchResource = async (type) => {
        if (!client) return;
        setLoading(true);
        setError(null);
        setRawData(null);
        setResourceType(type);

        try {
            let result;
            if (type === 'Patient') {
                result = await client.patient.read();
            } else {
                // For other resources, search by patient
                const q = {};
                q.patient = client.patient.id;

                // Special handling for status if needed, but for raw inspection we usually want everything
                // Some resources require status for certain queries, but usually patient param is enough for broad search

                result = await client.request(`${type}?patient=${client.patient.id}`, {
                    pageLimit: 0,
                    flat: true
                });
            }
            setRawData(result);
        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const resourceTypes = [
        'Patient',
        'Condition',
        'Observation',
        'Procedure',
        'MedicationRequest',
        'Immunization',
        'AllergyIntolerance',
        'CarePlan',
        'Encounter',
        'DiagnosticReport',
        'ImagingStudy',
        'DocumentReference'
    ];

    if (!client) return <div>Initializing FHIR Client...</div>;

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            <h2 style={{ borderBottom: '1px solid #ddd', paddingBottom: '12px' }}>
                FHIR Data Inspector
            </h2>

            <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
                {/* Control Panel */}
                <div style={{ width: '250px', flexShrink: 0 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {resourceTypes.map(type => (
                            <button
                                key={type}
                                onClick={() => fetchResource(type)}
                                style={{
                                    padding: '10px',
                                    textAlign: 'left',
                                    borderRadius: '6px',
                                    border: type === resourceType ? '2px solid var(--primary-color)' : '1px solid #ddd',
                                    background: type === resourceType ? '#eff6ff' : 'white',
                                    cursor: 'pointer',
                                    fontWeight: type === resourceType ? '600' : '400',
                                    color: type === resourceType ? 'var(--primary-color)' : '#333'
                                }}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Results View */}
                <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ margin: 0 }}>
                            {resourceType} RAW JSON
                            {Array.isArray(rawData) && <span style={{ marginLeft: '12px', fontSize: '0.9rem', color: '#666' }}>({rawData.length} items)</span>}
                        </h3>
                        {loading && <span style={{ color: 'var(--primary-color)', fontWeight: 'bold' }}>Fetching...</span>}
                    </div>

                    {error ? (
                        <div style={{ padding: '20px', background: '#fee2e2', color: '#b91c1c', borderRadius: '8px' }}>
                            Error: {error}
                        </div>
                    ) : (
                        <div style={{
                            background: '#1e293b',
                            color: '#e2e8f0',
                            padding: '20px',
                            borderRadius: '8px',
                            fontFamily: 'Monaco, Consolas, "Courier New", monospace',
                            fontSize: '0.85rem',
                            overflow: 'auto',
                            height: 'calc(100vh - 200px)',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-all'
                        }}>
                            {rawData ? JSON.stringify(rawData, null, 2) : "Select a resource type to view data."}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
