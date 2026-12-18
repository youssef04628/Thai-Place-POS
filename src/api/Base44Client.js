// Base44Client.js - Replaces Base44 SDK with localStorage
import { Order, Staff } from '@/lib/localDB';

export const base44 = {
  entities: {
    Order,
    Staff,
  },
  auth: {
    me: () => {
      const saved = localStorage.getItem('thaiplace_auth');
      return saved ? Promise.resolve(JSON.parse(saved)) : Promise.reject(new Error('Not logged in'));
    },
    loginViaEmailPassword: (email, password) => {
      if (email === 'admin@thaiplace.com' && password === '0000') {
        const user = { email, role: 'admin', full_name: 'Admin' };
        localStorage.setItem('thaiplace_auth', JSON.stringify(user));
        return Promise.resolve(user);
      }
      return Promise.reject(new Error('Invalid credentials'));
    },
    loginWithProvider: () => alert('Social login not available in local mode.'),
    register: (data) => {
      const user = { email: data.email, role: 'user', full_name: data.email };
      localStorage.setItem('thaiplace_auth', JSON.stringify(user));
      return Promise.resolve(user);
    },
    verifyOtp: () => Promise.resolve({ access_token: 'local' }),
    setToken: () => {},
    resendOtp: () => Promise.resolve(),
    resetPasswordRequest: () => Promise.resolve(),
    resetPassword: () => Promise.resolve(),
    logout: () => {
      localStorage.removeItem('thaiplace_auth');
      return Promise.resolve();
    },
  },
  integrations: {
    Core: {
      UploadFile: () => Promise.reject(new Error('File upload not available in local mode')),
      TranscribeAudio: () => Promise.reject(new Error('Audio transcription not available in local mode')),
      InvokeLLM: () => Promise.reject(new Error('AI not available in local mode')),
    }
  }
};
