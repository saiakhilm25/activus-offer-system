import React, { useState, useEffect } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

interface LoginProps {
  onDemoMode: () => void;
  onLoginSuccess?: (email: string) => void;
}

export default function Login({ onDemoMode, onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);
    setMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid work email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send verification code.');

      setStep('otp');
      setMessage(`Code sent to ${cleanEmail}`);
      setTimer(60);
    } catch (err: any) {
      setError(err.message || 'Could not reach the authentication server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (otp.trim().length !== 6) {
      setError('Enter the full 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: otp.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid or expired code.');

      if (onLoginSuccess) {
        onLoginSuccess(data.email || email.trim().toLowerCase());
      } else {
        onDemoMode();
      }
    } catch (err: any) {
      setError(err.message || 'Verification failed. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <style>{`
        @keyframes acFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes acDriftSlow {
          0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
          50% { transform: translate(10px, -12px) rotate(6deg); }
        }
        @keyframes acDriftAlt {
          0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
          50% { transform: translate(-12px, 10px) rotate(-8deg); }
        }
        @keyframes acSlideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes acShimmer {
          0% { left: -100%; }
          100% { left: 160%; }
        }
        @keyframes acPulseDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.4); }
        }
        .ac-root {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          display: flex;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          background: #ffffff;
          overflow: hidden;
          z-index: 9999;
        }
        .ac-left {
          flex: 1 1 56%;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          padding: 48px 56px;
          color: #ffffff;
          background-color: #0b4a56;
        }
        .ac-bg-photo {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(150deg, rgba(18, 114, 133, 0.88) 0%, rgba(11, 74, 86, 0.86) 55%, rgba(6, 42, 49, 0.94) 100%),
            url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80');
          background-size: cover;
          background-position: center;
          transform: scale(1.03);
          z-index: 0;
        }
        .ac-doodle {
          position: absolute;
          z-index: 1;
          pointer-events: none;
          opacity: 0.22;
        }
        .ac-doodle-1 {
          top: 8%;
          left: 7%;
          animation: acDriftSlow 9s ease-in-out infinite;
        }
        .ac-doodle-2 {
          bottom: 10%;
          right: 8%;
          animation: acDriftAlt 11s ease-in-out infinite;
        }
        .ac-doodle-3 {
          top: 14%;
          right: 11%;
          opacity: 0.16;
          animation: acFloat 7s ease-in-out infinite;
        }
        .ac-doodle-4 {
          bottom: 14%;
          left: 10%;
          opacity: 0.18;
          animation: acDriftSlow 12s ease-in-out infinite reverse;
        }
        .ac-glass-card {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          max-width: 460px;
          padding: 48px 42px;
          border-radius: 28px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.22);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          box-shadow: 0 30px 70px rgba(0, 0, 0, 0.28);
        }
        .ac-logo-main {
          height: 92px;
          width: auto;
          max-width: 92%;
          object-fit: contain;
          margin-bottom: 26px;
          animation: acFloat 5s ease-in-out infinite;
          filter: drop-shadow(0 12px 28px rgba(0, 0, 0, 0.25));
        }
        .ac-copyright {
          position: absolute;
          bottom: 28px;
          z-index: 2;
          font-size: 12px;
          color: rgba(226, 232, 240, 0.72);
          letter-spacing: 0.2px;
        }
        .ac-right {
          flex: 1 1 44%;
          background: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 48px 40px;
          position: relative;
        }
        .ac-form-card {
          width: 100%;
          max-width: 390px;
          animation: acSlideUp 0.42s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .ac-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          border-radius: 999px;
          background: #f0f9fb;
          border: 1px solid #cce7ed;
          color: #127285;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.6px;
          text-transform: uppercase;
          margin-bottom: 18px;
        }
        .ac-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #127285;
          animation: acPulseDot 2s ease-in-out infinite;
        }
        .ac-input {
          width: 100%;
          box-sizing: border-box;
          padding: 14px 16px 14px 44px;
          border-radius: 12px;
          border: 1.5px solid #e2e8f0;
          background: #f8fafc;
          color: #0f172a;
          font-size: 14.5px;
          font-weight: 500;
          outline: none;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .ac-input:hover {
          border-color: #cbd5e1;
          background: #ffffff;
        }
        .ac-input:focus {
          background: #ffffff;
          border-color: #127285;
          box-shadow: 0 0 0 4px rgba(18, 114, 133, 0.14);
        }
        .ac-otp {
          width: 100%;
          box-sizing: border-box;
          padding: 15px 16px;
          border-radius: 12px;
          border: 1.5px solid #e2e8f0;
          background: #f8fafc;
          color: #0f172a;
          font-size: 26px;
          font-weight: 700;
          letter-spacing: 14px;
          text-align: center;
          outline: none;
          transition: all 0.2s ease;
        }
        .ac-otp:focus {
          background: #ffffff;
          border-color: #127285;
          box-shadow: 0 0 0 4px rgba(18, 114, 133, 0.14);
        }
        .ac-btn-main {
          width: 100%;
          position: relative;
          overflow: hidden;
          border: none;
          border-radius: 12px;
          padding: 14px 18px;
          font-size: 14.5px;
          font-weight: 600;
          letter-spacing: 0.15px;
          color: #ffffff;
          background: linear-gradient(135deg, #127285 0%, #0d5867 100%);
          cursor: pointer;
          box-shadow: 0 10px 24px -6px rgba(18, 114, 133, 0.45);
          transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, opacity 0.2s ease;
        }
        .ac-btn-main::after {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 60%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.24), transparent);
          transform: skewX(-20deg);
        }
        .ac-btn-main:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 14px 28px -6px rgba(18, 114, 133, 0.55);
        }
        .ac-btn-main:hover:not(:disabled)::after {
          animation: acShimmer 0.85s ease forwards;
        }
        .ac-btn-main:active:not(:disabled) {
          transform: translateY(1px) scale(0.98);
        }
        .ac-btn-main:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .ac-btn-ghost {
          width: 100%;
          background: #ffffff;
          border: 1.5px solid #e2e8f0;
          color: #334155;
          padding: 12px 16px;
          border-radius: 12px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .ac-btn-ghost:hover {
          background: #f0f9fb;
          border-color: #127285;
          color: #127285;
          transform: translateY(-1px);
        }
        .ac-btn-ghost:active {
          transform: scale(0.985);
        }
        .ac-link {
          background: none;
          border: none;
          padding: 4px 0;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: opacity 0.15s ease, transform 0.15s ease;
        }
        .ac-link:hover:not(:disabled) {
          opacity: 0.75;
        }
        .ac-link:active:not(:disabled) {
          transform: scale(0.96);
        }
        @media (max-width: 900px) {
          .ac-left { display: none; }
        }
      `}</style>

      <div className="ac-root">
        {/* Left Corporate Photo + Architectural Doodles Panel */}
        <div className="ac-left">
          <div className="ac-bg-photo" />

          {/* Architectural Blueprint & Design Doodles */}
          <svg className="ac-doodle ac-doodle-1" width="110" height="110" viewBox="0 0 100 100" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="14" y="14" width="72" height="72" rx="14" strokeDasharray="6 6" />
            <circle cx="50" cy="50" r="18" />
            <path d="M50 18v10M50 72v10M18 50h10M72 50h10" />
          </svg>

          <svg className="ac-doodle ac-doodle-2" width="130" height="130" viewBox="0 0 120 120" fill="none" stroke="#99f6e4" strokeWidth="1.6" strokeLinecap="round">
            <path d="M18 96 L60 22 L102 96 Z" strokeDasharray="5 5" />
            <path d="M36 96 L60 54 L84 96" />
            <circle cx="60" cy="22" r="5" fill="#99f6e4" />
          </svg>

          <svg className="ac-doodle ac-doodle-3" width="84" height="84" viewBox="0 0 80 80" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 40 C24 16, 56 16, 68 40 C56 64, 24 64, 12 40 Z" />
            <circle cx="40" cy="40" r="8" />
          </svg>

          <svg className="ac-doodle ac-doodle-4" width="90" height="90" viewBox="0 0 90 90" fill="none" stroke="#5eead4" strokeWidth="1.6" strokeLinecap="round">
            <path d="M12 68 Q30 18 50 48 T80 24" />
            <circle cx="12" cy="68" r="3.5" fill="#5eead4" />
            <circle cx="50" cy="48" r="3.5" fill="#5eead4" />
            <circle cx="80" cy="24" r="3.5" fill="#5eead4" />
          </svg>

          {/* Centered Frosted Glass Card with Main Logo */}
          <div className="ac-glass-card">
            <img
              src="/logos/activus-logo-white.png"
              alt="Activus Industrial Design & Build"
              className="ac-logo-main"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />

            <div
              style={{
                width: 48,
                height: 3,
                borderRadius: 99,
                background: 'rgba(255, 255, 255, 0.38)',
                marginBottom: 22,
              }}
            />

            <h1
              style={{
                fontSize: 30,
                fontWeight: 700,
                lineHeight: 1.24,
                margin: '0 0 12px 0',
                letterSpacing: '-0.5px',
              }}
            >
              Digital Offer Letter Portal
            </h1>
            <p
              style={{
                fontSize: 15,
                lineHeight: 1.6,
                color: 'rgba(241, 245, 249, 0.88)',
                margin: 0,
              }}
            >
              One Stop Solution is What We Do
            </p>
          </div>

          <div className="ac-copyright">
            &copy; 2026 Activus Industrial Design &amp; Build Pvt. Ltd.
          </div>
        </div>

        {/* Right Clean Auth Panel */}
        <div className="ac-right">
          <div key={step} className="ac-form-card">
            <div className="ac-badge">
              <span className="ac-dot" />
              Passwordless Login
            </div>

            <h2
              style={{
                fontSize: 30,
                fontWeight: 800,
                color: '#0f172a',
                margin: '0 0 8px 0',
                letterSpacing: '-0.6px',
              }}
            >
              {step === 'email' ? 'Welcome back' : 'Verify it’s you'}
            </h2>
            <p style={{ fontSize: 14, color: '#64748b', margin: '0 0 28px 0', lineHeight: 1.55 }}>
              {step === 'email'
                ? 'Enter your work email address to receive a one-time login code.'
                : 'Type the 6-digit code sent to your work inbox.'}
            </p>

            {message && (
              <div
                style={{
                  background: '#f0f9fb',
                  border: '1px solid #b8dce3',
                  color: '#0d5867',
                  padding: '12px 14px',
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 20,
                }}
              >
                {message}
              </div>
            )}

            {error && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  padding: '12px 14px',
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 20,
                }}
              >
                {error}
              </div>
            )}

            {step === 'email' ? (
              <form onSubmit={handleSendOtp}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: '#334155',
                    marginBottom: 8,
                    letterSpacing: '0.2px',
                  }}
                >
                  Work Email Address
                </label>
                <div style={{ position: 'relative', marginBottom: 22 }}>
                  <span
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#127285',
                      display: 'flex',
                      pointerEvents: 'none',
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect width="20" height="16" x="2" y="4" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@activusdesignbuild.in"
                    className="ac-input"
                  />
                </div>

                <button type="submit" disabled={loading} className="ac-btn-main">
                  {loading ? 'Sending code...' : 'Send Verification Code →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: '#334155',
                    marginBottom: 8,
                    letterSpacing: '0.2px',
                  }}
                >
                  6-Digit Code
                </label>
                <div style={{ marginBottom: 22 }}>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="ac-otp"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ac-btn-main"
                  style={{ marginBottom: 16 }}
                >
                  {loading ? 'Verifying...' : 'Verify & Enter Portal →'}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="ac-link"
                    style={{ color: '#64748b' }}
                    onClick={() => {
                      setStep('email');
                      setOtp('');
                      setError(null);
                      setMessage(null);
                    }}
                  >
                    ← Change email
                  </button>
                  <button
                    type="button"
                    disabled={timer > 0 || loading}
                    className="ac-link"
                    style={{
                      color: timer > 0 ? '#94a3b8' : '#127285',
                      cursor: timer > 0 ? 'default' : 'pointer',
                    }}
                    onClick={() => handleSendOtp()}
                  >
                    {timer > 0 ? `Resend in ${timer}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                margin: '28px 0 18px',
                color: '#94a3b8',
                fontSize: 11.5,
                fontWeight: 600,
                letterSpacing: '0.6px',
              }}
            >
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              <span>OR</span>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            </div>

            <button type="button" onClick={onDemoMode} className="ac-btn-ghost">
              Continue in Demo Mode
            </button>
          </div>
        </div>
      </div>
    </>
  );
}