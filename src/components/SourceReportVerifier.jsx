import React, { useState, useEffect } from 'react';
import FHIR from 'fhirclient';

export default function SourceReportVerifier() {
    const [logs, setLogs] = useState([]);
    const [reports, setReports] = useState([]);
    const [client, setClient] = useState(null);

    const addLog = (msg) => setLogs(prev => [...prev, msg]);

    useEffect(() => {
        // Attempt to connect to the smart client context
        FHIR.oauth2.ready()
            .then(client => {
                setClient(client);
                addLog("FHIR Client Ready.");
                if (client.patient.id) {
                    addLog("Patient ID: " + client.patient.id);
                } else {
                    addLog("No Patient ID selected in context.");
                }
            })
            .catch(err => {
                addLog("FHIR Client status: " + err);
            });
    }, []);

    function decodeBase64Browser(base64String) {
        try {
            // Standard browser decoding
            const binaryString = atob(base64String);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            return new TextDecoder('utf-8').decode(bytes);
        } catch (e) {
            return `[Decode Error: ${e.message}]`;
        }
    }

    async function fetchFhirReports() {
        setLogs(prev => [...prev, "--- Starting Fetch ---"]);
        setReports([]);

        if (!client) {
            addLog("Error: No active FHIR client.");
            return;
        }

        try {
            // Query for DocumentReference.
            // Using query parameters similar to user request.
            // Note: In smart-on-fhir client, we often just do request("DocumentReference?patient=...")

            const patientParam = client.patient.id ? `?patient=${client.patient.id}` : '';
            const query = `DocumentReference${patientParam}`;

            addLog(`Requesting: ${query}`);

            // Using pure request to get Bundle or list
            const result = await client.request(query, {
                pageLimit: 0, // 0 = unlimited pages (fetch all)
                flat: true    // Return array of resources instead of Bundle
            });

            addLog(`Found ${result.length} resources.`);

            const extractedReports = [];

            for (const resource of result) {
                const docId = resource.id;
                // Check if it's actually a DocumentReference (just in case)
                if (resource.resourceType !== 'DocumentReference') continue;

                // Log brief info
                const typeText = resource.type?.text
                    || resource.type?.coding?.[0]?.display
                    || "Unknown Type";

                addLog(`[ID: ${docId}] Type: ${typeText}`);

                const attachments = resource.content?.map(c => c.attachment) || [];

                if (attachments.length === 0) {
                    addLog(`  No attachments found.`);
                }

                for (const attachment of attachments) {
                    // Check contentType
                    const contentType = attachment.contentType || "unknown";

                    if (attachment.data) {
                        addLog(`  Found embedded data (${contentType})`);

                        // Decode
                        const rawText = decodeBase64Browser(attachment.data);
                        addLog(`  Decoded successfully (${rawText.length} chars)`);

                        extractedReports.push({
                            id: docId,
                            date: resource.date || resource.created,
                            type: typeText,
                            contentType: contentType,
                            content: rawText
                        });

                    } else if (attachment.url) {
                        addLog(`  Found external URL: ${attachment.url} (Not fetched)`);
                    }
                }
            }
            setReports(extractedReports);
            addLog("--- Processing Complete ---");

        } catch (err) {
            addLog("Error: " + err.message);
            console.error(err);
        }
    }

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            <h2 style={{ borderBottom: '1px solid #ddd', paddingBottom: '12px' }}>
                Source Report Verifier (Gemini Implementation)
            </h2>

            <div style={{ marginBottom: '20px' }}>
                <p>Click below to fetch DocumentReference resources and apply Base64 decoding.</p>
                <button
                    onClick={fetchFhirReports}
                    style={{
                        padding: '10px 20px',
                        fontSize: '16px',
                        background: '#2563eb',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer'
                    }}
                >
                    Run Verification script
                </button>
            </div>

            <div style={{ display: 'flex', gap: '24px', flexDirection: 'row' }}>
                {/* Console Log Area */}
                <div style={{ flex: '1', minWidth: '300px' }}>
                    <h3 style={{ marginTop: 0 }}>Console Output</h3>
                    <div style={{
                        background: '#1e293b',
                        color: '#a5f3fc',
                        padding: '16px',
                        borderRadius: '8px',
                        fontFamily: 'monospace',
                        height: '500px',
                        overflowY: 'auto',
                        whiteSpace: 'pre-wrap',
                        fontSize: '13px'
                    }}>
                        {logs.length === 0 ? "// Ready..." : logs.join('\n')}
                    </div>
                </div>

                {/* Visualizer Area */}
                <div style={{ flex: '1.5', minWidth: '400px' }}>
                    <h3 style={{ marginTop: 0 }}>Decoded Reports ({reports.length})</h3>
                    {reports.length === 0 ? (
                        <div style={{ padding: '20px', border: '1px dashed #ccc', borderRadius: '8px', color: '#666', textAlign: 'center' }}>
                            No reports decoded yet.
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {reports.map((report, idx) => (
                                <div key={idx} style={{
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                }}>
                                    <div style={{
                                        background: '#f8fafc',
                                        padding: '12px 16px',
                                        borderBottom: '1px solid #e2e8f0',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center'
                                    }}>
                                        <span style={{ fontWeight: '600', color: '#334155' }}>{report.type}</span>
                                        <span style={{ fontSize: '12px', color: '#64748b' }}>{report.date}</span>
                                    </div>
                                    <div style={{ padding: '16px', background: 'white' }}>
                                        <div style={{
                                            marginBottom: '8px',
                                            fontSize: '12px',
                                            color: '#94a3b8',
                                            fontFamily: 'monospace'
                                        }}>
                                            ID: {report.id} | Content-Type: {report.contentType}
                                        </div>
                                        <div style={{
                                            whiteSpace: 'pre-wrap',
                                            fontFamily: 'sans-serif',
                                            color: '#333',
                                            maxHeight: '300px',
                                            overflowY: 'auto',
                                            border: '1px solid #f1f5f9',
                                            padding: '12px',
                                            borderRadius: '4px',
                                            background: '#fff'
                                        }}>
                                            {report.content}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
