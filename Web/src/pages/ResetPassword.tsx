import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Stethoscope, Lock, ArrowLeft, CheckCircle2, Loader2, Eye, EyeOff } from 'lucide-react';
import { api } from '../utils/api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setErrorMessage('Şifre en az 6 karakter olmalıdır.');
      setStatus('error');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Şifreler eşleşmiyor.');
      setStatus('error');
      return;
    }
    if (!token) {
      setErrorMessage('Geçersiz sıfırlama bağlantısı. Lütfen tekrar deneyin.');
      setStatus('error');
      return;
    }

    setStatus('loading');
    setErrorMessage('');
    try {
      await api.post('/auth/reset-password', { token, new_password: password });
      setStatus('success');
    } catch (error: any) {
      setStatus('error');
      setErrorMessage(error.response?.data?.detail || 'Bir hata oluştu. Bağlantı süresi dolmuş olabilir.');
    }
  };

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Link to="/" className="flex items-center justify-center gap-2 mb-8">
            <div className="bg-trust-600 p-2 rounded-lg">
              <Stethoscope className="w-8 h-8 text-white" />
            </div>
            <span className="text-3xl font-bold text-slate-900">Candent AI</span>
          </Link>
        </div>
        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Şifre Güncellendi!</h2>
            <p className="text-slate-600 mb-6">
              Yeni şifreniz başarıyla ayarlandı. Şimdi giriş yapabilirsiniz.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-2 bg-trust-600 text-white font-medium px-6 py-3 rounded-lg hover:bg-trust-700 transition-colors"
            >
              Giriş Yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans relative">
      <Link
        to="/login"
        className="absolute top-8 left-8 flex items-center gap-2 text-slate-500 hover:text-trust-600 transition-colors font-medium bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200 hover:shadow-md"
      >
        <ArrowLeft className="w-4 h-4" />
        Girişe Dön
      </Link>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="bg-trust-600 p-2 rounded-lg">
            <Stethoscope className="w-8 h-8 text-white" />
          </div>
          <span className="text-3xl font-bold text-slate-900">Candent AI</span>
        </Link>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">
          Yeni Şifre Belirle
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Hesabınız için yeni bir şifre oluşturun.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {status === 'error' && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
                {errorMessage}
              </div>
            )}

            {!token && (
              <div className="bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded-xl text-sm">
                Sıfırlama token'ı bulunamadı. Lütfen e-postanızdaki bağlantıyı kullanın.
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Yeni Şifre
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 pr-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="En az 6 karakter"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700">
                Şifre Tekrar
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="Şifrenizi tekrarlayın"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={status === 'loading' || !token}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-trust-600 hover:bg-trust-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-trust-500 transition-colors disabled:opacity-70"
            >
              {status === 'loading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Güncelleniyor...
                </>
              ) : (
                'Şifreyi Güncelle'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
