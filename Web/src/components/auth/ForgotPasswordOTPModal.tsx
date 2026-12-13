/**
 * Şifre Sıfırlama Modal (3 Aşama)
 * 
 * Stage 1: E-posta girişi
 * Stage 2: OTP kodu doğrulama (6 hane, 15 dakika countdown)
 * Stage 3: Yeni şifre belirleme
 * 
 * Web uygulaması için React + Tailwind
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Mail, 
  Lock, 
  X, 
  CheckCircle2, 
  Loader2, 
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import passwordResetService from '../../services/passwordResetService';

type Stage = 'email' | 'otp' | 'newPassword' | 'success';

interface ForgotPasswordOTPModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ForgotPasswordOTPModal: React.FC<ForgotPasswordOTPModalProps> = ({
  isOpen,
  onClose,
}) => {
  // ─── Global State ───
  const [stage, setStage] = useState<Stage>('email');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ─── Stage: Email Input ───
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMsg('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const response = await passwordResetService.requestPasswordReset(email);
      setSuccessMsg(response.message);
      setStage('otp');
      setOtpTimer(900); // 15 dakika
    } catch (error: any) {
      // Security: Always show same message even if user not found
      setSuccessMsg('E-posta adresinize şifre sıfırlama kodu gönderildi.');
      setStage('otp');
      setOtpTimer(900); // 15 dakika
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Stage: OTP Verification ───
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(0);

  useEffect(() => {
    if (otpTimer <= 0) return;
    const interval = setInterval(() => {
      setOtpTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpTimer]);

  const handleOtpInput = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return; // Only digits

    const newDigits = [...otpDigits];
    newDigits[index] = value;
    setOtpDigits(newDigits);

    // Auto-focus to next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
    }
  };

  const otpCode = otpDigits.join('');
  const isOtpComplete = otpCode.length === 6;

  const handleOtpVerify = async () => {
    if (!isOtpComplete) {
      setErrorMsg('Lütfen 6 haneli kodu tamamen girin.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      await passwordResetService.verifyOTP(email, otpCode);
      setSuccessMsg('OTP kodu doğrulandı!');
      setStage('newPassword');
    } catch (error: any) {
      setErrorMsg(error.message || 'Geçersiz OTP kodu.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setIsLoading(true);
    setErrorMsg('');

    try {
      await passwordResetService.requestPasswordReset(email);
      setSuccessMsg('Yeni OTP kodu gönderildi!');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimer(900); // 15 dakika
    } catch (error: any) {
      setErrorMsg('OTP yeniden gönderilemedi.');
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Stage: New Password ───
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleResetPassword = async () => {
    setPasswordError('');

    if (newPassword.length < 6) {
      setPasswordError('Şifre en az 6 karakter olmalıdır.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Şifreler eşleşmiyor.');
      return;
    }

    setIsLoading(true);

    try {
      await passwordResetService.resetPasswordWithOTP(email, otpCode, newPassword);
      setSuccessMsg('Şifreniz başarıyla güncellendi!');
      setStage('success');
    } catch (error: any) {
      setPasswordError(error.message || 'Şifre güncellenemedi.');
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Format Time Helper ───
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // ─── Render ───
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={!isLoading ? onClose : undefined}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-slate-50">
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {stage === 'email' && 'Şifremi Sıfırla'}
                {stage === 'otp' && 'OTP Kodunu Girin'}
                {stage === 'newPassword' && 'Yeni Şifre Belirle'}
                {stage === 'success' && 'Başarılı!'}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {stage === 'email' && 'Şifrenizi sıfırlamak için e-posta adresinizi girin'}
                {stage === 'otp' && 'E-posta adresinize gönderilen 6 haneli kodu girin'}
                {stage === 'newPassword' && 'Yeni şifrenizi belirleyin'}
                {stage === 'success' && 'Şifreniz başarıyla güncellendi'}
              </p>
            </div>
            {!isLoading && stage !== 'success' && (
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Content */}
          <div className="p-6">
            <AnimatePresence mode="wait">
              {/* Stage 1: Email Input */}
              {stage === 'email' && (
                <motion.form
                  key="email-stage"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onSubmit={handleEmailSubmit}
                  className="space-y-4"
                >
                  {/* Success Message (Immediate Success) */}
                  {successMsg && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 p-3 bg-green-50 border border-green-200 rounded-lg"
                    >
                      <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-green-700">{successMsg}</p>
                    </motion.div>
                  )}

                  {/* Error Message */}
                  {errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-red-700">{errorMsg}</p>
                    </motion.div>
                  )}

                  {/* Email Input */}
                  <div className="relative">
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
                      E-posta Adresi
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 w-5 h-5 text-teal-600" />
                      <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ornek@domain.com"
                        className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || !email}
                    className="w-full py-3 bg-gradient-to-r from-teal-600 to-teal-700 text-white font-semibold rounded-lg hover:from-teal-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Gönderiliyor...
                      </>
                    ) : (
                      <>
                        Kodu Gönder
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </motion.form>
              )}

              {/* Stage 2: OTP Verification */}
              {stage === 'otp' && (
                <motion.div
                  key="otp-stage"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  {/* Error Message */}
                  {errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-red-700">{errorMsg}</p>
                    </motion.div>
                  )}

                  {/* OTP Input Boxes */}
                  <div className="space-y-3">
                    <label className="block text-sm font-medium text-slate-700">
                      6 Haneli OTP Kodunu Girin
                    </label>
                    <div className="flex gap-2 justify-between">
                      {otpDigits.map((digit, index) => (
                        <input
                          key={index}
                          id={`otp-${index}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpInput(e.target.value, index)}
                          onKeyDown={(e) => handleOtpKeyDown(e, index)}
                          className="w-12 h-14 text-center text-2xl font-bold border-2 border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                          disabled={isLoading}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Timer */}
                  {otpTimer > 0 && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg"
                    >
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span className="text-sm text-blue-700">
                        Kod <strong>{formatTime(otpTimer)}</strong> içinde geçerlidir
                      </span>
                    </motion.div>
                  )}

                  {/* Verify Button */}
                  <button
                    onClick={handleOtpVerify}
                    disabled={isLoading || !isOtpComplete}
                    className="w-full py-3 bg-gradient-to-r from-teal-600 to-teal-700 text-white font-semibold rounded-lg hover:from-teal-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Doğrulanıyor...
                      </>
                    ) : (
                      <>
                        Kodu Doğrula
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>

                  {/* Resend Button */}
                  <div className="text-center">
                    {otpTimer > 0 ? (
                      <p className="text-sm text-slate-600">
                        Kodu almadınız mı?{' '}
                        <button
                          type="button"
                          disabled
                          className="text-teal-600 font-semibold cursor-not-allowed opacity-50"
                        >
                          Yeniden Gönder
                        </button>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 w-full py-2 text-teal-600 font-semibold hover:text-teal-700 disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Yeni Kod Gönder
                      </button>
                    )}
                  </div>

                  {/* Back Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setStage('email');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    disabled={isLoading}
                    className="w-full py-2 text-slate-600 font-semibold rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-5 h-5" />
                    Geri Dön
                  </button>
                </motion.div>
              )}

              {/* Stage 3: New Password */}
              {stage === 'newPassword' && (
                <motion.div
                  key="password-stage"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  {/* Error Message */}
                  {passwordError && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-red-700">{passwordError}</p>
                    </motion.div>
                  )}

                  {/* New Password Input */}
                  <div>
                    <label htmlFor="new-password" className="block text-sm font-medium text-slate-700 mb-2">
                      Yeni Şifre
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 w-5 h-5 text-teal-600" />
                      <input
                        id="new-password"
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="En az 6 karakter"
                        className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password Input */}
                  <div>
                    <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-700 mb-2">
                      Şifreyi Onayla
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 w-5 h-5 text-teal-600" />
                      <input
                        id="confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Şifreyi tekrar girin"
                        className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  {/* Password Strength Indicator */}
                  {newPassword && (
                    <div className="text-sm text-slate-600">
                      {newPassword.length < 6 && (
                        <p className="text-red-600">✗ En az 6 karakter olmalıdır</p>
                      )}
                      {newPassword.length >= 6 && newPassword === confirmPassword && (
                        <p className="text-green-600">✓ Şifreler eşleşiyor</p>
                      )}
                      {newPassword.length >= 6 && newPassword !== confirmPassword && (
                        <p className="text-red-600">✗ Şifreler eşleşmiyor</p>
                      )}
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    onClick={handleResetPassword}
                    disabled={isLoading || newPassword.length < 6 || newPassword !== confirmPassword}
                    className="w-full py-3 bg-gradient-to-r from-teal-600 to-teal-700 text-white font-semibold rounded-lg hover:from-teal-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Güncelleniyor...
                      </>
                    ) : (
                      <>
                        Şifreyi Güncelle
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </motion.div>
              )}

              {/* Stage 4: Success */}
              {stage === 'success' && (
                <motion.div
                  key="success-stage"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex flex-col items-center text-center py-6"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: 'spring' }}
                    className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4"
                  >
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </motion.div>
                  <h4 className="text-xl font-bold text-slate-900 mb-2">Başarılı!</h4>
                  <p className="text-slate-600 mb-6">
                    Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz.
                  </p>
                  <button
                    onClick={onClose}
                    className="w-full py-3 bg-gradient-to-r from-teal-600 to-teal-700 text-white font-semibold rounded-lg hover:from-teal-700 hover:to-teal-800 transition-all"
                  >
                    Giriş Sayfasına Dön
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ForgotPasswordOTPModal;
