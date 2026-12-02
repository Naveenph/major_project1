import React, { useState, useEffect } from 'react';

const ROLE_OPTIONS = [
  'Software Development',
  'AI/ML',
  'DevOps',
  'Cloud',
  'Full Stack'
];

export default function Signup({ prefillAuth, onSignupSuccess, toggleAuthMode }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(prefillAuth?.email || '');
  const [targetRole, setTargetRole] = useState('Software Development');
  const [password, setPassword] = useState(prefillAuth?.password || '');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (prefillAuth?.email) setEmail(prefillAuth.email);
    if (prefillAuth?.password) setPassword(prefillAuth.password);
  }, [prefillAuth]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          password,
          targetRole
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed.');
      }

      onSignupSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '460px', width: '100%', margin: '2rem auto', padding: '1rem' }}>
      <div className="glass-card" style={{ padding: '2rem', border: '1px solid rgba(6, 182, 212, 0.35)' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.35rem' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>✨</div>
          <h2 style={{
            margin: 0,
            background: 'linear-gradient(to right, #fff, var(--secondary))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontSize: '1.5rem'
          }}>
            Student Registration
          </h2>
          <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Create your account to build your resume and start AI mock interviews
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
          marginBottom: '1.35rem'
        }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.5rem', fontSize: '0.86rem', background: 'transparent', border: 'none' }}
            onClick={toggleAuthMode}
          >
            🔐 Login
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.5rem', fontSize: '0.86rem', fontWeight: 700, background: 'linear-gradient(135deg, var(--secondary), #0891b2)', border: 'none' }}
          >
            ✨ Register (1st Time)
          </button>
        </div>

        {prefillAuth?.fromFirstLogin && (
          <div style={{
            background: 'rgba(6, 182, 212, 0.12)',
            border: '1px solid rgba(6, 182, 212, 0.4)',
            borderRadius: '10px',
            padding: '0.7rem 0.9rem',
            marginBottom: '1rem',
            fontSize: '0.82rem',
            color: '#cffafe',
            lineHeight: 1.4
          }}>
            👋 Welcome! This looks like your <strong>1st time logging in</strong>. Complete your registration below to get started.
          </div>
        )}

        {error && (
          <div className="badge badge-danger" style={{ display: 'block', padding: '0.6rem 1rem', marginBottom: '1rem', textAlign: 'center', textTransform: 'none', borderRadius: '8px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-username" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Full Name / Username
            </label>
            <input
              id="reg-username"
              type="text"
              className="glass-input"
              placeholder="e.g. Alex Sharma"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-email" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              className="glass-input"
              placeholder="student@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-role" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Target Engineering Role
            </label>
            <select
              id="reg-role"
              className="glass-input"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              style={{ background: '#0a0915', height: '40px', padding: '0 0.75rem' }}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-password" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Password (min 6 characters)
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                className="glass-input"
                placeholder="Create a password"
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

          <div style={{ marginBottom: '1.35rem' }}>
            <label htmlFor="reg-confirm" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              className="glass-input"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.75rem', fontWeight: 700, marginBottom: '1rem', background: 'linear-gradient(135deg, var(--secondary), #0891b2)', border: 'none' }}
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account & Continue ➔'}
          </button>
        </form>

        <div style={{ textAlign: 'center', fontSize: '0.84rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>Already registered? </span>
          <button
            type="button"
            onClick={toggleAuthMode}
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
            Sign In Here
          </button>
        </div>
      </div>
    </div>
  );
}
