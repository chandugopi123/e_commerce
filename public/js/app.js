/* ==========================================================================
   AURA MAIN APPLICATION CLIENT (Vanilla ES6)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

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

const App = {
  cart: [],
  currentCategory: 'All',
  searchTimeout: null,
  adminPinEntered: '',
  adminKeypadSetup: false,

  async init() {
    this.initTheme();
    this.initCart();
    this.setupEventListeners();
    await this.checkAuthStatus();
    this.loadCatalog();
    this.handleRouting();
  },

  handleRouting() {
    if (window.location.pathname === '/admin') {
      if (Auth.isAdmin()) {
        this.switchView('view-admin');
      } else {
        this.switchView('view-admin-login');
        this.initAdminKeypad();
      }
    }
  },

  initAdminKeypad() {
    if (this.adminKeypadSetup) return; // Prevent duplicate binding
    this.adminKeypadSetup = true;

    const keys = document.querySelectorAll('.admin-pin-key');
    const dots = document.querySelectorAll('.admin-pin-dot');
    const errorMsg = document.getElementById('admin-login-error');
    const container = document.querySelector('.admin-pin-dots-container');
    const keyboardGrid = document.querySelector('.admin-keyboard-grid');

    const updateDots = () => {
      dots.forEach((dot, index) => {
        if (index < this.adminPinEntered.length) {
          dot.classList.add('filled');
        } else {
          dot.classList.remove('filled');
        }
      });
    };

    const handleAdminKeypress = async (val) => {
      errorMsg.style.display = 'none';
      container.classList.remove('shake');

      if (val === 'CANCEL') {
        this.adminPinEntered = '';
        updateDots();
        window.history.pushState({}, '', '/');
        this.switchView('view-shop');
      } else if (val === 'CLEAR') {
        if (this.adminPinEntered.length > 0) {
          this.adminPinEntered = this.adminPinEntered.slice(0, -1);
          updateDots();
        }
      } else {
        // Numeric digit
        if (this.adminPinEntered.length < 4) {
          this.adminPinEntered += val;
          updateDots();

          // Auto-submit on 4th digit
          if (this.adminPinEntered.length === 4) {
            keyboardGrid.style.pointerEvents = 'none'; // Lock input
            const pin = this.adminPinEntered;
            
            try {
              const response = await fetch('/api/auth/admin-pin', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({ pin })
              });

              const data = await response.json();
              if (!response.ok) throw new Error(data.message || 'Passkey verification failed');

              // Success!
              SafeStorage.setItem('aura_token', data.token);
              SafeStorage.setItem('aura_user', JSON.stringify(data.user));

              showNotification('Authorization granted. Welcome back, Admin!', 'success');
              
              // Reset state
              this.adminPinEntered = '';
              updateDots();
              
              // Transition UI
              this.updateAuthUI(data.user);
              this.switchView('view-admin');
            } catch (err) {
              // Fail!
              errorMsg.textContent = err.message;
              errorMsg.style.display = 'block';
              container.classList.add('shake');
              
              // Reset pin but enable keyboard
              this.adminPinEntered = '';
              setTimeout(() => {
                updateDots();
                keyboardGrid.style.pointerEvents = 'auto';
              }, 400); // Wait for shake to end
            }
          }
        }
      }
    };

    keys.forEach(k => {
      k.addEventListener('click', (e) => {
        const val = e.currentTarget.dataset.val;
        handleAdminKeypress(val);
      });
    });

    // Also support keyboard input (0-9, backspace, escape)
    document.addEventListener('keydown', (e) => {
      const activeView = document.querySelector('.app-view.active');
      if (!activeView || activeView.id !== 'view-admin-login') return;

      if (e.key >= '0' && e.key <= '9') {
        handleAdminKeypress(e.key);
      } else if (e.key === 'Backspace') {
        handleAdminKeypress('CLEAR');
      } else if (e.key === 'Escape') {
        handleAdminKeypress('CANCEL');
      }
    });

    // Handle "Return to Storefront" link click
    const backBtn = document.getElementById('admin-login-back-to-shop');
    if (backBtn) {
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleAdminKeypress('CANCEL');
      });
    }
  },

  /* ==========================================================================
     THEME MANAGEMENT
     ========================================================================== */
  initTheme() {
    const savedTheme = SafeStorage.getItem('aura_theme') || 'dark';
    const sunIcon = document.querySelector('.sun-icon');
    const moonIcon = document.querySelector('.moon-icon');

    if (savedTheme === 'light') {
      document.body.classList.add('light-theme');
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'block';
    } else {
      document.body.classList.remove('light-theme');
      sunIcon.style.display = 'block';
      moonIcon.style.display = 'none';
    }
  },

  toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    SafeStorage.setItem('aura_theme', isLight ? 'light' : 'dark');
    
    const sunIcon = document.querySelector('.sun-icon');
    const moonIcon = document.querySelector('.moon-icon');
    
    if (isLight) {
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'block';
    } else {
      sunIcon.style.display = 'block';
      moonIcon.style.display = 'none';
    }
  },

  /* ==========================================================================
     AUTHENTICATION INTEGRATION
     ========================================================================== */
  async checkAuthStatus() {
    if (Auth.isLoggedIn()) {
      const user = await Auth.fetchCurrentUser();
      if (user) {
        this.updateAuthUI(user);
      } else {
        this.updateAuthUI(null);
      }
    } else {
      this.updateAuthUI(null);
    }
  },

  updateAuthUI(user) {
    const userDisplay = document.getElementById('user-display-name');
    const dropName = document.getElementById('dropdown-user-name');
    const dropEmail = document.getElementById('dropdown-user-email');
    
    const navOrders = document.getElementById('nav-orders');
    const navAdmin = document.getElementById('nav-admin');
    
    const dropOrders = document.getElementById('dropdown-link-orders');
    const dropAdmin = document.getElementById('dropdown-link-admin');
    const dropLogout = document.getElementById('dropdown-link-logout');
    const dropLogin = document.getElementById('dropdown-link-login');

    if (user) {
      userDisplay.textContent = user.name.split(' ')[0];
      dropName.textContent = user.name;
      dropEmail.textContent = user.email;

      dropLogout.style.display = 'block';
      dropLogin.style.display = 'none';

      if (user.role === 'Admin') {
        document.body.classList.add('user-is-admin');
        navOrders.style.display = 'none';
        dropOrders.style.display = 'none';
        navAdmin.style.display = 'block';
        dropAdmin.style.display = 'block';
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'block');
      } else {
        document.body.classList.remove('user-is-admin');
        navOrders.style.display = 'block';
        dropOrders.style.display = 'block';
        navAdmin.style.display = 'none';
        dropAdmin.style.display = 'none';
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
      }
    } else {
      document.body.classList.remove('user-is-admin');
      userDisplay.textContent = 'Sign In';
      dropName.textContent = 'Guest User';
      dropEmail.textContent = 'Please sign in to shop';

      navOrders.style.display = 'none';
      navAdmin.style.display = 'none';
      
      dropOrders.style.display = 'none';
      dropAdmin.style.display = 'none';
      dropLogout.style.display = 'none';
      dropLogin.style.display = 'block';
      
      document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
      
      // If we are on user orders or admin view and user logged out, switch to shop
      const activeView = document.querySelector('.app-view.active').id;
      if (activeView === 'view-orders' || activeView === 'view-admin') {
        this.switchView('view-shop');
      }
    }
  },

  /* ==========================================================================
     CART MANAGEMENT
     ========================================================================== */
  initCart() {
    const savedCart = SafeStorage.getItem('aura_cart');
    this.cart = savedCart ? JSON.parse(savedCart) : [];
    this.updateCartBadge();
  },

  saveCart() {
    SafeStorage.setItem('aura_cart', JSON.stringify(this.cart));
    this.updateCartBadge();
  },

  updateCartBadge() {
    const count = this.cart.reduce((total, item) => total + item.quantity, 0);
    document.getElementById('cart-count').textContent = count;
  },

  addToCart(product, quantity = 1) {
    if (product.stock <= 0) {
      showNotification(`"${product.name}" is currently out of stock.`, 'warning');
      return;
    }

    const existingItem = this.cart.find(item => item.product.id === product.id);
    const currentQtyInCart = existingItem ? existingItem.quantity : 0;

    if (currentQtyInCart + quantity > product.stock) {
      showNotification(`Cannot add. Only ${product.stock} units available, and you have ${currentQtyInCart} in cart.`, 'warning');
      return;
    }

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      this.cart.push({ product, quantity });
    }

    this.saveCart();
    this.renderCartDrawer();
    showNotification(`"${product.name}" added to cart!`, 'success');
  },

  updateCartQuantity(productId, delta) {
    const item = this.cart.find(item => item.product.id === productId);
    if (!item) return;

    const newQty = item.quantity + delta;

    if (newQty <= 0) {
      this.removeFromCart(productId);
      return;
    }

    if (newQty > item.product.stock) {
      showNotification(`Cannot exceed available stock of ${item.product.stock} units.`, 'warning');
      return;
    }

    item.quantity = newQty;
    this.saveCart();
    this.renderCartDrawer();
    this.renderCartView(); // Updates checkout details if they are open
  },

  removeFromCart(productId) {
    this.cart = this.cart.filter(item => item.product.id !== productId);
    this.saveCart();
    this.renderCartDrawer();
    this.renderCartView();
    showNotification('Item removed from cart.', 'info');
  },

  getCartTotal() {
    return this.cart.reduce((total, item) => total + (item.product.price * item.quantity), 0);
  },

  renderCartDrawer() {
    const container = document.getElementById('drawer-items-container');
    const subtotalText = document.getElementById('drawer-subtotal');
    
    if (this.cart.length === 0) {
      container.innerHTML = `
        <div class="empty-cart-message">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:48px;height:48px;margin-bottom:12px;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <p>Your cart is empty.</p>
        </div>
      `;
      subtotalText.textContent = '₹0.00';
      return;
    }

    container.innerHTML = '';
    this.cart.forEach(item => {
      const div = document.createElement('div');
      div.className = 'cart-item';
      div.innerHTML = `
        <div class="cart-item-img">
          <img src="${item.product.imageUrl}" alt="${item.product.name}">
        </div>
        <div class="cart-item-info">
          <h4 class="cart-item-name">${item.product.name}</h4>
          <p class="cart-item-price">₹${item.product.price.toFixed(2)}</p>
          <div class="cart-item-actions">
            <div class="cart-item-qty">
              <span class="cart-qty-btn btn-minus" data-id="${item.product.id}">&minus;</span>
              <span class="cart-qty-val">${item.quantity}</span>
              <span class="cart-qty-btn btn-plus" data-id="${item.product.id}">&plus;</span>
            </div>
            <span class="cart-item-remove" data-id="${item.product.id}">Remove</span>
          </div>
        </div>
      `;
      container.appendChild(div);
    });

    // Attach listeners
    container.querySelectorAll('.btn-minus').forEach(btn => {
      btn.addEventListener('click', (e) => this.updateCartQuantity(e.target.dataset.id, -1));
    });
    container.querySelectorAll('.btn-plus').forEach(btn => {
      btn.addEventListener('click', (e) => this.updateCartQuantity(e.target.dataset.id, 1));
    });
    container.querySelectorAll('.cart-item-remove').forEach(btn => {
      btn.addEventListener('click', (e) => this.removeFromCart(e.target.dataset.id));
    });

    subtotalText.textContent = `₹${this.getCartTotal().toFixed(2)}`;
  },

  renderCartView() {
    const listContainer = document.getElementById('cart-items-list-container');
    const subtotalEl = document.getElementById('summary-subtotal');
    const totalEl = document.getElementById('summary-total');
    const checkoutFormSec = document.getElementById('checkout-form-section');
    const checkoutTrigAct = document.getElementById('checkout-trigger-actions');

    if (this.cart.length === 0) {
      listContainer.innerHTML = `
        <div class="empty-cart-message" style="padding: 60px 0;">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:64px;height:64px;margin-bottom:16px;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <h2>Your cart is empty</h2>
          <p style="margin-top: 8px;">Explore our collection to add premium products.</p>
          <button class="btn btn-primary" id="empty-cart-go-shop-btn" style="margin-top:20px;">Start Shopping</button>
        </div>
      `;
      document.getElementById('empty-cart-go-shop-btn')?.addEventListener('click', () => this.switchView('view-shop'));
      subtotalEl.textContent = '₹0.00';
      totalEl.textContent = '₹0.00';
      checkoutFormSec.style.display = 'none';
      checkoutTrigAct.style.display = 'none';
      return;
    }

    checkoutTrigAct.style.display = 'block';
    listContainer.innerHTML = '';
    this.cart.forEach(item => {
      const itemEl = document.createElement('div');
      itemEl.className = 'cart-item';
      itemEl.style.padding = '20px';
      itemEl.innerHTML = `
        <div class="cart-item-img" style="width: 80px; height: 80px;">
          <img src="${item.product.imageUrl}" alt="${item.product.name}">
        </div>
        <div class="cart-item-info">
          <h4 class="cart-item-name" style="font-size: 16px;">${item.product.name}</h4>
          <p style="font-size: 13px; color: var(--text-tertiary);">Category: ${item.product.category}</p>
          <p class="cart-item-price" style="font-weight: 600; margin-top: 4px;">₹${item.product.price.toFixed(2)}</p>
          <div class="cart-item-actions" style="margin-top:12px;">
            <div class="cart-item-qty">
              <span class="cart-qty-btn btn-minus" data-id="${item.product.id}">&minus;</span>
              <span class="cart-qty-val">${item.quantity}</span>
              <span class="cart-qty-btn btn-plus" data-id="${item.product.id}">&plus;</span>
            </div>
            <span class="cart-item-remove" data-id="${item.product.id}" style="font-size: 13px;">Delete Item</span>
          </div>
        </div>
      `;
      listContainer.appendChild(itemEl);
    });

    // Attach listeners
    listContainer.querySelectorAll('.btn-minus').forEach(btn => {
      btn.addEventListener('click', (e) => this.updateCartQuantity(e.target.dataset.id, -1));
    });
    listContainer.querySelectorAll('.btn-plus').forEach(btn => {
      btn.addEventListener('click', (e) => this.updateCartQuantity(e.target.dataset.id, 1));
    });
    listContainer.querySelectorAll('.cart-item-remove').forEach(btn => {
      btn.addEventListener('click', (e) => this.removeFromCart(e.target.dataset.id));
    });

    const total = this.getCartTotal();
    subtotalEl.textContent = `₹${total.toFixed(2)}`;
    totalEl.textContent = `₹${total.toFixed(2)}`;
  },

  /* ==========================================================================
     CATALOG LOADING & RENDERING
     ========================================================================== */
  async loadCatalog() {
    const grid = document.getElementById('products-grid-container');
    
    // Skeleton screens
    grid.innerHTML = Array(3).fill('<div class="skeleton-card"></div>').join('');

    const searchVal = document.getElementById('search-input').value;
    const sortVal = document.getElementById('sort-select').value;
    
    let url = `/api/products?category=${this.currentCategory}`;
    if (searchVal) url += `&search=${encodeURIComponent(searchVal)}`;
    if (sortVal) url += `&sort=${sortVal}`;

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Catalog loading failed');

      const products = await response.json();
      
      if (products.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-secondary);">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:48px;height:48px;margin-bottom:12px;"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <h3>No products found</h3>
            <p style="margin-top: 8px;">Try refining your keyword search or category filters.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = '';
      products.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        
        let stockLabel = `<p class="product-card-stock text-success">In Stock (${product.stock})</p>`;
        if (product.stock === 0) {
          stockLabel = `<p class="product-card-stock text-danger">Out of Stock</p>`;
        } else if (product.stock < 5) {
          stockLabel = `<p class="product-card-stock text-warning">Only ${product.stock} left!</p>`;
        }

        card.innerHTML = `
          <div class="product-card-image" data-id="${product.id}">
            <img src="${product.imageUrl}" alt="${product.name}" loading="lazy">
            <span class="product-card-badge">${product.category}</span>
          </div>
          <div class="product-card-content">
            <h3 class="product-card-title" data-id="${product.id}">${product.name}</h3>
            <p class="product-card-desc">${product.description}</p>
            <div class="product-card-footer">
              <div>
                <span class="product-card-price">₹${product.price.toFixed(2)}</span>
                ${stockLabel}
              </div>
              <button class="icon-btn btn-add-to-cart-quick customer-only" data-id="${product.id}" title="Add to Cart" ${product.stock === 0 ? 'disabled' : ''}>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              </button>
            </div>
          </div>
        `;
        grid.appendChild(card);
      });

      // Event Listeners for details view
      grid.querySelectorAll('.product-card-image, .product-card-title').forEach(el => {
        el.addEventListener('click', (e) => {
          const id = e.currentTarget.dataset.id;
          this.openProductDetails(id);
        });
      });

      // Quick add to cart
      grid.querySelectorAll('.btn-add-to-cart-quick').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = e.currentTarget.dataset.id;
          const product = products.find(p => p.id === id);
          if (product) this.addToCart(product);
        });
      });

    } catch (error) {
      console.error('Catalog load failure:', error);
      grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--danger); padding: 40px;">Error loading products. Check your connection.</div>';
    }
  },

  async openProductDetails(productId) {
    const modal = document.getElementById('product-detail-modal');
    const content = document.getElementById('product-detail-content');
    
    content.innerHTML = '<p style="text-align:center;padding:40px;">Loading specifications...</p>';
    modal.style.display = 'flex';

    try {
      const response = await fetch(`/api/products/${productId}`);
      if (!response.ok) throw new Error('Failed to retrieve specifications');
      const product = await response.json();

      let stockBadge = '<span class="text-success font-medium">In Stock</span>';
      let purchaseButton = `<button class="btn btn-primary" id="detail-add-cart-btn">Add to Cart</button>`;
      
      if (product.stock === 0) {
        stockBadge = '<span class="text-danger font-medium">Out of Stock</span>';
        purchaseButton = `<button class="btn btn-primary" disabled>Out of Stock</button>`;
      } else if (product.stock < 5) {
        stockBadge = '<span class="text-warning font-medium">Low Stock Warning</span>';
      }

      content.innerHTML = `
        <div class="product-detail-img-container">
          <img src="${product.imageUrl}" alt="${product.name}">
        </div>
        <div class="product-detail-info">
          <span class="product-detail-category">${product.category}</span>
          <h2 class="product-detail-title">${product.name}</h2>
          <div class="product-detail-price">₹${product.price.toFixed(2)}</div>
          <p class="product-detail-desc">${product.description}</p>
          
          <div class="product-detail-meta">
            <div><strong>Status:</strong> ${stockBadge}</div>
            <div><strong>Available Stock:</strong> ${product.stock} units</div>
            <div><strong>SKU Reference:</strong> <span style="font-family:monospace;">${product.id}</span></div>
          </div>

          <div class="product-detail-actions customer-only">
            ${product.stock > 0 ? `
              <div class="qty-selector">
                <span class="qty-btn" id="detail-qty-minus">&minus;</span>
                <span class="qty-value" id="detail-qty-val">1</span>
                <span class="qty-btn" id="detail-qty-plus">&plus;</span>
              </div>
            ` : ''}
            ${purchaseButton}
          </div>
        </div>
      `;

      // Qty counter mechanics in modal
      let count = 1;
      const minus = document.getElementById('detail-qty-minus');
      const plus = document.getElementById('detail-qty-plus');
      const qtyText = document.getElementById('detail-qty-val');

      if (minus && plus && qtyText) {
        minus.addEventListener('click', () => {
          if (count > 1) {
            count--;
            qtyText.textContent = count;
          }
        });
        plus.addEventListener('click', () => {
          if (count < product.stock) {
            count++;
            qtyText.textContent = count;
          } else {
            showNotification(`Cannot exceed total stock of ${product.stock} units.`, 'warning');
          }
        });
      }

      // Add to cart submit
      const addBtn = document.getElementById('detail-add-cart-btn');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          this.addToCart(product, count);
          modal.style.display = 'none';
        });
      }

    } catch (error) {
      console.error(error);
      content.innerHTML = '<p style="text-align:center;color:var(--danger);padding:40px;">Error loading product details.</p>';
    }
  },

  /* ==========================================================================
     ORDER MANAGEMENT (TRACKING)
     ========================================================================== */
  async loadOrdersView() {
    const container = document.getElementById('orders-list-container');
    container.innerHTML = '<p style="text-align:center;padding:40px;">Loading your orders...</p>';

    try {
      const response = await fetch('/api/orders', {
        headers: Auth.getAuthHeaders()
      });

      if (!response.ok) throw new Error('Failed to fetch orders');
      const orders = await response.json();

      if (orders.length === 0) {
        container.innerHTML = `
          <div class="card glass-card" style="text-align:center;padding:48px 24px;color:var(--text-secondary);">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:48px;height:48px;margin-bottom:12px;display:inline-block;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <h3>No orders found</h3>
            <p style="margin-top: 8px;">You haven't placed any orders yet.</p>
            <button class="btn btn-primary" id="no-orders-go-shop-btn" style="margin-top:20px;">Shop Now</button>
          </div>
        `;
        document.getElementById('no-orders-go-shop-btn')?.addEventListener('click', () => this.switchView('view-shop'));
        return;
      }

      container.innerHTML = '';
      orders.forEach(order => {
        const orderDate = new Date(order.createdAt).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        // Determine stepper progress parameters
        let progressWidth = '0%';
        let step1 = 'completed'; // Pending
        let step2 = '';          // Processing
        let step3 = '';          // Shipped
        let step4 = '';          // Delivered

        if (order.status === 'Processing') {
          progressWidth = '33%';
          step1 = 'completed';
          step2 = 'active';
        } else if (order.status === 'Shipped') {
          progressWidth = '66%';
          step1 = 'completed';
          step2 = 'completed';
          step3 = 'active';
        } else if (order.status === 'Delivered') {
          progressWidth = '100%';
          step1 = 'completed';
          step2 = 'completed';
          step3 = 'completed';
          step4 = 'completed';
        } else {
          // Pending
          progressWidth = '0%';
          step1 = 'active';
        }

        // Generate items html
        const itemsListHtml = order.OrderItems.map(item => `
          <div style="display:flex; justify-content:space-between; font-size:14px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.03);">
            <span style="color:var(--text-primary)">
              ${item.Product ? item.Product.name : 'Unknown Product'} 
              <span style="color:var(--text-tertiary); margin-left:8px;">x${item.quantity}</span>
            </span>
            <span class="font-medium" style="color:var(--text-secondary)">₹${(item.price * item.quantity).toFixed(2)}</span>
          </div>
        `).join('');

        const orderCard = document.createElement('div');
        orderCard.className = 'card glass-card order-tracking-card';
        orderCard.innerHTML = `
          <div class="order-tracking-header">
            <div>
              <span class="order-id-label">ORDER ID</span>
              <h3 class="order-id-val">${order.id}</h3>
              <p style="font-size:12px;color:var(--text-secondary);margin-top:4px;">Placed on ${orderDate}</p>
            </div>
            <div>
              <span class="order-status-badge badge-${order.status.toLowerCase()}">${order.status}</span>
            </div>
          </div>

          <!-- Stepper progress -->
          <div class="stepper-container">
            <div class="stepper-line"></div>
            <div class="stepper-progress" style="width: ${progressWidth};"></div>
            
            <div class="step-node ${step1}">
              <div class="step-dot">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span class="step-label">Pending</span>
            </div>
            <div class="step-node ${step2}">
              <div class="step-dot">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span class="step-label">Processing</span>
            </div>
            <div class="step-node ${step3}">
              <div class="step-dot">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span class="step-label">Shipped</span>
            </div>
            <div class="step-node ${step4}">
              <div class="step-dot">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span class="step-label">Delivered</span>
            </div>
          </div>

          <div class="divider"></div>

          <!-- Items Accordion / Summary -->
          <div style="margin-top:20px;">
            <h4 style="font-size:14px; color:var(--text-secondary); margin-bottom:12px; text-transform:uppercase; letter-spacing:0.5px;">Ordered Items</h4>
            <div style="background-color:rgba(0,0,0,0.15); padding:16px; border-radius:var(--radius-md); border:1px solid var(--border-glass);">
              ${itemsListHtml}
              <div style="display:flex; justify-content:space-between; margin-top:16px; font-weight:700; font-size:16px;">
                <span>Total Amount Paid</span>
                <span class="text-success">₹${order.totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <!-- Shipping details -->
          <div style="margin-top:20px; font-size:13px; color:var(--text-secondary);">
            <p><strong>Shipping to:</strong> ${order.clientName} &middot; ${order.contactPhone}</p>
            <p style="margin-top:4px;"><strong>Destination Address:</strong> ${order.shippingAddress}</p>
            <p style="margin-top:4px;"><strong>Payment Mode:</strong> ${order.paymentMethod}</p>
          </div>
        `;
        container.appendChild(orderCard);
      });

    } catch (error) {
      console.error(error);
      container.innerHTML = '<div class="card glass-card" style="text-align:center;color:var(--danger);padding:40px;">Error loading orders history.</div>';
    }
  },

  async handleCheckoutSubmit(e) {
    e.preventDefault();
    const self = this;

    if (!Auth.isLoggedIn()) {
      showNotification('You must sign in to complete checkout.', 'warning');
      document.getElementById('auth-modal').style.display = 'flex';
      return;
    }

    const clientName = document.getElementById('checkout-name').value;
    const contactPhone = document.getElementById('checkout-phone').value;
    const shippingAddress = document.getElementById('checkout-address').value;
    const paymentMethod = document.getElementById('checkout-payment').value;

    const payload = {
      clientName,
      contactPhone,
      shippingAddress,
      paymentMethod,
      items: this.cart.map(item => ({
        productId: item.product.id,
        quantity: item.quantity
      }))
    };

    if (paymentMethod === 'UPI') {
      const upiProvider = document.querySelector('input[name="upi-provider"]:checked')?.value || 'UPI';
      const totalAmount = this.getCartTotal();
      
      // Open UPI Pin modal
      const modal = document.getElementById('upi-pin-modal');
      const amountEl = document.getElementById('upi-modal-amount');
      amountEl.textContent = `₹${totalAmount.toFixed(2)}`;
      modal.style.display = 'flex';

      // Reset dots & input
      let enteredPin = '';
      const dots = document.querySelectorAll('.upi-pin-dot');
      const updateDots = () => {
        dots.forEach((dot, index) => {
          if (index < enteredPin.length) {
            dot.style.background = '#ffffff';
            dot.style.borderColor = '#ffffff';
          } else {
            dot.style.background = 'transparent';
            dot.style.borderColor = '#55556b';
          }
        });
      };
      updateDots();

      // Keyboard handler
      const keys = document.querySelectorAll('.upi-key');
      const upiProcessingSec = document.getElementById('upi-processing-state');
      const upiProcessingText = document.getElementById('upi-processing-text');
      upiProcessingSec.style.display = 'none';
      document.querySelector('.upi-pin-entry-section > div:first-child').style.display = 'block';
      document.querySelector('.upi-pin-dots-container').style.display = 'flex';
      document.querySelector('.upi-keyboard-grid').style.pointerEvents = 'auto';

      const handleKeyClick = async (e) => {
        const val = e.currentTarget.dataset.val;
        if (val === 'CANCEL') {
          modal.style.display = 'none';
          cleanupKeys();
        } else if (val === 'SUBMIT') {
          if (enteredPin.length < 6) {
            showNotification('Please enter your 6-digit UPI PIN.', 'warning');
            return;
          }
          // Authenticate UPI pin simulation
          document.querySelector('.upi-pin-entry-section > div:first-child').style.display = 'none';
          document.querySelector('.upi-pin-dots-container').style.display = 'none';
          upiProcessingSec.style.display = 'flex';
          document.querySelector('.upi-keyboard-grid').style.pointerEvents = 'none';
          
          upiProcessingText.textContent = `Connecting to your bank securely via ${upiProvider}...`;
          
          setTimeout(() => {
            upiProcessingText.textContent = `Authenticating transaction of ₹${totalAmount.toFixed(2)}...`;
            
            setTimeout(() => {
              // Successfully debited!
              upiProcessingText.textContent = `₹${totalAmount.toFixed(2)} debited successfully from your account!`;
              showNotification(`₹${totalAmount.toFixed(2)} debited from your bank account.`, 'success');
              
              setTimeout(async () => {
                // Finalize order
                modal.style.display = 'none';
                cleanupKeys();
                await submitOrderToBackend(payload);
              }, 1500);
            }, 1800);
          }, 1500);

        } else {
          // Number key clicked
          if (enteredPin.length < 6) {
            enteredPin += val;
            updateDots();
          }
        }
      };

      const cleanupKeys = () => {
        keys.forEach(k => k.removeEventListener('click', handleKeyClick));
      };

      keys.forEach(k => {
        k.addEventListener('click', handleKeyClick);
      });

    } else {
      // Non-UPI normal flows
      await submitOrderToBackend(payload);
    }

    async function submitOrderToBackend(orderPayload) {
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: {
            ...Auth.getAuthHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(orderPayload)
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Checkout failed');

        showNotification('Order placed successfully! Tracking has started.', 'success');
        
        // Reset cart
        self.cart = [];
        self.saveCart();
        
        // Reset Form
        document.getElementById('checkout-form').reset();
        
        // Switch view to Tracking
        self.switchView('view-orders');
      } catch (error) {
        console.error('Checkout error:', error);
        showNotification(error.message, 'error');
      }
    }
  },

  /* ==========================================================================
     EVENT LISTENERS & SYSTEM TRIGGERS
     ========================================================================== */
  setupEventListeners() {
    // Toggle UPI providers container based on payment method select
    const checkoutPaymentSelect = document.getElementById('checkout-payment');
    const upiContainer = document.getElementById('upi-apps-container');
    
    if (checkoutPaymentSelect && upiContainer) {
      upiContainer.style.display = (checkoutPaymentSelect.value === 'UPI') ? 'block' : 'none';
      
      checkoutPaymentSelect.addEventListener('change', (e) => {
        upiContainer.style.display = (e.target.value === 'UPI') ? 'block' : 'none';
      });
    }

    // Toggle active classes on UPI provider buttons
    document.querySelectorAll('.upi-app-option').forEach(option => {
      option.addEventListener('click', (e) => {
        const clickedOption = e.currentTarget;
        document.querySelectorAll('.upi-app-option').forEach(opt => {
          opt.classList.remove('active');
          opt.style.borderColor = 'var(--border-glass)';
          opt.style.background = 'transparent';
        });
        clickedOption.classList.add('active');
        clickedOption.style.borderColor = 'var(--primary)';
        clickedOption.style.background = 'rgba(99, 102, 241, 0.1)';
        
        const radio = clickedOption.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
      });
    });

    // Navigation routing
    document.getElementById('nav-logo').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-shop'); });
    document.getElementById('nav-shop').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-shop'); });
    document.getElementById('nav-orders').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-orders'); });
    document.getElementById('nav-admin').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-admin'); });
    
    document.getElementById('dropdown-link-orders').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-orders'); });
    document.getElementById('dropdown-link-admin').addEventListener('click', (e) => { e.preventDefault(); this.switchView('view-admin'); });
    document.getElementById('hero-shop-now').addEventListener('click', () => {
      document.querySelector('.controls-panel').scrollIntoView({ behavior: 'smooth' });
    });

    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());

    // Cart Sidebar Drawer triggers
    const cartDrawer = document.getElementById('cart-drawer');
    document.getElementById('cart-trigger').addEventListener('click', () => {
      this.renderCartDrawer();
      cartDrawer.style.display = 'flex';
    });
    document.getElementById('cart-drawer-close').addEventListener('click', () => cartDrawer.style.display = 'none');
    document.getElementById('btn-drawer-close-btn').addEventListener('click', () => cartDrawer.style.display = 'none');
    
    // Checkout trigger from drawer
    document.getElementById('btn-drawer-checkout').addEventListener('click', () => {
      cartDrawer.style.display = 'none';
      this.switchView('view-cart');
      // Autofill checkout details if user profile exists
      const user = Auth.getUser();
      if (user) {
        document.getElementById('checkout-name').value = user.name;
      }
      // Expand checkout form
      document.getElementById('checkout-form-section').style.display = 'block';
      document.getElementById('checkout-trigger-actions').style.display = 'none';
    });

    // Full Cart View page controls
    document.getElementById('cart-back-to-shop').addEventListener('click', () => this.switchView('view-shop'));
    document.getElementById('btn-cart-continue-shopping').addEventListener('click', () => this.switchView('view-shop'));
    document.getElementById('btn-proceed-checkout').addEventListener('click', () => {
      if (!Auth.isLoggedIn()) {
        showNotification('Please sign in to place orders.', 'warning');
        document.getElementById('auth-modal').style.display = 'flex';
        return;
      }
      const user = Auth.getUser();
      if (user) {
        document.getElementById('checkout-name').value = user.name;
      }
      document.getElementById('checkout-form-section').style.display = 'block';
      document.getElementById('checkout-trigger-actions').style.display = 'none';
    });

    // Submit checkout
    document.getElementById('checkout-form').addEventListener('submit', (e) => this.handleCheckoutSubmit(e));

    // User Profile Dropdown toggler
    const profileTrigger = document.getElementById('user-menu-trigger');
    const profileDropdown = document.getElementById('user-dropdown-menu');
    profileTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('show');
    });
    
    document.addEventListener('click', () => {
      profileDropdown.classList.remove('show');
    });

    // Dropdown Auth Links
    document.getElementById('dropdown-link-login').addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('auth-modal').style.display = 'flex';
    });
    
    document.getElementById('dropdown-link-logout').addEventListener('click', (e) => {
      e.preventDefault();
      Auth.logout();
    });

    // Catalog filtering category selectors
    document.getElementById('category-filters-container').addEventListener('click', (e) => {
      if (e.target.classList.contains('filter-btn')) {
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        this.currentCategory = e.target.dataset.category;
        this.loadCatalog();
      }
    });

    // Catalog search inputs
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear-btn');
    
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      searchClear.style.display = val ? 'block' : 'none';
      
      clearTimeout(this.searchTimeout);
      this.searchTimeout = setTimeout(() => {
        this.loadCatalog();
      }, 300); // Debounce search
    });

    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchClear.style.display = 'none';
      this.loadCatalog();
    });

    // Sorting selectors
    document.getElementById('sort-select').addEventListener('change', () => this.loadCatalog());

    /* --- Modal Close Events --- */
    // Auth Modal
    document.getElementById('auth-modal-close').addEventListener('click', () => {
      document.getElementById('auth-modal').style.display = 'none';
    });
    
    // Auth Tabs switcher
    const loginTabBtn = document.getElementById('auth-tab-login-btn');
    const registerTabBtn = document.getElementById('auth-tab-register-btn');
    const loginPane = document.getElementById('auth-form-login-pane');
    const registerPane = document.getElementById('auth-form-register-pane');
    
    loginTabBtn.addEventListener('click', () => {
      loginTabBtn.classList.add('active');
      registerTabBtn.classList.remove('active');
      loginPane.classList.add('active');
      registerPane.classList.remove('active');
    });
    
    registerTabBtn.addEventListener('click', () => {
      registerTabBtn.classList.add('active');
      loginTabBtn.classList.remove('active');
      registerPane.classList.add('active');
      loginPane.classList.remove('active');
    });

    // Auth Submission Handlers
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const pass = document.getElementById('login-password').value;
      
      try {
        const data = await Auth.login(email, pass);
        showNotification(`Welcome back, ${data.user.name}!`, 'success');
        document.getElementById('auth-modal').style.display = 'none';
        document.getElementById('login-form').reset();
        
        // Refresh UI context
        this.updateAuthUI(data.user);
        
        // Reload details (e.g. stats if admin)
        if (data.user.role === 'Admin' && document.getElementById('view-admin').classList.contains('active')) {
          Admin.initDashboard();
        }
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('register-name').value;
      const email = document.getElementById('register-email').value;
      const pass = document.getElementById('register-password').value;

      try {
        const data = await Auth.register(name, email, pass, 'User');
        showNotification(`Welcome to AURA, ${data.user.name}!`, 'success');
        document.getElementById('auth-modal').style.display = 'none';
        document.getElementById('register-form').reset();
        
        // Refresh UI context
        this.updateAuthUI(data.user);
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Product specifications details modal close
    document.getElementById('product-modal-close').addEventListener('click', () => {
      document.getElementById('product-detail-modal').style.display = 'none';
    });

    // Admin product create/edit form trigger and close
    document.getElementById('btn-admin-add-product').addEventListener('click', () => {
      // Clear product form for addition
      document.getElementById('admin-product-form').reset();
      document.getElementById('form-product-id').value = '';
      document.getElementById('product-form-title').textContent = 'Add Premium Product';
      document.getElementById('product-form-modal').style.display = 'flex';
    });
    
    document.getElementById('product-form-modal-close').addEventListener('click', () => {
      document.getElementById('product-form-modal').style.display = 'none';
    });
    
    document.getElementById('btn-product-form-cancel').addEventListener('click', () => {
      document.getElementById('product-form-modal').style.display = 'none';
    });

    // Save product form handler
    document.getElementById('admin-product-form').addEventListener('submit', (e) => Admin.saveProduct(e));

    // Admin tabs panel switcher
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.admin-tab-content').forEach(c => c.classList.remove('active'));
        
        e.target.classList.add('active');
        const targetTab = e.target.dataset.tab;
        document.getElementById(targetTab).classList.add('active');
      });
    });

    // Custom Event listener for inventory updates (Catalog changes)
    window.addEventListener('catalog-changed', () => {
      this.loadCatalog();
    });

    // Custom Event listener for order status changes updates (Customer views sync)
    window.addEventListener('orders-updated', () => {
      if (document.getElementById('view-orders').classList.contains('active')) {
        this.loadOrdersView();
      }
    });
  },

  /* ==========================================================================
     ROUTING (VIEW SWITCHER)
     ========================================================================== */
  switchView(viewId) {
    // Hide all views, activate target
    document.querySelectorAll('.app-view').forEach(view => {
      view.classList.remove('active');
    });
    
    const targetView = document.getElementById(viewId);
    if (targetView) {
      targetView.classList.add('active');
      window.scrollTo(0, 0);
    }

    // Toggle navigation bar active styles
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.remove('active');
    });

    if (viewId === 'view-shop') {
      document.getElementById('nav-shop').classList.add('active');
      this.loadCatalog();
    } else if (viewId === 'view-cart') {
      this.renderCartView();
    } else if (viewId === 'view-orders') {
      document.getElementById('nav-orders').classList.add('active');
      this.loadOrdersView();
    } else if (viewId === 'view-admin') {
      document.getElementById('nav-admin').classList.add('active');
      Admin.initDashboard();
    }
  }
};

/* ==========================================================================
   GLOBAL NOTIFICATION / TOAST ENGINE
   ========================================================================== */
function showNotification(message, type = 'success') {
  const container = document.getElementById('notification-container');
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  
  notification.innerHTML = `
    <span>${message}</span>
    <span class="notification-close">&times;</span>
  `;

  container.appendChild(notification);

  // Close click
  notification.querySelector('.notification-close').addEventListener('click', () => {
    notification.remove();
  });

  // Auto remove after 4.5 seconds
  setTimeout(() => {
    notification.style.animation = 'fadeIn 0.3s reverse forwards';
    setTimeout(() => {
      notification.remove();
    }, 300);
  }, 4500);
}

// Expose showNotification globally
window.showNotification = showNotification;
