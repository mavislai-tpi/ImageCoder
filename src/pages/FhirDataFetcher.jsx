import React, { useState } from 'react';

export default function FhirDataFetcher() {
    const [fhirBaseUrl, setFhirBaseUrl] = useState('https://thas.mohw.gov.tw/v/r4/fhir');
    const [authToken, setAuthToken] = useState('');
    const [resourceType, setResourceType] = useState('DiagnosticReport');
    const [category, setCategory] = useState('RAD');
    const [count, setCount] = useState(3);
    const [patientId, setPatientId] = useState('');
    const [sortByDate, setSortByDate] = useState(true);
    const [useInclude, setUseInclude] = useState(true); // 使用聰明方法
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [error, setError] = useState(null);
    const [fetchMethod, setFetchMethod] = useState(''); // 記錄使用的方法

    /**
     * 輔助函式：解碼 Base64 字串 (Browser 環境，支援中文)
     */
    const decodeBase64Browser = (base64String) => {
        try {
            const binaryString = atob(base64String);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            return new TextDecoder('utf-8').decode(bytes);
        } catch (e) {
            return `[Decode Error: ${e.message}]`;
        }
    };

    /**
     * 解析 Observation 的數值
     * Observation 的值可能藏在不同欄位，依據資料型態而定
     */
    const parseObservation = (obs) => {
        let value = "";

        if (obs.valueString) {
            value = obs.valueString;
        } else if (obs.valueQuantity) {
            value = `${obs.valueQuantity.value} ${obs.valueQuantity.unit || ''}`.trim();
        } else if (obs.valueCodeableConcept) {
            value = obs.valueCodeableConcept.text ||
                obs.valueCodeableConcept.coding?.[0]?.display ||
                'N/A';
        } else if (obs.valueInteger) {
            value = obs.valueInteger.toString();
        } else if (obs.valueBoolean !== undefined) {
            value = obs.valueBoolean ? 'Yes' : 'No';
        } else if (obs.component && obs.component.length > 0) {
            // 有些複雜的測量(如血壓)會放在 component 裡
            value = obs.component.map(c => {
                const compName = c.code?.text || c.code?.coding?.[0]?.display || 'Unknown';
                const compValue = c.valueQuantity ?
                    `${c.valueQuantity.value} ${c.valueQuantity.unit || ''}` :
                    c.valueString || 'N/A';
                return `${compName}: ${compValue}`;
            }).join(", ");
        }

        return {
            id: obs.id,
            name: obs.code?.text || obs.code?.coding?.[0]?.display || "Unknown Test",
            value: value || 'N/A',
            status: obs.status || 'N/A',
            effectiveDateTime: obs.effectiveDateTime || obs.issued || 'N/A',
            interpretation: obs.interpretation?.[0]?.text ||
                obs.interpretation?.[0]?.coding?.[0]?.display || null
        };
    };

    /**
     * 方法二（笨方法）：逐一抓取 Observations
     * 使用 Promise.all 並發抓取
     */
    const fetchObservationsIndividually = async (references, headers) => {
        console.log(`使用方法二（逐一抓取）: 準備抓取 ${references.length} 筆 Observation...`);

        const observationUrls = references.map(ref => {
            // 處理 reference 格式，有些是 "Observation/123"，有些是完整 URL
            return ref.startsWith('http') ? ref : `${fhirBaseUrl}/${ref}`;
        });

        try {
            const responses = await Promise.all(
                observationUrls.map(url =>
                    fetch(url, { headers })
                        .then(res => {
                            if (!res.ok) throw new Error(`Failed to fetch ${url}`);
                            return res.json();
                        })
                )
            );

            const parsedObservations = responses.map(obs => parseObservation(obs));
            console.log(`成功抓取 ${parsedObservations.length} 筆 Observation 詳細資料`);

            return parsedObservations;
        } catch (err) {
            console.error('逐一抓取 Observations 失敗:', err);
            return [];
        }
    };

    /**
     * 提取 DiagnosticReport 的內容
     * 現在會包含 Observation 的詳細資料
     */
    const extractDiagnosticReport = (resource, observations = []) => {
        const reportId = resource.id;
        const patientRef = resource.subject?.reference || 'N/A';
        const date = resource.effectiveDateTime || resource.issued || 'N/A';

        const extractedData = {
            reportId,
            patientId: patientRef,
            date,
            resourceType: 'DiagnosticReport',
            category: resource.category?.[0]?.coding?.[0]?.code || 'N/A',
            status: resource.status || 'N/A',
            code: resource.code?.text || resource.code?.coding?.[0]?.display || 'N/A',
            situations: []
        };

        // 情況 1: 簡單結論 (conclusion)
        if (resource.conclusion) {
            extractedData.situations.push({
                type: 'conclusion',
                label: '結論 (Conclusion)',
                contentType: 'text/plain',
                text: resource.conclusion,
                description: '醫師的印象或簡短結論'
            });
        }

        // 情況 2: 完整報告 (presentedForm)
        if (resource.presentedForm && resource.presentedForm.length > 0) {
            resource.presentedForm.forEach((attachment, index) => {
                const contentType = attachment.contentType || 'unknown';

                if (attachment.data) {
                    let text = '';
                    let isPDF = false;

                    if (contentType === 'application/pdf') {
                        text = '[PDF 檔案 - 需要 PDF 解析器才能提取文字]';
                        isPDF = true;
                    } else {
                        text = decodeBase64Browser(attachment.data);
                    }

                    extractedData.situations.push({
                        type: 'presentedForm',
                        label: `完整報告 ${index + 1} (Presented Form)`,
                        contentType,
                        text,
                        isPDF,
                        title: attachment.title || 'Untitled',
                        dataType: 'embedded',
                        description: isPDF ? 'PDF 格式報告（需要額外處理）' : '完整的報告文件（最適合 AI 分析）'
                    });
                } else if (attachment.url) {
                    extractedData.situations.push({
                        type: 'presentedForm',
                        label: `完整報告 ${index + 1} (Presented Form)`,
                        contentType,
                        url: attachment.url,
                        title: attachment.title || 'Untitled',
                        dataType: 'url',
                        description: '報告位於外部連結'
                    });
                }
            });
        }

        // 情況 3: 結構化發現 (result - Observation references)
        if (resource.result && resource.result.length > 0) {
            const references = resource.result.map(ref => ref.reference);

            // 如果有抓取到 Observation 的詳細資料，就顯示詳細內容
            if (observations.length > 0) {
                extractedData.situations.push({
                    type: 'result_detailed',
                    label: '結構化測量值 (Observations) - 詳細資料',
                    observations: observations,
                    count: observations.length,
                    description: '已自動抓取的觀察數據詳細內容（如腫瘤大小、AI 信心分數等）',
                    // 生成 AI 可用的文字格式
                    aiContext: observations.map(obs =>
                        `${obs.name}: ${obs.value}${obs.interpretation ? ` (${obs.interpretation})` : ''}`
                    ).join('\n')
                });
            } else {
                // 沒有詳細資料，只顯示參考
                extractedData.situations.push({
                    type: 'result',
                    label: '結構化測量值 (Observations) - 僅參考',
                    references: references,
                    count: references.length,
                    description: '關聯的觀察數據參考（需要額外抓取詳細內容）'
                });
            }
        }

        // 如果沒有任何內容
        if (extractedData.situations.length === 0) {
            extractedData.situations.push({
                type: 'empty',
                label: '無可用內容',
                description: '此報告沒有 conclusion、presentedForm 或 result 資料'
            });
        }

        return extractedData;
    };

    /**
     * 提取 DocumentReference 的內容（保留原有功能）
     */
    const extractDocumentReference = (resource) => {
        const extractedData = {
            reportId: resource.id,
            patientId: resource.subject?.reference || 'N/A',
            date: resource.date || 'N/A',
            resourceType: 'DocumentReference',
            status: resource.status || 'N/A',
            type: resource.type?.text || 'N/A',
            situations: []
        };

        const attachments = resource.content?.map(c => c.attachment) || [];

        attachments.forEach((attachment, index) => {
            const contentType = attachment.contentType || 'unknown';

            if (attachment.data) {
                const text = decodeBase64Browser(attachment.data);
                extractedData.situations.push({
                    type: 'attachment',
                    label: `附件 ${index + 1}`,
                    contentType,
                    text,
                    title: attachment.title || 'Untitled',
                    dataType: 'embedded'
                });
            } else if (attachment.url) {
                extractedData.situations.push({
                    type: 'attachment',
                    label: `附件 ${index + 1}`,
                    contentType,
                    url: attachment.url,
                    title: attachment.title || 'Untitled',
                    dataType: 'url'
                });
            }
        });

        return extractedData;
    };

    /**
     * 主函式：抓取並提取報告
     */
    const fetchFhirReports = async () => {
        setLoading(true);
        setError(null);
        setResults([]);
        setFetchMethod('');

        console.log(`正在連線至: ${fhirBaseUrl}...`);

        // 設定 HTTP Headers
        const headers = {
            "Content-Type": "application/fhir+json"
        };
        if (authToken) headers["Authorization"] = authToken;

        // 定義搜尋參數
        const params = new URLSearchParams({
            "_count": count.toString()
        });

        // 根據資源類型添加不同的參數
        if (resourceType === 'DiagnosticReport') {
            if (category) {
                params.append("category", category);
            }
            if (sortByDate) {
                params.append("_sort", "-date");
            }
            // 方法一（聰明方法）：使用 _include 一次抓取所有關聯的 Observations
            if (useInclude) {
                params.append("_include", "DiagnosticReport:result");
                setFetchMethod('使用 _include 參數（聰明方法）');
            } else {
                setFetchMethod('逐一抓取 Observations（笨方法）');
            }
        }

        if (patientId) {
            params.append("subject", patientId.startsWith('Patient/') ? patientId : `Patient/${patientId}`);
        }

        const url = `${fhirBaseUrl}/${resourceType}?${params}`;
        console.log('Request URL:', url);

        try {
            const response = await fetch(url, { headers });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const bundle = await response.json();

            // 檢查是否有資料
            if (!bundle.entry || bundle.entry.length === 0) {
                setError("未找到任何資料。請檢查參數設定或伺服器是否有相關資料。");
                setLoading(false);
                return;
            }

            console.log(`Bundle 包含 ${bundle.entry.length} 筆 entry`);

            const extractedResults = [];

            if (resourceType === 'DiagnosticReport' && useInclude) {
                // 方法一（聰明方法）：從 Bundle 中分離 Reports 和 Observations
                const reports = bundle.entry
                    .filter(e => e.resource.resourceType === 'DiagnosticReport')
                    .map(e => e.resource);

                const observations = bundle.entry
                    .filter(e => e.resource.resourceType === 'Observation')
                    .map(e => e.resource);

                console.log(`找到 ${reports.length} 筆 DiagnosticReport`);
                console.log(`自動附帶 ${observations.length} 筆 Observation`);

                // 為每個 Report 配對其對應的 Observations
                for (const report of reports) {
                    const reportObsRefs = report.result?.map(r => r.reference.split('/')[1]) || [];
                    const matchedObs = observations
                        .filter(obs => reportObsRefs.includes(obs.id))
                        .map(obs => parseObservation(obs));

                    const extractedData = extractDiagnosticReport(report, matchedObs);
                    extractedResults.push(extractedData);
                }

            } else if (resourceType === 'DiagnosticReport' && !useInclude) {
                // 方法二（笨方法）：先取得 Reports，再逐一抓取 Observations
                const reports = bundle.entry.map(e => e.resource);
                console.log(`找到 ${reports.length} 筆 DiagnosticReport，準備逐一抓取 Observations...`);

                for (const report of reports) {
                    let observations = [];

                    if (report.result && report.result.length > 0) {
                        const references = report.result.map(r => r.reference);
                        observations = await fetchObservationsIndividually(references, headers);
                    }

                    const extractedData = extractDiagnosticReport(report, observations);
                    extractedResults.push(extractedData);
                }

            } else if (resourceType === 'DocumentReference') {
                // DocumentReference 的處理
                for (const entry of bundle.entry) {
                    const resource = entry.resource;
                    const extractedData = extractDocumentReference(resource);
                    extractedResults.push(extractedData);
                }
            } else {
                // 其他資源類型的基本處理
                for (const entry of bundle.entry) {
                    const resource = entry.resource;
                    extractedResults.push({
                        reportId: resource.id,
                        resourceType: resourceType,
                        rawData: JSON.stringify(resource, null, 2)
                    });
                }
            }

            setResults(extractedResults);
            setLoading(false);

        } catch (err) {
            console.error("發生錯誤:", err);
            setError(err.message);
            setLoading(false);
        }
    };

    return (
        <div style={{
            width: '100%',
            minHeight: '100vh',
            background: 'var(--bg-color)',
            padding: '32px'
        }}>
            <div style={{
                maxWidth: '1400px',
                margin: '0 auto'
            }}>
                {/* Header */}
                <div style={{
                    marginBottom: '32px'
                }}>
                    <h1 style={{
                        fontSize: '2rem',
                        fontWeight: '700',
                        color: 'var(--text-dark)',
                        marginBottom: '8px'
                    }}>
                        FHIR 影像分析結果驗證工具
                    </h1>
                    <p style={{
                        fontSize: '1rem',
                        color: 'var(--text-muted)'
                    }}>
                        專門用於抓取 DiagnosticReport（影像分析結果）並自動取得關聯的 Observation 詳細資料
                    </p>
                </div>

                {/* Configuration Panel */}
                <div style={{
                    background: 'white',
                    borderRadius: '12px',
                    padding: '24px',
                    boxShadow: 'var(--shadow-md)',
                    marginBottom: '24px'
                }}>
                    <h2 style={{
                        fontSize: '1.25rem',
                        fontWeight: '600',
                        color: 'var(--text-dark)',
                        marginBottom: '20px'
                    }}>
                        設定參數
                    </h2>

                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                        gap: '16px'
                    }}>
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                color: 'var(--text-dark)',
                                marginBottom: '6px'
                            }}>
                                FHIR Base URL
                            </label>
                            <input
                                type="text"
                                value={fhirBaseUrl}
                                onChange={(e) => setFhirBaseUrl(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                color: 'var(--text-dark)',
                                marginBottom: '6px'
                            }}>
                                Authorization Token (選填)
                            </label>
                            <input
                                type="text"
                                value={authToken}
                                onChange={(e) => setAuthToken(e.target.value)}
                                placeholder="Bearer <token>"
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                color: 'var(--text-dark)',
                                marginBottom: '6px'
                            }}>
                                Resource Type
                            </label>
                            <select
                                value={resourceType}
                                onChange={(e) => setResourceType(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem',
                                    boxSizing: 'border-box'
                                }}
                            >
                                <option value="DiagnosticReport">DiagnosticReport (影像分析結果)</option>
                                <option value="DocumentReference">DocumentReference (文件參考)</option>
                                <option value="Observation">Observation (觀察數據)</option>
                            </select>
                        </div>

                        {resourceType === 'DiagnosticReport' && (
                            <div>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '500',
                                    color: 'var(--text-dark)',
                                    marginBottom: '6px'
                                }}>
                                    Category (類別)
                                </label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: '6px',
                                        fontSize: '0.875rem',
                                        boxSizing: 'border-box'
                                    }}
                                >
                                    <option value="">全部</option>
                                    <option value="RAD">RAD (放射科)</option>
                                    <option value="LAB">LAB (檢驗科)</option>
                                    <option value="PATH">PATH (病理科)</option>
                                </select>
                            </div>
                        )}

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                color: 'var(--text-dark)',
                                marginBottom: '6px'
                            }}>
                                Patient ID (選填)
                            </label>
                            <input
                                type="text"
                                value={patientId}
                                onChange={(e) => setPatientId(e.target.value)}
                                placeholder="12345 或 Patient/12345"
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                color: 'var(--text-dark)',
                                marginBottom: '6px'
                            }}>
                                Count (筆數)
                            </label>
                            <input
                                type="number"
                                value={count}
                                onChange={(e) => setCount(parseInt(e.target.value))}
                                min="1"
                                max="100"
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    </div>

                    {/* DiagnosticReport 專用選項 */}
                    {resourceType === 'DiagnosticReport' && (
                        <div style={{
                            marginTop: '16px',
                            padding: '16px',
                            background: '#f0f9ff',
                            borderRadius: '8px',
                            border: '1px solid #bae6fd'
                        }}>
                            <h3 style={{
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                color: 'var(--text-dark)',
                                marginBottom: '12px'
                            }}>
                                DiagnosticReport 進階選項
                            </h3>

                            <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px'
                            }}>
                                <label style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontSize: '0.875rem',
                                    fontWeight: '500',
                                    color: 'var(--text-dark)',
                                    cursor: 'pointer'
                                }}>
                                    <input
                                        type="checkbox"
                                        checked={sortByDate}
                                        onChange={(e) => setSortByDate(e.target.checked)}
                                        style={{
                                            width: '18px',
                                            height: '18px',
                                            cursor: 'pointer'
                                        }}
                                    />
                                    依日期排序（最新優先）
                                </label>

                                <label style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '8px',
                                    fontSize: '0.875rem',
                                    fontWeight: '500',
                                    color: 'var(--text-dark)',
                                    cursor: 'pointer'
                                }}>
                                    <input
                                        type="checkbox"
                                        checked={useInclude}
                                        onChange={(e) => setUseInclude(e.target.checked)}
                                        style={{
                                            width: '18px',
                                            height: '18px',
                                            cursor: 'pointer',
                                            marginTop: '2px'
                                        }}
                                    />
                                    <div>
                                        <div>使用 _include 參數（聰明方法）⭐️</div>
                                        <div style={{
                                            fontSize: '0.75rem',
                                            color: 'var(--text-muted)',
                                            marginTop: '4px'
                                        }}>
                                            一次請求取得所有關聯的 Observations，速度更快且效率更高
                                        </div>
                                    </div>
                                </label>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={fetchFhirReports}
                        disabled={loading}
                        style={{
                            marginTop: '20px',
                            padding: '12px 24px',
                            background: loading ? '#ccc' : 'var(--primary-color)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '1rem',
                            fontWeight: '600',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            transition: 'all 0.2s',
                            boxShadow: loading ? 'none' : 'var(--shadow-sm)'
                        }}
                    >
                        {loading ? '載入中...' : '抓取影像分析結果'}
                    </button>

                    {fetchMethod && (
                        <div style={{
                            marginTop: '12px',
                            fontSize: '0.875rem',
                            color: 'var(--text-muted)',
                            fontStyle: 'italic'
                        }}>
                            📊 {fetchMethod}
                        </div>
                    )}
                </div>

                {/* Error Display */}
                {error && (
                    <div style={{
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        borderRadius: '12px',
                        padding: '16px',
                        marginBottom: '24px'
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                            <span style={{
                                color: '#991b1b',
                                fontWeight: '500'
                            }}>
                                錯誤: {error}
                            </span>
                        </div>
                    </div>
                )}

                {/* Results Display */}
                {results.length > 0 && (
                    <div style={{
                        background: 'white',
                        borderRadius: '12px',
                        padding: '24px',
                        boxShadow: 'var(--shadow-md)'
                    }}>
                        <h2 style={{
                            fontSize: '1.25rem',
                            fontWeight: '600',
                            color: 'var(--text-dark)',
                            marginBottom: '20px'
                        }}>
                            抓取結果 ({results.length} 筆)
                        </h2>

                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '24px'
                        }}>
                            {results.map((result, index) => (
                                <div
                                    key={index}
                                    style={{
                                        border: '2px solid var(--border-color)',
                                        borderRadius: '12px',
                                        padding: '20px',
                                        background: '#fafafa'
                                    }}
                                >
                                    {/* Report Header */}
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                        gap: '12px',
                                        marginBottom: '16px',
                                        paddingBottom: '16px',
                                        borderBottom: '1px solid var(--border-color)'
                                    }}>
                                        <div>
                                            <span style={{
                                                fontSize: '0.75rem',
                                                color: 'var(--text-muted)',
                                                textTransform: 'uppercase',
                                                fontWeight: '600'
                                            }}>
                                                Report ID
                                            </span>
                                            <div style={{
                                                fontSize: '0.875rem',
                                                color: 'var(--text-dark)',
                                                marginTop: '4px',
                                                fontWeight: '600'
                                            }}>
                                                {result.reportId}
                                            </div>
                                        </div>

                                        <div>
                                            <span style={{
                                                fontSize: '0.75rem',
                                                color: 'var(--text-muted)',
                                                textTransform: 'uppercase',
                                                fontWeight: '600'
                                            }}>
                                                Patient ID
                                            </span>
                                            <div style={{
                                                fontSize: '0.875rem',
                                                color: 'var(--text-dark)',
                                                marginTop: '4px'
                                            }}>
                                                {result.patientId}
                                            </div>
                                        </div>

                                        <div>
                                            <span style={{
                                                fontSize: '0.75rem',
                                                color: 'var(--text-muted)',
                                                textTransform: 'uppercase',
                                                fontWeight: '600'
                                            }}>
                                                Date
                                            </span>
                                            <div style={{
                                                fontSize: '0.875rem',
                                                color: 'var(--text-dark)',
                                                marginTop: '4px'
                                            }}>
                                                {result.date}
                                            </div>
                                        </div>

                                        {result.status && (
                                            <div>
                                                <span style={{
                                                    fontSize: '0.75rem',
                                                    color: 'var(--text-muted)',
                                                    textTransform: 'uppercase',
                                                    fontWeight: '600'
                                                }}>
                                                    Status
                                                </span>
                                                <div style={{
                                                    fontSize: '0.875rem',
                                                    color: 'var(--text-dark)',
                                                    marginTop: '4px'
                                                }}>
                                                    {result.status}
                                                </div>
                                            </div>
                                        )}

                                        {result.code && (
                                            <div>
                                                <span style={{
                                                    fontSize: '0.75rem',
                                                    color: 'var(--text-muted)',
                                                    textTransform: 'uppercase',
                                                    fontWeight: '600'
                                                }}>
                                                    Code
                                                </span>
                                                <div style={{
                                                    fontSize: '0.875rem',
                                                    color: 'var(--text-dark)',
                                                    marginTop: '4px'
                                                }}>
                                                    {result.code}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Situations Display */}
                                    {result.situations && result.situations.map((situation, sIndex) => (
                                        <div
                                            key={sIndex}
                                            style={{
                                                marginTop: sIndex > 0 ? '16px' : '0',
                                                padding: '16px',
                                                background: 'white',
                                                borderRadius: '8px',
                                                border: '1px solid var(--border-color)'
                                            }}
                                        >
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                marginBottom: '12px'
                                            }}>
                                                <span style={{
                                                    fontSize: '1rem',
                                                    fontWeight: '600',
                                                    color: situation.type === 'result_detailed' ? '#059669' : 'var(--primary-color)'
                                                }}>
                                                    {situation.label}
                                                </span>
                                                {situation.contentType && (
                                                    <span style={{
                                                        fontSize: '0.75rem',
                                                        padding: '2px 8px',
                                                        background: '#e0e7ff',
                                                        color: '#4338ca',
                                                        borderRadius: '4px',
                                                        fontWeight: '500'
                                                    }}>
                                                        {situation.contentType}
                                                    </span>
                                                )}
                                                {situation.type === 'result_detailed' && (
                                                    <span style={{
                                                        fontSize: '0.75rem',
                                                        padding: '2px 8px',
                                                        background: '#d1fae5',
                                                        color: '#065f46',
                                                        borderRadius: '4px',
                                                        fontWeight: '500'
                                                    }}>
                                                        已自動抓取 ⭐️
                                                    </span>
                                                )}
                                            </div>

                                            {situation.description && (
                                                <p style={{
                                                    fontSize: '0.875rem',
                                                    color: 'var(--text-muted)',
                                                    marginBottom: '12px',
                                                    fontStyle: 'italic'
                                                }}>
                                                    {situation.description}
                                                </p>
                                            )}

                                            {/* Text Content */}
                                            {situation.text && (
                                                <div style={{
                                                    padding: '12px',
                                                    background: '#f9fafb',
                                                    border: '1px solid #e5e7eb',
                                                    borderRadius: '6px',
                                                    fontSize: '0.875rem',
                                                    color: 'var(--text-dark)',
                                                    fontFamily: situation.isPDF ? 'inherit' : 'monospace',
                                                    whiteSpace: 'pre-wrap',
                                                    wordBreak: 'break-word',
                                                    maxHeight: '400px',
                                                    overflowY: 'auto'
                                                }}>
                                                    {situation.text.length > 1000
                                                        ? `${situation.text.substring(0, 1000)}...\n\n[顯示前 1000 字，完整內容共 ${situation.text.length} 字]`
                                                        : situation.text
                                                    }
                                                </div>
                                            )}

                                            {/* URL Content */}
                                            {situation.url && (
                                                <div>
                                                    <a
                                                        href={situation.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        style={{
                                                            color: 'var(--primary-color)',
                                                            textDecoration: 'underline',
                                                            fontSize: '0.875rem',
                                                            wordBreak: 'break-all'
                                                        }}
                                                    >
                                                        {situation.url}
                                                    </a>
                                                </div>
                                            )}

                                            {/* Detailed Observations */}
                                            {situation.observations && situation.observations.length > 0 && (
                                                <div>
                                                    <div style={{
                                                        marginBottom: '12px',
                                                        padding: '12px',
                                                        background: '#ecfdf5',
                                                        border: '1px solid #a7f3d0',
                                                        borderRadius: '6px'
                                                    }}>
                                                        <div style={{
                                                            fontSize: '0.875rem',
                                                            fontWeight: '600',
                                                            color: '#065f46',
                                                            marginBottom: '8px'
                                                        }}>
                                                            📋 AI 可用格式 (直接複製給 AI 分析)
                                                        </div>
                                                        <div style={{
                                                            fontSize: '0.875rem',
                                                            color: '#064e3b',
                                                            fontFamily: 'monospace',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word'
                                                        }}>
                                                            {situation.aiContext}
                                                        </div>
                                                    </div>

                                                    <div style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                                                        gap: '12px'
                                                    }}>
                                                        {situation.observations.map((obs, oIndex) => (
                                                            <div
                                                                key={oIndex}
                                                                style={{
                                                                    padding: '12px',
                                                                    background: '#f9fafb',
                                                                    border: '1px solid #e5e7eb',
                                                                    borderRadius: '6px'
                                                                }}
                                                            >
                                                                <div style={{
                                                                    fontSize: '0.75rem',
                                                                    color: 'var(--text-muted)',
                                                                    marginBottom: '4px'
                                                                }}>
                                                                    Observation/{obs.id}
                                                                </div>
                                                                <div style={{
                                                                    fontSize: '0.875rem',
                                                                    fontWeight: '600',
                                                                    color: 'var(--text-dark)',
                                                                    marginBottom: '4px'
                                                                }}>
                                                                    {obs.name}
                                                                </div>
                                                                <div style={{
                                                                    fontSize: '1rem',
                                                                    color: '#059669',
                                                                    fontWeight: '600',
                                                                    marginBottom: '8px'
                                                                }}>
                                                                    {obs.value}
                                                                </div>
                                                                {obs.interpretation && (
                                                                    <div style={{
                                                                        fontSize: '0.75rem',
                                                                        color: 'var(--text-muted)',
                                                                        fontStyle: 'italic'
                                                                    }}>
                                                                        {obs.interpretation}
                                                                    </div>
                                                                )}
                                                                <div style={{
                                                                    fontSize: '0.75rem',
                                                                    color: 'var(--text-muted)',
                                                                    marginTop: '4px'
                                                                }}>
                                                                    Status: {obs.status}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Observation References (fallback) */}
                                            {situation.references && (
                                                <div>
                                                    <p style={{
                                                        fontSize: '0.875rem',
                                                        color: 'var(--text-dark)',
                                                        marginBottom: '8px'
                                                    }}>
                                                        共 {situation.count} 筆關聯的 Observation:
                                                    </p>
                                                    <ul style={{
                                                        margin: 0,
                                                        paddingLeft: '20px',
                                                        fontSize: '0.875rem',
                                                        color: 'var(--text-muted)'
                                                    }}>
                                                        {situation.references.map((ref, rIndex) => (
                                                            <li key={rIndex}>{ref}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
