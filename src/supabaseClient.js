import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const getFlatNumberVariants = (flatStr) => {
  if (!flatStr) return [];
  const normalized = flatStr.toUpperCase().trim();
  const stripped = normalized.replace(/[\s-]/g, ''); // E.g. "A102"
  
  // Match letter followed by number (with potential spaces/dashes), e.g. "A102", "A 102", "A-102"
  const match = normalized.match(/^([A-Z]+)[\s-]*([0-9]+)$/i);
  const variants = new Set([normalized, stripped]);
  
  if (match) {
    const letter = match[1];
    const number = match[2];
    variants.add(`${letter}${number}`);      // E.g. "A102"
    variants.add(`${letter} ${number}`);     // E.g. "A 102"
    variants.add(`${letter}-${number}`);    // E.g. "A-102"
  }
  
  return Array.from(variants);
};
