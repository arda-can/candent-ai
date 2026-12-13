import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Lock, CreditCard, CheckCircle2, ArrowLeft, Loader2, Stethoscope, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

// Stripe imports
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

const API_URL = import.meta.env.VITE_API_BASE || 'http://localhost:8000';

// Stripe promise (test mode için)
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_your_publishable_key_here');

interface PlanOption {
  key: string;
  name: string;
  quota: number;
  price: number;
  description: string;
  features: string[];
}

function formatCardNumber(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return digits.slice(0, 2) + '/' + digits.slice(2);
  return digits;
}

// Stripe Checkout Form Component
function CheckoutForm() {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const { activatePlan } = useAuth();

  const [searchParams] = useSearchParams();
  const planKey = searchParams.get('plan') || 'standard';
  const backendKey = planKey === 'standard' ? 'standart' : planKey;

  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [plan, setPlan] = useState<PlanOption | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string>('');

  // Plan bilgilerini yükle
  useEffect(() => {
    const loadPlans = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/plans`);
        setPlans(res.data);
        const selectedPlan = res.data.find((p: PlanOption) => p.key === backendKey) || res.data[0];
        setPlan(selectedPlan);
      } catch (err) {
        console.error('Planlar yüklenemedi:', err);
      }
    };
    loadPlans();
  }, [backendKey]);

  // Payment Intent oluştur
  useEffect(() => {
    if (!plan) return;

    const createPaymentIntent = async () => {
      try {
        const amount = plan.price * 100; // TL'yi kuruşa çevir
        const res = await axios.post(`${API_URL}/api/create-payment-intent`, {
          plan_type: plan.key,
          amount: amount
        }, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('authToken')}`
          }
        });
        setClientSecret(res.data.client_secret);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Ödeme başlatılamadı');
      }
    };

    createPaymentIntent();
  }, [plan]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!stripe || !elements || !clientSecret) {
      setError('Stripe yüklenemedi');
      return;
    }

    setIsProcessing(true);
    setError(null);

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setError('Kart elementi bulunamadı');
      setIsProcessing(false);
      return;
    }

    try {
      const { error: paymentError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: 'Candent AI Kullanıcı', // Gerçek uygulamada formdan al
          },
        },
      });

      if (paymentError) {
        setError(paymentError.message || 'Ödeme başarısız');
        setIsProcessing(false);
        return;
      }

      if (paymentIntent?.status === 'succeeded') {
        // Planı aktif et
        const activePlanKey = (plan?.key === 'pro' ? 'pro' : 'standart') as 'standart' | 'pro';
        await activatePlan(activePlanKey);
        setIsProcessing(false);
        setIsDone(true);
      }
    } catch (err: any) {
      setError('Ödeme işlemi sırasında hata oluştu');
      setIsProcessing(false);
    }
  };

  // Loading state
  if (!plan) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-trust-600" />
      </div>
    );
  }

  // Success screen
  if (isDone) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl shadow-xl p-10 max-w-md w-full text-center"
        >
          <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="w-9 h-9 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Ödeme Başarılı! 🎉</h2>
          <p className="text-slate-500 mb-1">{plan.name} planınız aktif edildi.</p>
          <p className="text-sm text-slate-400 mb-8">Aylık {plan.quota} görüntüleme hakkınız kullanıma hazır.</p>
          <button
            onClick={() => navigate('/dashboard/new-analysis')}
            className="w-full py-3 bg-trust-600 hover:bg-trust-700 text-white font-semibold rounded-xl transition-colors"
          >
            Analize Başla
          </button>
        </motion.div>
      </div>
    );
  }

  // Stripe Card Element styling
  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: '#424770',
        '::placeholder': {
          color: '#aab7c4',
        },
        fontFamily: 'system-ui, -apple-system, sans-serif',
      },
      invalid: {
        color: '#9e2146',
      },
    },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-trust-600 font-bold text-lg">
            <Stethoscope className="w-6 h-6" />
            DentAI
          </Link>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Geri Dön
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-bold text-slate-900 mb-10 text-center"
        >
          Güvenli Ödeme
        </motion.h1>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
          {/* Payment Form */}
          <div className="lg:col-span-3">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl shadow-xl p-8"
            >
              <div className="flex items-center gap-3 mb-8">
                <div className="w-12 h-12 bg-trust-100 rounded-xl flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-trust-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Stripe ile Güvenli Ödeme</h2>
                  <p className="text-slate-500 text-sm">256-bit SSL şifreleme ile korunuyor</p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Card Element */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Kart Bilgileri
                  </label>
                  <div className="border border-slate-300 rounded-xl p-4 focus-within:border-trust-500 transition-colors">
                    <CardElement options={cardElementOptions} />
                  </div>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                )}

                {/* Test Mode Notice */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <Lock className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-blue-900 mb-1">Test Modu</h3>
                      <p className="text-sm text-blue-700 mb-2">
                        Bu Stripe test ortamıdır. Gerçek para çekilmez.
                      </p>
                      <p className="text-xs text-blue-600">
                        Test kartı: 4242 4242 4242 4242 | Son kullanma: Gelecek tarih | CVC: 123
                      </p>
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={!stripe || isProcessing || !clientSecret}
                  className="w-full py-4 bg-trust-600 hover:bg-trust-700 disabled:bg-slate-400 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Ödeme İşleniyor...
                    </>
                  ) : (
                    <>
                      <Lock className="w-5 h-5" />
                      {plan.price} TL Öde
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>

          {/* Plan Summary */}
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl shadow-xl p-8 sticky top-8"
            >
              <h3 className="text-xl font-bold text-slate-900 mb-6">Sipariş Özeti</h3>

              <div className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b border-slate-200">
                  <span className="text-slate-600">Plan</span>
                  <span className="font-semibold text-slate-900">{plan.name}</span>
                </div>

                <div className="flex items-center justify-between py-3 border-b border-slate-200">
                  <span className="text-slate-600">Aylık Kota</span>
                  <span className="font-semibold text-slate-900">{plan.quota} analiz</span>
                </div>

                <div className="flex items-center justify-between py-3 text-lg font-bold text-slate-900">
                  <span>Toplam</span>
                  <span>{plan.price} TL</span>
                </div>
              </div>

              <div className="mt-6 p-4 bg-slate-50 rounded-xl">
                <h4 className="font-semibold text-slate-900 mb-2">Plan Özellikleri</h4>
                <ul className="space-y-1">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="text-sm text-slate-600 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}

// Main Checkout Component with Stripe Elements
export default function Checkout() {
  return (
    <Elements stripe={stripePromise}>
      <CheckoutForm />
    </Elements>
  );
}
