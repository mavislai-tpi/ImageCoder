import React, { useEffect, useState } from 'react';
import FHIR from 'fhirclient';
import { resolveLaunchConfig } from '../launchConfig';

const Launch = () => {
    const [mode, setMode] = useState('');
    const [error, setError] = useState('');
    const [errorTitle, setErrorTitle] = useState('Missing client_id');

    useEffect(() => {
        const { clientId, iss, isEHRLaunch } = resolveLaunchConfig(
            window.location.search, window.APP_CONFIG
        );

        if (!clientId) {
            setError('Set FHIR_CLIENT_ID in Docker Compose or add client_id to the application launch URL.');
            return;
        }

        if (!iss) {
            setErrorTitle('Missing FHIR server URL');
            setError('Launch from your EHR system, or configure FHIR_SERVER_URL for standalone launch.');
            return;
        }
        try {
            const serverUrl = new URL(iss);
            if (!['http:', 'https:'].includes(serverUrl.protocol)) throw new Error('Invalid protocol');
        } catch {
            setErrorTitle('Invalid FHIR server URL');
            setError('Use a full HTTP or HTTPS FHIR base URL.');
            return;
        }

        setMode(isEHRLaunch ? 'EHR Launch' : 'Standalone Launch');

        

        const timer = setTimeout(() => {
            FHIR.oauth2.authorize({
                clientId: clientId,
                iss: iss,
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
                    <div className="launch-error" role="alert"><strong>{errorTitle}</strong><span>{error}</span></div>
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
