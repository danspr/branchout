import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Globe, Loader2, Lock, Mail, User } from 'lucide-react';
import { loginAccount, registerAccount } from '../api';
import { useI18n } from '../i18n';
import type { AuthUser } from '../types';
import { BranchOutLogo } from './BranchOutLogo';
import { useToast } from './ToastContext';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const { lang, setLang, t } = useI18n();
  const { notify } = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await registerAccount({ name, email, password });
        notify(t.toast.accountCreated);
        onAuthenticated(res.token, res.user);
      } else {
        const res = await loginAccount({ email, password });
        notify(t.toast.signedIn);
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.auth.authFailed;
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col px-4 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:px-6">
      {/* Top Language Toggle */}
      <div className="mx-auto w-full max-w-md flex justify-end mb-4">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 max-w-full">
          <Globe className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              setLang('en');
              notify('Language switched to English', 'info');
            }}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
              lang === 'en'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => {
              setLang('id');
              notify('Bahasa diubah ke Bahasa Indonesia', 'info');
            }}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
              lang === 'id'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bahasa Indonesia
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="inline-flex items-center justify-center gap-3">
              <BranchOutLogo size={40} />
              <span className="font-display text-2xl font-bold tracking-tight text-slate-900">
                {t.brandName}
              </span>
            </div>
            <h1 className="mt-4 text-xl sm:text-2xl font-bold text-slate-900 text-balance">
              {mode === 'login' ? t.auth.signInHeading : t.auth.registerHeading}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">{t.auth.subtitle}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
            {/* Segmented Mode Toggle */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors min-h-[40px] ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.signInTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors min-h-[40px] ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.registerTab}
              </button>
            </div>

            {error && (
              <div
                className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.fullName}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.auth.fullNamePlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[46px]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.email}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'register'
                        ? t.auth.passwordPlaceholderRegister
                        : t.auth.passwordPlaceholderLogin
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[46px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors min-h-[48px]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {mode === 'login' ? t.auth.signingIn : t.auth.creatingAccount}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'login' ? t.auth.signInTab : t.auth.registerTab}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
