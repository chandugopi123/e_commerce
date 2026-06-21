/* ==========================================================================
   AURA ADMIN DASHBOARD MODULE (Vanilla ES6)
   ========================================================================== */

const Admin = {
  // Fetch and render admin panel data
  async initDashboard() {
    if (!Auth.isAdmin()) {
      showNotification('Access denied. Admin rights required.', 'error');
      return;
    }

    try {
      await Promise.all([
        this.fetchStats(),
        this.loadProductsTable(),
        this.loadOrdersTable()
      ]);
    } catch (error) {
      console.error('Failed to initialize admin dashboard:', error);
      showNotification('Error loading admin dashboard data.', 'error');
    }
  },

  // 1. Fetch dashboard metrics
  async fetchStats() {
    try {
      const response = await fetch('/api/admin/stats', {
        headers: Auth.getAuthHeaders()
      });

      if (!response.ok) throw new Error('Failed to fetch stats');
      
      const stats = await response.json();

      // Populate metric counters
      document.getElementById('admin-stat-revenue').textContent = `₹${stats.revenue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
      document.getElementById('admin-stat-orders').textContent = stats.ordersCount;
      document.getElementById('admin-stat-products').textContent = stats.productsCount;
      
      const lowStockVal = document.getElementById('admin-stat-low-stock');
      lowStockVal.textContent = stats.lowStockCount;
      
      const lowStockCard = document.getElementById('admin-stat-low-stock-card');
      if (stats.lowStockCount > 0) {
        lowStockCard.classList.add('warning-stat');
      } else {
        lowStockCard.classList.remove('warning-stat');
      }
    } catch (error) {
      console.error('Stats loading error:', error);
    }
  },

  // 2. Fetch and render products table
  async loadProductsTable() {
    const tableBody = document.getElementById('admin-products-table-body');
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Loading products...</td></tr>';

    try {
      const response = await fetch('/api/products');
      if (!response.ok) throw new Error('Failed to fetch products');
      const products = await response.json();

      if (products.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No products in inventory. Add one!</td></tr>';
        return;
      }

      tableBody.innerHTML = '';
      products.forEach(product => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div class="table-product-cell">
              <img src="${product.imageUrl}" alt="${product.name}" class="table-img">
              <div>
                <div class="font-medium">${product.name}</div>
                <div style="font-size:11px;color:var(--text-tertiary);">${product.id.slice(0, 8)}...</div>
              </div>
            </div>
          </td>
          <td><span class="product-card-badge">${product.category}</span></td>
          <td class="font-medium">₹${product.price.toFixed(2)}</td>
          <td>
            <span class="${product.stock < 5 ? 'text-danger font-medium' : ''}">
              ${product.stock} pcs
            </span>
          </td>
          <td>
            <div class="table-actions">
              <button class="btn btn-secondary btn-sm btn-edit-product" data-id="${product.id}">Edit</button>
              <button class="btn btn-secondary btn-sm text-danger btn-delete-product" data-id="${product.id}">Delete</button>
            </div>
          </td>
        `;
        tableBody.appendChild(tr);
      });

      // Attach event listeners to Edit and Delete buttons
      tableBody.querySelectorAll('.btn-edit-product').forEach(btn => {
        btn.addEventListener('click', (e) => this.handleEditClick(e.target.dataset.id));
      });

      tableBody.querySelectorAll('.btn-delete-product').forEach(btn => {
        btn.addEventListener('click', (e) => this.handleDeleteClick(e.target.dataset.id));
      });

    } catch (error) {
      console.error('Load admin products table error:', error);
      tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--danger);">Error loading products.</td></tr>';
    }
  },

  // 3. Fetch and render orders table
  async loadOrdersTable() {
    const tableBody = document.getElementById('admin-orders-table-body');
    tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Loading orders...</td></tr>';

    try {
      const response = await fetch('/api/orders/all', {
        headers: Auth.getAuthHeaders()
      });

      if (!response.ok) throw new Error('Failed to fetch orders');
      const orders = await response.json();

      if (orders.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No customer orders placed yet.</td></tr>';
        return;
      }

      tableBody.innerHTML = '';
      orders.forEach(order => {
        const orderDate = new Date(order.createdAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        // Generate items list
        const itemsSummary = order.OrderItems.map(item => 
          `<div>${item.Product ? item.Product.name : 'Unknown Product'} <span style="color:var(--text-secondary)">x${item.quantity}</span></div>`
        ).join('');

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div class="font-medium" style="font-family:monospace;">${order.id.slice(0, 8)}...</div>
            <div style="font-size:11px;color:var(--text-tertiary);">${orderDate}</div>
          </td>
          <td>
            <div class="font-medium">${order.clientName}</div>
            <div style="font-size:11px;color:var(--text-secondary);">${order.contactPhone}</div>
            <div style="font-size:11px;color:var(--text-tertiary); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${order.shippingAddress}">
              ${order.shippingAddress}
            </div>
          </td>
          <td>
            <div class="order-items-summary-list" style="font-size:13px;">
              ${itemsSummary}
            </div>
          </td>
          <td class="font-medium">₹${order.totalAmount.toFixed(2)}</td>
          <td>
            <span class="order-status-badge badge-${order.status.toLowerCase()}">${order.status}</span>
          </td>
          <td>
            <div class="table-actions">
              <select class="form-select btn-sm order-status-select" data-id="${order.id}" style="width: 130px; padding: 4px 8px;">
                <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
                <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
                <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
              </select>
            </div>
          </td>
        `;
        tableBody.appendChild(tr);
      });

      // Attach event listener to status changes
      tableBody.querySelectorAll('.order-status-select').forEach(select => {
        select.addEventListener('change', (e) => this.handleStatusChange(e.target.dataset.id, e.target.value));
      });

    } catch (error) {
      console.error('Load admin orders table error:', error);
      tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--danger);">Error loading orders.</td></tr>';
    }
  },

  // 4. Update order status
  async handleStatusChange(orderId, newStatus) {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          ...Auth.getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to update order status');

      showNotification(`Order ${orderId.slice(0, 8)} status updated to ${newStatus}`, 'success');
      
      // Reload stats and orders table
      this.fetchStats();
      this.loadOrdersTable();

      // Trigger custom event so other views refresh (e.g. My Orders tracking views if open)
      window.dispatchEvent(new CustomEvent('orders-updated'));
    } catch (error) {
      console.error('Status change error:', error);
      showNotification(error.message, 'error');
      this.loadOrdersTable(); // Reset table UI
    }
  },

  // 5. Delete product
  async handleDeleteClick(productId) {
    if (!confirm('Are you sure you want to permanently delete this product?')) return;

    try {
      const response = await fetch(`/api/products/${productId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to delete product');

      showNotification('Product deleted successfully.', 'success');
      this.initDashboard(); // Reload tables
      
      // Emit catalog change event
      window.dispatchEvent(new CustomEvent('catalog-changed'));
    } catch (error) {
      console.error('Delete product error:', error);
      showNotification(error.message, 'error');
    }
  },

  // 6. Edit product details click (Populates form modal)
  async handleEditClick(productId) {
    try {
      const response = await fetch(`/api/products/${productId}`);
      if (!response.ok) throw new Error('Product details could not be retrieved.');
      
      const product = await response.json();

      // Populate Form
      document.getElementById('form-product-id').value = product.id;
      document.getElementById('form-product-name').value = product.name;
      document.getElementById('form-product-category').value = product.category;
      document.getElementById('form-product-price').value = product.price;
      document.getElementById('form-product-stock').value = product.stock;
      document.getElementById('form-product-image').value = product.imageUrl === '/images/placeholder.jpg' ? '' : product.imageUrl;
      document.getElementById('form-product-desc').value = product.description;

      document.getElementById('product-form-title').textContent = 'Edit Premium Product';
      
      // Display modal
      document.getElementById('product-form-modal').style.display = 'flex';
    } catch (error) {
      console.error('Edit product details fetch error:', error);
      showNotification(error.message, 'error');
    }
  },

  // 7. Save Product (Form Submit Handler)
  async saveProduct(e) {
    e.preventDefault();

    const productId = document.getElementById('form-product-id').value;
    const name = document.getElementById('form-product-name').value;
    const category = document.getElementById('form-product-category').value;
    const price = parseFloat(document.getElementById('form-product-price').value);
    const stock = parseInt(document.getElementById('form-product-stock').value);
    const imageUrlInput = document.getElementById('form-product-image').value;
    const description = document.getElementById('form-product-desc').value;

    // Default high-quality stock images based on category if no URL is provided
    let imageUrl = imageUrlInput;
    if (!imageUrl) {
      if (category === 'Physical Goods') {
        imageUrl = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80';
      } else if (category === 'Digital Products') {
        imageUrl = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80';
      } else {
        imageUrl = 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80';
      }
    }

    const payload = { name, category, price, stock, imageUrl, description };

    const isEdit = !!productId;
    const url = isEdit ? `/api/products/${productId}` : '/api/products';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          ...Auth.getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to save product');

      showNotification(`Product "${name}" saved successfully!`, 'success');
      
      // Close modal & reset form
      document.getElementById('product-form-modal').style.display = 'none';
      document.getElementById('admin-product-form').reset();
      document.getElementById('form-product-id').value = '';

      // Reload dashboard & trigger catalog change event
      this.initDashboard();
      window.dispatchEvent(new CustomEvent('catalog-changed'));
    } catch (error) {
      console.error('Save product error:', error);
      showNotification(error.message, 'error');
    }
  }
};

window.Admin = Admin;
