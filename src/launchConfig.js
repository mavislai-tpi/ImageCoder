// URL values take priority so a shared deployment can still accept EHR launches.
export function resolveLaunchConfig(search, runtimeConfig = {}) {
    const params = new URLSearchParams(search);
    const text = (value) => typeof value === 'string' ? value.trim() : '';
    return {
        clientId: text(params.get('client_id')) || text(runtimeConfig?.CLIENT_ID),
        iss: text(params.get('iss')) || text(params.get('fhirServiceUrl')) || text(runtimeConfig?.FHIR_SERVER_URL),
        isEHRLaunch: params.has('launch')
    };
}
