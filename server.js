const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Mock credentials
const MOCK_CLIENT_ID = 'test_client_id';
const MOCK_CLIENT_SECRET = 'test_client_secret';

// Mock data
const mockData = {
  cats: [
    { breed: 'Siamese', desc: 'A very cute cat' },
    { breed: 'Bombay', desc: 'A very friendly cat' },
    { breed: 'Birman', desc: 'A very fluffy cat' }
  ]
};

// Middleware
app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Logging middleware
app.use((req, res, next) => {
  console.log(new Date().toISOString() + ' - ' + req.method + ' ' + req.path);
  if (req.method === 'POST') {
    console.log('Body:', req.body);
  }
  next();
});

// GET endpoints
app.get('/cats', (req, res) => {
  res.json(mockData.cats);
});

app.get('/', (req, res) => {
  res.json({
    message: 'OAuth Mock Server',
    endpoints: {
      'GET /cats': 'List of cats',
      'POST /oauth/token': 'OAuth token endpoint',
      'POST /token': 'OAuth token endpoint (alternative)'
    },
    credentials: {
      client_id: MOCK_CLIENT_ID,
      client_secret: MOCK_CLIENT_SECRET
    }
  });
});

// OAuth token endpoints
app.post('/oauth/token', handleOAuth);
app.post('/token', handleOAuth);

// Test 422 endpoint
app.post('/test422', (req, res) => {
  res.status(422).json({
    error: 'validation_failed',
    error_description: 'This is a test 422 response'
  });
});

function handleOAuth(req, res) {
  try {
    const { grant_type, client_id, client_secret } = req.body;
    
    console.log('OAuth Request:', { grant_type, client_id, client_secret });
    
    // Check for missing grant_type
    if (!grant_type) {
      return sendOAuthError(res, 422, 'invalid_request', 'Missing grant_type parameter');
    }
    
    // Check for invalid grant_type
    if (grant_type !== 'client_credentials') {
      return sendOAuthError(res, 422, 'unsupported_grant_type', 'Only client_credentials grant type is supported');
    }
    
    // Check for missing credentials (if not using Basic Auth)
    const authHeader = req.headers.authorization;
    let validCredentials = false;
    
    if (authHeader && authHeader.startsWith('Basic ')) {
      // Extract credentials from Basic Auth
      const credentials = Buffer.from(authHeader.slice(6), 'base64').toString();
      const [authClientId, authClientSecret] = credentials.split(':');
      validCredentials = authClientId === MOCK_CLIENT_ID && authClientSecret === MOCK_CLIENT_SECRET;
    } else if (client_id && client_secret) {
      // Check form credentials
      validCredentials = client_id === MOCK_CLIENT_ID && client_secret === MOCK_CLIENT_SECRET;
    }
    
    if (!client_id && !client_secret && !authHeader) {
      return sendOAuthError(res, 422, 'invalid_client', 'Missing client credentials');
    }
    
    if (!validCredentials) {
      return sendOAuthError(res, 401, 'invalid_client', 'Invalid client credentials');
    }
    
    // Success response
    const accessToken = 'mock_token_' + Date.now();
    
    res.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      scope: 'read write'
    });
    
    console.log(' Token issued:', accessToken);
    
  } catch (error) {
    console.error('OAuth Error:', error);
    sendOAuthError(res, 500, 'server_error', 'Internal server error');
  }
}

function sendOAuthError(res, statusCode, error, description) {
  console.log(' OAuth Error ' + statusCode + ': ' + error + ' - ' + description);
  
  res.status(statusCode).json({
    error,
    error_description: description
  });
}

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(' OAuth Mock Server running on:');
  console.log('   Local:   http://localhost:' + PORT);
  console.log('   Network: http://0.0.0.0:' + PORT);
  console.log('');
  console.log(' Available endpoints:');
  console.log('   GET  /              - Server info');
  console.log('   GET  /cats          - List of cats');
  console.log('   POST /oauth/token   - OAuth token endpoint');
  console.log('   POST /token         - OAuth token endpoint (alt)');
  console.log('   POST /test422       - Test 422 error');
  console.log('');
  console.log(' Test credentials:');
  console.log('   Client ID:     ' + MOCK_CLIENT_ID);
  console.log('   Client Secret: ' + MOCK_CLIENT_SECRET);
  console.log('');
  console.log(' Test 422 errors:');
  console.log('   Missing grant_type: POST /oauth/token with body: client_id=test');
  console.log('   Invalid grant_type: POST /oauth/token with body: grant_type=invalid');
  console.log('   Valid request:      POST /oauth/token with body: grant_type=client_credentials&client_id=' + MOCK_CLIENT_ID + '&client_secret=' + MOCK_CLIENT_SECRET);
});
