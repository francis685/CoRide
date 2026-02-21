import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

// 🟢 Your Real Supabase Credentials
const SUPABASE_URL = 'https://xgvlnswnamcaayssnwjw.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhndmxuc3duYW1jYWF5c3Nud2p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4ODY0NTUsImV4cCI6MjA4NjQ2MjQ1NX0.pW8eYcrvhghsVFevRGSGQMGVq0hyEAmVf6zkxmzc76E';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh session when app comes back to foreground
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});