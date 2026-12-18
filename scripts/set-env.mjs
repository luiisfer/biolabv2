import fs from 'node:fs';
import path from 'node:path';

const envDir = path.resolve('src/environments');
fs.mkdirSync(envDir, { recursive: true });

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

const prodContent = `export const environment = {
  production: true,
  supabaseUrl: ${JSON.stringify(supabaseUrl)},
  supabaseAnonKey: ${JSON.stringify(supabaseAnonKey)},
  appName: 'BioLab Clínico',
  version: '1.0.0'
};
`;

const devContent = `export const environment = {
  production: false,
  supabaseUrl: ${JSON.stringify(supabaseUrl)},
  supabaseAnonKey: ${JSON.stringify(supabaseAnonKey)},
  appName: 'BioLab Clínico (Dev)',
  version: '1.0.0-dev'
};
`;

fs.writeFileSync(path.join(envDir, 'environment.ts'), prodContent);
fs.writeFileSync(path.join(envDir, 'environment.development.ts'), devContent);
console.log('Environment files generated successfully.');
