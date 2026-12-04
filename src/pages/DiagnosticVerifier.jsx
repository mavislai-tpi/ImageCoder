import React, { useState } from 'react';

export default function DiagnosticVerifier() {
    const [jsonInput, setJsonInput] = useState(JSON.stringify([
        {
            "resourceType": "DiagnosticReport",
            "id": "457681",
            "meta": {
                "versionId": "1",
                "lastUpdated": "2025-12-10T13:56:25.471+00:00",
                "tag": [
                    {
                        "system": "https://smarthealthit.org/tags",
                        "code": "synthea-5-2019"
                    }
                ]
            },
            "status": "final",
            "category": [
                {
                    "coding": [
                        {
                            "system": "http://terminology.hl7.org/CodeSystem/v2-0074",
                            "code": "LAB",
                            "display": "Laboratory"
                        }
                    ]
                }
            ],
            "code": {
                "coding": [
                    {
                        "system": "http://loinc.org",
                        "code": "57698-3",
                        "display": "Lipid Panel"
                    }
                ],
                "text": "Lipid Panel"
            },
            "subject": {
                "reference": "Patient/457613"
            },
            "encounter": {
                "reference": "Encounter/457657"
            },
            "effectiveDateTime": "2004-06-20T18:38:58+00:00",
            "issued": "2004-06-20T18:38:58.823+00:00",
            "result": [
                {
                    "reference": "Observation/457663",
                    "display": "Total Cholesterol"
                },
                {
                    "reference": "Observation/457664",
                    "display": "Triglycerides"
                },
                {
                    "reference": "Observation/457665",
                    "display": "Low Density Lipoprotein Cholesterol"
                },
                {
                    "reference": "Observation/457666",
                    "display": "High Density Lipoprotein Cholesterol"
                }
            ]
        }
    ], null, 2));

    const [reports, setReports] = useState([]);

    const generateReports = () => {
        try {
            const data = JSON.parse(jsonInput);
            const list = Array.isArray(data) ? data : [data];

            const processed = list.map(item => {
                if (item.resourceType !== 'DiagnosticReport') return null;

                // 1. Try to find direct attachments (presentedForm)
                // Common in real world PDF reports
                const attachments = item.presentedForm || [];
                let decodedContent = "";

                if (attachments.length > 0) {
                    decodedContent += "--- Found Attachment (presentedForm) ---\n";
                    attachments.forEach(att => {
                        decodedContent += `Type: ${att.contentType}\n`;
                        if (att.data) {
                            decodedContent += "(Contains Base64 Data - decoded would be here)\n";
                        } else if (att.url) {
                            decodedContent += `URL: ${att.url}\n`;
                        }
                    });
                } else {
                    decodedContent += "(No 'presentedForm' attachments found in JSON)\n";
                }

                // 2. Synthesize Text from metadata
                let synthesis = `Report ID: ${item.id}\n`;
                synthesis += `Test Name: ${item.code?.text || item.code?.coding?.[0]?.display || 'Unknown'}\n`;
                synthesis += `Date: ${item.effectiveDateTime || item.issued}\n`;
                synthesis += `Status: ${item.status}\n`;

                if (item.result && item.result.length > 0) {
                    synthesis += `\nIncludes Results for:\n`;
                    item.result.forEach(r => {
                        synthesis += `- ${r.display || r.reference}\n`;
                    });
                    synthesis += `\n(NOTE: Actual numerical values are inside the referenced Observation resources, not in this JSON.)\n`;
                }

                return {
                    id: item.id,
                    title: item.code?.text || "DiagnosticReport",
                    content: synthesis,
                    hasAttachments: attachments.length > 0
                };
            }).filter(Boolean);

            setReports(processed);

        } catch (e) {
            alert("Invalid JSON: " + e.message);
        }
    };

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', paddingBottom: '100px' }}>
            <h2>DiagnosticReport Source Generator</h2>
            <p>Paste your DiagnosticReport JSON below to generate a readable "Source Report".</p>

            <div style={{ display: 'flex', gap: '20px', height: '70vh' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <textarea
                        value={jsonInput}
                        onChange={(e) => setJsonInput(e.target.value)}
                        style={{
                            flex: 1,
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            padding: '10px',
                            borderRadius: '8px',
                            border: '1px solid #ccc',
                            resize: 'none'
                        }}
                    />
                    <button
                        onClick={generateReports}
                        style={{
                            marginTop: '10px',
                            padding: '12px',
                            background: '#2563eb',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                        }}
                    >
                        Generate Report
                    </button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '16px' }}>
                    {reports.length === 0 ? (
                        <div style={{ color: '#64748b', textAlign: 'center', marginTop: '50px' }}>
                            Generated reports will appear here.
                        </div>
                    ) : (
                        reports.map((report, idx) => (
                            <div key={idx} style={{
                                background: 'white',
                                padding: '20px',
                                marginBottom: '20px',
                                borderRadius: '8px',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                                borderLeft: report.hasAttachments ? '4px solid #10b981' : '4px solid #f59e0b'
                            }}>
                                <h3 style={{ marginTop: 0, color: '#333' }}>{report.title}</h3>
                                <pre style={{
                                    whiteSpace: 'pre-wrap',
                                    fontFamily: 'monospace',
                                    fontSize: '14px',
                                    color: '#475569'
                                }}>
                                    {report.content}
                                </pre>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
