import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Stethoscope, Mail, Lock, User, Building, ArrowRight, ArrowLeft, CheckCircle2, Circle, X, Loader2, AlertCircle } from 'lucide-react';
import axios from 'axios';

// Modal Component (DEĞİŞTİRİLMEDİ)
const Modal = ({ isOpen, onClose, title, content }: { isOpen: boolean, onClose: () => void, title: string, content: React.ReactNode }) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        >
          <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
            <h3 className="text-xl font-bold text-slate-900">{title}</h3>
            <button 
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6 overflow-y-auto text-slate-600 leading-relaxed space-y-4">
            {content}
          </div>
          <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end">
            <button 
              onClick={onClose}
              className="px-6 py-2.5 bg-trust-600 hover:bg-trust-700 text-white font-medium rounded-xl transition-colors shadow-sm"
            >
              Anladım, Kapat
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default function Signup() {
  const navigate = useNavigate();
  
  // Form State'leri
  const [name, setName] = useState('');
  const [clinic, setClinic] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeModal, setActiveModal] = useState<'terms' | 'privacy' | null>(null);

  // Backend durum State'leri
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const passwordRules = [
    { id: 'length', text: 'En az 8 karakter', test: (p: string) => p.length >= 8 },
    { id: 'uppercase', text: 'En az 1 büyük harf', test: (p: string) => /[A-Z]/.test(p) },
    { id: 'number', text: 'En az 1 rakam', test: (p: string) => /[0-9]/.test(p) },
    { id: 'special', text: 'En az 1 özel karakter (., *, ! vs.)', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
  ];

  const isPasswordValid = passwordRules.every(rule => rule.test(password));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordValid) return;

    setErrorMsg(null);
    setIsLoading(true);

    try {
      // Backend'e kayıt isteği atıyoruz
      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      await axios.post(`${API}/api/register`, {
        full_name: name,
        email: email,
        password: password,
        // Not: Backend'deki Pydantic modeline 'clinic_name' eklersen bu veri de veritabanına yazılır.
        clinic_name: clinic 
      });

      // Kayıt başarılıysa yeşil mesaj göster ve yönlendir
      const urlParams = new URLSearchParams(window.location.search);
      const pendingPlan = urlParams.get('plan');
      if (pendingPlan) {
        setSuccessMsg("Kayıt başarılı! Ödeme sayfasına yönlendiriliyorsunuz...");
        setTimeout(() => {
          navigate(`/checkout?plan=${pendingPlan}`);
        }, 2000);
      } else {
        setSuccessMsg("Kayıt başarıyla oluşturuldu! Giriş sayfasına yönlendiriliyorsunuz...");
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      }

    } catch (err: any) {
      // Backend'den gelen hata (örn: "Bu e-posta zaten kayıtlı")
      if (err.response && err.response.data && err.response.data.detail) {
        setErrorMsg(err.response.data.detail);
      } else {
        setErrorMsg('Sunucuya bağlanılamadı. Lütfen backendin açık olduğundan emin olun.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const modalContents = {
    terms: (
      <>
        <p><strong>1. Taraflar ve Kapsam</strong></p>
        <p>İşbu Hizmet Şartları Sözleşmesi ("Sözleşme"), Candent AI ("Şirket") ile platforma kayıt olan sağlık profesyoneli veya sağlık kuruluşu ("Kullanıcı") arasında akdedilmiştir. Kullanıcı, platforma kayıt olarak bu sözleşmenin tüm şartlarını kabul etmiş sayılır.</p>
        
        <p><strong>2. Hizmetin Niteliği ve Sınırları</strong></p>
        <p>Candent AI, diş hekimlerine radyolojik analiz süreçlerinde yardımcı olmak üzere tasarlanmış yapay zeka tabanlı bir karar destek sistemidir. Sistem tarafından sunulan analiz sonuçları, tespitler ve numaralandırmalar <strong>kesinlikle tıbbi bir teşhis niteliği taşımaz.</strong> Nihai teşhis ve tedavi planlaması münhasıran Kullanıcı'nın (hekimin) sorumluluğundadır.</p>
        
        <p><strong>3. Kullanıcı Yükümlülükleri</strong></p>
        <p>Kullanıcı, sisteme yüklediği tüm verilerin (röntgen görüntüleri vb.) yasal mevzuata uygun olarak elde edildiğini ve hastalarından gerekli aydınlatılmış onamların alındığını beyan ve taahhüt eder. Kullanıcı, hesap bilgilerinin güvenliğinden bizzat sorumludur.</p>
        
        <p><strong>4. Fikri Mülkiyet Hakları</strong></p>
        <p>Platformun yazılımı, algoritmaları, tasarımı ve tüm içerikleri Şirket'in mülkiyetindedir. Kullanıcıya yalnızca hizmetten yararlanması için kişisel, devredilemez ve münhasır olmayan bir kullanım hakkı (lisans) verilmektedir.</p>
      </>
    ),
    privacy: (
      <>
        <p><strong>1. Veri İşleme Amacı ve Kapsamı</strong></p>
        <p>Candent AI ("Şirket"), sağlık hizmeti sunucularına (klinikler, hastaneler, muayenehaneler) yapay zeka destekli radyolojik analiz hizmeti sunmaktadır. Bu kapsamda sisteme yüklenen panoramik diş röntgenleri, yalnızca anlık analiz amacıyla işlenmektedir.</p>
        
        <p><strong>2. Verilerin Saklanmaması Prensibi</strong></p>
        <p>Sistemimize yüklenen hastane röntgen verileri, sunucularımızda <strong>ASLA kalıcı olarak saklanmamaktadır</strong>. Görüntüler, yapay zeka modelimiz tarafından analiz edildikten ve sonuç raporu oluşturulduktan hemen sonra (milisaniyeler içerisinde) RAM (geçici bellek) üzerinden kalıcı olarak silinmektedir.</p>
        
        <p><strong>3. Uçtan Uca Şifreleme ve Güvenlik</strong></p>
        <p>Klinik bilgisayarı ile Candent AI sunucuları arasındaki tüm veri transferleri, endüstri standardı TLS 1.3 protokolü ile uçtan uca şifrelenmektedir. Veriler aktarım sırasında (in-transit) ve işlenme sırasında (in-memory) en üst düzey kriptografik algoritmalarla korunmaktadır.</p>
        
        <p><strong>4. Üçüncü Şahıslarla Paylaşım</strong></p>
        <p>Kullanıcı verileriniz (doktor hesapları, klinik bilgileri, kullanım istatistikleri vb.) <strong>kesinlikle 3. şahıslarla, reklam verenlerle veya veri brokerlarıyla paylaşılmamakta ve satılmamaktadır.</strong></p>
      </>
    )
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans relative">
      {/* Back to Home Button */}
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
          Klinik Hesabı Oluşturun
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Zaten hesabınız var mı?{' '}
          <Link to="/login" className="font-medium text-trust-600 hover:text-trust-500">
            Giriş yapın
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
          
          {/* HATA MESAJI */}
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

          {/* BAŞARI MESAJI */}
          {successMsg && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 text-green-700 text-sm flex items-start gap-3 rounded-md"
            >
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span className="font-medium">{successMsg}</span>
            </motion.div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                Ad Soyad
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="Dr. Ahmet Yılmaz"
                />
              </div>
            </div>

            <div>
              <label htmlFor="clinic" className="block text-sm font-medium text-slate-700">
                Klinik Adı
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Building className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="clinic"
                  name="clinic"
                  type="text"
                  required
                  value={clinic}
                  onChange={(e) => setClinic(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="Candent Ağız ve Diş Sağlığı"
                />
              </div>
            </div>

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
                  name="email"
                  type="email"
                  autoComplete="email"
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
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="focus:ring-trust-500 focus:border-trust-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-lg py-3 border bg-slate-50"
                  placeholder="••••••••"
                />
              </div>
              
              {/* Password Rules */}
              <div className="mt-3 space-y-2">
                {passwordRules.map((rule) => {
                  const isValid = rule.test(password);
                  return (
                    <div key={rule.id} className="flex items-center text-sm">
                      {isValid ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 mr-2 flex-shrink-0" />
                      )}
                      <span className={isValid ? "text-slate-700" : "text-slate-500"}>
                        {rule.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="terms"
                  name="terms"
                  type="checkbox"
                  required
                  className="h-4 w-4 text-trust-600 focus:ring-trust-500 border-slate-300 rounded mt-0.5"
                />
              </div>
              <label htmlFor="terms" className="ml-2 block text-sm text-slate-900">
                <button 
                  type="button"
                  onClick={() => setActiveModal('terms')}
                  className="text-trust-600 hover:text-trust-700 underline underline-offset-2 font-medium"
                >
                  Hizmet Şartlarını
                </button>
                {' '}ve{' '}
                <button 
                  type="button"
                  onClick={() => setActiveModal('privacy')}
                  className="text-trust-600 hover:text-trust-700 underline underline-offset-2 font-medium"
                >
                  Gizlilik Politikasını
                </button>
                {' '}kabul ediyorum.
              </label>
            </div>

            <div>
              <button
                type="submit"
                disabled={!isPasswordValid || isLoading}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-trust-600 hover:bg-trust-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-trust-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Kayıt Yapılıyor...
                  </>
                ) : (
                  <>
                    Kayıt Ol
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modals */}
      <Modal 
        isOpen={activeModal === 'terms'} 
        onClose={() => setActiveModal(null)} 
        title="Hizmet Şartları"
        content={modalContents.terms}
      />
      <Modal 
        isOpen={activeModal === 'privacy'} 
        onClose={() => setActiveModal(null)} 
        title="Gizlilik Politikası"
        content={modalContents.privacy}
      />
    </div>
  );
}