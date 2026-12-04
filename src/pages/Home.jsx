import React, { useState, useEffect } from 'react';
import FHIR from 'fhirclient';
import { useEhr } from '../context/EhrContext';
import PatientCard from '../components/PatientCard';
import MedList from '../components/MedList';
import AutoCoder from '../components/AutoCoder';
import ClinicalSummary from '../components/ClinicalSummary';

const Home = () => {
    const [patient, setPatient] = useState(null);
    const [patientList, setPatientList] = useState([]); // Standalone 用：病患清單
    const [searchQuery, setSearchQuery] = useState(''); // 搜尋欄
    const [meds, setMeds] = useState([]);
    const [diagnosticReports, setDiagnosticReports] = useState([]);
    const [client, setClient] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const { setEhrStatus, setPatientName } = useEhr();

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const fhirClient = await FHIR.oauth2.ready();
                setClient(fhirClient);
                setEhrStatus('connected');

                // 判斷有沒有病患 context（EHR Launch 有，Standalone 沒有）
                if (fhirClient.patient && fhirClient.patient.id) {
                    // EHR Launch：直接讀取指定病患
                    await loadPatientData(fhirClient, fhirClient.patient.id);
                } else {
                    // Standalone Launch：取得病患清單讓使用者選擇
                    const patientBundle = await fhirClient.request('Patient?_count=20&_sort=family');
                    const patients = patientBundle.entry
                        ? patientBundle.entry.map(e => e.resource)
                        : [];
                    setPatientList(patients);
                    setLoading(false);
                }
            } catch (err) {
                console.error("FHIR Error:", err);
                setError(err.message || "Failed to connect to EHR system.");
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // 載入指定病患的資料
    const loadPatientData = async (fhirClient, patientId) => {
        setLoading(true);
        try {
            // 1. 獲取病人基本資料
            const patientData = patientId === fhirClient.patient?.id
                ? await fhirClient.patient.read()
                : await fhirClient.request(`Patient/${patientId}`);
            setPatient(patientData);
            setPatientList([]); // 清掉清單，顯示主畫面

            // 設定病患名稱到 context
            const patientDisplayName = patientData.name?.[0]?.text ||
                `${patientData.name?.[0]?.given?.join(' ') || ''} ${patientData.name?.[0]?.family || ''}`.trim() ||
                'Unknown';
            setPatientName(patientDisplayName);

            // 2. 獲取藥物處方資料
            const medicationData = await fhirClient.request(`MedicationRequest?patient=${patientId}`, {
                pageLimit: 0,
                flat: true
            });
            const entries = Array.isArray(medicationData) ? medicationData.map(res => ({ resource: res })) : [];
            setMeds(entries);

            // 3. 獲取影像診斷報告
            try {
                const diagnosticData = await fhirClient.request(
                    `DiagnosticReport?patient=${patientId}&category=imaging&_sort=-date&_count=20`,
                    { pageLimit: 0, flat: true }
                );
                let reports = Array.isArray(diagnosticData) ? diagnosticData : [];

                const reportsWithObservations = await Promise.all(
                    reports.map(async (report) => {
                        if (report.result && report.result.length > 0) {
                            try {
                                const observationPromises = report.result.map(async (ref) => {
                                    const obsRef = ref.reference;
                                    if (obsRef) {
                                        try {
                                            return await fhirClient.request(obsRef);
                                        } catch (err) {
                                            console.warn(`Could not fetch ${obsRef}:`, err.message);
                                            return null;
                                        }
                                    }
                                    return null;
                                });
                                const observations = await Promise.all(observationPromises);
                                return { ...report, _observations: observations.filter(obs => obs !== null) };
                            } catch (err) {
                                console.warn(`Error fetching observations for report ${report.id}:`, err.message);
                                return report;
                            }
                        }
                        return report;
                    })
                );
                setDiagnosticReports(reportsWithObservations);
            } catch (diagErr) {
                console.warn("Could not fetch DiagnosticReports:", diagErr.message);
            }

            setLoading(false);
        } catch (err) {
            console.error("FHIR Error:", err);
            setError(err.message || "Failed to load patient data.");
            setLoading(false);
        }
    };

    // 使用者從清單選擇病患（Standalone 用）
    const handleSelectPatient = (patientId) => {
        loadPatientData(client, patientId);
    };

    // 取得病患顯示名稱
    const getPatientName = (p) => {
        return p.name?.[0]?.text ||
            `${p.name?.[0]?.given?.join(' ') || ''} ${p.name?.[0]?.family || ''}`.trim() ||
            `Patient/${p.id}`;
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '24px' }}>
                <div style={{ width: '300px' }}>
                    <div className="launch-loading-bar"></div>
                </div>
                <p style={{ color: 'var(--text-gray)', fontWeight: '500', fontSize: '0.9rem' }}>
                    Authenticating & Fetching Patient Record...
                </p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container" style={{ textAlign: 'center', marginTop: '100px' }}>
                <div style={{ fontSize: '4rem', marginBottom: '20px' }}>🏥</div>
                <h2 style={{ color: 'var(--text-dark)' }}>EHR Connection Required</h2>
                <p style={{ color: 'var(--text-gray)', maxWidth: '500px', margin: '0 auto 32px auto', lineHeight: '1.6' }}>
                    {error}
                </p>
                <button
                    className="btn btn-primary"
                    onClick={() => window.location.href = 'http://launch.smarthealthit.org/'}
                    style={{ width: 'auto' }}
                >
                    Try Reconnecting
                </button>
            </div>
        );
    }

    // 計算年齡
    const getAge = (birthDate) => {
        if (!birthDate) return '—';
        const birth = new Date(birthDate);
        const today = new Date();
        const age = today.getFullYear() - birth.getFullYear();
        return `${age} years`;
    };

    // 過濾病患清單
    const filteredPatients = patientList.filter(p => {
        if (!searchQuery) return true;
        const name = getPatientName(p).toLowerCase();
        return name.includes(searchQuery.toLowerCase());
    });

    // Standalone Launch：顯示病患選擇清單
    if (patientList.length > 0) {
        return (
            <div className="container" style={{ marginTop: '40px', maxWidth: '700px' }}>
                <h2 style={{ color: 'var(--text-dark)', marginBottom: '4px' }}>Select Patient</h2>
                <p style={{ color: 'var(--text-gray)', marginBottom: '20px', fontSize: '0.9rem' }}>
                    Standalone Launch — please select a patient to continue.
                </p>

                {/* 搜尋欄 */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    <input
                        type="text"
                        placeholder="Search by name..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        style={{
                            flex: 1,
                            padding: '10px 14px',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            fontSize: '0.9rem',
                            outline: 'none',
                            color: 'var(--text-dark)'
                        }}
                    />
                </div>

                {/* 表格標題 */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 80px 100px',
                    padding: '8px 16px',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    borderBottom: '1px solid var(--border-color)',
                    marginBottom: '4px'
                }}>
                    <span>Name</span>
                    <span>Gender</span>
                    <span>Age</span>
                </div>

                {/* 病患清單 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {filteredPatients.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', padding: '16px', textAlign: 'center' }}>
                            No patients found.
                        </p>
                    ) : filteredPatients.map(p => (
                        <button
                            key={p.id}
                            onClick={() => handleSelectPatient(p.id)}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 80px 100px',
                                padding: '12px 16px',
                                textAlign: 'left',
                                background: 'white',
                                border: '1px solid transparent',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.9rem',
                                color: 'var(--text-dark)',
                                transition: 'all 0.15s',
                                alignItems: 'center'
                            }}
                            onMouseEnter={e => {
                                e.currentTarget.style.background = 'var(--primary-light, #fff7f0)';
                                e.currentTarget.style.borderColor = 'var(--primary-color, #f26e22)';
                            }}
                            onMouseLeave={e => {
                                e.currentTarget.style.background = 'white';
                                e.currentTarget.style.borderColor = 'transparent';
                            }}
                        >
                            <span style={{ fontWeight: '500' }}>
                                {p.name?.[0]?.prefix?.[0] ? `${p.name[0].prefix[0]} ` : ''}
                                {getPatientName(p)}
                            </span>
                            <span style={{
                                color: p.gender === 'male' ? '#3b82f6' : p.gender === 'female' ? '#ec4899' : 'var(--text-muted)',
                                fontWeight: '600',
                                fontSize: '0.85rem'
                            }}>
                                {p.gender === 'male' ? 'M' : p.gender === 'female' ? 'F' : '—'}
                            </span>
                            <span style={{ color: 'var(--text-gray)', fontSize: '0.85rem' }}>
                                {getAge(p.birthDate)}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="container fade-in">
            {/* 1. Patient Profile Card */}
            <div style={{ marginBottom: '24px' }}>
                <PatientCard patient={patient} />
            </div>

            {/* 2. Clinical Summary */}
            <div style={{ marginBottom: '24px' }}>
                <ClinicalSummary client={client} />
            </div>

            {/* 3. Main Coding Analysis Workbench */}
            <div style={{ marginBottom: '24px' }}>
                <AutoCoder diagnosticReports={diagnosticReports} />
            </div>

            {/* 4. Medication List */}
            <div style={{ marginBottom: '24px' }}>
                <MedList meds={meds} />
            </div>
        </div>
    );
};

export default Home;
