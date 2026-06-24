// ===== BurnaStore Admin Dashboard =====
const API = "/api/index.php";

// ===== State =====
let products = [];
let orders = [];
let currentTab = "products";

// ===== API Helper =====
async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(API + path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "API error");
    return data;
  } catch (err) {
    console.error("API Error:", err);
    return null;
  }
}

// ===== Auth Check =====
async function checkAdmin() {
  const data = await apiFetch("/me");
  if (!data || !data.user || !data.user.is_admin) {
    window.location.href = "/";
    return;
  }
  document.getElementById("admin-name").textContent = data.user.name;
}

// ===== Tab Navigation =====
const sidebarLinks = document.querySelectorAll(".sidebar-nav .sidebar-link");
const tabContents = document.querySelectorAll(".tab-content");
const pageTitle = document.getElementById("page-title");

sidebarLinks.forEach(link => {
  link.addEventListener("click", () => {
    const tab = link.dataset.tab;
    currentTab = tab;
    sidebarLinks.forEach(l => l.classList.remove("active"));
    link.classList.add("active");
    tabContents.forEach(t => t.classList.add("hidden"));
    document.getElementById(`tab-${tab}`).classList.remove("hidden");
    pageTitle.textContent = link.textContent.trim().replace(/^[^\w]+\s/, "");
    if (tab === "products") loadProducts();
    if (tab === "orders") loadOrders();
    if (tab === "stats") loadStats();
  });
});

// ===== Products =====
async function loadProducts() {
  const data = await apiFetch("/products");
  if (!data || !data.products) return;
  products = data.products;
  renderProductsTable();
}

function renderProductsTable() {
  const tbody = document.getElementById("products-table-body");
  tbody.innerHTML = products.map(p => {
    const sizes = Array.isArray(p.sizes) ? p.sizes : p.sizes.split(",");
    const stockClass = p.stock <= 0 ? "stock-out" : p.stock < 10 ? "stock-low" : "stock-in";
    const stockIcon = p.stock <= 0 ? "✕" : p.stock < 10 ? "⚠" : "✓";
    return `
      <tr>
        <td class="product-img">${p.emoji}</td>
        <td><strong>${p.name}</strong></td>
        <td><span style="text-transform:capitalize">${p.category}</span></td>
        <td><strong>$${parseFloat(p.price).toFixed(2)}</strong></td>
        <td>
          <div class="sizes-cell">
            ${sizes.map(s => `<span class="size-tag">${s}</span>`).join("")}
          </div>
        </td>
        <td><span class="stock-badge ${stockClass}">${stockIcon} ${p.stock} in stock</span></td>
        <td>
          <div class="action-btns">
            <button class="btn btn-sm btn-edit" onclick="editProduct(${p.id})">Edit</button>
            <button class="btn btn-sm btn-delete" onclick="deleteProduct(${p.id})">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// ===== Product Modal =====
const productModal = document.getElementById("product-modal");
const productModalOverlay = document.getElementById("product-modal-overlay");
const productForm = document.getElementById("product-form");
const productModalTitle = document.getElementById("product-modal-title");

function openProductModal(product = null) {
  productForm.reset();
  document.getElementById("pf-id").value = product ? product.id : "";
  productModalTitle.textContent = product ? "Edit Product" : "Add Product";

  if (product) {
    document.getElementById("pf-name").value = product.name;
    document.getElementById("pf-category").value = product.category;
    document.getElementById("pf-price").value = product.price;
    document.getElementById("pf-emoji").value = product.emoji;
    document.getElementById("pf-stock").value = product.stock;
    document.getElementById("pf-sizes").value = Array.isArray(product.sizes) ? product.sizes.join(",") : product.sizes;
    document.getElementById("pf-description").value = product.description;
  }

  productModal.classList.remove("hidden");
  productModalOverlay.classList.remove("hidden");
}

function closeProductModal() {
  productModal.classList.add("hidden");
  productModalOverlay.classList.add("hidden");
}

document.getElementById("add-product-btn").addEventListener("click", () => openProductModal());
document.getElementById("close-product-modal").addEventListener("click", closeProductModal);
productModalOverlay.addEventListener("click", closeProductModal);

productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("pf-id").value;
  const payload = {
    name: document.getElementById("pf-name").value.trim(),
    category: document.getElementById("pf-category").value,
    price: parseFloat(document.getElementById("pf-price").value),
    emoji: document.getElementById("pf-emoji").value.trim(),
    stock: parseInt(document.getElementById("pf-stock").value),
    sizes: document.getElementById("pf-sizes").value.trim(),
    description: document.getElementById("pf-description").value.trim(),
  };

  let result;
  if (id) {
    result = await apiFetch(`/products/${id}`, { method: "PUT", body: JSON.stringify(payload) });
  } else {
    result = await apiFetch("/products", { method: "POST", body: JSON.stringify(payload) });
  }

  if (result) {
    closeProductModal();
    loadProducts();
  }
});

async function editProduct(id) {
  const product = products.find(p => p.id == id);
  if (product) openProductModal(product);
}

async function deleteProduct(id) {
  if (!confirm("Delete this product? This cannot be undone.")) return;
  const result = await apiFetch(`/products/${id}`, { method: "DELETE" });
  if (result) loadProducts();
}

// ===== Orders =====
async function loadOrders() {
  const data = await apiFetch("/orders");
  if (!data || !data.orders) return;
  orders = data.orders;
  renderOrders();
}

function renderOrders() {
  const container = document.getElementById("orders-list");
  if (orders.length === 0) {
    container.innerHTML = '<p style="color:var(--text-light);text-align:center;padding:2rem">No orders yet.</p>';
    return;
  }

  container.innerHTML = orders.map(async (order) => {
    return `
      <div class="order-card" data-order-id="${order.id}">
        <div class="order-card-header">
          <div class="order-info">
            <div>Order <span>#${order.id}</span></div>
            <div>${order.customer_name}</div>
            <div>${order.customer_email}</div>
            <div style="color:var(--text-light);font-size:0.82rem">${new Date(order.created_at).toLocaleString()}</div>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem">
            <span class="order-status status-${order.status}">${order.status}</span>
            <select class="status-select" data-order-id="${order.id}" onchange="updateOrderStatus(${order.id}, this.value)">
              <option value="pending" ${order.status==='pending'?'selected':''}>Pending</option>
              <option value="processing" ${order.status==='processing'?'selected':''}>Processing</option>
              <option value="shipped" ${order.status==='shipped'?'selected':''}>Shipped</option>
              <option value="delivered" ${order.status==='delivered'?'selected':''}>Delivered</option>
              <option value="cancelled" ${order.status==='cancelled'?'selected':''}>Cancelled</option>
            </select>
          </div>
        </div>
        <div class="order-items-container" id="order-items-${order.id}">
          <p style="padding:1rem;color:var(--text-light)">Loading items...</p>
        </div>
        <div class="order-card-footer">
          <span>Address: ${order.customer_address}</span>
          <span style="color:var(--primary);font-size:1.1rem">$${parseFloat(order.total).toFixed(2)}</span>
        </div>
      </div>
    `;
  }).join("");

  // Load items for each order
  orders.forEach(async (order) => {
    const data = await apiFetch(`/orders/${order.id}`);
    const itemsEl = document.getElementById(`order-items-${order.id}`);
    if (data && data.order && data.order.items) {
      itemsEl.innerHTML = `
        <table class="order-items-table">
          <thead><tr><th>Product</th><th>Size</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
          <tbody>
            ${data.order.items.map(item => `
              <tr>
                <td>${item.product_name}</td>
                <td>${item.size}</td>
                <td>${item.quantity}</td>
                <td>$${parseFloat(item.price).toFixed(2)}</td>
                <td><strong>$${(parseFloat(item.price) * item.quantity).toFixed(2)}</strong></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
    }
  });
}

async function updateOrderStatus(orderId, status) {
  await apiFetch(`/orders/${orderId}/status`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
  loadOrders();
}

// ===== Stats =====
async function loadStats() {
  const data = await apiFetch("/stats");
  if (!data || !data.stats) return;

  const s = data.stats;
  document.getElementById("stats-grid").innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${s.products}</div>
      <div class="stat-label">Products</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${s.orders}</div>
      <div class="stat-label">Total Orders</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">$${s.revenue.toFixed(2)}</div>
      <div class="stat-label">Total Revenue</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${products.filter(p => p.stock < 10).length}</div>
      <div class="stat-label">Low Stock Items</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${products.filter(p => p.stock === 0).length}</div>
      <div class="stat-label">Out of Stock</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${orders.filter(o => o.status === 'pending').length}</div>
      <div class="stat-label">Pending Orders</div>
    </div>
  `;
}

// ===== Status Select Styling =====
// Add inline style for status select
const style = document.createElement("style");
style.textContent = `
  .status-select {
    padding: 0.3rem 0.6rem;
    border: 1.5px solid var(--border);
    border-radius: 8px;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 500;
    outline: none;
    cursor: pointer;
  }
  .status-select:focus { border-color: var(--primary); }
`;
document.head.appendChild(style);

// ===== Logout =====
document.getElementById("admin-logout").addEventListener("click", async () => {
  await apiFetch("/logout", { method: "POST" });
  window.location.href = "/";
});

// ===== Init =====
checkAdmin();
loadProducts();
