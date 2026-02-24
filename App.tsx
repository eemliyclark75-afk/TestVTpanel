import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, Grip } from 'lucide-react';
import { Login } from './components/Login';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { UsersList } from './components/Users';
import { UserModal } from './components/UserModal';
import { ResellersList } from './components/Resellers';
import { ResellerModal } from './components/ResellerModal';
import { ApiDocs } from './components/ApiDocs';
import { FAQ } from './components/FAQ';
import { ToastContainer } from './components/ToastContainer';
import { useToast } from './hooks/useToast';
import { AuthState, SystemStats, User, Reseller } from './types';

export default function App() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [activePage, setActivePage] = useState<'dashboard' | 'users' | 'resellers' | 'api' | 'faq'>('dashboard');
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [resellers, setResellers] = useState<Reseller[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isResellerModalOpen, setIsResellerModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState<string | null>(null);
  const [editResellerUsername, setEditResellerUsername] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);

  const { toasts, showToast } = useToast();

  useEffect(() => {
    const token = localStorage.getItem('marz_token');
    const baseUrl = localStorage.getItem('marz_url');
    const username = localStorage.getItem('marz_user');
    const role = localStorage.getItem('marz_role') as 'admin' | 'reseller' | null;

    if (token && baseUrl && username) {
      if (role === 'reseller') {
        const rDataStr = localStorage.getItem('marz_reseller_data');
        const rData = rDataStr ? JSON.parse(rDataStr) : undefined;
        setAuth({ token, baseUrl, username, role, resellerData: rData });
      } else {
        setAuth({ token, baseUrl, username, role: 'admin' });
        if (!role) localStorage.setItem('marz_role', 'admin');
      }
    }

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      setIsDark(false);
      document.documentElement.classList.remove('dark');
    } else {
      setIsDark(true);
      document.documentElement.classList.add('dark');
    }

    // Load resellers from local storage
    const savedResellers = localStorage.getItem('resll.db');
    if (savedResellers) {
      setResellers(JSON.parse(savedResellers));
    }
  }, []);

  useEffect(() => {
    if (auth) {
      loadDashboard();
      if (activePage === 'users') {
        loadUsers();
      }
    }
  }, [auth, activePage]);

  const toggleTheme = () => {
    const newIsDark = !isDark;
    setIsDark(newIsDark);
    if (newIsDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const apiCall = async (endpoint: string, method = 'GET', body: any = null) => {
    if (!auth) throw new Error('Not authenticated');
    const options: RequestInit = {
      method,
      headers: { Authorization: `Bearer ${auth.token}` },
    };
    if (body) {
      options.headers = { ...options.headers, 'Content-Type': 'application/json' };
      options.body = JSON.stringify(body);
    }
    try {
      const res = await fetch(`${auth.baseUrl}${endpoint}`, options);
      if (res.status === 401) {
        handleLogout();
        throw new Error('نشست شما منقضی شده است.');
      }
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'خطا در ارتباط با سرور');
      }
      return await res.json();
    } catch (error: any) {
      showToast(error.message, 'error');
      throw error;
    }
  };

  const handleLogin = async (user: string, pass: string) => {
    try {
      // Fetch panel URL from config.json
      const configRes = await fetch('/config.json');
      if (!configRes.ok) throw new Error('فایل تنظیمات (config.json) یافت نشد');
      const config = await configRes.json();
      const panelUrl = config.panel_url;
      if (!panelUrl) throw new Error('آدرس پنل در فایل تنظیمات یافت نشد');
      
      const cleanUrl = panelUrl.replace(/\/$/, '');
      
      const savedResellers = localStorage.getItem('resll.db');
      const allResellers: Reseller[] = savedResellers ? JSON.parse(savedResellers) : [];
      const foundReseller = allResellers.find((r) => r.username === user && r.password === pass);

      if (foundReseller) {
        const adminToken = localStorage.getItem('admin_marz_token');
        const adminUrl = cleanUrl;

        if (!adminToken) {
           throw new Error('پنل اصلی تنظیم نشده است. ابتدا به عنوان مدیر وارد شوید.');
        }

        localStorage.setItem('marz_token', adminToken);
        localStorage.setItem('marz_url', adminUrl);
        localStorage.setItem('marz_user', user);
        localStorage.setItem('marz_role', 'reseller');
        localStorage.setItem('marz_reseller_data', JSON.stringify(foundReseller));

        setAuth({ token: adminToken, baseUrl: adminUrl, username: user, role: 'reseller', resellerData: foundReseller });
        showToast('ورود نماینده با موفقیت انجام شد', 'success');
        return;
      }

      const params = new URLSearchParams({ grant_type: 'password', username: user, password: pass });
      const res = await fetch(`${cleanUrl}/api/admin/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params,
      });

      if (!res.ok) throw new Error('اطلاعات ورود اشتباه است');
      const data = await res.json();

      localStorage.setItem('marz_token', data.access_token);
      localStorage.setItem('marz_url', cleanUrl);
      localStorage.setItem('marz_user', user);
      localStorage.setItem('marz_role', 'admin');
      
      localStorage.setItem('admin_marz_token', data.access_token);
      localStorage.setItem('admin_marz_url', cleanUrl);

      setAuth({ token: data.access_token, baseUrl: cleanUrl, username: user, role: 'admin' });
      showToast('ورود مدیر با موفقیت انجام شد', 'success');
      
    } catch (err: any) {
      showToast(err.message, 'error');
      throw err;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('marz_token');
    localStorage.removeItem('marz_url');
    localStorage.removeItem('marz_user');
    localStorage.removeItem('marz_role');
    localStorage.removeItem('marz_reseller_data');
    setAuth(null);
    setActivePage('dashboard');
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      if (auth?.role === 'reseller') {
        // Reseller sees 0 usage
        setStats({ users_active: 0, mem_used: 0, mem_total: 100 });
        const usersData = await apiCall('/api/users');
        const allUsers = usersData.users || usersData;
        // Filter users created by this reseller (by note)
        const resellerUsers = allUsers.filter((u: User) => u.note === `نماینده: ${auth.username}`);
        setUsers(resellerUsers);
      } else {
        const sysData = await apiCall('/api/system');
        setStats(sysData);
        const usersData = await apiCall('/api/users');
        setUsers(usersData.users || usersData);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await apiCall('/api/users');
      const allUsers = data.users || data;
      if (auth?.role === 'reseller') {
        const resellerUsers = allUsers.filter((u: User) => u.note === `نماینده: ${auth.username}`);
        setUsers(resellerUsers);
      } else {
        setUsers(allUsers);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUser = async (payload: any, editUsername: string | null) => {
    try {
      if (auth?.role === 'reseller') {
        payload.note = `نماینده: ${auth.username}`;
        // Enforce reseller limits here if needed
      }

      if (editUsername) {
        await apiCall(`/api/user/${editUsername}`, 'PUT', payload);
        showToast('اشتراک با موفقیت بروزرسانی شد', 'success');
      } else {
        await apiCall('/api/user', 'POST', payload);
        showToast('اشتراک با موفقیت ساخته شد', 'success');
      }
      setIsUserModalOpen(false);
      loadUsers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetTraffic = async (username: string) => {
    try {
      await apiCall(`/api/user/${username}/reset`, 'POST');
      showToast('ترافیک مصرفی صفر شد', 'success');
      setIsUserModalOpen(false);
      loadUsers();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteUser = async (username: string) => {
    try {
      await apiCall(`/api/user/${username}`, 'DELETE');
      showToast('اشتراک حذف شد', 'success');
      loadUsers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyLink = (url: string) => {
    if (!url) return showToast('لینکی وجود ندارد', 'error');
    navigator.clipboard.writeText(url).then(() => {
      showToast('لینک اشتراک با موفقیت کپی شد', 'success');
    });
  };

  const handleSaveReseller = (reseller: Reseller, isEdit: boolean) => {
    let updatedResellers;
    if (isEdit) {
      updatedResellers = resellers.map((r) => (r.username === reseller.username ? reseller : r));
      showToast('نمایندگی با موفقیت بروزرسانی شد', 'success');
    } else {
      if (resellers.some((r) => r.username === reseller.username)) {
        showToast('این نام کاربری قبلاً استفاده شده است', 'error');
        return;
      }
      updatedResellers = [...resellers, reseller];
      showToast('نمایندگی با موفقیت ساخته شد', 'success');
    }
    setResellers(updatedResellers);
    localStorage.setItem('resll.db', JSON.stringify(updatedResellers));
    setIsResellerModalOpen(false);
  };

  const handleDeleteReseller = (username: string) => {
    const updatedResellers = resellers.filter((r) => r.username !== username);
    setResellers(updatedResellers);
    localStorage.setItem('resll.db', JSON.stringify(updatedResellers));
    showToast('نمایندگی حذف شد', 'success');
  };

  if (!auth) {
    return (
      <>
        <ToastContainer toasts={toasts} />
        <Login onLogin={handleLogin} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-neutral-950 text-gray-900 dark:text-gray-100 transition-colors duration-300">
      <ToastContainer toasts={toasts} />

      {/* Mobile Header Button */}
      <div className="md:hidden p-4 sticky top-0 z-30 flex justify-start pointer-events-none">
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-xl shadow-sm text-gray-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800 transition-colors"
        >
          <Grip className="w-5 h-5" />
          <span className="font-bold">VPanel</span>
        </button>
      </div>

      <Sidebar
        activePage={activePage}
        onPageChange={setActivePage}
        onOpenNewUser={() => {
          setEditUsername(null);
          setIsUserModalOpen(true);
        }}
        onLogout={handleLogout}
        username={auth.username}
        isDark={isDark}
        toggleTheme={toggleTheme}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        role={auth.role}
      />

      <main className="md:mr-[280px] p-4 sm:p-6 lg:p-8 min-h-screen">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            {activePage === 'dashboard' ? (
              <Dashboard stats={stats} users={users} onRefresh={loadDashboard} loading={loading} />
            ) : activePage === 'users' ? (
              <UsersList
                users={users}
                onEdit={(username) => {
                  setEditUsername(username);
                  setIsUserModalOpen(true);
                }}
                onDelete={handleDeleteUser}
                onCopyLink={handleCopyLink}
                onOpenNewUser={() => {
                  setEditUsername(null);
                  setIsUserModalOpen(true);
                }}
                baseUrl={auth.baseUrl}
              />
            ) : activePage === 'resellers' && auth.role === 'admin' ? (
              <ResellersList
                resellers={resellers}
                onEdit={(username) => {
                  setEditResellerUsername(username);
                  setIsResellerModalOpen(true);
                }}
                onDelete={handleDeleteReseller}
                onOpenNew={() => {
                  setEditResellerUsername(null);
                  setIsResellerModalOpen(true);
                }}
              />
            ) : activePage === 'api' ? (
              <ApiDocs />
            ) : activePage === 'faq' ? (
              <FAQ />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        onSave={handleSaveUser}
        onResetTraffic={handleResetTraffic}
        editUsername={editUsername}
        users={users}
      />

      <ResellerModal
        isOpen={isResellerModalOpen}
        onClose={() => setIsResellerModalOpen(false)}
        onSave={handleSaveReseller}
        editUsername={editResellerUsername}
        resellers={resellers}
      />
    </div>
  );
}
