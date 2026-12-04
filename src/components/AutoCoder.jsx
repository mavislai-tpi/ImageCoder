import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { mockImagingReports } from '../mockData';

// 預設與常數
const CUSTOM_INPUT_ID = 'custom';
const DEFAULT_SERVICE = 'mock';
const DEFAULT_DIFY_URL = 'http://localhost/v1/chat-messages';
const DEFAULT_DIFY_KEY = '';
const DEFAULT_DIGI_URL = 'https://localhost/ai/imgItem';

// Base64 解碼函式
const decodeBase64 = (base64String) => {
    try {
        const binaryString = atob(base64String);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
        return `[解碼錯誤: ${e.message}]`;
    }
};

// 格式化 Observation 為可讀文字
const formatObservation = (obs) => {
    const name = obs.code?.text || obs.code?.coding?.[0]?.display || 'Unknown';
    let value = '';

    if (obs.valueQuantity) {
        value = `${obs.valueQuantity.value} ${obs.valueQuantity.unit || ''}`;
    } else if (obs.valueString) {
        value = obs.valueString;
    } else if (obs.valueCodeableConcept) {
        value = obs.valueCodeableConcept.text || obs.valueCodeableConcept.coding?.[0]?.display || '';
    } else if (obs.component) {
        // 處理多組件 Observation (如血壓)
        value = obs.component.map(c => {
            const cName = c.code?.text || c.code?.coding?.[0]?.display || '';
            const cVal = c.valueQuantity ? `${c.valueQuantity.value} ${c.valueQuantity.unit || ''}` : '';
            return `${cName}: ${cVal}`;
        }).join(', ');
    }

    const interpretation = obs.interpretation?.[0]?.coding?.[0]?.display || '';
    const refRange = obs.referenceRange?.[0];
    const rangeText = refRange ? `(參考範圍: ${refRange.low?.value || ''}${refRange.low?.unit || ''} - ${refRange.high?.value || ''}${refRange.high?.unit || ''})` : '';

    return `${name}: ${value} ${interpretation} ${rangeText}`.trim();
};

// 格式化 FHIR DiagnosticReport 為 AutoCoder 格式
const formatFhirReport = (report) => {
    let content = '';

    // 1. 優先使用 presentedForm 的 Base64 內容
    if (report.presentedForm?.length > 0) {
        const attachment = report.presentedForm[0];
        if (attachment.data) {
            const decoded = decodeBase64(attachment.data);
            if (!decoded.startsWith('[解碼錯誤')) {
                content = decoded;
            }
        }
    }

    // 2. 其次使用 conclusion
    if (!content && report.conclusion) {
        content = report.conclusion;
    }

    // 3. 如果有 _observations (已取得的 Observation 資料)，格式化顯示
    if (report._observations && report._observations.length > 0) {
        const obsContent = report._observations.map(formatObservation).join('\n');
        if (content) {
            content += '\n\n--- Observation 數值 ---\n' + obsContent;
        } else {
            content = '--- Observation 數值 ---\n' + obsContent;
        }
    }

    // 4. 如果只有 result 參考但沒有 _observations，標註
    if (!content && report.result?.length > 0 && !report._observations) {
        content = `[此報告包含 ${report.result.length} 個 Observation 參考，需使用 FHIR Inspector 查看詳細內容]`;
    }

    // 5. 如果都沒有，顯示基本資訊
    if (!content) {
        content = `報告 ID: ${report.id}\n狀態: ${report.status || 'N/A'}\n類別: ${report.category?.[0]?.coding?.[0]?.display || 'N/A'}`;
    }

    const title = report.code?.text || report.code?.coding?.[0]?.display || 'Imaging Report';
    const date = report.effectiveDateTime?.split('T')[0] || report.issued?.split('T')[0] || '';

    return {
        id: `fhir-${report.id}`,
        title: `[FHIR] ${title}${date ? ` (${date})` : ''}`,
        conclusion: content,
        source: 'fhir',
        rawResource: report
    };
};

export default function AutoCoder({ diagnosticReports = [] }) {
    const location = useLocation();

    // 預設與常數
    const [reportList, setReportList] = useState(mockImagingReports);
    const [selectedReportId, setSelectedReportId] = useState(mockImagingReports[0].id);
    const [customInput, setCustomInput] = useState('');
    const [codingResult, setCodingResult] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // AI 服務類型與設定
    const [aiServiceType, setAiServiceType] = useState(() => localStorage.getItem('ai_service_type') || DEFAULT_SERVICE);

    // Dify 設定
    const [difyUrl, setDifyUrl] = useState(() => localStorage.getItem('dify_url') || DEFAULT_DIFY_URL);
    const [difyApiKey, setDifyApiKey] = useState(() => localStorage.getItem('dify_api_key') || DEFAULT_DIFY_KEY);

    // digiRunner AI Proxy 設定
    const [digiUrl, setDigiUrl] = useState(() => localStorage.getItem('digi_url') || DEFAULT_DIGI_URL);
    const [clientId, setClientId] = useState(() => localStorage.getItem('digi_client_id') || '');
    const [clientPassword, setClientPassword] = useState(() => localStorage.getItem('digi_client_password') || '');

    const [showSettings, setShowSettings] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false); // 新增：最大化狀態

    // 暫存設定（彈窗編輯用）
    const [tempService, setTempService] = useState(aiServiceType);
    const [tempDifyUrl, setTempDifyUrl] = useState(difyUrl);
    const [tempDifyKey, setTempDifyKey] = useState(difyApiKey);
    const [tempDigiUrl, setTempDigiUrl] = useState(digiUrl);
    const [tempClientId, setTempClientId] = useState(clientId);
    const [tempClientPassword, setTempClientPassword] = useState(clientPassword);

    const isCustomMode = selectedReportId === CUSTOM_INPUT_ID;

    // 處理從 props 傳入的 FHIR DiagnosticReports
    useEffect(() => {
        if (diagnosticReports && diagnosticReports.length > 0) {
            console.log("AutoCoder received diagnosticReports from props:", diagnosticReports.length);
            const formattedReports = diagnosticReports.map(formatFhirReport);

            setReportList(prev => {
                // 保留 mock 資料，移除舊的 FHIR 報告，加入新的
                const nonFhir = prev.filter(r => r.source !== 'fhir');
                return [...nonFhir, ...formattedReports];
            });

            // 如果有 FHIR 報告，自動選擇第一個
            if (formattedReports.length > 0) {
                setSelectedReportId(formattedReports[0].id);
            }
        }
    }, [diagnosticReports]);

    // Check for imported reports from FhirDataFetcher (保留向後相容)
    useEffect(() => {
        // Handle single report import (Backward compatibility or single import)
        if (location.state?.importedReport) {
            console.log("AutoCoder received single imported report.");
            setSelectedReportId(CUSTOM_INPUT_ID);
            setCustomInput(location.state.importedReport);
        }

        // Handle multiple reports import
        if (location.state?.importedReports) {
            // console.log("AutoCoder received multiple imported reports:", location.state.importedReports);
            const newReports = location.state.importedReports;

            setReportList(prev => {
                // Filter out existing FHIR reports to avoid duplicates if re-importing
                const nonFhir = prev.filter(r => r.source !== 'fhir');
                return [...nonFhir, ...newReports];
            });

            if (location.state.autoSelectId) {
                setSelectedReportId(location.state.autoSelectId);
            }
        }
    }, [location.state]);

    const getCurrentReportText = () => {
        if (isCustomMode) {
            return customInput.trim();
        }
        const report = reportList.find(r => r.id === selectedReportId);
        // 如果是 FHIR 報告，內容存在 conclusion (我們在格式化時放進去的)，或是原有的 conclusion
        return report?.conclusion || '';
    };

    const handleAnalyze = async () => {
        const reportText = getCurrentReportText();

        if (!reportText) {
            setError('請先選擇報告或輸入自訂內容');
            return;
        }

        setLoading(true);
        setError(null);
        setCodingResult("");

        try {
            if (aiServiceType === 'mock') {
                const currentReport = reportList.find(r => r.id === selectedReportId);
                const isRealReport = currentReport?.source === 'fhir';

                if (isRealReport) {
                    const notice = "⚠️ AI analysis is currently set to \"Mock mode\" and cannot perform dynamic analysis on real FHIR reports. Please click the settings icon ⚙️ in the top right corner to switch to Dify or digiRunner AI service, and complete the API Key configuration before trying again.";
                    let currentPos = 0;
                    return new Promise((resolve) => {
                        const interval = setInterval(() => {
                            if (currentPos < notice.length) {
                                setCodingResult((prev) => prev + notice[currentPos]);
                                currentPos++;
                            } else {
                                clearInterval(interval);
                                resolve();
                            }
                        }, 20);
                    });
                }
                await simulateMockAnalysis(reportText);
            } else if (aiServiceType === 'dify') {
                await executeDifyAnalysis(reportText);
            } else if (aiServiceType === 'digiai') {
                await executeDigiAIAnalysis(reportText);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // --- 各服務實作邏輯 ---

    const simulateMockAnalysis = async (text) => {
        let mockResponse;

        if (text.includes("33070A_CT-ABDOMEN&PELVIS")) {
            mockResponse = `| ICD-10-PCS | 英文程序名稱 | 中文程序名稱 | 符合機率 | 影像類型 | 解剖部位 | 特殊檢查方式 | 符合原因說明 |
|------------|-------------------------------------|---------------------|----------|---------|--------------------|--------------|--------------------------------------------------------------|
| BB24ZZZ    | Computerized Tomography (CT Scan) of Bilateral Lungs | 雙側肺臟電腦斷層掃描 | 75%      | CT Scan | Bilateral Lungs    | Without Contrast | 影像類型完全匹配，解剖部位為雙側肺臟，報告中有雙側肺部新結節疑似轉移，非增強CT符合特殊檢查方式 |
| BP2TZZZ    | Computerized Tomography (CT Scan) of Right Upper Extremity | 右上肢電腦斷層掃描   | 30%      | CT Scan | Right Upper Extremity | Without Contrast | 影像類型匹配，但解剖部位與報告無關，僅作參考                           |
| BP2EZZZ    | Computerized Tomography (CT Scan) of Right Upper Arm | 右上臂電腦斷層掃描   | 30%      | CT Scan | Right Upper Arm    | Without Contrast | 影像類型匹配，但解剖部位與報告無關，僅作參考                           |

### 配對說明：
- 報告為腹部及胸部CT無顯影劑掃描，主要描述包括雙側肺部結節病灶，右上肺葉最大結節5.7mm，以及多處腹部與盆腔病灶。
- 知識庫中無腹部或盆腔CT掃描的具體ICD-10-PCS碼，僅有雙側肺臟及右上肢相關CT碼。
- 因此，符合條件僅有「雙側肺臟電腦斷層掃描」BB24ZZZ可部分涵蓋胸部肺部病灶檢查，符合機率較高（75%）。
- 其他右上肢相關碼因解剖部位不符，符合度低（30%），僅供參考。
- 未找到腹部及盆腔CT的精確ICD-10-PCS碼，建議擴大搜尋關鍵字如「Abdomen CT」「Pelvis CT」或查詢更完整的ICD-10-PCS資料庫。

### 建議：
- 若需精確編碼腹部及盆腔CT掃描，應尋找包含「Abdomen & Pelvis CT」之專用ICD-10-PCS碼。
- 可使用更完整的ICD-10-PCS資料庫或醫院內部編碼系統輔助。`;
        } else if (text.includes("33070D_CT-CHEST")) {
            mockResponse = `| ICD-10-PCS | 英文程序名稱 | 中文程序名稱 | 符合機率 | 影像類型 | 解剖部位 | 特殊檢查方式 | 符合原因說明 |
|------------|-----------------------------------|---------------------|----------|---------|--------------------|--------------|--------------------------------------------------------------|
| BB24ZZZ    | Computerized Tomography (CT Scan) of Bilateral Lungs | 雙側肺臟電腦斷層掃描 | 85%      | CT Scan | Lungs (Bilateral)  | Without Contrast | 影像類型完全匹配；解剖部位肺臟雙側相符；報告為胸部CT且無顯影劑使用。 |
| B32TZZZ    | Computerized Tomography (CT Scan) of Left Pulmonary Artery | 左肺動脈電腦斷層掃描 | 50%      | CT Scan | Left Pulmonary Artery | Without Contrast | 影像類型匹配；左肺動脈為肺部相關主要血管，報告中肺部病變涉及左側肺，故次佳配對。 |

### 說明：
- 報告為胸部CT檢查，明確為無靜脈注射顯影劑 (without IV contrast)。
- 病灶涉及雙側肺部 (LUL、LLL、RUL、RML、RLL 節點及肺部變化)，故雙側肺部CT最為符合。
- 左肺動脈CT掃描與報告肺部影像相關但未明確指出血管掃描，故配對度較低。
- 其他部位如乳房並無對應CT掃描程序碼，且本報告焦點為胸部肺部評估。

### 建議：
- 若需更精確乳房或胸部軟組織CT掃描編碼，建議擴充搜尋範圍或使用其他診斷相關檢查代碼。`;
        } else {
            mockResponse = `[MOCK AI RESPONSE]\nBased on the report: "${text.substring(0, 50)}...", here are the recommended codes:\n\n1. ICD-10: R93.1 (Abnormal findings on diagnostic imaging of heart and coronary circulation)\n2. SNOMED: 251000002 (Normal heart size)\n3. LOINC: 24647-0 (Chest X-ray)\n\nNote: This is a simulation for testing purposes.`;
        }

        let currentPos = 0;
        const speed = 5; // 加快打字速度

        return new Promise((resolve) => {
            const interval = setInterval(() => {
                if (currentPos < mockResponse.length) {
                    setCodingResult((prev) => prev + mockResponse[currentPos]);
                    currentPos++;
                } else {
                    clearInterval(interval);
                    resolve();
                }
            }, speed);
        });
    };

    const executeDifyAnalysis = async (reportText) => {
        const getNormalizedUrl = (url) => {
            if (!url) return '';
            let normalized = url.trim().replace(/\/+$/, "");

            if (!normalized.startsWith('http') && !normalized.startsWith('/')) {
                return normalized;
            }

            // 如果已經包含常見 endpoint，或者已經是相對路徑，直接回傳
            if (normalized.includes('/chat-messages') ||
                normalized.includes('/completion-messages') ||
                normalized.includes('/workflows/run') ||
                normalized.startsWith('/')) {
                return normalized;
            }

            // 預設補上完整路徑 (如果使用者只輸入到 base)
            if (!normalized.endsWith('/v1')) {
                normalized += '/v1';
            }
            normalized += '/chat-messages';
            return normalized;
        };

        const apiUrl = getNormalizedUrl(difyUrl);

        // 使用動態代理避開 CORS
        const useProxy = apiUrl.startsWith('http');
        const finalUrl = useProxy ? '/api/proxy' : apiUrl;
        const extraHeaders = useProxy ? { 'x-target-url': apiUrl } : {};

        const response = await fetch(finalUrl, {
            method: 'POST',
            headers: {
                ...extraHeaders,
                'Authorization': `Bearer ${difyApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                inputs: {},
                query: reportText,
                response_mode: "streaming",
                user: "ImageCoder-Dify"
            })
        });

        if (!response.ok) throw new Error(`Dify API Error: ${response.status}`);
        await processStreamingResponse(response);
    };

    // 輔助函式：解析並渲染 Markdown 表格與文字
    const MarkdownRenderer = ({ content }) => {
        if (!content) return null;

        const lines = content.split('\n');
        const elements = [];
        let currentTable = null;
        let currentList = null;

        const renderTable = (tableData, key) => {
            if (!tableData || tableData.headers.length === 0) return null;
            return (
                <table key={key} className="ai-table">
                    <thead>
                        <tr>
                            {tableData.headers.map((h, i) => <th key={i}>{h.trim()}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {tableData.rows.map((row, i) => (
                            <tr key={i}>
                                {row.map((cell, j) => <td key={j}>{cell.trim()}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        };

        const renderList = (listItems, key) => {
            if (!listItems || listItems.length === 0) return null;
            return (
                <ul key={key}>
                    {listItems.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
            );
        };

        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            const trimmedLine = line ? line.trim() : "";

            // --- 表格偵測 ---
            if (trimmedLine.startsWith('|') || (trimmedLine.includes('|') && !trimmedLine.startsWith('#') && !trimmedLine.startsWith('-'))) {
                if (currentList) {
                    elements.push(renderList(currentList, `list-${i}`));
                    currentList = null;
                }

                if (trimmedLine.includes('---')) {
                    i++;
                    continue;
                }

                if (!currentTable) {
                    currentTable = { headers: [], rows: [] };
                    currentTable.headers = trimmedLine.split('|').filter(s => s.trim() !== '');
                    i++;
                    if (i < lines.length && lines[i].includes('---')) i++;
                    continue;
                } else {
                    const cells = trimmedLine.split('|').filter((s, idx, arr) => {
                        const isFirstEmpty = idx === 0 && s === '';
                        const isLastEmpty = idx === arr.length - 1 && s === '';
                        return !(isFirstEmpty || isLastEmpty);
                    });
                    currentTable.rows.push(cells);
                    i++;
                    continue;
                }
            }

            // --- 列表偵測 (支援 - 或 * 開頭) ---
            else if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
                if (currentTable) {
                    elements.push(renderTable(currentTable, `table-${i}`));
                    currentTable = null;
                }

                if (!currentList) currentList = [];
                currentList.push(trimmedLine.substring(2));
                i++;
                continue;
            }

            // --- 其他 (標題、段落、空行) ---
            else {
                // 清理先前的表格或列表
                if (currentTable) {
                    elements.push(renderTable(currentTable, `table-${i}`));
                    currentTable = null;
                }
                if (currentList) {
                    elements.push(renderList(currentList, `list-${i}`));
                    currentList = null;
                }

                if (trimmedLine !== '') {
                    const headerMatch = trimmedLine.match(/^(#{1,6})\s+(.*)$/);
                    if (headerMatch) {
                        const level = headerMatch[1].length;
                        const text = headerMatch[2];
                        const Tag = `h${Math.min(level + 2, 6)}`;
                        elements.push(<Tag key={`h-${i}`} className="ai-header">{text}</Tag>);
                    } else {
                        // 處理一般段落，若內容包含 undefined 字串則移除 (防呆)
                        const cleanLine = trimmedLine.replace(/undefined/g, "").trim();
                        if (cleanLine) {
                            elements.push(<p key={`p-${i}`}>{cleanLine}</p>);
                        }
                    }
                } else {
                    elements.push(<br key={`br-${i}`} />);
                }
                i++;
            }
        }

        // 結束後剩餘的渲染
        if (currentTable) elements.push(renderTable(currentTable, 'table-final'));
        if (currentList) elements.push(renderList(currentList, 'list-final'));

        return <>{elements}</>;
    };

    const executeDigiAIAnalysis = async (reportText) => {
        const targetDigiUrl = digiUrl.trim();

        // Step 1: Get Token
        let tokenUrl;
        if (targetDigiUrl.startsWith('/')) {
            // 從相對路徑中提取 proxy base (例如 /api/digiai)
            const parts = targetDigiUrl.split('/');
            const proxyBase = parts.slice(0, 3).join('/'); // 取前三段 ['', 'api', 'digiai']
            tokenUrl = `${proxyBase}/oauth/token`;
        } else {
            try {
                tokenUrl = new URL(targetDigiUrl).origin + '/oauth/token';
            } catch (e) {
                tokenUrl = targetDigiUrl.replace(/\/v1.*$/, "") + '/oauth/token';
            }
        }

        // 帳密的方式為兩層式 base64(ID:base64(password))
        const innerPass = btoa(clientPassword);
        const authHeader = `Basic ${btoa(clientId + ":" + innerPass)}`;

        // 使用動態代理獲取 Token
        const useTokenProxy = tokenUrl.startsWith('http');
        const finalTokenUrl = useTokenProxy ? '/api/proxy' : tokenUrl;
        const tokenHeaders = {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': authHeader
        };
        if (useTokenProxy) {
            tokenHeaders['x-target-url'] = tokenUrl;
        }

        const tokenResponse = await fetch(finalTokenUrl, {
            method: 'POST',
            headers: tokenHeaders,
            body: 'grant_type=client_credentials'
        });

        if (!tokenResponse.ok) throw new Error(`digiAI Token Error: ${tokenResponse.status}`);
        const tokenData = await tokenResponse.json();
        const token = tokenData.access_token;

        // Step 2: Call Analysis
        const useProxy = targetDigiUrl.startsWith('http');
        const finalUrl = useProxy ? '/api/proxy' : targetDigiUrl;
        const extraHeaders = useProxy ? { 'x-target-url': targetDigiUrl } : {};

        const response = await fetch(finalUrl, {
            method: 'POST',
            headers: {
                ...extraHeaders,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                inputs: {},
                query: reportText,
                response_mode: "streaming",
                conversation_id: "",
                user: "ImageCoder-digiRunner",
                files: [],
                parent_message_id: null
            })
        });

        if (!response.ok) throw new Error(`digiAI API Error: ${response.status}`);
        await processStreamingResponse(response);
    };

    const processStreamingResponse = async (response) => {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let done = false;
        let buffer = ''; // 用於存放不完整的行

        while (!done) {
            const { value, done: doneReading } = await reader.read();
            done = doneReading;

            // 將新讀取的 chunk 加入 buffer
            buffer += decoder.decode(value || new Uint8Array(), { stream: !doneReading });

            // 依行拆分 buffer
            const lines = buffer.split('\n');

            // 最後一行可能是不完整的，保留在 buffer 中
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (!trimmedLine) continue;

                if (trimmedLine.startsWith('data:')) {
                    const jsonStr = trimmedLine.replace('data:', '').trim();
                    if (jsonStr && jsonStr !== '[DONE]') {
                        try {
                            const data = JSON.parse(jsonStr);
                            if (data.event === 'message' || data.event === 'agent_message') {
                                if (data.answer) {
                                    setCodingResult((prev) => prev + data.answer);
                                }
                            }
                        } catch (e) {
                            console.warn("Failed to parse an AI response line.", e.name);
                        }
                    }
                }
            }
        }
    };

    const handleReportChange = (e) => {
        setSelectedReportId(e.target.value);
        setCodingResult(""); // 清除之前的結果
    };

    const saveSettings = () => {
        setAiServiceType(tempService);
        setDifyUrl(tempDifyUrl);
        setDifyApiKey(tempDifyKey);
        setDigiUrl(tempDigiUrl);
        setClientId(tempClientId);
        setClientPassword(tempClientPassword);

        localStorage.setItem('ai_service_type', tempService);
        localStorage.setItem('dify_url', tempDifyUrl);
        localStorage.setItem('dify_api_key', tempDifyKey);
        localStorage.setItem('digi_url', tempDigiUrl);
        localStorage.setItem('digi_client_id', tempClientId);
        localStorage.setItem('digi_client_password', tempClientPassword);

        setShowSettings(false);
    };

    return (
        <div className="card fade-in">
            <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span>Imaging Report Coding Workbench</span>
                    {/* FHIR 資料讀取狀態提示 - 顯示在標題旁 */}
                    {diagnosticReports !== undefined && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: '500',
                            background: diagnosticReports.length > 0 ? '#dcfce7' : '#fef9c3',
                            color: diagnosticReports.length > 0 ? '#166534' : '#854d0e'
                        }}>
                            {diagnosticReports.length > 0
                                ? `${diagnosticReports.length} FHIR Report${diagnosticReports.length > 1 ? 's' : ''} Loaded`
                                : 'No Imaging Reports'}
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                        className="btn-icon"
                        onClick={() => {
                            setTempService(aiServiceType);
                            setTempDifyUrl(difyUrl);
                            setTempDifyKey(difyApiKey);
                            setTempDigiUrl(digiUrl);
                            setTempClientId(clientId);
                            setTempClientPassword(clientPassword);
                            setShowSettings(true);
                        }}
                        title="AI Analysis Settings"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3"></circle>
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                        </svg>
                    </button>
                    <button
                        className="btn-icon"
                        onClick={() => setShowHelp(true)}
                        title="Setup Instructions"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                        </svg>
                    </button>
                </div>
            </div>

            <div className="card-body">
                {/* 狀態提示區 */}
                {error && (
                    <div style={{
                        padding: '12px 16px',
                        color: 'var(--error-color)',
                        background: 'var(--error-bg)',
                        borderRadius: '6px',
                        marginBottom: '16px',
                        border: '1px solid #fecaca',
                        fontSize: '0.875rem',
                        fontWeight: '500'
                    }}>
                        <strong>Error:</strong> {error}
                    </div>
                )}

                {/* 核心 UI：左右對照佈局 */}
                <div className="split-container">

                    {/* 左側：原始報告 */}
                    <div className="split-panel">
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: '12px',
                            flexWrap: 'wrap',
                            gap: '8px',
                            height: '48px' // 固定標頭高度
                        }}>
                            <h4 style={{
                                margin: 0,
                                color: 'var(--text-dark)',
                                fontSize: '0.8125rem',
                                fontWeight: '600',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                            }}>
                                Source Report
                            </h4>
                            {/* 報告選擇下拉選單 */}
                            <select
                                value={selectedReportId}
                                onChange={handleReportChange}
                                style={{
                                    padding: '8px 12px',
                                    borderRadius: '6px',
                                    border: '1px solid var(--border-color)',
                                    background: 'white',
                                    fontSize: '0.8125rem',
                                    color: 'var(--text-dark)',
                                    cursor: 'pointer',
                                    minWidth: '200px',
                                    outline: 'none',
                                    transition: 'border-color 0.2s, box-shadow 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.borderColor = 'var(--primary-color)';
                                    e.target.style.boxShadow = '0 0 0 3px rgba(0, 86, 179, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.borderColor = 'var(--border-color)';
                                    e.target.style.boxShadow = 'none';
                                }}
                            >
                                {reportList.map(report => (
                                    <option key={report.id} value={report.id}>
                                        {report.title}
                                    </option>
                                ))}
                                <option value={CUSTOM_INPUT_ID}>Custom Input...</option>
                            </select>
                        </div>

                        {isCustomMode ? (
                            <textarea
                                value={customInput}
                                onChange={(e) => setCustomInput(e.target.value)}
                                placeholder="Enter imaging report content here..."
                                style={{
                                    width: '100%',
                                    height: '550px',
                                    padding: '16px',
                                    borderRadius: '6px',
                                    border: '1px solid var(--border-color)',
                                    fontFamily: "'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace",
                                    fontSize: '0.875rem',
                                    lineHeight: '1.7',
                                    resize: 'none',
                                    outline: 'none',
                                    transition: 'border-color 0.2s, box-shadow 0.2s',
                                    boxSizing: 'border-box',
                                    overflowY: 'auto'
                                }}
                                onFocus={(e) => {
                                    e.target.style.borderColor = 'var(--primary-color)';
                                    e.target.style.boxShadow = '0 0 0 3px rgba(0, 86, 179, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.borderColor = 'var(--border-color)';
                                    e.target.style.boxShadow = 'none';
                                }}
                            />
                        ) : (
                            <div className="report-paper">
                                {getCurrentReportText()}
                            </div>
                        )}
                    </div>

                    {/* 右側：AI 結果 */}
                    <div className="split-panel">
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: '12px',
                            height: '48px' // 固定標頭高度
                        }}>
                            <h4 style={{
                                margin: 0,
                                color: 'var(--accent-color)',
                                fontSize: '0.8125rem',
                                fontWeight: '600',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                            }}>
                                AI Prediction
                            </h4>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => setIsMaximized(true)}
                                    title="Maximize"
                                    style={{
                                        padding: '6px 10px',
                                        fontSize: '0.8125rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px'
                                    }}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="15 3 21 3 21 9"></polyline>
                                        <polyline points="9 21 3 21 3 15"></polyline>
                                        <line x1="21" y1="3" x2="14" y2="10"></line>
                                        <line x1="3" y1="21" x2="10" y2="14"></line>
                                    </svg>
                                    Enlarge
                                </button>
                                <button
                                    className={`btn-ai-action ${loading ? 'loading' : ''}`}
                                    onClick={handleAnalyze}
                                    disabled={loading || (isCustomMode && !customInput.trim())}
                                >
                                    <div className="ai-icon-container">
                                        <img src={`${import.meta.env.BASE_URL}ImageCoder.png`} alt="AI Avatar" className="ai-avatar" />
                                    </div>
                                    <span className="btn-text">
                                        {loading ? "ImageCoder is thinking" : "Analyze with ImageCoder"}
                                    </span>
                                </button>
                            </div>
                        </div>
                        {codingResult ? (
                            <div className="ai-result-box">
                                <MarkdownRenderer content={codingResult} />
                                {/* 打字機游標效果 */}
                                {loading && <span style={{ animation: 'blink 1s infinite', marginLeft: '4px' }}>▍</span>}
                            </div>
                        ) : (
                            <div style={{
                                height: '550px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                background: '#f8fafc',
                                border: '1px dashed #d1d5db',
                                borderRadius: '6px',
                                color: '#64748b',
                                textAlign: 'center',
                                padding: '24px',
                                boxSizing: 'border-box'
                            }}>
                                {loading ? (
                                    <>
                                        <span style={{ fontWeight: '500' }}>Analyzing report content...</span>
                                    </>
                                ) : (
                                    <>
                                        <span style={{ fontWeight: '500', color: 'var(--text-gray)' }}>
                                            Ready for Analysis
                                        </span>
                                        <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                                            Click "Analyze with ImageCoder" to generate coding suggestions
                                        </span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 設定彈窗 */}
            {showSettings && (
                <div className="modal-overlay">
                    <div className="modal-content" style={{ maxWidth: '450px' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '20px', color: 'var(--primary-color)' }}>
                            AI Analysis Settings
                        </h3>

                        {/* 服務分頁/切換 */}
                        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', background: '#f1f5f9', padding: '4px', borderRadius: '8px' }}>
                            {['mock', 'dify', 'digiai'].map(service => (
                                <button
                                    key={service}
                                    onClick={() => setTempService(service)}
                                    style={{
                                        flex: 1,
                                        padding: '8px',
                                        border: 'none',
                                        borderRadius: '6px',
                                        fontSize: '0.8125rem',
                                        fontWeight: '600',
                                        background: tempService === service ? 'white' : 'transparent',
                                        color: tempService === service ? 'var(--primary-color)' : 'var(--text-gray)',
                                        boxShadow: tempService === service ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    {service === 'mock' ? 'Mock' : service === 'dify' ? 'Dify' : 'digiRunner'}
                                </button>
                            ))}
                        </div>

                        {/* Dify 設定內容 */}
                        {tempService === 'dify' && (
                            <div className="fade-in">
                                <div className="form-group">
                                    <label>Dify API URL</label>
                                    <input
                                        type="text"
                                        value={tempDifyUrl}
                                        onChange={(e) => setTempDifyUrl(e.target.value)}
                                        placeholder="e.g. http://localhost:2080/v1/chat-messages"
                                    />
                                    <p style={{ fontSize: '0.75rem', color: 'var(--text-gray)', marginTop: '4px' }}>
                                        Enter the full Dify API endpoint (e.g., http://your-ip:port/v1/chat-messages).
                                    </p>
                                </div>
                                <div className="form-group">
                                    <label>API Key</label>
                                    <input
                                        type="password"
                                        value={tempDifyKey}
                                        onChange={(e) => setTempDifyKey(e.target.value)}
                                        placeholder="Enter Dify API Key"
                                    />
                                </div>
                            </div>
                        )}

                        {/* digiAI 設定內容 */}
                        {tempService === 'digiai' && (
                            <div className="fade-in">
                                <div className="form-group">
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <img src={`${import.meta.env.BASE_URL}digiRunner-logo.png`} alt="digiRunner" style={{ height: '20px' }} />
                                        digiRunner AI Proxy URL
                                        <a
                                            href="https://www.tpisoftware.com/products/digirunner"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Learn more about digiRunner"
                                            style={{ display: 'flex', alignItems: 'center', color: '#64748b', transition: 'color 0.2s' }}
                                            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary-color)'}
                                            onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                                <polyline points="15 3 21 3 21 9"></polyline>
                                                <line x1="10" y1="14" x2="21" y2="3"></line>
                                            </svg>
                                        </a>
                                    </label>
                                    <input
                                        type="text"
                                        value={tempDigiUrl}
                                        onChange={(e) => setTempDigiUrl(e.target.value)}
                                        placeholder="e.g. https://digi.example.com"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Client ID</label>
                                    <input
                                        type="text"
                                        value={tempClientId}
                                        onChange={(e) => setTempClientId(e.target.value)}
                                        placeholder="Enter Client ID"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Client Password</label>
                                    <input
                                        type="password"
                                        value={tempClientPassword}
                                        onChange={(e) => setTempClientPassword(e.target.value)}
                                        placeholder="Enter Client Password"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Mock 說明 */}
                        {tempService === 'mock' && (
                            <div className="fade-in" style={{ padding: '20px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '20px' }}>
                                <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-gray)' }}>
                                    <strong>Mock Test Mode</strong>: Uses local simulation for AI analysis. No external API calls are made.
                                </p>
                            </div>
                        )}

                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={() => setShowSettings(false)}>
                                Cancel
                            </button>
                            <button className="btn btn-primary" onClick={saveSettings} style={{ width: 'auto' }}>
                                Save Configuration
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* 說明彈窗 */}
            {showHelp && (
                <div className="modal-overlay">
                    <div className="modal-content" style={{ maxWidth: '600px' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '24px', color: 'var(--primary-color)' }}>
                            AI Service Configuration Guide
                        </h3>

                        <div style={{ fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--text-dark)' }}>
                            <p>You can choose between three modes for analysis:</p>

                            <ul style={{ paddingLeft: '20px' }}>
                                <li style={{ marginBottom: '12px' }}>
                                    <strong>Mock Test (Default):</strong> Pure local simulation. Best for UI/UX testing without an internet connection or API keys.
                                </li>
                                <li style={{ marginBottom: '12px' }}>
                                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        Dify
                                        <a href={`${import.meta.env.BASE_URL}dify-info.html`} target="_blank" rel="noopener noreferrer" style={{ color: '#64748b', display: 'inline-flex', alignItems: 'center' }}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                                <polyline points="15 3 21 3 21 9"></polyline>
                                                <line x1="10" y1="14" x2="21" y2="3"></line>
                                            </svg>
                                        </a>:
                                    </strong> Connects to your Dify instance.
                                </li>
                                <li style={{ marginBottom: '12px' }}>
                                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        digiRunner AI Proxy
                                        <a href="https://www.tpisoftware.com/products/digirunner" target="_blank" rel="noopener noreferrer" style={{ color: '#64748b', display: 'inline-flex', alignItems: 'center' }}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                                <polyline points="15 3 21 3 21 9"></polyline>
                                                <line x1="10" y1="14" x2="21" y2="3"></line>
                                            </svg>
                                        </a>:
                                    </strong> Secure connection via digiRunner. Uses OAuth 2.0 with Client Credentials.
                                </li>
                            </ul>
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-primary" onClick={() => setShowHelp(false)} style={{ width: 'auto' }}>
                                Got it
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isMaximized && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 2000,
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: '24px',
                    boxSizing: 'border-box'
                }}>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '20px',
                        borderBottom: '1px solid #e2e8f0',
                        paddingBottom: '12px',
                        flexShrink: 0
                    }}>
                        <h3 style={{ margin: 0, color: 'var(--primary-color)' }}>
                            AI Prediction Detailed View
                        </h3>
                        <button
                            className="btn btn-secondary"
                            onClick={() => setIsMaximized(false)}
                            style={{ padding: '6px 12px' }}
                        >
                            Close
                        </button>
                    </div>

                    <div style={{
                        flex: 1,
                        overflowY: 'auto',
                        padding: '10px',
                        background: '#f8fafc',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0'
                    }}>
                        {codingResult ? (
                            <MarkdownRenderer content={codingResult} />
                        ) : (
                            <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                                No analysis results available yet.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
