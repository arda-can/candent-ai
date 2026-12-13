import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Zap, Crown, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_BASE || 'http://localhost:8000';

interface PlanOption {
  key: string;
  name: string;
  quota: number;
  price: number;
  description: string;
  features: string[];
}

export default function UpgradePage() {
  const navigate = useNavigate();
  const { planInfo } = useAuth();

  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API_URL}/api/plans`)
      .then(res => setPlans(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pt-4 animate-in fade-in duration-500">
      {/* Header */}
      <div className="mb-10 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-bold text-slate-900"
        >
          Planını Yükselt
        </motion.h1>
        <p className="text-slate-500 mt-2">
          Mevcut planınız: <span className="font-semibold text-slate-700">{planInfo.plan_name}</span>
          {planInfo.plan_type !== 'free' && (
            <span className="ml-2 text-sm text-slate-400">
              ({planInfo.used_quota}/{planInfo.total_quota} kullanıldı)
            </span>
          )}
        </p>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {plans.map((plan, i) => {
          const isCurrentPlan = plan.key === planInfo.plan_type;
          const accent = plan.key === 'pro';
          const popular = plan.key === 'pro';

          return (
            <motion.div
              key={plan.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`relative rounded-3xl p-8 border shadow-sm transition-shadow hover:shadow-md ${
                accent
                  ? 'bg-gradient-to-br from-slate-900 to-slate-800 border-slate-700 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {popular && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-teal-500 to-cyan-500 text-white px-4 py-1 rounded-full text-xs font-bold shadow-lg">
                  En Popüler
                </div>
              )}

              <div className="flex items-center gap-2 mb-2">
                {accent ? (
                  <Crown className="w-5 h-5 text-amber-400" />
                ) : (
                  <Zap className="w-5 h-5 text-teal-500" />
                )}
                <h3 className="text-xl font-bold">{plan.name}</h3>
              </div>
              <p className={`text-sm mb-6 ${accent ? 'text-slate-300' : 'text-slate-500'}`}>
                {plan.description}
              </p>

              <div className="mb-6">
                <span className="text-4xl font-extrabold">₺{plan.price.toLocaleString('tr-TR')}</span>
                <span className={`${accent ? 'text-slate-400' : 'text-slate-500'}`}>/ay</span>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-sm">
                    <CheckCircle2 className={`w-4.5 h-4.5 flex-shrink-0 ${accent ? 'text-teal-400' : 'text-teal-500'}`} />
                    <span className={accent ? 'text-slate-200' : 'text-slate-700'}>{f}</span>
                  </li>
                ))}
              </ul>

              {isCurrentPlan ? (
                <div className={`w-full py-3.5 rounded-xl font-bold text-center text-sm border ${
                  accent
                    ? 'border-slate-600 text-slate-400'
                    : 'border-slate-200 text-slate-400'
                }`}>
                  Mevcut Planınız
                </div>
              ) : (
                <button
                  onClick={() => navigate(`/checkout?plan=${plan.key}`)}
                  className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm transition-all active:scale-[0.97] ${
                    accent
                      ? 'bg-white text-slate-900 hover:bg-slate-100'
                      : 'bg-teal-600 text-white hover:bg-teal-700 shadow-lg shadow-teal-600/20'
                  }`}
                >
                  Satın Al
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Bottom note */}
      <p className="text-center text-xs text-slate-400 mt-10">
        Planınızı istediğiniz zaman değiştirebilir veya iptal edebilirsiniz. Tüm ödemeler güvenli SSL ile korunmaktadır.
      </p>
    </div>
  );
}
