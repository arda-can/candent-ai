import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, PlusCircle, Users, Settings, LogOut,
  Bell, Menu, X, ChevronDown, User, Stethoscope, Zap
} from 'lucide-react';

const menuItems = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Ana Sayfa' },
  { path: '/dashboard/new-analysis', icon: PlusCircle, label: 'Yeni Analiz' },
  { path: '/dashboard/patients', icon: Users, label: 'Hastalarım' },
  { path: '/dashboard/upgrade', icon: Zap, label: 'Planı Yükselt' },
  { path: '/dashboard/settings', icon: Settings, label: 'Ayarlar' },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [userName, setUserName] = useState('Kullanıcı');
  const [userRole, setUserRole] = useState('Diş Hekimi');
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { profileImage } = useAuth();

  // Notification Context'i kullan (Güvenli)
  let notifications: any[] = [];
  try {
    const context = useNotification();
    notifications = context?.notifications || [];
  } catch (error) {
    console.warn('⚠️ NotificationProvider wrapper eksik. Bildirimler devre dışı.', error);
    notifications = [];
  }

  // localStorage'dan kullanıcı adını oku
  useEffect(() => {
    const savedName = localStorage.getItem('full_name');
    if (savedName) {
      setUserName(savedName);
    }
  }, []);

  // Bildirim zamanını formatla
  const getTimeAgo = (date: Date): string => {
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return 'Az önce';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} dakika önce`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} saat önce`;
    return `${Math.floor(seconds / 86400)} gün önce`;
  };

  // Menü dışına tıklayınca profil dropdown'ını kapat
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-left">
      
      {/* 🔴 STANDART TAILWIND RENKLERİYLE GARANTİLİ LACİVERT YAN MENÜ 🔴 */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-slate-900 transition-all duration-300 flex flex-col z-50 shadow-2xl`}>
        
        {/* Logo Alanı */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          {sidebarOpen && (
            <div className="flex items-center gap-3">
              <div className="bg-teal-600 p-1.5 rounded-lg text-white shadow-md shadow-teal-600/20">
                <Stethoscope size={24} />
              </div>
              <span className="text-white font-bold text-xl tracking-wide">Candent AI</span>
            </div>
          )}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-white/70 hover:text-white p-2 transition-colors">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Navigasyon Butonları */}
        <nav className="flex-1 py-6 px-3 space-y-2">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                  isActive 
                    ? 'bg-teal-600 text-white shadow-lg shadow-teal-600/30' // Aktif sekme: Turkuaz
                    : 'text-slate-300 hover:bg-white/10 hover:text-white' // Pasif sekme
                }`
              }
            >
              <item.icon size={20} />
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Çıkış Yap Butonu */}
        <div className="p-4 border-t border-white/10">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors">
            <LogOut size={20} />
            {sidebarOpen && <span className="font-medium">Çıkış Yap</span>}
          </button>
        </div>
      </aside>

      {/* ⚪ SAĞ TARAF - ÜST BAR VE ANA İÇERİK ⚪ */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        
        {/* Beyaz Üst Bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg">
              <Menu size={20} />
            </button>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Bildirim İkonu */}
            <div className="relative" ref={notificationRef}>
              <button 
                onClick={() => setNotificationOpen(!notificationOpen)}
                className="p-2 text-slate-400 hover:bg-slate-50 hover:text-teal-600 rounded-full relative transition-colors"
              >
                <Bell size={20} />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white"></span>
                )}
              </button>

              {/* Bildirim Dropdown Menüsü */}
              {notificationOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-2xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-slate-900">Bildirimler</h3>
                    {notifications.length > 0 && (
                      <span className="text-xs bg-red-600 text-white px-2 py-1 rounded-full font-bold">{notifications.length}</span>
                    )}
                  </div>
                  
                  <div className="max-h-96 overflow-y-auto">
                    {(notifications && notifications.length > 0) ? (
                      notifications.map((notification) => {
                        if (!notification || !notification.id) {
                          console.warn('⚠️ Geçersiz bildirim:', notification);
                          return null;
                        }

                        return (
                        <div 
                          key={notification.id}
                          className={`px-4 py-3 border-b border-slate-50 hover:bg-slate-50/50 transition-colors last:border-b-0 ${!notification.read ? 'bg-blue-50/30' : ''}`}
                        >
                          <div className="flex gap-2">
                            <div className="mt-0.5">
                              {!notification.read && (
                                <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                              )}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm text-slate-700 font-medium">{notification.message || 'Bildirim'}</p>
                              <span className="text-xs text-slate-400 mt-1 block">
                                {notification.timestamp ? getTimeAgo(notification.timestamp) : 'biraz önce'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                      })
                    ) : (
                      <div className="px-4 py-6 text-center">
                        <p className="text-sm text-slate-500 font-medium">Henüz yeni bir bildiriminiz yok</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            {/* Profil Alanı */}
            <div className="flex items-center gap-3 pl-6 border-l border-slate-200 relative" ref={userMenuRef}>
              <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-bold text-slate-900">{userName}</p>
                  <p className="text-xs text-slate-500 font-medium">{userRole}</p>
                </div>
                {profileImage ? (
                  <img src={profileImage} alt="Profil" className="w-10 h-10 rounded-full object-cover shadow-md" />
                ) : (
                  <div className="w-10 h-10 bg-teal-600 rounded-full flex items-center justify-center text-white font-bold shadow-md">
                    {userName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
                <ChevronDown size={16} className="text-slate-400" />
              </button>

              {/* Açılır Profil Menüsü - Sadece Çıkış Yap */}
              {userMenuOpen && (
                <div className="absolute top-12 right-0 w-48 bg-white rounded-xl shadow-2xl border border-slate-100 py-2 animate-in fade-in slide-in-from-top-2 z-50">
                  <button onClick={handleLogout} className="w-full px-4 py-2.5 text-left text-sm font-bold text-red-600 hover:bg-red-50 flex items-center gap-2">
                    <LogOut size={16} /> Çıkış Yap
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Orta Alan (Sayfaların Değiştiği Yer) */}
        <main className="flex-1 p-8 overflow-y-auto bg-slate-50">
          <Outlet />
        </main>

      </div>
    </div>
  );
}