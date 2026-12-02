import React, { useState } from 'react';

export default function Login({ onLoginSuccess, toggleAuthMode, onFirstTimeRedirect }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [firstTimeNotice, setFirstTimeNotice] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setError('');
    setFirstTimeNotice(false);
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 404 || data.userNotFound) {
          setFirstTimeNotice(true);
          if (onFirstTimeRedirect) {
            onFirstTimeRedirect({ email: email.trim(), password });
            return;
          }
        }
        throw new Error(data.message || 'Login failed.');
      }

      onLoginSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '440px', width: '100%', margin: '2rem auto', padding: '1rem' }}>
      <div className="glass-card" style={{ padding: '2rem', border: '1px solid rgba(139, 92, 246, 0.35)' }}>
        {/* Branding Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>🎯</div>
          <h2 style={{
            margin: 0,
            background: 'linear-gradient(to right, #fff, var(--primary), var(--secondary))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontSize: '1.55rem'
          }}>
            SmartPlacement AI
          </h2>
          <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Sign in to access AI Mock Interviews, Resume Builder & Career Roadmap
          </p>
        </div>

        {/* Auth Mode Switcher Tabs */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
          background: 'rgba(255,255,255,0.04)',
          padding: '0.35rem',
          borderRadius: '10px',
          marginBottom: '1.5rem'
        }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.5rem', fontSize: '0.86rem', fontWeight: 700 }}
          >
            🔐 Login
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.5rem', fontSize: '0.86rem', background: 'transparent', border: 'none' }}
            onClick={toggleAuthMode}
          >
            ✨ Register (1st Time)
          </button>
        </div>

        {error && (
          <div className="badge badge-danger" style={{ display: 'block', padding: '0.65rem 1rem', marginBottom: '1rem', textAlign: 'center', textTransform: 'none', borderRadius: '8px', lineHeight: 1.4 }}>
            {error}
          </div>
        )}

        {firstTimeNotice && (
          <div style={{
            background: 'rgba(6, 182, 212, 0.12)',
            border: '1px solid rgba(6, 182, 212, 0.4)',
            borderRadius: '10px',
            padding: '0.85rem',
            marginBottom: '1rem',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.84rem', color: '#cffafe', marginBottom: '0.5rem' }}>
              👋 1st time logging in? Create your student account now!
            </div>
            <button
              type="button"
              className="btn btn-accent"
              style={{ padding: '0.45rem 1rem', fontSize: '0.82rem' }}
              onClick={() => onFirstTimeRedirect ? onFirstTimeRedirect({ email: email.trim(), password }) : toggleAuthMode()}
            >
              Go to Register Page ➔
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1.15rem' }}>
            <label htmlFor="login-email" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="glass-input"
              placeholder="student@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label htmlFor="login-password" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="glass-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: '3.2rem' }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.78rem'
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem', fontWeight: 700, marginBottom: '1.1rem' }} disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In ➔'}
          </button>
        </form>

        <div style={{ textAlign: 'center', fontSize: '0.84rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>First time logging in? </span>
          <button
            type="button"
            onClick={() => onFirstTimeRedirect ? onFirstTimeRedirect({ email: email.trim(), password }) : toggleAuthMode()}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--secondary)',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '0.85rem',
              padding: 0
            }}
          >
            Register New Account
          </button>
        </div>
      </div>
    </div>
  );
}
