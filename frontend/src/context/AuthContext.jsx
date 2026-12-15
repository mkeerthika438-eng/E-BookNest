import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('ebooknest_user');
    const token = localStorage.getItem('ebooknest_token');
    if (stored && token) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem('ebooknest_user');
      }
      // Refresh user role/profile quietly in background
      api.get('/auth/me')
        .then((res) => {
          if (res.data?.user) {
            setUser(res.data.user);
            localStorage.setItem('ebooknest_user', JSON.stringify(res.data.user));
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = (userData, token) => {
    localStorage.setItem('ebooknest_token', token);
    localStorage.setItem('ebooknest_user', JSON.stringify(userData));
    setUser(userData);
  };

  const updateUser = (userData) => {
    localStorage.setItem('ebooknest_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('ebooknest_token');
    localStorage.removeItem('ebooknest_user');
    setUser(null);
  };

  const role = user?.role || null;
  const isAdmin = role === 'admin' || role === 'super_admin';
  const isLibrarian = role === 'librarian';
  const isStaff = isAdmin || isLibrarian;
  const isFaculty = role === 'faculty';
  const isStudent = role === 'student';

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        login,
        updateUser,
        logout,
        isAdmin,
        isLibrarian,
        isStaff,
        isFaculty,
        isStudent,
        loading
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
