import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { 
  User, Bell, Shield, Save, Mail, Phone, Building, Camera, Loader2, Check, Eye, EyeOff, AlertCircle
} from 'lucide-react';

interface ProfileData {
  full_name: string;
  email: string;
  tc_no: string;
  phone: string;
  clinic_name: string;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('profile');
  const { profileImage: contextProfileImage, setProfileImage: setContextProfileImage, uploadProfileImage } = useAuth();
  const [profileImage, setProfileImage] = useState<string | null>(contextProfileImage);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { addNotification } = useNotification();

  // Profil form state'i
  const [profileData, setProfileData] = useState<ProfileData>({
    full_name: '',
    email: '',
    tc_no: '',
    phone: '',
    clinic_name: ''
  });

  // 🔔 BİLDİRİM TERCİHLERİ STATE'İ 
  const [preferences, setPreferences] = useState({
    emailNotifications: true,
    newPatientNotifications: true,
    systemUpdates: false,
  });

  // Şifre değiştirme form
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });

  // Sayfa yüklendiğinde profil bilgilerini çek
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('authToken');
        if (!token) {
          throw new Error('Auth token bulunamadı');
        }

        const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const response = await axios.get(`${API}/api/user/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProfileData({
          full_name: response.data.full_name || '',
          email: response.data.email || '',
          tc_no: response.data.tc_no || '',
          phone: response.data.phone || '',
          clinic_name: response.data.clinic_name || ''
        });

        if (response.data.profile_image_url) {
          const fullUrl = `${API}${response.data.profile_image_url}?t=${Date.now()}`;
          setProfileImage(fullUrl);
          setContextProfileImage(fullUrl);
        }
      } catch (error) {
        console.error('Profil getirilemedi:', error);
        setToastMessage('Profil bilgileri yüklenemedi');
        setToastType('error');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploading(true);
      // Önizleme için geçici blob URL
      setProfileImage(URL.createObjectURL(file));
      // Backend'e yükle
      const url = await uploadProfileImage(file);
      if (url) {
        setProfileImage(url);
        setToastMessage('Profil fotoğrafı güncellendi!');
        setToastType('success');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      } else {
        setToastMessage('Fotoğraf yüklenemedi');
        setToastType('error');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
      setIsUploading(false);
    }
  };

  const handleProfileChange = (field: keyof ProfileData, value: string) => {
    setProfileData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveProfile = async () => {
    // TC No validasyonu
    if (profileData.tc_no && profileData.tc_no.length !== 11) {
      setToastMessage('TC Kimlik No 11 hane olmalıdır');
      setToastType('error');
      setShowToast(true);
      return;
    }

    // Telefon No validasyonu (10 veya 11 hane)
    if (profileData.phone && profileData.phone.length !== 0) {
      const phoneDigits = profileData.phone.replace(/\D/g, '');
      if (phoneDigits.length < 10 || phoneDigits.length > 11) {
        setToastMessage('Lütfen geçerli bir telefon numarası giriniz (10-11 hane)');
        setToastType('error');
        setShowToast(true);
        return;
      }
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem('authToken');
      if (!token) {
        throw new Error('Auth token bulunamadı');
      }

      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const response = await axios.put(
        `${API}/api/user/profile`,
        profileData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // localStorage'daki adı güncelle (header ve hoş geldin başlığı güncellenecek)
      localStorage.setItem('full_name', response.data.user.full_name);

      // Bildirim gönder
      addNotification('Profil bilgileriniz güncellendi');

      setToastMessage('Profil başarıyla güncellendi!');
      setToastType('success');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (error) {
      console.error('Kaydetme hatası:', error);
      setToastMessage('Profil güncellenirken hata oluştu');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    setIsSaving(true);
    try {
      // Backend'e gönderilecek
      await new Promise(resolve => setTimeout(resolve, 1500));
      addNotification('Tercihleriniz güncelendi');
      setToastMessage('Tercihleriniz başarıyla güncellendi!');
      setToastType('success');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (error) {
      console.error('Kaydetme hatası:', error);
      setToastMessage('Tercihler güncellenirken hata oluştu');
      setToastType('error');
      setShowToast(true);
    } finally {
      setIsSaving(false);
    }
  };

  // 🔴 ÇALIŞMAYAN TOGGLE (AÇ/KAPA) BUTONUNUN DÜZELTİLMİŞ FONKSİYONU
  const handleToggle = (key: keyof typeof preferences) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setToastMessage('Yeni şifreler eşleşmiyor');
      setToastType('error');
      setShowToast(true);
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setToastMessage('Şifre en az 6 karakterden oluşmalıdır');
      setToastType('error');
      setShowToast(true);
      return;
    }

    setIsSaving(true);
    try {
      const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const authToken = localStorage.getItem('authToken');
      await axios.post(`${API}/api/user/change-password`, {
        current_password: passwordForm.currentPassword,
        new_password: passwordForm.newPassword,
      }, { headers: { Authorization: `Bearer ${authToken}` } });
      addNotification('Şifreniz başarıyla değiştirildi');
      setToastMessage('Şifreniz başarıyla değiştirildi!');
      setToastType('success');
      setShowToast(true);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setShowToast(false), 3000);
    } catch (error: any) {
      console.error('Şifre değiştirme hatası:', error);
      setToastMessage(error.response?.data?.detail || 'Şifre değiştirilirken hata oluştu');
      setToastType('error');
      setShowToast(true);
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profil', icon: User },
    { id: 'notifications', label: 'Bildirimler', icon: Bell },
    { id: 'security', label: 'Güvenlik', icon: Shield },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      {/* Toast Notification */}
      {showToast && (
        <div className={`fixed top-20 right-6 z-50 animate-in slide-in-from-right fade-in ${toastType === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
          <div className="px-6 py-4 rounded-xl shadow-lg flex items-center gap-3 text-white">
            {toastType === 'success' ? (
              <Check className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span className="font-medium">{toastMessage}</span>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="max-w-4xl mx-auto flex items-center justify-center h-96">
          <Loader2 className="w-8 h-8 text-candent-primary animate-spin" />
        </div>
      )}

      {!isLoading && (
        <>
          {/* Başlık */}
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Ayarlar</h1>
            <p className="text-slate-500 mt-1">Hesap ve uygulama ayarlarınızı yönetin</p>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Tab Navigation */}
            <div className="border-b border-slate-100 bg-slate-50/50">
              <div className="flex overflow-x-auto">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-8 py-5 text-sm font-bold whitespace-nowrap transition-all ${
                      activeTab === tab.id
                        ? 'text-teal-600 border-b-2 border-teal-600 bg-white'
                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100/50'
                    }`}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="p-8">
          
          {/* PROFİL SEKMESİ */}
          {activeTab === 'profile' && (
            <div className="space-y-8">
              <div className="flex items-center gap-6">
                <div className="relative">
                  {profileImage ? (
                    <img src={profileImage} alt="Profil" className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-lg" />
                  ) : (
                    <div className="w-24 h-24 bg-teal-600 rounded-full flex items-center justify-center border-4 border-white shadow-lg">
                      <span className="text-3xl font-bold text-white">{profileData.full_name?.charAt(0)?.toUpperCase() || 'U'}</span>
                    </div>
                  )}
                  {isUploading && (
                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
                      <Loader2 className="w-8 h-8 text-white animate-spin" />
                    </div>
                  )}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-8 h-8 bg-teal-600 rounded-full flex items-center justify-center text-white shadow-lg hover:bg-teal-700 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Profil Fotoğrafı</h3>
                  <p className="text-sm text-slate-500 mb-3">JPG, PNG formatında yükleyin</p>
                  <button onClick={() => fileInputRef.current?.click()} className="px-5 py-2 text-sm font-bold text-teal-600 border-2 border-teal-100 rounded-xl hover:bg-teal-50 transition-colors">
                    Değiştir
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Ad Soyad</label>
                  <input 
                    type="text" 
                    value={profileData.full_name}
                    onChange={(e) => handleProfileChange('full_name', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">TC Kimlik No</label>
                  <input 
                    type="text" 
                    value={profileData.tc_no}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 11);
                      handleProfileChange('tc_no', value);
                    }}
                    maxLength={11}
                    placeholder="11 hane (örn: 12345678901)"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                  />
                  {profileData.tc_no && profileData.tc_no.length < 11 && (
                    <p className="text-xs text-amber-600 mt-1">📋 {11 - profileData.tc_no.length} hane kaldı</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2"><Mail className="w-4 h-4 text-slate-400" />E-posta</label>
                  <input 
                    type="email" 
                    value={profileData.email}
                    onChange={(e) => handleProfileChange('email', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2"><Phone className="w-4 h-4 text-slate-400" />Telefon</label>
                  <input 
                    type="tel" 
                    value={profileData.phone}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 11);
                      handleProfileChange('phone', value);
                    }}
                    maxLength={11}
                    placeholder="10-11 hane (örn: 05551234567)"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                  />
                  {profileData.phone && (profileData.phone.length < 10 || profileData.phone.length > 11) && (
                    <p className="text-xs text-amber-600 mt-1">📱 {profileData.phone.length === 0 ? '10-11 hane gerekli' : `${Math.min(11 - profileData.phone.length, 11)} hane kaldı`}</p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2"><Building className="w-4 h-4 text-slate-400" />Klinik / Kurum</label>
                  <input 
                    type="text" 
                    value={profileData.clinic_name}
                    onChange={(e) => handleProfileChange('clinic_name', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button onClick={handleSaveProfile} disabled={isSaving} className="px-8 py-3.5 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 transition-all flex items-center gap-2 shadow-lg shadow-teal-600/20 disabled:opacity-50">
                  {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  {isSaving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </div>
          )}

          {/* 🔔 BİLDİRİMLER SEKMESİ (DÜZELTİLEN TOGGLE TUŞLARI BURADA) */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <h3 className="font-bold text-slate-900 text-lg mb-6">Bildirim Tercihleri</h3>
              
              {[
                { key: 'emailNotifications' as const, label: 'E-posta bildirimleri', desc: 'Analiz tamamlandığında e-posta al' },
                { key: 'newPatientNotifications' as const, label: 'Yeni hasta bildirimi', desc: 'Yeni hasta kaydolduğunda bildirim al' },
                { key: 'systemUpdates' as const, label: 'Sistem güncellemeleri', desc: 'Uygulama güncellemeleri hakkında bilgi al' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between p-5 bg-slate-50 border border-slate-100 rounded-2xl hover:border-slate-200 transition-colors">
                  <div>
                    <p className="font-bold text-slate-900">{item.label}</p>
                    <p className="text-sm text-slate-500 mt-1">{item.desc}</p>
                  </div>
                  
                  {/* DÜZELTİLEN VE GARANTİLİ ÇALIŞAN TOGGLE BUTONU */}
                  <button 
                    onClick={() => handleToggle(item.key)}
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none shadow-inner ${
                      preferences[item.key] ? 'bg-teal-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                        preferences[item.key] ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
              
              <div className="flex justify-end pt-6">
                <button onClick={handleSavePreferences} disabled={isSaving} className="px-8 py-3.5 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 transition-all flex items-center gap-2 shadow-lg shadow-teal-600/20 disabled:opacity-50">
                  {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  {isSaving ? 'Kaydediliyor...' : 'Tercihleri Kaydet'}
                </button>
              </div>
            </div>
          )}

          {/* GÜVENLİK SEKMESİ */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <h3 className="font-bold text-slate-900 text-lg mb-6">Şifre Değiştir</h3>
              <form onSubmit={handleChangePassword} className="p-6 bg-slate-50 border border-slate-100 rounded-3xl space-y-5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Mevcut Şifre</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.current ? 'text' : 'password'} 
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                      placeholder="Mevcut şifrenizi girin" 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPasswords.current ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Yeni Şifre</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.new ? 'text' : 'password'} 
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                      placeholder="Yeni şifrenizi girin" 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPasswords.new ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Yeni Şifre Tekrar</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.confirm ? 'text' : 'password'} 
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder="Yeni şifrenizi tekrar girin" 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 outline-none transition-all" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPasswords.confirm ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <button type="submit" disabled={isSaving || !passwordForm.currentPassword || !passwordForm.newPassword} className="px-8 py-3.5 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 transition-all flex items-center gap-2 shadow-lg shadow-teal-600/20 disabled:opacity-50">
                    {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Shield className="w-5 h-5" />}
                    {isSaving ? 'Değiştiriliyor...' : 'Şifreyi Güncelle'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}