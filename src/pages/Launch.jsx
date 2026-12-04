import React, { useEffect, useState } from 'react';
import FHIR from 'fhirclient';

const Launch = () => {
    const [mode, setMode] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const isEHRLaunch = urlParams.has('launch');

        // // Read the registered client ID from the launch URL.
        const clientId = urlParams.get('client_id')?.trim();

        if (!clientId) {
            setError('Add the registered client ID to the application launch URL.');
            return;
        }

        setMode(isEHRLaunch ? 'EHR Launch' : 'Standalone Launch');

        

        const timer = setTimeout(() => {
            FHIR.oauth2.authorize({
                clientId: clientId,
                scope: isEHRLaunch
                    ? 'launch openid fhirUser patient/*.read'  // EHR Launch 需要 launch scope
                    : 'openid fhirUser patient/*.read',         // Standalone Launch 不需要 launch scope
                redirectUri: new URL(import.meta.env.BASE_URL, window.location.origin).href
            });
        }, 1500);

        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="launch-container">
            <div className="launch-logo-wrapper">
                <img src={`${import.meta.env.BASE_URL}ImageCoder.png`} alt="ImageCoder Logo" className="launch-logo" />
            </div>
            <h1 className="launch-title">ImageCoder</h1>
            <p className="launch-subtitle">AI-Powered ICD-10-PCS Decision Support</p>

            <div className="launch-status-box">
                {error ? (
                    <div className="launch-error" role="alert"><strong>Missing client_id</strong><span>{error}</span></div>
                ) : (
                    <>
                        <div className="launch-loading-bar"></div>
                        <span className="launch-status-text">
                            {mode ? `${mode} - Connecting to EHR System...` : 'Connecting to EHR System...'}
                        </span>
                    </>
                )}
            </div>

            <div style={{ position: 'absolute', bottom: '40px', fontSize: '0.8rem', opacity: 0.5 }}>
                Secure FHIR OAuth2 Connection
            </div>
        </div>
        
    );
};

export default Launch;
