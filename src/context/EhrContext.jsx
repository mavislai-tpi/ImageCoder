// src/context/EhrContext.jsx
// Context 用於管理 EHR 連線狀態，讓 Header 等元件可以獲取連線資訊

import React, { createContext, useContext, useState } from 'react';

const EhrContext = createContext({
    ehrStatus: 'disconnected', // 'connected' | 'mock' | 'disconnected'
    setEhrStatus: () => { },
    patientName: null,
    setPatientName: () => { }
});

export const useEhr = () => useContext(EhrContext);

export const EhrProvider = ({ children }) => {
    const [ehrStatus, setEhrStatus] = useState('disconnected');
    const [patientName, setPatientName] = useState(null);

    return (
        <EhrContext.Provider value={{ ehrStatus, setEhrStatus, patientName, setPatientName }}>
            {children}
        </EhrContext.Provider>
    );
};

export default EhrContext;
