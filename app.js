// ===== BurnaStore Frontend — Login Page + Dashboard =====
const API = "/api/index.php";

// ===== State =====
let products = [];
let cart = [];
let currentFilter = "all";
let searchQuery = "";
let currentUser = null;
let loginPageMode = "login"; // "login" or "signup"

// ===== DOM Elements =====
const loginPage = document.getElementById("login-page");
const dashboardPage = document.getElementById("dashboard-page");
const dashboardFooter = document.getElementById("dashboard-footer");

// Login page elements
const loginForm = document.getElementById("login-form");
const loginTitle = document.getElementById("login-title");
const loginSubtitle = document.getElementById("login-subtitle");
const loginMsg = document.getElementById("login-msg");
const loginSubmitBtn = document.getElementById("login-submit-btn");
const loginSwitchBtn = document.getElementById("login-switch-btn");
const adminLoginBtn = document.getElementById("admin-login-btn");
const loginSwitchText = document.getElementById("login-switch-text");
const loginNameGroup = document.getElementById("login-name-group");

// Dashboard elements
const productsGrid = document.getElementById("products-grid");
const cartBtn = document.getElementById("cart-btn");
const cartCount = document.getElementById("cart-count");
const cartSidebar = document.getElementById("cart-sidebar");
const cartOverlay = document.getElementById("cart-overlay");
const cartItemsEl = document.getElementById("cart-items");
const cartTotalPrice = document.getElementById("cart-total-price");
const closeCartBtn = document.getElementById("close-cart");
const checkoutBtn = document.getElementById("checkout-btn");
const modalOverlay = document.getElementById("modal-overlay");
const productModal = document.getElementById("product-modal");
const modalContent = document.getElementById("modal-content");
const closeModalBtn = document.getElementById("close-modal");
const filterBtns = document.querySelectorAll(".filter-btn");
const searchInput = document.getElementById("search-input");
const checkoutModal = document.getElementById("checkout-modal");
const checkoutOverlay = document.getElementById("checkout-overlay");
const closeCheckoutBtn = document.getElementById("close-checkout");
const checkoutForm = document.getElementById("checkout-form");
const checkoutTotalEl = document.getElementById("checkout-total");
const checkoutMsg = document.getElementById("checkout-msg");
const userBtn = document.getElementById("user-btn");
const userBtnText = document.getElementById("user-btn-text");
const userAvatar = document.getElementById("user-avatar");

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

// ===== Page Navigation =====
function showLoginPage() {
  loginPage.classList.remove("hidden");
  dashboardPage.classList.add("hidden");
  dashboardFooter.classList.add("hidden");
}

function showDashboard() {
  loginPage.classList.add("hidden");
  dashboardPage.classList.remove("hidden");
  dashboardFooter.classList.remove("hidden");
  loadProducts();
  updateCartUI();
}

// ===== Login Page Logic =====
function updateLoginPageUI() {
  if (loginPageMode === "signup") {
    loginTitle.textContent = "Create Account";
    loginSubtitle.textContent = "Sign up for BurnaStore";
    loginSubmitBtn.textContent = "Sign Up";
    loginNameGroup.classList.remove("hidden");
    loginSwitchText.textContent = "Already have an account? ";
    loginSwitchBtn.textContent = "Log In";
  } else {
    loginTitle.textContent = "Welcome Back";
    loginSubtitle.textContent = "Log in to your account";
    loginSubmitBtn.textContent = "Log In";
    loginNameGroup.classList.add("hidden");
    loginSwitchText.textContent = "Don't have an account? ";
    loginSwitchBtn.textContent = "Sign Up";
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const name = document.getElementById("login-name").value.trim();

  if (loginPageMode === "signup") {
    if (!name) {
      showLoginMsg("Please enter your name", false);
      return;
    }
    const result = await apiFetch("/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    if (result && result.user) {
      currentUser = result.user;
      updateUserUI();
      // Redirect admin to admin panel
      if (result.user.is_admin) {
        window.location.href = "/admin";
        return;
      }
      showDashboard();
    } else {
      showLoginMsg(result?.error || "Sign up failed", false);
    }
  } else {
    const result = await apiFetch("/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (result && result.user) {
      currentUser = result.user;
      updateUserUI();
      // Redirect admin to admin panel
      if (result.user.is_admin) {
        window.location.href = "/admin";
        return;
      }
      showDashboard();
    } else {
      showLoginMsg(result?.error || "Invalid email or password", false);
    }
  }
}

function showLoginMsg(msg, success) {
  loginMsg.textContent = msg;
  loginMsg.className = "checkout-msg " + (success ? "success" : "error");
  loginMsg.classList.remove("hidden");
}

// ===== User UI in Dashboard =====
function updateUserUI() {
  if (currentUser) {
    const initial = currentUser.name.charAt(0).toUpperCase();
    userAvatar.textContent = initial;
    userAvatar.style.background = currentUser.avatar_color || "var(--primary)";
    userAvatar.classList.remove("hidden");
    userBtnText.textContent = currentUser.name.split(" ")[0];
  } else {
    userAvatar.classList.add("hidden");
    userBtnText.textContent = "Sign In";
  }
}

// ===== Load Products from API =====
async function loadProducts() {
  productsGrid.innerHTML = '<p class="loading">Loading products...</p>';

  const params = new URLSearchParams();
  if (currentFilter !== "all") params.set("category", currentFilter);
  if (searchQuery) params.set("search", searchQuery);

  const qs = params.toString() ? "?" + params.toString() : "";
  const data = await apiFetch("/products" + qs);

  if (data && data.products) {
    products = data.products;
    renderProducts();
  } else {
    productsGrid.innerHTML = '<p class="loading">Failed to load products. Make sure the PHP server is running.</p>';
  }
}

// ===== Render Products =====
function renderProducts() {
  if (products.length === 0) {
    productsGrid.innerHTML = '<p class="loading">No products found.</p>';
    return;
  }

  productsGrid.innerHTML = products.map(product => `
    <div class="product-card" data-id="${product.id}">
      <div class="product-image">${product.emoji}</div>
      <div class="product-info">
        <span class="product-category">${product.category}</span>
        <h3 class="product-name">${product.name}</h3>
        <p class="product-desc">${product.description}</p>
        <div class="product-bottom">
          <span class="product-price">$${parseFloat(product.price).toFixed(2)}</span>
          <button class="add-to-cart-btn" data-id="${product.id}">Add to Cart</button>
        </div>
      </div>
    </div>
  `).join("");

  productsGrid.querySelectorAll(".product-card").forEach(card => {
    card.addEventListener("click", (e) => {
      if (e.target.classList.contains("add-to-cart-btn")) return;
      const id = parseInt(card.dataset.id);
      openModal(id);
    });
  });

  productsGrid.querySelectorAll(".add-to-cart-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = parseInt(btn.dataset.id);
      addToCart(id);
    });
  });
}

// ===== Modal =====
function openModal(productId) {
  const product = products.find(p => p.id == productId);
  if (!product) return;

  const sizes = product.sizes;

  modalContent.innerHTML = `
    <div class="modal-emoji">${product.emoji}</div>
    <div class="modal-body">
      <span class="product-category">${product.category}</span>
      <h2>${product.name}</h2>
      <p class="product-desc">${product.description}</p>
      <p class="product-price">$${parseFloat(product.price).toFixed(2)}</p>
      <div class="modal-sizes">
        <label>Select Size</label>
        <div class="size-options">
          ${sizes.map((s, i) => `<button class="size-option${i === 0 ? ' selected' : ''}" data-size="${s}">${s}</button>`).join("")}
        </div>
      </div>
      <button class="modal-add-btn" data-id="${product.id}">Add to Cart</button>
    </div>
  `;

  modalContent.querySelectorAll(".size-option").forEach(opt => {
    opt.addEventListener("click", () => {
      modalContent.querySelectorAll(".size-option").forEach(o => o.classList.remove("selected"));
      opt.classList.add("selected");
    });
  });

  modalContent.querySelector(".modal-add-btn").addEventListener("click", () => {
    const selectedSize = modalContent.querySelector(".size-option.selected")?.dataset.size || sizes[0];
    addToCart(product.id, selectedSize);
    closeModal();
  });

  productModal.classList.remove("hidden");
  modalOverlay.classList.remove("hidden");
}

function closeModal() {
  productModal.classList.add("hidden");
  modalOverlay.classList.add("hidden");
}

// ===== Cart =====
function addToCart(productId, size) {
  const product = products.find(p => p.id == productId);
  if (!product) return;

  const selectedSize = size || product.sizes[0];
  const key = `${productId}-${selectedSize}`;

  const existing = cart.find(item => item.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ key, id: productId, size: selectedSize, qty: 1 });
  }

  updateCartUI();
  showCartNotification();
}

function removeFromCart(key) {
  cart = cart.filter(item => item.key !== key);
  updateCartUI();
}

function changeQty(key, delta) {
  const item = cart.find(i => i.key === key);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(key);
    return;
  }
  updateCartUI();
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  cartCount.textContent = totalItems;

  const totalPrice = cart.reduce((sum, i) => {
    const product = products.find(p => p.id == i.id);
    return sum + (product ? parseFloat(product.price) * i.qty : 0);
  }, 0);
  cartTotalPrice.textContent = `$${totalPrice.toFixed(2)}`;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
    return;
  }

  cartItemsEl.innerHTML = cart.map(item => {
    const product = products.find(p => p.id == item.id);
    if (!product) return "";
    return `
      <div class="cart-item">
        <div class="cart-item-emoji">${product.emoji}</div>
        <div class="cart-item-details">
          <div class="cart-item-name">${product.name}</div>
          <div class="cart-item-price">$${(parseFloat(product.price) * item.qty).toFixed(2)} (Size: ${item.size})</div>
          <div class="cart-item-qty">
            <button class="qty-btn" data-key="${item.key}" data-delta="-1">−</button>
            <span>${item.qty}</span>
            <button class="qty-btn" data-key="${item.key}" data-delta="1">+</button>
          </div>
        </div>
      </div>
    `;
  }).join("");

  cartItemsEl.querySelectorAll(".qty-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key;
      const delta = parseInt(btn.dataset.delta);
      changeQty(key, delta);
    });
  });
}

function showCartNotification() {
  cartBtn.style.background = "#16a34a";
  cartBtn.textContent = `✓ Added! ${cart.reduce((s, i) => s + i.qty, 0)}`;
  setTimeout(() => {
    cartBtn.style.background = "";
    cartBtn.innerHTML = `🛒 Cart <span id="cart-count">${cart.reduce((s, i) => s + i.qty, 0)}</span>`;
  }, 1000);
}

function openCart() {
  cartSidebar.classList.remove("hidden");
  cartOverlay.classList.remove("hidden");
}

function closeCart() {
  cartSidebar.classList.add("hidden");
  cartOverlay.classList.add("hidden");
}

// ===== Checkout =====
function openCheckout() {
  if (cart.length === 0) return;
  closeCart();
  const total = cart.reduce((sum, i) => {
    const p = products.find(pr => pr.id == i.id);
    return sum + (p ? parseFloat(p.price) * i.qty : 0);
  }, 0);
  checkoutTotalEl.textContent = `$${total.toFixed(2)}`;
  checkoutMsg.classList.add("hidden");
  checkoutModal.classList.remove("hidden");
  checkoutOverlay.classList.remove("hidden");
}

function closeCheckout() {
  checkoutModal.classList.add("hidden");
  checkoutOverlay.classList.add("hidden");
}

async function submitOrder(e) {
  e.preventDefault();

  const name = document.getElementById("cust-name").value.trim();
  const email = document.getElementById("cust-email").value.trim();
  const address = document.getElementById("cust-address").value.trim();

  if (!name || !email || !address) {
    showCheckoutMsg("Please fill in all fields.", false);
    return;
  }

  const items = cart.map(item => ({
    product_id: item.id,
    size: item.size,
    quantity: item.qty,
  }));

  checkoutBtn.disabled = true;
  checkoutBtn.textContent = "Processing...";

  const result = await apiFetch("/orders", {
    method: "POST",
    body: JSON.stringify({
      customer_name: name,
      customer_email: email,
      customer_address: address,
      items,
    }),
  });

  checkoutBtn.disabled = false;
  checkoutBtn.textContent = "Place Order";

  if (result && result.order_id) {
    // Save order data for payment page
    localStorage.setItem("pay_order_id", result.order_id);
    localStorage.setItem("pay_total", result.total.toFixed(2));
    // Attach emoji/name/price from local cart for the summary
    const payItems = cart.map(item => ({
      name:  item.name,
      emoji: item.emoji || "📦",
      size:  item.size,
      qty:   item.qty,
      price: item.price,
    }));
    localStorage.setItem("pay_items", JSON.stringify(payItems));
    cart = [];
    updateCartUI();
    checkoutForm.reset();
    closeCheckout();
    // Redirect to payment page
    window.location.href = `/payment?order_id=${result.order_id}&total=${result.total.toFixed(2)}`;
  } else {
    showCheckoutMsg("Failed to place order. Please try again.", false);
  }
}

function showCheckoutMsg(msg, success) {
  checkoutMsg.textContent = msg;
  checkoutMsg.className = "checkout-msg " + (success ? "success" : "error");
  checkoutMsg.classList.remove("hidden");
}

// ===== Logout =====
async function handleLogout() {
  await apiFetch("/logout", { method: "POST" });
  currentUser = null;
  cart = [];
  showLoginPage();
}

// ===== Session Check =====
async function checkSession() {
  const data = await apiFetch("/me");
  if (data && data.user) {
    currentUser = data.user;
    updateUserUI();
    showDashboard();
  } else {
    showLoginPage();
  }
}

// ===== Event Listeners =====
// Login page
loginForm.addEventListener("submit", handleLoginSubmit);
loginSwitchBtn.addEventListener("click", () => {
  loginPageMode = loginPageMode === "login" ? "signup" : "login";
  updateLoginPageUI();
  loginMsg.classList.add("hidden");
  loginForm.reset();
});

// Admin Login button — pre-fill admin credentials and go to admin
adminLoginBtn.addEventListener("click", () => {
  loginPageMode = "login";
  updateLoginPageUI();
  document.getElementById("login-email").value = "sekaheritier12@gmail.com";
  document.getElementById("login-password").value = "muhire12";
  loginMsg.classList.add("hidden");
  // Auto-submit the form
  loginForm.requestSubmit();
});

// User button in dashboard → logout or admin
userBtn.addEventListener("click", () => {
  if (currentUser) {
    const msg = currentUser.is_admin
      ? `Logged in as ${currentUser.name}. Go to Admin Panel or Log out?`
      : `Logged in as ${currentUser.name}. Log out?`;
    if (confirm(msg)) {
      if (currentUser.is_admin && confirm("Click OK for Admin Panel, Cancel to Log out.")) {
        window.location.href = "/admin";
      } else {
        handleLogout();
      }
    }
  } else {
    showLoginPage();
  }
});

// Filter buttons
filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    loadProducts();
  });
});

// Search
let searchTimeout;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    searchQuery = searchInput.value.trim();
    loadProducts();
  }, 300);
});

// Cart open/close
cartBtn.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);

// Modal close
closeModalBtn.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", closeModal);

// Checkout
checkoutBtn.addEventListener("click", openCheckout);
closeCheckoutBtn.addEventListener("click", closeCheckout);
checkoutOverlay.addEventListener("click", closeCheckout);
checkoutForm.addEventListener("submit", submitOrder);

// Keyboard: Escape to close
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeCart();
    closeCheckout();
  }
});

// ===== Init =====
checkSession();
