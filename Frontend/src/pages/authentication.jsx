import * as React from 'react';
import { AuthContext } from '../contexts/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import '../styles/authentication.css';

export default function Authentication() {
  const [searchParams] = useSearchParams();
  const resetTokenParam = searchParams.get('resetToken');

  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [resetToken, setResetToken] = React.useState(resetTokenParam || '');

  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');
  // 0: Login, 1: Register, 2: Forgot Password, 3: Reset Password
  const [formState, setFormState] = React.useState(resetTokenParam ? 3 : 0);
  const [open, setOpen] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [debugResetUrl, setDebugResetUrl] = React.useState('');

  const { handleRegister, handleLogin, forgotPassword, resetPassword, user } = React.useContext(AuthContext);
  const navigate = useNavigate();

  // If already logged in, redirect to /home
  React.useEffect(() => {
    if (localStorage.getItem('token') && user) {
      navigate('/home');
    }
  }, [user, navigate]);

  React.useEffect(() => {
    if (resetTokenParam) {
      setResetToken(resetTokenParam);
      setFormState(3);
    }
  }, [resetTokenParam]);

  const handleTabChange = (state) => {
    setFormState(state);
    setError('');
    setMessage('');
    setOpen(false);
    setDebugResetUrl('');
  };

  const handleAuth = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setMessage('');
    setDebugResetUrl('');
    setIsLoading(true);

    try {
      if (formState === 0) {
        // Sign in
        await handleLogin(username, password);
        navigate('/home');
        return;
      }

      if (formState === 1) {
        // Register
        await handleRegister(name, username, password, email);
        setMessage('Account created successfully! Welcome to RoomVerse.');
        setOpen(true);
        navigate('/home');
        return;
      }

      if (formState === 2) {
        // Forgot password
        const res = await forgotPassword(username || email);
        setMessage(res?.message || 'Password reset link has been dispatched.');
        if (res?.debugResetUrl) {
          setDebugResetUrl(res.debugResetUrl);
        }
        setOpen(true);
      }

      if (formState === 3) {
        // Reset password
        if (newPassword !== confirmPassword) {
          setError('Passwords do not match');
          setIsLoading(false);
          return;
        }
        const res = await resetPassword(resetToken, newPassword);
        setMessage(res?.message || 'Password reset successfully! Please sign in.');
        setOpen(true);
        setTimeout(() => {
          handleTabChange(0);
        }, 1500);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || err.message || 'Something went wrong';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-root">
      {/* Left side */}
      <div className="auth-left">
        <div className="auth-left-inner">
          <div className="auth-logo">
            <div className="auth-logo-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="23 7 16 12 23 17 23 7" />
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
              </svg>
            </div>
            <span>RoomVerse</span>
          </div>

          <div className="auth-left-text">
            <h1>Simple, reliable video calls.</h1>
            <p>Connect with anyone, anywhere. No downloads, no hassle — just crystal clear calls from your browser.</p>
          </div>

          <ul className="auth-checklist">
            <li>
              <span className="auth-check">✓</span>
              HD video & audio with noise cancellation
            </li>
            <li>
              <span className="auth-check">✓</span>
              High performance screen sharing
            </li>
            <li>
              <span className="auth-check">✓</span>
              Instant meetings & invitation links
            </li>
            <li>
              <span className="auth-check">✓</span>
              Real-time chat & whiteboard collaboration
            </li>
          </ul>
        </div>
      </div>

      {/* Right side — form */}
      <div className="auth-right">
        <div className="auth-form-box">
          <h2 className="auth-title">
            {formState === 0 && 'Sign in'}
            {formState === 1 && 'Create account'}
            {formState === 2 && 'Forgot password'}
            {formState === 3 && 'Reset password'}
          </h2>

          <p className="auth-subtitle">
            {formState === 0 && (
              <>
                New here?{' '}
                <button type="button" className="auth-link-btn" onClick={() => handleTabChange(1)}>
                  Create an account
                </button>
              </>
            )}
            {formState === 1 && (
              <>
                Already have an account?{' '}
                <button type="button" className="auth-link-btn" onClick={() => handleTabChange(0)}>
                  Sign in
                </button>
              </>
            )}
            {formState === 2 && (
              <>
                Remember your password?{' '}
                <button type="button" className="auth-link-btn" onClick={() => handleTabChange(0)}>
                  Back to Sign in
                </button>
              </>
            )}
            {formState === 3 && 'Enter your new password below.'}
          </p>

          <form className="auth-form" onSubmit={handleAuth}>
            {/* Registration Name Field */}
            {formState === 1 && (
              <div className="auth-field">
                <label htmlFor="fullname">Full name</label>
                <input
                  id="fullname"
                  type="text"
                  placeholder="Jane Smith"
                  value={name}
                  autoFocus
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Registration Email Field */}
            {formState === 1 && (
              <div className="auth-field">
                <label htmlFor="email">Email address (optional)</label>
                <input
                  id="email"
                  type="email"
                  placeholder="jane@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            {/* Username Field for Login & Register */}
            {(formState === 0 || formState === 1) && (
              <div className="auth-field">
                <label htmlFor="username">Username</label>
                <input
                  id="username"
                  type="text"
                  placeholder="your_username"
                  value={username}
                  autoFocus={formState === 0}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Password Field for Login & Register */}
            {(formState === 0 || formState === 1) && (
              <div className="auth-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="password">Password</label>
                  {formState === 0 && (
                    <button
                      type="button"
                      className="auth-link-btn"
                      style={{ fontSize: '0.78rem' }}
                      onClick={() => handleTabChange(2)}
                    >
                      Forgot?
                    </button>
                  )}
                </div>
                <div className="auth-password-wrap">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Forgot Password Field */}
            {formState === 2 && (
              <div className="auth-field">
                <label htmlFor="forgotInput">Username or Email</label>
                <input
                  id="forgotInput"
                  type="text"
                  placeholder="Enter your username or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            )}

            {/* Reset Password Fields */}
            {formState === 3 && (
              <>
                {!resetTokenParam && (
                  <div className="auth-field">
                    <label htmlFor="tokenInput">Reset Token</label>
                    <input
                      id="tokenInput"
                      type="text"
                      placeholder="Paste reset token from email"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="auth-field">
                  <label htmlFor="newPassword">New Password</label>
                  <input
                    id="newPassword"
                    type="password"
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    autoFocus
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="confirmPassword">Confirm New Password</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {error && <p className="auth-error">{error}</p>}

            {debugResetUrl && (
              <div style={{ background: '#eef6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 10, fontSize: '0.8rem', color: '#1e3a8a', wordBreak: 'break-all' }}>
                <strong>Development Direct Link:</strong>
                <br />
                <a href={debugResetUrl} style={{ color: '#2563eb' }}>{debugResetUrl}</a>
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={isLoading}>
              {isLoading ? 'Please wait…' : (
                formState === 0 ? 'Sign in' :
                formState === 1 ? 'Create account' :
                formState === 2 ? 'Send reset link' : 'Reset password'
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Success toast */}
      {open && (
        <div className="auth-toast" onClick={() => setOpen(false)}>
          {message}
        </div>
      )}
    </div>
  );
}
