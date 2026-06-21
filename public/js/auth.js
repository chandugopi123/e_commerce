/* ==========================================================================
   AURA AUTHENTICATION MODULE (Vanilla ES6)
   ========================================================================== */

if (!window.SafeStorage) {
  window.SafeStorage = {
    store: {},
    getItem(key) {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return this.store[key] || null;
      }
    },
    setItem(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch (e) {
        this.store[key] = value;
      }
    },
    removeItem(key) {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        delete this.store[key];
      }
    }
  };
}

const Auth = {
  tokenKey: 'aura_token',
  userKey: 'aura_user',

  getToken() {
    return SafeStorage.getItem(this.tokenKey);
  },

  getUser() {
    const user = SafeStorage.getItem(this.userKey);
    return user ? JSON.parse(user) : null;
  },

  isLoggedIn() {
    return !!this.getToken();
  },

  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'Admin';
  },

  async login(email, password) {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Login failed');
      }

      SafeStorage.setItem(this.tokenKey, data.token);
      SafeStorage.setItem(this.userKey, JSON.stringify(data.user));
      
      return data;
    } catch (error) {
      console.error('Login Auth Service Error:', error);
      throw error;
    }
  },

  async register(name, email, password, role) {
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, password, role }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      SafeStorage.setItem(this.tokenKey, data.token);
      SafeStorage.setItem(this.userKey, JSON.stringify(data.user));

      return data;
    } catch (error) {
      console.error('Registration Auth Service Error:', error);
      throw error;
    }
  },

  logout() {
    SafeStorage.removeItem(this.tokenKey);
    SafeStorage.removeItem(this.userKey);
    
    // Clear cart or other session data if needed
    SafeStorage.removeItem('aura_cart');

    // Trigger state change
    window.location.reload();
  },

  async fetchCurrentUser() {
    const token = this.getToken();
    if (!token) return null;

    try {
      const response = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        // Token expired or invalid
        this.logout();
        return null;
      }

      const data = await response.json();
      if (data && data.user) {
        SafeStorage.setItem(this.userKey, JSON.stringify(data.user));
        return data.user;
      }
      return null;
    } catch (error) {
      console.error('Error fetching current user:', error);
      return null;
    }
  },

  getAuthHeaders() {
    const token = this.getToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  }
};

// Expose Auth module globally
window.Auth = Auth;
