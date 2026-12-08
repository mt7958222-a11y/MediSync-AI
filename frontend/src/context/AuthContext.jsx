import { createContext, useContext, useState } from 'react';
import { api, tokenStore } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('medisync.user');
    return raw && tokenStore.get() ? JSON.parse(raw) : null;
  });

  const login = async (email, password) => {
    const res = await api.login(email, password);
    tokenStore.set(res.token);
    const u = { name: res.name, role: res.role, hospitalId: res.hospitalId };
    localStorage.setItem('medisync.user', JSON.stringify(u));
    setUser(u);
  };

  const logout = () => {
    tokenStore.clear();
    localStorage.removeItem('medisync.user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
