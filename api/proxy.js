export default async function handler(req, res) {
    const targetUrl = req.headers['x-target-url'];

    // Enable CORS
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, x-target-url, Authorization'
    );

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (!targetUrl) {
        return res.status(400).json({ error: 'Missing x-target-url header' });
    }

    try {
        // Prepare headers to forward
        const headers = {
            'Content-Type': 'application/json',
        };
        if (req.headers['authorization']) {
            headers['Authorization'] = req.headers['authorization'];
        }

        const response = await fetch(targetUrl, {
            method: req.method,
            headers: headers,
            body: req.body ? JSON.stringify(req.body) : null,
        });

        // Handle streaming response if needed, or just text
        // Dify returns streaming usually.
        // For simplicity in this proxy, we might just pipe the text.
        // But real streaming requires stronger Vercel Edge functions usually.
        // Let's try basic response first.

        // Check content type
        const contentType = response.headers.get('content-type');
        if (contentType) {
            res.setHeader('Content-Type', contentType);
        }

        const data = await response.arrayBuffer();
        res.status(response.status).send(Buffer.from(data));

    } catch (error) {
        console.error('Proxy Error:', error);

        let errorMessage = 'Failed to fetch target URL';
        if (error.cause && error.cause.code === 'ECONNREFUSED') {
            errorMessage = 'Connection refused. Is the target server running?';
        }

        // Add specific hint for Private IPs
        if (targetUrl.includes('192.168.') || targetUrl.includes('localhost') || targetUrl.includes('127.0.0.1')) {
            errorMessage += ' [Vercel Limitation: Cannot connect to Private IPs (192.168.x.x / localhost) from the Cloud. Please use a Public URL or Ngrok.]';
        }

        res.status(500).json({ error: errorMessage, details: error.message });
    }
}
