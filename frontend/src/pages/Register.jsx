import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signUp } from '../services/supabase';
import { useAppStore } from '../store/useAppStore';

export default function Register() {
  const [isim, setIsim] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const setUser = useAppStore((s) => s.setUser);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalı.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await signUp(email, password, isim);
      setUser(data.user);
      navigate('/fridge');
    } catch (err) {
      setError(
        err.message === 'User already registered'
          ? 'Bu e-posta zaten kayıtlı.'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-svh flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-paper-card rounded-2xl shadow-sm border border-line p-8">
        <div className="text-center mb-8">
          <span className="inline-flex w-10 h-10 rounded-full bg-basil text-paper-card items-center justify-center mb-3 ring-1 ring-basil-deep">
            🍽
          </span>
          <h1 className="font-display text-2xl text-ink">SmartPlate AI</h1>
          <p className="text-sm text-ink-faint mt-1">Yeni hesap oluştur</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="isim" className="block text-sm font-medium text-ink-soft mb-1">
              İsim
            </label>
            <input
              id="isim"
              type="text"
              required
              value={isim}
              onChange={(e) => setIsim(e.target.value)}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil focus:border-transparent"
              placeholder="Adın Soyadın"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-ink-soft mb-1">
              E-posta
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil focus:border-transparent"
              placeholder="ornek@mail.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-ink-soft mb-1">
              Şifre
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil focus:border-transparent"
              placeholder="En az 6 karakter"
            />
          </div>

          {error && (
            <p className="text-sm text-tomato-deep bg-tomato-light border border-tomato/25 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-basil hover:bg-basil-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg py-2.5 transition-colors"
          >
            {submitting ? 'Hesap oluşturuluyor...' : 'Kayıt Ol'}
          </button>
        </form>

        <p className="text-center text-sm text-ink-faint mt-6">
          Zaten hesabın var mı?{' '}
          <Link to="/login" className="text-basil font-medium hover:underline">
            Giriş yap
          </Link>
        </p>
      </div>
    </div>
  );
}
