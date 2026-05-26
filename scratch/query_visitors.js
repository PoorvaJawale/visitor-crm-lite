import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  // Read .env
  const envPath = path.resolve(__dirname, '../.env');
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
  
  if (!url || !key) {
    console.error('Missing URL or Key in .env!');
    process.exit(1);
  }
  
  const testConnection = async () => {
    const membersUrl = `${url}/rest/v1/flat_members?select=*,flats(*,societies(*))`;
    try {
      const response = await fetch(membersUrl, {
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`
        }
      });
      
      const text = await response.text();
      const data = JSON.parse(text);
      console.log('--- ALL FLAT MEMBERS IN DATABASE ---');
      console.log(data.map(m => ({
        id: m.id,
        user_id: m.user_id,
        name: m.name,
        role: m.role,
        flat_number: m.flats ? m.flats.flat_number : 'Unknown',
        society_name: m.flats && m.flats.societies ? m.flats.societies.name : 'Unknown'
      })));
    } catch (err) {
      console.error('Fetch error:', err.message);
    }
  };
  
  testConnection();
  
} catch (e) {
  console.error('Execution error:', e);
}
