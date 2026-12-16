// Connexion (§5.2) — e-mail OU téléphone + mot de passe, dans le champ unique.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { ApiError } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { homePathForRoles } from '../../app/navigation';
import { Alert, Button } from '../../components/ui';

interface LoginPageProps {
  onClose?: () => void;
}

function PwToggle({ shown, onClick }: { shown: boolean; onClick: () => void }) {
  return (
    <button type="button" className="field__pw-toggle" onClick={onClick} aria-label={shown ? 'Masquer' : 'Afficher'} title={shown ? 'Masquer' : 'Afficher'}>
      {shown ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </button>
  );
}

export function LoginPage({ onClose }: LoginPageProps = {}) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pwShown, setPwShown] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const fromPath = (location.state as { from?: string } | null)?.from ?? '';
  const fromQuery = fromPath.includes('?') ? new URLSearchParams(fromPath.split('?')[1]) : null;
  const signupProfile = fromQuery?.get('type') === 'company' ? 'company' : 'individual';
  const signupHref = fromPath
    ? `/register?profile=${signupProfile}&redirect=${encodeURIComponent(fromPath)}`
    : '/register';

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(identifier.trim(), password);
      const from = (location.state as { from?: string } | null)?.from ?? '';
      const me = await authApi.me().catch(() => null);
      // Chaque rôle arrive dans son interface dédiée ; une page demandée
      // explicitement (/login depuis une route protégée) reste prioritaire.
      const target = from && from !== '/dashboard' ? from : homePathForRoles(me?.roles ?? []);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Connexion impossible — réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const closeToPresentation = () => {
    if (onClose) { onClose(); return; }
    navigate('/', { replace: true });
  };

  return (
    <div className="auth-page auth-page--dialog">
      <form className="auth-card auth-card--dialog" onSubmit={submitLogin}>
        <button type="button" className="auth-x" onClick={closeToPresentation} aria-label="Fermer et retourner à la présentation">×</button>
        <span className="auth-eyebrow">CONNEXION</span>
        <h1>Connectez-vous</h1>
        <p className="auth-card__lead">
          Renseignez vos identifiants pour accéder à votre compte{' '}
          <span className="ab-brand-inline">ALL <b>BUSINESS</b></span>.
        </p>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <label className="field" style={{ textAlign: 'left' }}>
          <span>E-mail ou téléphone *</span>
          <input id="login-identifier" name="identifier" type="text" value={identifier}
            onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username"
            inputMode="email" placeholder="vous@exemple.com ou 06 111 11 22" />
        </label>
        <label className="field" style={{ textAlign: 'left' }}>
          <span>Mot de passe *</span>
          <span className="field__pw-wrap" style={{ position: 'relative', display: 'flex' }}>
            <input id="field-password" name="password" type={pwShown ? 'text' : 'password'} value={password}
              onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
              placeholder="Votre mot de passe" />
            <PwToggle shown={pwShown} onClick={() => setPwShown(!pwShown)} />
          </span>
        </label>
        <Button type="submit" className="auth-submit-btn" disabled={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </Button>
        <p className="auth-card__footer" style={{ marginTop: 24 }}>
          Vous n'avez pas encore de compte ? <Link to={signupHref} className="linklike">Créer un compte</Link>
        </p>
      </form>
    </div>
  );
}
