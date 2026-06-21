const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const PORT = 5001;
let serverProcess = null;

const runTest = async () => {
  console.log('--- STARTING BACKEND INTEGRATION TEST ---');
  
  // Start the server in a child process on port 5001 to avoid conflicts
  serverProcess = spawn('node', [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT, NODE_ENV: 'test' },
    stdio: 'pipe'
  });

  // Wait for the server to spin up and output the launch message
  await new Promise((resolve, reject) => {
    let output = '';
    
    // Timeout if server doesn't spin up within 10 seconds
    const timeout = setTimeout(() => {
      serverProcess.kill();
      reject(new Error('Server failed to start within 10 seconds'));
    }, 10000);

    serverProcess.stdout.on('data', (data) => {
      const msg = data.toString();
      output += msg;
      console.log(`[Server Log]: ${msg.trim()}`);

      if (msg.includes('Server successfully launched') || msg.includes('Launch') || msg.includes('listening')) {
        clearTimeout(timeout);
        // Add a small delay for DB seeds to write
        setTimeout(resolve, 3000);
      }
    });

    serverProcess.stderr.on('data', (data) => {
      console.error(`[Server Error]: ${data.toString()}`);
    });
  });

  console.log('\nServer is active. Initiating API verification checks...');

  try {
    // 1. Check Product Catalog API
    console.log('\n[TEST 1] Fetching product catalog...');
    const productsRes = await apiRequest('GET', '/api/products');
    if (productsRes.status !== 200) throw new Error(`Catalog returned status ${productsRes.status}`);
    const products = JSON.parse(productsRes.body);
    console.log(`[PASS] Catalog retrieved. Seeded products count: ${products.length}`);
    if (products.length === 0) throw new Error('Expected seeded products but got 0');
    console.log(`- Sample product: "${products[0].name}" (₹${products[0].price})`);

    // 2. Check Login API (Admin)
    console.log('\n[TEST 2] Verifying Admin authentication...');
    const loginPayload = JSON.stringify({ email: 'admin@shop.com', password: 'admin123' });
    const loginRes = await apiRequest('POST', '/api/auth/login', {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(loginPayload)
    }, loginPayload);

    if (loginRes.status !== 200) throw new Error(`Login returned status ${loginRes.status}`);
    const loginData = JSON.parse(loginRes.body);
    console.log(`[PASS] Login successful. Decoded user: "${loginData.user.name}" (${loginData.user.role})`);
    const adminToken = loginData.token;
    if (!adminToken) throw new Error('Token not returned in login payload');

    // 3. Check Admin Dashboard Stats API
    console.log('\n[TEST 3] Fetching admin dashboard stats (Protected route)...');
    const statsRes = await apiRequest('GET', '/api/admin/stats', {
      'Authorization': `Bearer ${adminToken}`
    });

    if (statsRes.status !== 200) throw new Error(`Stats returned status ${statsRes.status}`);
    const stats = JSON.parse(statsRes.body);
    console.log(`[PASS] Stats retrieved successfully:`);
    console.log(`   - Revenue: ₹${stats.revenue}`);
    console.log(`   - Orders Count: ${stats.ordersCount}`);
    console.log(`   - Active Products Count: ${stats.productsCount}`);

    console.log('\n=============================================');
    console.log('🎉 ALL INTEGRATION TESTS PASSED SUCCESSFULLY!');
    console.log('=============================================');
    cleanup(0);
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    cleanup(1);
  }
};

const apiRequest = (method, path, headers = {}, bodyData = null) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: PORT,
      path,
      method,
      headers
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });

    req.on('error', (err) => reject(err));

    if (bodyData) {
      req.write(bodyData);
    }
    req.end();
  });
};

const cleanup = (exitCode) => {
  console.log('\nShutting down test environment...');
  if (serverProcess) {
    serverProcess.kill();
    console.log('Test server terminated.');
  }
  process.exit(exitCode);
};

// Start
runTest();
