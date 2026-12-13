import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Stethoscope, CheckCircle2, XCircle, Loader2, Mail } from 'lucide-react';
import { api } from '../utils/api';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Geçersiz doğrulama bağlantısı.');
      return;
    }

    api.post('/auth/verify-email', { token })
      .then((res) => {
        setStatus('success');
        setMessage(res.data.message || 'E-posta adresiniz doğrulandı!');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.detail || 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.');
      });
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <Stethoscope className="w-8 h-8 text-teal-600" />
          <span className="text-2xl font-bold text-slate-900">Candent AI</span>
        </Link>

        <div className="bg-white py-10 px-6 shadow-xl rounded-2xl sm:px-10 text-center">
          {status === 'loading' && (
            <>
              <Loader2 className="w-16 h-16 text-teal-500 animate-spin mx-auto mb-6" />
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Doğrulanıyor...</h2>
              <p className="text-slate-500">E-posta adresiniz doğrulanıyor, lütfen bekleyin.</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="w-9 h-9 text-emerald-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Doğrulama Başarılı!</h2>
              <p className="text-slate-500 mb-8">{message}</p>
              <Link
                to="/login"
                className="inline-block w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl transition-colors text-center"
              >
                Giriş Yap
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
                <XCircle className="w-9 h-9 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Doğrulama Başarısız</h2>
              <p className="text-slate-500 mb-8">{message}</p>
              <Link
                to="/login"
                className="inline-block w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl transition-colors text-center"
              >
                Giriş Sayfasına Dön
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
