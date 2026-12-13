import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { 
  Activity, 
  Scan, 
  BrainCircuit, 
  ShieldCheck, 
  Upload, 
  Cpu, 
  FileText,
  ChevronRight,
  Stethoscope,
  Menu,
  X,
  CheckCircle2,
  Star,
  ChevronDown,
  MapPin,
  Phone,
  Mail
} from 'lucide-react';

const fadeIn = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6 }
};

function usePlanCheckout() {
  const navigate = useNavigate();
  const isAuthenticated = !!localStorage.getItem('authToken');
  return (planKey: string) => {
    if (isAuthenticated) {
      navigate(`/checkout?plan=${planKey}`);
    } else {
      navigate(`/signup?plan=${planKey}`);
    }
  };
}

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

// Modal Component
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

export default function Landing() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const goCheckout = usePlanCheckout();
  
  // Modal States
  const [activeModal, setActiveModal] = useState<'kvkk' | 'privacy' | 'terms' | null>(null);

  // Planları backend'den al
  const [apiPlans, setApiPlans] = useState<{key:string;name:string;quota:number;price:number;description:string;features:string[]}[]>([]);
  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_BASE || 'http://localhost:8000'}/api/plans`).then(r => setApiPlans(r.data)).catch(() => {});
  }, []);
  const standartPlan = apiPlans.find(p => p.key === 'standart');
  const proPlan = apiPlans.find(p => p.key === 'pro');

  const faqs = [
    {
      question: "Candent AI sistemine hangi formatlarda röntgen yükleyebilirim?",
      answer: "Standart olarak JPG ve PNG formatları desteklenmektedir. Yüksek çözünürlüklü görüntüler daha iyi sonuçlar verir."
    },
    {
      question: "Hasta verileri nasıl korunuyor?",
      answer: "Tüm veriler kapalı PostgreSQL altyapısında şifrelenerek ve anonimleştirilerek saklanır. KVKK ve GDPR standartlarına tam uyumluyuz."
    },
    {
      question: "Analiz sonuçları ne kadar sürede çıkıyor?",
      answer: "Yapay zeka modellerimiz saniyeler içinde analiz raporunu ekranınıza yansıtır. Ortalama işlem süresi 2-3 saniyedir."
    }
  ];

  const testimonials = [
    {
      name: "Dr. Ayşe Yılmaz",
      role: "Ortodonti Uzmanı",
      content: "Candent AI sayesinde klinikteki teşhis hızımız iki katına çıktı. Gözden kaçabilecek minik lezyonları bile anında yakalıyor.",
      rating: 5
    },
    {
      name: "Dr. Caner Demir",
      role: "Çene Cerrahı",
      content: "Özellikle gömülü dişlerin tespiti ve FDI numaralandırmasındaki doğruluk oranı inanılmaz. Asistan hekimlerimiz için harika bir yardımcı.",
      rating: 5
    },
    {
      name: "Dt. Zeynep Kaya",
      role: "Klinik Yöneticisi",
      content: "Hastalarımıza durumu açıklarken görsel raporlar çok işimize yarıyor. Tedavi kabul oranlarımızda ciddi bir artış gözlemledik.",
      rating: 5
    }
  ];

  // Modal Contents
  const modalContents = {
    kvkk: (
      <>
        <p><strong>1. Veri İşleme Amacı ve Kapsamı</strong></p>
        <p>Candent AI ("Şirket"), sağlık hizmeti sunucularına (klinikler, hastaneler, muayenehaneler) yapay zeka destekli radyolojik analiz hizmeti sunmaktadır. Bu kapsamda sisteme yüklenen panoramik diş röntgenleri, yalnızca anlık analiz amacıyla işlenmektedir.</p>
        
        <p><strong>2. Verilerin Saklanmaması Prensibi</strong></p>
        <p>Sistemimize yüklenen hastane röntgen verileri, sunucularımızda <strong>ASLA kalıcı olarak saklanmamaktadır</strong>. Görüntüler, yapay zeka modelimiz tarafından analiz edildikten ve sonuç raporu oluşturulduktan hemen sonra (milisaniyeler içerisinde) RAM (geçici bellek) üzerinden kalıcı olarak silinmektedir.</p>
        
        <p><strong>3. Uçtan Uca Şifreleme ve Güvenlik</strong></p>
        <p>Klinik bilgisayarı ile Candent AI sunucuları arasındaki tüm veri transferleri, endüstri standardı TLS 1.3 protokolü ile uçtan uca şifrelenmektedir. Veriler aktarım sırasında (in-transit) ve işlenme sırasında (in-memory) en üst düzey kriptografik algoritmalarla korunmaktadır.</p>
        
        <p><strong>4. Sağlık Verisi Güvenliği Standartları</strong></p>
        <p>Altyapımız, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK), Sağlık Bakanlığı Bilgi Güvenliği Politikaları Yönergesi ve uluslararası HIPAA standartlarına tam uyumlu olarak tasarlanmıştır. Sistemimizde hiçbir hastanın kimlik bilgisi (ad, soyad, TC kimlik no) röntgen görüntüleriyle eşleştirilerek işlenmez; süreç tamamen anonimleştirilmiş veriler üzerinden yürütülür.</p>
      </>
    ),
    privacy: (
      <>
        <p><strong>1. Toplanan Bilgiler</strong></p>
        <p>Candent AI platformunu kullanabilmeniz için klinik adı, yetkili hekim adı, kurumsal e-posta adresi ve iletişim bilgileri gibi temel hesap bilgileri toplanmaktadır. Bu bilgiler, yalnızca size hizmet sunabilmek, faturalandırma işlemlerini gerçekleştirmek ve teknik destek sağlamak amacıyla kullanılmaktadır.</p>
        
        <p><strong>2. Üçüncü Şahıslarla Paylaşım</strong></p>
        <p>Kullanıcı verileriniz (doktor hesapları, klinik bilgileri, kullanım istatistikleri vb.) <strong>kesinlikle 3. şahıslarla, reklam verenlerle veya veri brokerlarıyla paylaşılmamakta ve satılmamaktadır.</strong> Verileriniz yalnızca yasal bir zorunluluk olması durumunda, yetkili resmi makamların usulüne uygun talepleri doğrultusunda paylaşılabilir.</p>
        
        <p><strong>3. Çerezler (Cookies) ve İzleme</strong></p>
        <p>Platformumuz, yalnızca oturum yönetimi ve temel güvenlik işlevleri için gerekli olan zorunlu çerezleri (essential cookies) kullanmaktadır. Kullanıcı davranışlarını izleyen, profilleme yapan veya pazarlama amacıyla kullanılan üçüncü taraf takip çerezleri sistemimizde yer almamaktadır.</p>
        
        <p><strong>4. Veri İhlali Bildirimi</strong></p>
        <p>Olası bir veri güvenliği ihlali durumunda, Candent AI, yasal mevzuata uygun olarak en geç 72 saat içerisinde ilgili kullanıcıları ve Kişisel Verileri Koruma Kurumu'nu bilgilendirmeyi taahhüt eder.</p>
      </>
    ),
    terms: (
      <>
        <p><strong>1. Sistemin Niteliği: Karar Destek Sistemi</strong></p>
        <p>Candent AI, diş hekimleri ve radyoloji uzmanları için geliştirilmiş bir <strong>"Karar Destek Sistemi"dir.</strong> Sistem, derin öğrenme algoritmaları kullanarak panoramik röntgenler üzerinde patoloji tespiti ve numaralandırma önerileri sunar. Ancak bu öneriler, hiçbir koşulda bağımsız bir tıbbi teşhis veya tedavi planı yerine geçmez.</p>
        
        <p><strong>2. Tıbbi Sorumluluk Reddi (Disclaimer)</strong></p>
        <p>Nihai teşhis ve tedavi kararı <strong>her zaman ve münhasıran ilgili hekime aittir.</strong> Candent AI sisteminin sunduğu analiz sonuçları, hekimin klinik muayenesi, hastanın anamnezi ve diğer tanı yöntemleriyle birlikte değerlendirilmelidir. Şirketimiz, sistemin ürettiği sonuçlara dayanılarak alınan tıbbi kararlardan, uygulanan tedavilerden veya gözden kaçan patolojilerden dolayı hiçbir hukuki veya cezai sorumluluk kabul etmez.</p>
        
        <p><strong>3. Doğruluk Oranı ve Sınırlar</strong></p>
        <p>Sistemimiz laboratuvar testlerinde %98'e varan doğruluk oranlarına ulaşmış olsa da, bu oran <strong>klinik bir kesinlik garantisi vermez.</strong> Görüntü kalitesi, hastanın anatomik varyasyonları, artefaktlar veya modelin eğitim verisi dışındaki nadir vakalar nedeniyle sistem yanlış pozitif (false positive) veya yanlış negatif (false negative) sonuçlar üretebilir. Hekim, sistemin çıktılarını her zaman kendi mesleki bilgi ve tecrübesiyle doğrulamakla yükümlüdür.</p>
        
        <p><strong>4. Kullanım Lisansı</strong></p>
        <p>Platform, yalnızca yetkili sağlık profesyonellerinin kullanımına sunulmuştur. Hesabınızı yetkisiz kişilerle paylaşmanız, sistemi tersine mühendislik (reverse engineering) yöntemleriyle incelemeniz veya ticari amaçlarla kopyalamanız kesinlikle yasaktır.</p>
      </>
    )
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-trust-100 selection:text-trust-900">
      {/* Navigation */}
      <nav className="fixed w-full bg-white/80 backdrop-blur-md z-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center gap-2">
              <div className="bg-trust-600 p-2 rounded-lg">
                <Stethoscope className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-trust-700 to-trust-500">
                Candent AI
              </span>
            </div>
            
            {/* Desktop Menu */}
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-slate-600 hover:text-trust-600 font-medium transition-colors">Özellikler</a>
              <a href="#how-it-works" className="text-slate-600 hover:text-trust-600 font-medium transition-colors">Nasıl Çalışır?</a>
              <a href="#pricing" className="text-slate-600 hover:text-trust-600 font-medium transition-colors">Fiyatlandırma</a>
              <Link to="/login" className="text-trust-600 hover:text-trust-700 font-medium transition-colors">Giriş Yap</Link>
              <Link to="/signup" className="bg-trust-600 hover:bg-trust-700 text-white px-6 py-2.5 rounded-full font-medium transition-all shadow-lg shadow-trust-600/20 hover:shadow-trust-600/40">
                Klinik Hesabı Oluştur
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center">
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="text-slate-600 hover:text-trust-600 focus:outline-none"
              >
                {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-4 space-y-1 shadow-lg">
            <a href="#features" onClick={() => setIsMenuOpen(false)} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-trust-600 hover:bg-trust-50">Özellikler</a>
            <a href="#how-it-works" onClick={() => setIsMenuOpen(false)} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-trust-600 hover:bg-trust-50">Nasıl Çalışır?</a>
            <a href="#pricing" onClick={() => setIsMenuOpen(false)} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-trust-600 hover:bg-trust-50">Fiyatlandırma</a>
            <Link to="/login" onClick={() => setIsMenuOpen(false)} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-trust-600 hover:bg-trust-50">Giriş Yap</Link>
            <Link to="/signup" onClick={() => setIsMenuOpen(false)} className="block w-full mt-4 bg-trust-600 text-white px-3 py-3 rounded-lg font-medium shadow-md text-center">
              Klinik Hesabı Oluştur
            </Link>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1606811841689-23dfddce3e95?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-5"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-trust-50/80 via-white/50 to-white"></div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            className="text-center max-w-4xl mx-auto"
            initial="initial"
            animate="animate"
            variants={staggerContainer}
          >
            <motion.div variants={fadeIn} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-trust-100 text-trust-700 font-medium text-sm mb-8 border border-trust-200">
              <span className="flex h-2 w-2 rounded-full bg-trust-600 animate-pulse"></span>
              Yapay Zeka Destekli Diş Radyolojisi
            </motion.div>
            <motion.h1 variants={fadeIn} className="text-4xl md:text-6xl lg:text-7xl font-extrabold text-slate-900 tracking-tight mb-8 leading-tight">
              Candent AI: Diş Radyolojisinde <span className="text-transparent bg-clip-text bg-gradient-to-r from-trust-600 to-medical-500">Yapay Zeka Dönüşümü</span>
            </motion.h1>
            <motion.p variants={fadeIn} className="text-lg md:text-xl text-slate-600 mb-10 leading-relaxed max-w-3xl mx-auto">
              Panoramik röntgenleri saniyeler içinde analiz edin. 
              <strong className="text-slate-900 font-semibold"> %94 doğrulukla</strong> çürükleri, kistleri ve gömülü dişleri anında tespit ederek teşhis sürecinizi hızlandırın.
            </motion.p>
            <motion.div variants={fadeIn} className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link to="/signup" className="w-full sm:w-auto px-8 py-4 bg-trust-600 hover:bg-trust-700 text-white rounded-full font-semibold text-lg transition-all shadow-xl shadow-trust-600/30 hover:shadow-trust-600/50 flex items-center justify-center gap-2 group">
                Klinik Hesabı Oluştur
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <a href="#features" className="w-full sm:w-auto px-8 py-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-full font-semibold text-lg transition-all shadow-sm flex items-center justify-center gap-2">
                Sistemi İncele
              </a>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Gelişmiş Analiz Yetenekleri</h2>
            <p className="text-lg text-slate-600">Yapay zeka destekli sistemimiz, teşhis sürecinizi hızlandırmak ve doğruluğu artırmak için tasarlandı.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { icon: Activity, title: "Otomatik FDI Numaralandırma", desc: "32 dişi uluslararası standartlarda tanıma ve numaralandırma.", color: "trust" },
              { icon: Scan, title: "Detaylı Patoloji Analizi", desc: "Başlangıç ve derin çürükler, periapikal lezyonlar ve gömülü diş tespiti.", color: "medical" },
              { icon: BrainCircuit, title: "Akıllı Eşleştirme (IoU)", desc: "Tespit edilen hastalığın hangi dişte olduğunu tam belirleme.", color: "indigo" },
              { icon: ShieldCheck, title: "PostgreSQL Arşivi", desc: "Hasta verilerini ve analiz sonuçlarını güvenle saklama.", color: "teal" }
            ].map((feature, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: idx * 0.1 }}
                className="bg-slate-50 rounded-3xl p-8 border border-slate-100 hover:shadow-xl hover:shadow-slate-200/50 transition-all group"
              >
                <div className={`w-14 h-14 bg-${feature.color}-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <feature.icon className={`w-7 h-7 text-${feature.color}-600`} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">{feature.title}</h3>
                <p className="text-slate-600 leading-relaxed text-sm">
                  {feature.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="how-it-works" className="py-24 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-40 -mt-40 w-96 h-96 rounded-full bg-trust-600/20 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 -ml-40 -mb-40 w-96 h-96 rounded-full bg-medical-600/20 blur-3xl"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Nasıl Çalışır?</h2>
            <p className="text-lg text-slate-400">Sadece 3 basit adımla panoramik röntgenlerinizi analiz edin.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-10 left-0 w-full h-0.5 bg-gradient-to-r from-trust-600/0 via-trust-600/50 to-trust-600/0 z-0"></div>

            {[
              { icon: Upload, title: "1. Röntgeni Yükle", desc: "Hastaya ait panoramik röntgen görüntüsünü sisteme yükleyin.", color: "trust" },
              { icon: Cpu, title: "2. Yapay Zeka Tarasın", desc: "Arka planda çalışan derin öğrenme modellerimiz görüntüyü detaylıca tarasın.", color: "medical" },
              { icon: FileText, title: "3. Anında Rapor Al", desc: "Hastalıkların ve dişlerin işaretlendiği detaylı raporu inceleyin.", color: "indigo" }
            ].map((step, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.2 }}
                className="relative z-10 flex flex-col items-center text-center mt-8 md:mt-0"
              >
                <div className={`w-20 h-20 bg-slate-800 border-2 border-${step.color}-500 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(var(--color-${step.color}-500),0.3)]`}>
                  <step.icon className={`w-8 h-8 text-${step.color}-400`} />
                </div>
                <div className="bg-slate-800/50 backdrop-blur-sm p-6 rounded-2xl border border-slate-700/50 w-full h-full">
                  <h3 className="text-xl font-bold mb-3 text-white">{step.title}</h3>
                  <p className="text-slate-400">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Demo / Before-After Section */}
      <section className="py-24 bg-slate-50 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Sistemi İş Başında Görün</h2>
            <p className="text-lg text-slate-600">Yapay zekanın gözünden panoramik röntgen analizi.</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative max-w-5xl mx-auto bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex flex-col md:flex-row">
              {/* Before */}
              <div className="w-full md:w-1/2 relative border-b md:border-b-0 md:border-r border-slate-200">
                <div className="absolute top-4 left-4 z-10 bg-slate-900/80 backdrop-blur-sm text-white px-3 py-1 rounded-full text-sm font-medium">
                  Orijinal Röntgen
                </div>
                <img 
                  src="https://images.unsplash.com/photo-1606811841689-23dfddce3e95?q=80&w=2070&auto=format&fit=crop" 
                  alt="Normal X-Ray" 
                  className="w-full h-[300px] md:h-[400px] object-cover grayscale"
                />
              </div>
              
              {/* After */}
              <div className="w-full md:w-1/2 relative bg-slate-900">
                <div className="absolute top-4 right-4 z-10 bg-trust-600 text-white px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2 shadow-lg">
                  <Activity className="w-4 h-4" />
                  Candent AI Analizi
                </div>
                <div className="relative w-full h-[300px] md:h-[400px] overflow-hidden">
                  <img 
                    src="https://images.unsplash.com/photo-1606811841689-23dfddce3e95?q=80&w=2070&auto=format&fit=crop" 
                    alt="Analyzed X-Ray" 
                    className="w-full h-full object-cover opacity-60 grayscale"
                  />
                  {/* Mock Bounding Boxes */}
                  <div className="absolute top-[30%] left-[20%] w-16 h-20 border-2 border-red-500 bg-red-500/20 rounded-sm shadow-[0_0_15px_rgba(239,68,68,0.5)]">
                    <span className="absolute -top-7 left-0 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded whitespace-nowrap">
                      T-28: Deep Caries
                    </span>
                  </div>
                  <div className="absolute bottom-[25%] right-[30%] w-14 h-16 border-2 border-blue-500 bg-blue-500/20 rounded-sm shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                    <span className="absolute -top-7 left-0 bg-blue-500 text-white text-xs font-bold px-2 py-1 rounded whitespace-nowrap">
                      T-46: Initial Caries
                    </span>
                  </div>
                  <div className="absolute bottom-[20%] left-[15%] w-16 h-14 border-2 border-purple-500 bg-purple-500/20 rounded-sm shadow-[0_0_15px_rgba(168,85,247,0.5)]">
                    <span className="absolute -top-7 left-0 bg-purple-500 text-white text-xs font-bold px-2 py-1 rounded whitespace-nowrap">
                      T-38: Impacted
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Kliniklerin Tercihi</h2>
            <p className="text-lg text-slate-600">Candent AI kullanan hekimlerimizin deneyimleri.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.2 }}
                className="bg-slate-50 p-8 rounded-3xl border border-slate-100 shadow-sm"
              >
                <div className="flex gap-1 mb-6">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className="text-slate-700 mb-8 leading-relaxed italic">"{testimonial.content}"</p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-trust-100 rounded-full flex items-center justify-center text-trust-700 font-bold text-lg">
                    {testimonial.name.charAt(4)}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">{testimonial.name}</h4>
                    <p className="text-sm text-slate-500">{testimonial.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Esnek Fiyatlandırma Planları</h2>
            <p className="text-lg text-slate-600">Kliniğinizin büyüklüğüne ve ihtiyaçlarına en uygun planı seçin.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto items-center">
            {/* Plan 1 */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm"
            >
              <h3 className="text-xl font-bold text-slate-900 mb-2">{standartPlan?.name || 'Standart Klinik'}</h3>
              <p className="text-slate-500 mb-6">{standartPlan?.description || 'Küçük ve orta ölçekli klinikler için ideal.'}</p>
              <div className="mb-8">
                <span className="text-4xl font-extrabold text-slate-900">₺{standartPlan ? standartPlan.price.toLocaleString('tr-TR') : '1.500'}</span>
                <span className="text-slate-500">/ay</span>
              </div>
              <ul className="space-y-4">
                {(standartPlan?.features || ['Aylık 150 Görüntüleme', 'E-posta Desteği', 'Temel Raporlama']).map((f) => (
                  <li key={f} className="flex items-center gap-3 text-slate-700">
                    <CheckCircle2 className="w-5 h-5 text-trust-500" />
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Plan 2 - Popular */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="bg-trust-900 p-8 rounded-3xl border border-trust-700 shadow-2xl relative transform md:-translate-y-4"
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-medical-400 to-trust-400 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg">
                En Popüler
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{proPlan?.name || 'Pro Hastane'}</h3>
              <p className="text-trust-200 mb-6">{proPlan?.description || 'Yoğun poliklinikler ve hastaneler için.'}</p>
              <div className="mb-8">
                <span className="text-4xl font-extrabold text-white">₺{proPlan ? proPlan.price.toLocaleString('tr-TR') : '4.999'}</span>
                <span className="text-trust-300">/ay</span>
              </div>
              <ul className="space-y-4">
                {(proPlan?.features || ['Aylık 1000 Görüntüleme', 'API Erişimi', 'Öncelikli 7/24 Destek', 'Gelişmiş İstatistikler']).map((f) => (
                  <li key={f} className="flex items-center gap-3 text-trust-100">
                    <CheckCircle2 className="w-5 h-5 text-medical-400" />
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Plan 3 */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm"
            >
              <h3 className="text-xl font-bold text-slate-900 mb-2">Kurumsal / Üniversite</h3>
              <p className="text-slate-500 mb-6">Büyük sağlık grupları ve akademiler için.</p>
              <div className="mb-8">
                <span className="text-3xl font-extrabold text-slate-900">Özel Fiyat</span>
              </div>
              <ul className="space-y-4 mb-8">
                <li className="flex items-center gap-3 text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-trust-500" />
                  Özel Veri Tabanı
                </li>
                <li className="flex items-center gap-3 text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-trust-500" />
                  Yerinde (On-Premise) Kurulum
                </li>
                <li className="flex items-center gap-3 text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-trust-500" />
                  Özel Model Eğitimi
                </li>
              </ul>
              <a href="#" className="block w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold rounded-xl text-center transition-colors">
                Satış Ekibiyle Görüş
              </a>
            </motion.div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-24 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Sıkça Sorulan Sorular</h2>
            <p className="text-lg text-slate-600">Candent AI hakkında merak ettikleriniz.</p>
          </motion.div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="border border-slate-200 rounded-2xl overflow-hidden"
              >
                <button 
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between p-6 text-left bg-white hover:bg-slate-50 transition-colors"
                >
                  <span className="font-semibold text-slate-900">{faq.question}</span>
                  <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="p-6 pt-0 bg-white text-slate-600 leading-relaxed border-t border-slate-100">
                    {faq.answer}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-trust-600 text-white text-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-5xl font-bold mb-6">Klinik Süreçlerinizi Yapay Zeka ile Hızlandırın</h2>
          <p className="text-xl text-trust-100 mb-10 max-w-2xl mx-auto">
            Candent AI'ın gücünü keşfedin ve teşhislerinizde yeni bir döneme adım atın.
          </p>
          <Link to="/signup" className="px-8 py-4 bg-white text-trust-600 hover:bg-trust-50 rounded-full font-bold text-lg transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 mx-auto group w-fit">
            Klinik Hesabı Oluştur
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* New Footer */}
      <footer className="bg-slate-900 text-slate-300 py-16 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-8">
            
            {/* Brand & Logo */}
            <div className="md:col-span-4 space-y-6">
              <Link to="/" className="flex items-center gap-2 inline-block w-fit group">
                <div className="bg-trust-600 p-2 rounded-lg group-hover:bg-trust-500 transition-colors">
                  <Stethoscope className="w-6 h-6 text-white" />
                </div>
                <span className="text-2xl font-bold text-white group-hover:text-trust-100 transition-colors">Candent AI</span>
              </Link>
              <p className="text-slate-400 leading-relaxed text-sm">
                Diş hekimleri ve radyoloji uzmanları için geliştirilmiş, yüksek doğruluk oranına sahip yapay zeka destekli karar destek sistemi.
              </p>
            </div>

            {/* Contact Info */}
            <div className="md:col-span-4 space-y-6">
              <h4 className="text-white font-bold text-lg">İletişim</h4>
              <ul className="space-y-4">
                <li className="flex items-start gap-3 text-sm">
                  <MapPin className="w-5 h-5 text-trust-500 flex-shrink-0 mt-0.5" />
                  <a 
                    href="https://maps.google.com/?q=Kayseri+Üniversitesi+Teknopark" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    Kayseri Üniversitesi Teknopark,<br />Ar-Ge Binası, Kayseri / Türkiye
                  </a>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  <Phone className="w-5 h-5 text-trust-500 flex-shrink-0" />
                  <a href="tel:+908501234567" className="hover:text-white transition-colors">+90 850 123 45 67</a>
                </li>
                <li className="flex items-center gap-3 text-sm">
                  <Mail className="w-5 h-5 text-trust-500 flex-shrink-0" />
                  <a href="mailto:iletisim@candent.ai" className="hover:text-white transition-colors">iletisim@candent.ai</a>
                </li>
              </ul>
            </div>

            {/* Legal Links */}
            <div className="md:col-span-4 space-y-6">
              <h4 className="text-white font-bold text-lg">Yasal</h4>
              <ul className="space-y-3">
                <li>
                  <button 
                    onClick={() => setActiveModal('kvkk')}
                    className="text-sm hover:text-trust-400 transition-colors flex items-center gap-2"
                  >
                    <ChevronRight className="w-4 h-4 text-trust-600" />
                    KVKK Aydınlatma Metni
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveModal('privacy')}
                    className="text-sm hover:text-trust-400 transition-colors flex items-center gap-2"
                  >
                    <ChevronRight className="w-4 h-4 text-trust-600" />
                    Gizlilik Politikası
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveModal('terms')}
                    className="text-sm hover:text-trust-400 transition-colors flex items-center gap-2"
                  >
                    <ChevronRight className="w-4 h-4 text-trust-600" />
                    Kullanım Şartları
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-16 pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-sm text-slate-500">
              &copy; {new Date().getFullYear()} Candent AI. Tüm hakları saklıdır.
            </div>
            <div className="text-sm text-slate-500">
              Kayseri Üniversitesi Bilgisayar Mühendisliği Bitirme Projesi
            </div>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <Modal 
        isOpen={activeModal === 'kvkk'} 
        onClose={() => setActiveModal(null)} 
        title="KVKK Aydınlatma Metni"
        content={modalContents.kvkk}
      />
      <Modal 
        isOpen={activeModal === 'privacy'} 
        onClose={() => setActiveModal(null)} 
        title="Gizlilik Politikası"
        content={modalContents.privacy}
      />
      <Modal 
        isOpen={activeModal === 'terms'} 
        onClose={() => setActiveModal(null)} 
        title="Kullanım Şartları (Sorumluluk Reddi)"
        content={modalContents.terms}
      />
    </div>
  );
}
