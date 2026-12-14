# ImageCoder

ImageCoder is a React application for reviewing FHIR imaging reports and displaying AI-assisted ICD-10-PCS coding suggestions.

## SMART Launch reference and Pages demo

See [SMART Launch integration and Pages deployment](docs/SMART-LAUNCH.md) for the authorization flow, source files, launcher settings, and acceptance checks. This repository supports both source-code reference and an interactive EHR demonstration. Pages uses Mock for AI demonstration; live LLM integration remains pending.

## Verification status

| Workflow | Status |
| --- | --- |
| Public client with EHR Launch | Verified locally with digiRunner, HAPI FHIR, and synthetic Patient and Practitioner resources |
| Missing client_id | Verified that the launch page displays an error and stops authorization |
| Standalone Launch | Code path available; end-to-end verification pending |
| AI analysis through digiRunner | Integration in progress; end-to-end verification pending |
| Dify analysis | Available in the UI; verification for this delivery pending |
| GitHub Pages | Deployment and end-to-end verification pending |

The local EHR test covered login, patient and practitioner selection, authorization callback, token exchange, and FHIR data retrieval. It used a production build served through Vite preview.

A separate direct API test against a company-hosted vLLM endpoint succeeded. Testing digiRunner forwarding, response conversion, and display of the analysis result in ImageCoder is still pending.

## Requirements

- Node.js compatible with the installed Vite version
- npm
- A SMART on FHIR authorization server and FHIR server
- A registered Public client
- Synthetic test data for local verification

Use the Node.js version supported by the Vite version resolved in package-lock.json.

## Install dependencies

Run in the project root:

~~~sh
npm ci
~~~

## Local EHR verification

Build the application and start a preview server:

~~~sh
npm run build
node ./node_modules/vite/bin/vite.js preview --port 5173 --strictPort
~~~

Register the following values in the SMART launcher. Replace YOUR_CLIENT_ID with the client ID issued by the target environment.

| Setting | Value |
| --- | --- |
| Client type | Public |
| Launch mode | EHR |
| Application launch URL | http://localhost:5173/launch?client_id=YOUR_CLIENT_ID |
| Allowed redirect URI | http://localhost:5173/ |

The launcher must provide iss and launch in the application launch URL. The client_id parameter is required by this application. Client registration, scopes, and callback URLs must match the target authorization server.

Start the application from the SMART launcher. Complete login, patient selection, and approval as requested by the server. Verify a successful token exchange and display of the selected patient's data.

For the missing-client-ID check, open http://localhost:5173/launch directly. The expected result is the Missing client_id message.

## Development

~~~sh
npm run dev
~~~

React StrictMode is enabled. During local development, repeated effect execution can cause repeated calls to FHIR.oauth2.ready() and duplicate authorization-code exchanges. This behavior was observed during testing. Use the production preview procedure above for the verified EHR workflow until initialization is made safe for repeated execution.

## AI analysis settings

Open AI Analysis Settings in the report workbench.

- Mock uses bundled example output.
- Dify accepts a Dify API URL and API key.
- digiRunner accepts an AI Proxy URL and client credentials.

The AI client credentials are separate from the Public client ID used for EHR Launch.

Settings are stored in browser localStorage, including the Dify API key and digiRunner client password. Review credential handling before using production credentials.

The current digiRunner branch sends the report in query using a Dify-compatible request. Its response parser expects newline-terminated SSE data records containing event set to message or agent_message and the generated text in answer. Other model APIs require a compatible response or an adapter.

When an AI endpoint is configured with an absolute HTTP or HTTPS URL, the current implementation routes requests through /api/proxy.

## Deployment considerations

- Vite development serves /api/proxy through middleware in vite.config.js.
- Vite preview serves the built frontend; the custom development middleware is not enabled.
- Vercel can execute api/proxy.js. Its runtime must be able to reach the configured upstream.
- GitHub Pages serves static frontend files. AI requests using /api/proxy require a separately deployed backend or a revised browser-to-gateway integration.
- GitHub Pages builds use the repository base path as described below. The deployment workflow is included; live Pages deployment and EHR verification are still pending.
- Configure and validate CORS, credentials, and upstream access for the selected deployment.
- Review the generic proxy's allowed targets before exposing it as a public service.

### Hosting paths

Normal builds (npm run build) use / for local preview and Vercel. Their SMART callback remains the site root, and /launch remains supported.

For a GitHub Pages project named ImageCoder, build with:

~~~sh
IMAGECODER_BASE_PATH=/ImageCoder/ npm run build
~~~

In GitHub Actions, set IMAGECODER_BASE_PATH: /ImageCoder/ in the build step's env. For a different repository name, change this value to match its exact case. For a root-level custom domain, use /.

Register the Pages launch URL as https://USERNAME.github.io/ImageCoder/launch/?client_id=YOUR_CLIENT_ID and the allowed redirect URI as https://USERNAME.github.io/ImageCoder/. Use the trailing slash in the launch URL to avoid a directory redirect during launch. The OAuth callback is explicitly the configured site root, independent of the launch URL's trailing slash.

Builds emit HTML entries for all application routes, including launch/index.html. Static hosting can serve these routes without a server-side SPA rewrite. AI proxy behavior is unchanged; these entries do not provide a backend on Pages.

Each host needs its own registered callback URI. Re-test EHR launch after deployment.

## Test data and publication

The scripts directory contains standalone FHIR test-data creation utilities and is excluded by .gitignore. The application startup and build do not invoke them.

Review source files, tutorial screenshots, workflow examples, and mock report content before publication. Use approved synthetic examples and exclude credentials, patient information, local database backups, and old source archives.

The No Imaging Reports indicator means no imaging reports were available to the application for the selected patient. Entries labeled Mock are bundled examples.

## License

The project license is pending company confirmation. Add the company-approved LICENSE file before release and update this section to match.
## Nginx / Docker deployment

See [Docker deployment instructions](docs/DOCKER.md) for docker run, Docker Compose, SMART callback settings and offline image export. The container serves static files; live AI proxy integration remains pending.
