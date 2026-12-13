import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Stethoscope, Mail, Lock, ArrowRight, ArrowLeft, X, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import axios from 'axios';
import ForgotPasswordOTPModal from '../components/auth/ForgotPasswordOTPModal';

export default function Login() {
  const navigate = useNavigate();
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // Geri sayım zamanlayıcı
  React.useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const isLocked = lockoutSeconds > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setErrorMsg(null);
    setIsLoading(true);
    
    try {
      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const response = await axios.post(`${API}/api/login`, {
        email: email,
        password: password
      });
      
      const userName = response.data.full_name || response.data.user_name;
      const userId = response.data.user_id;

      // ─── Önceki hesap verilerini temizle (hesap geçişi güvenliği) ───
      const prevUserId = localStorage.getItem('user_id');
      if (prevUserId && prevUserId !== String(userId)) {
        // Farklı kullanıcı → eski plan verisini sil
        localStorage.removeItem(`plan_info_${prevUserId}`);
        localStorage.removeItem('plan_info');
        sessionStorage.clear();
      }

      localStorage.setItem('full_name', userName);
      localStorage.setItem('user_id', userId);
      localStorage.setItem('user_email', response.data.email || email);
      localStorage.setItem('user_role', response.data.role || 'doctor');
      localStorage.setItem('authToken', response.data.token || 'dummy-token');

      // Backend'den gelen plan bilgisini user_id bazlı kaydet (DB'den)
      const planData = response.data.plan_info || {
        plan_type: 'free',
        plan_name: 'Ücretsiz Deneme',
        total_quota: 3,
        used_quota: 0,
        billing_date: null,
      };
      localStorage.setItem(`plan_info_${userId}`, JSON.stringify(planData));
      localStorage.removeItem('plan_info'); // Eski format varsa temizle
      
      setLockoutSeconds(0);
      
      // AuthProvider'ın taze veriyle yeniden mount olması için tam sayfa yönlendir
      const urlParams = new URLSearchParams(window.location.search);
      const redirectPath = urlParams.get('redirect');
      window.location.href = redirectPath || '/dashboard';
      
    } catch (err: any) {
      if (err.response) {
        const { status, data, headers } = err.response;
        if (status === 429) {
          // Rate-limit: Retry-After header veya mesajdan süre al
          const retryAfter = parseInt(headers['retry-after'] || '0', 10);
          if (retryAfter > 0) {
            setLockoutSeconds(retryAfter);
          }
        }
        if (data && data.detail) {
          setErrorMsg(data.detail);
        } else {
          setErrorMsg('Giriş başarısız.');
        }
      } else {
        setErrorMsg('Sunucuya bağlanılamadı. Lütfen backendin açık olduğundan emin olun.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans relative">
      <Link 
        to="/" 
        className="absolute top-8 left-8 flex items-center gap-2 text-slate-500 hover:text-trust-600 transition-colors font-medium bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200 hover:shadow-md"
      >
        <ArrowLeft className="w-4 h-4" />
        Ana Sayfaya Dön
      </Link>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="bg-trust-600 p-2 rounded-lg">
            <Stethoscope className="w-8 h-8 text-white" />
          </div>
          <span className="text-3xl font-bold text-slate-900">Candent AI</span>
        </Link>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">
          Hesabınıza Giriş Yapın
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Veya{' '}
          <Link to="/signup" className="font-medium text-trust-600 hover:text-trust-500">
            yeni bir klinik hesabı oluşturun
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
          {errorMsg && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm flex items-start gap-3 rounded-md"
            >
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span className="font-medium">{errorMsg}</span>
            </motion.div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                E-posta Adresi
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="doktor@klinik.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Şifre
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="••••••••"
                />
              </div>
              <div className="mt-2 flex justify-end">
                <button 
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="text-sm font-medium text-trust-600 hover:text-trust-500"
                >
                  Şifremi Unuttum?
                </button>
              </div>
            </div>

            <div className="flex items-center">
              <input
                id="remember-me"
                type="checkbox"
                className="h-4 w-4 text-trust-600 focus:ring-trust-500 border-slate-300 rounded"
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm text-slate-900">
                Beni Hatırla
              </label>
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading || isLocked}
                className={`w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white transition-colors disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-trust-500 ${
                  isLocked
                    ? 'bg-red-500 cursor-not-allowed'
                    : 'bg-trust-600 hover:bg-trust-700'
                }`}
              >
                {isLocked ? (
                  <>Çok fazla deneme! {lockoutSeconds} saniye bekleyin...</>
                ) : isLoading ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Giriş Yapılıyor...</>
                ) : (
                  <>Giriş Yap <ArrowRight className="w-4 h-4" /></>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ForgotPasswordOTPModal 
        isOpen={isForgotModalOpen} 
        onClose={() => setIsForgotModalOpen(false)} 
      />
    </div>
  );
}