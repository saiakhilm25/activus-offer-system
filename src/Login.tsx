import React, { useState } from 'react';
import { supabase } from './supabaseClient';

interface LoginProps {
  onDemoMode: () => void;
}

export default function Login({ onDemoMode }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (authErr) {
      setError(authErr.message);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.1)',
          maxWidth: 400,
          width: '100%',
          padding: 32,
          textAlign: 'center',
        }}
      >
        <img
          src="/logos/vertical-with-tagline-bg-fff-1500x1500.jpg"
          alt="Activus Logo"
          style={{ height: 110, objectFit: 'contain', marginBottom: 12 }}
        />
        <h2 style={{ margin: '0 0 4px', color: '#0f6e7a', fontSize: 20 }}>
          Offer Letter Portal
        </h2>
        <p style={{ margin: '0 0 24px', color: '#64748b', fontSize: 13 }}>
          Activus Industrial Design &amp; Build Pvt. Ltd.
        </p>

        <form onSubmit={handleLogin} style={{ textAlign: 'left' }}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
              Work / Personal Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@activusdesignbuild.in"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: 14,
              }}
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: 14,
              }}
            />
          </div>

          {error && (
            <div
              style={{
                background: '#fee2e2',
                color: '#b91c1c',
                padding: '8px 10px',
                borderRadius: 6,
                fontSize: 13,
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: '#0f6e7a',
              color: '#fff',
              border: 'none',
              padding: '10px 16px',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
          <button
            type="button"
            onClick={onDemoMode}
            style={{
              background: 'none',
              border: '1px solid #cbd5e1',
              color: '#475569',
              padding: '8px 14px',
              borderRadius: 6,
              fontSize: 13,
              cursor: 'pointer',
              width: '100%',
            }}
          >
            Continue in Demo Mode
          </button>
        </div>
      </div>
    </div>
  );
}