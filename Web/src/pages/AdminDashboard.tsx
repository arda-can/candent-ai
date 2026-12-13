import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { 
  Users, 
  FileText, 
  Activity, 
  Shield, 
  Search, 
  Trash2, 
  Edit,
  AlertTriangle,
  CheckCircle,
  Clock
} from 'lucide-react';

interface Stats {
  total_users: number;
  total_doctors: number;
  total_admins: number;
  total_analyses: number;
}

interface User {
  id: number;
  name: string;
  email: string;
  clinic_name?: string;
  role: 'admin' | 'doctor';
  status: 'active' | 'inactive' | 'pending';
  created_at: string;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users')
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
    } catch (error) {
      console.error('Error loading admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (userId: number, newStatus: 'active' | 'inactive') => {
    setActionLoading(userId);
    try {
      await api.patch(`/admin/users/${userId}`, { status: newStatus });
      loadData();
    } catch (error) {
      console.error('Error updating user:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    if (!confirm('Bu kullanıcıyı silmek istediğinizden emin misiniz?')) return;
    
    setActionLoading(userId);
    try {
      await api.delete(`/admin/users/${userId}`);
      loadData();
    } catch (error) {
      console.error('Error deleting user:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.clinic_name && u.clinic_name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-trust-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Yönetici Paneli</h1>
          <p className="text-slate-500 mt-1">Hoş geldiniz, {user?.name}</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-trust-50 rounded-xl border border-trust-200">
          <Shield className="w-5 h-5 text-trust-600" />
          <span className="font-medium text-trust-700">Admin</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Toplam Kullanıcı</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.total_users || 0}</p>
            </div>
            <div className="w-12 h-12 bg-trust-100 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-trust-600" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Doktor</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.total_doctors || 0}</p>
            </div>
            <div className="w-12 h-12 bg-medical-100 rounded-xl flex items-center justify-center">
              <Activity className="w-6 h-6 text-medical-600" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Admin</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.total_admins || 0}</p>
            </div>
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-indigo-600" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Toplam Analiz</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.total_analyses || 0}</p>
            </div>
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-amber-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-xl font-bold text-slate-900">Kullanıcı Yönetimi</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Kullanıcı ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-trust-500 focus:border-trust-500 w-full sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Kullanıcı</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Klinik</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Rol</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Durum</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Kayıt Tarihi</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-slate-900">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-sm text-slate-500">{u.email}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{u.clinic_name || '-'}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                      u.role === 'admin' 
                        ? 'bg-indigo-100 text-indigo-700' 
                        : 'bg-trust-100 text-trust-700'
                    }`}>
                      {u.role === 'admin' ? 'Admin' : 'Doktor'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {u.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 text-green-600 text-sm">
                        <CheckCircle className="w-4 h-4" /> Aktif
                      </span>
                    ) : u.status === 'inactive' ? (
                      <span className="inline-flex items-center gap-1 text-red-600 text-sm">
                        <AlertTriangle className="w-4 h-4" /> Pasif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 text-sm">
                        <Clock className="w-4 h-4" /> Beklemede
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-600 text-sm">
                    {new Date(u.created_at).toLocaleDateString('tr-TR')}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleStatusChange(u.id, u.status === 'active' ? 'inactive' : 'active')}
                        disabled={actionLoading === u.id || u.role === 'admin'}
                        className="p-2 text-slate-400 hover:text-trust-600 hover:bg-trust-50 rounded-lg transition-colors disabled:opacity-50"
                        title={u.status === 'active' ? 'Pasife al' : 'Aktifleştir'}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u.id)}
                        disabled={actionLoading === u.id || u.role === 'admin'}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            Kullanıcı bulunamadı.
          </div>
        )}
      </div>
    </div>
  );
}
