const fs = require('fs');
const path = require('path');

try {
  // Read .env
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    console.error('.env file does not exist at ' + envPath);
    process.exit(1);
  }
  
  const envContent = fs.readFileSync(envPath, 'utf8');
  let url = '';
  let key = '';
  
  envContent.split('\n').forEach(line => {
    const parts = line.split('=');
    if (parts[0] === 'VITE_SUPABASE_URL') {
      url = parts[1].trim();
    }
    if (parts[0] === 'VITE_SUPABASE_ANON_KEY') {
      key = parts[1].trim();
    }
  });
  
  console.log('--- DIAGNOSTIC START ---');
  console.log('Supabase URL:', url);
  console.log('Supabase Key length:', key.length);
  console.log('Supabase Key prefix:', key.substring(0, 15));
  
  if (!url || !key) {
    console.error('Missing URL or Key in .env!');
    process.exit(1);
  }
  
  // Test 1: Fetch from visitors table
  const testConnection = async () => {
    const visitorsUrl = `${url}/rest/v1/visitors?select=*&limit=5`;
    console.log('\nTesting Fetch on "visitors" table...');
    try {
      const response = await fetch(visitorsUrl, {
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`
        }
      });
      
      console.log('Response Status:', response.status);
      console.log('Response Status Text:', response.statusText);
      
      const text = await response.text();
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          console.log(`Connection SUCCESS! Found ${data.length} visitors (limit 5):`);
          console.log(JSON.stringify(data, null, 2));
        } else {
          console.log('Unexpected response structure:', data);
        }
      } catch (e) {
        console.log('Failed to parse response as JSON. Raw response:', text);
      }
    } catch (err) {
      console.error('Fetch error:', err);
      if (err.cause) console.error('Cause:', err.cause);
    }
    
    // Test 2: Fetch from societies table
    const societiesUrl = `${url}/rest/v1/societies?select=*`;
    console.log('\nTesting Fetch on "societies" table...');
    try {
      const response = await fetch(societiesUrl, {
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`
        }
      });
      
      console.log('Response Status:', response.status);
      const text = await response.text();
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          console.log(`Connection SUCCESS! Found ${data.length} societies:`);
          console.log(data.map(s => s.name));
        } else {
          console.log('Unexpected response structure:', data);
        }
      } catch (e) {
        console.log('Failed to parse response as JSON. Raw response:', text);
      }
    } catch (err) {
      console.error('Fetch error:', err);
      if (err.cause) console.error('Cause:', err.cause);
    }
    
    // Test 3: Fetch from vehicles table
    const vehiclesUrl = `${url}/rest/v1/vehicles?select=*&limit=1`;
    console.log('\nTesting Fetch on "vehicles" table...');
    try {
      const response = await fetch(vehiclesUrl, {
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`
        }
      });
      
      console.log('Response Status:', response.status);
      const text = await response.text();
      try {
        const data = JSON.parse(text);
        console.log(`Connection SUCCESS! Found ${data.length} vehicles:`);
        console.log(JSON.stringify(data, null, 2));
      } catch (e) {
        console.log('Failed to parse response as JSON. Raw response:', text);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    }
  };
  
  testConnection();
  
} catch (e) {
  console.error('Execution error:', e);
}
