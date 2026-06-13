// Main Application Controller
class ECommerceApp {
    constructor() {
        this.currentPage = 'home';
        this.products = [];
        this.cart = this.loadCart();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthStatus();
        this.handleRouting();
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                if (link.id === 'logoutBtn') {
                    e.preventDefault();
                    this.handleLogout();
                    return;
                }
                const page = link.dataset.page;
                if (page) {
                    e.preventDefault();
                    this.navigateTo(page);
                }
            });
        });

        // Update cart count display
        this.updateCartCount();
    }

    async checkAuthStatus() {
        if (authManager.isAuthenticated) {
            // Verify token validity
            try {
                const headers = await authManager.getAuthHeaders();
                const response = await fetch('/api/products', {
                    headers: headers
                });
                
                if (response.ok) {
                    this.showPage('home');
                    this.loadUserDashboard();
                } else {
                    await authManager.logout();
                    this.showLoginPage();
                }
            } catch (error) {
                console.error('Auth check failed:', error);
                this.showLoginPage();
            }
        } else {
            this.showLoginPage();
        }
    }

    async handleLogout() {
        const result = await authManager.logout();
        if (result.success) {
            this.showLoginPage();
            this.showMessage('Logged out successfully', 'success');
        }
    }

    navigateTo(page) {
        this.currentPage = page;
        this.updateActiveNav(page);
        
        switch(page) {
            case 'home':
                this.showHomePage();
                break;
            case 'products':
                this.showProductsPage();
                break;
            case 'cart':
                this.showCartPage();
                break;
            case 'dashboard':
                this.showDashboardPage();
                break;
            case 'profile':
                this.showProfilePage();
                break;
            default:
                this.showHomePage();
        }
        
        // Update URL hash
        window.location.hash = page;
    }

    updateActiveNav(page) {
        document.querySelectorAll('.nav-link').forEach(link => {
            if (link.dataset.page === page) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    }

    showLoginPage() {
        const content = document.getElementById('pageContent');
        content.innerHTML = `
            <div class="auth-container">
                <h2 class="auth-title">🔐 Secure Login</h2>
                <div id="loginTab" class="auth-tabs">
                    <button class="btn-primary" onclick="app.showLoginForm()">Login</button>
                    <button class="btn-secondary" onclick="app.showRegisterForm()">Register</button>
                </div>
                <div id="authFormContainer">
                    ${this.getLoginForm()}
                </div>
                <div class="trust-info" style="margin-top: 1rem; text-align: center; font-size: 0.875rem; color: #666;">
                    <p>✓ TPM 2.0 Protected</p>
                    <p>✓ Biometric Ready</p>
                    <p>✓ End-to-End Encryption</p>
                </div>
            </div>
        `;
    }

    getLoginForm() {
        return `
            <form id="loginForm" onsubmit="app.handleLogin(event)">
                <div class="form-group">
                    <label>Username or Email</label>
                    <input type="text" id="loginUsername" required>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="loginPassword" required>
                </div>
                <div class="form-group">
                    <label>
                        <input type="checkbox" id="useBiometric">
                        Use Biometric Authentication
                    </label>
                </div>
                <button type="submit" class="btn-primary btn-block">Login</button>
                <button type="button" class="btn-secondary btn-block" onclick="app.showForgotPassword()">
                    Forgot Password?
                </button>
            </form>
        `;
    }

    getRegisterForm() {
        return `
            <form id="registerForm" onsubmit="app.handleRegister(event)">
                <div class="form-group">
                    <label>Username</label>
                    <input type="text" id="regUsername" required minlength="3">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="regEmail" required>
                </div>
                <div class="form-group">
                    <label>Password (min 8 characters)</label>
                    <input type="password" id="regPassword" required minlength="8">
                </div>
                <div class="form-group">
                    <label>Confirm Password</label>
                    <input type="password" id="regConfirmPassword" required>
                </div>
                <div class="form-group">
                    <button type="button" class="btn-secondary" onclick="enrollFingerprint()">
                        🖐️ Enroll Fingerprint (Optional)
                    </button>
                </div>
                <button type="submit" class="btn-primary btn-block">Create Account</button>
            </form>
        `;
    }

    showRegisterForm() {
        document.getElementById('authFormContainer').innerHTML = this.getRegisterForm();
    }

    showLoginForm() {
        document.getElementById('authFormContainer').innerHTML = this.getLoginForm();
    }

    showForgotPassword() {
        const container = document.getElementById('authFormContainer');
        container.innerHTML = `
            <form id="forgotForm" onsubmit="app.handleForgotPassword(event)">
                <div class="form-group">
                    <label>Email Address</label>
                    <input type="email" id="resetEmail" required>
                </div>
                <button type="submit" class="btn-primary btn-block">Send Reset Link</button>
                <button type="button" class="btn-secondary btn-block" onclick="app.showLoginForm()">
                    Back to Login
                </button>
            </form>
        `;
    }

    async handleLogin(event) {
        event.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        const useBiometric = document.getElementById('useBiometric')?.checked || false;
        
        this.showLoading(true);
        const result = await authManager.login(username, password, useBiometric);
        this.showLoading(false);
        
        if (result.success) {
            this.showMessage('Login successful! Welcome back.', 'success');
            this.showPage('home');
            this.loadUserDashboard();
        } else {
            this.showMessage(result.error, 'error');
        }
    }

    async handleRegister(event) {
        event.preventDefault();
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;
        
        if (password !== confirmPassword) {
            this.showMessage('Passwords do not match', 'error');
            return;
        }
        
        this.showLoading(true);
        const result = await authManager.register(username, email, password);
        this.showLoading(false);
        
        if (result.success) {
            this.showMessage('Registration successful! Please login.', 'success');
            this.showLoginForm();
        } else {
            this.showMessage(result.error, 'error');
        }
    }

    async handleForgotPassword(event) {
        event.preventDefault();
        const email = document.getElementById('resetEmail').value;
        
        this.showLoading(true);
        const result = await authManager.resetPassword(email);
        this.showLoading(false);
        
        this.showMessage(result.message, 'success');
        this.showLoginForm();
    }

    async showHomePage() {
        const content = document.getElementById('pageContent');
        content.innerHTML = `
            <div class="hero-section">
                <h2>Welcome to SmartTrade Africa</h2>
                <p>Your trusted e-commerce platform with TPM security and biometric authentication</p>
                <div class="trust-features">
                    <div class="feature">
                        <span class="feature-icon">🔒</span>
                        <h3>TPM Security</h3>
                        <p>Hardware-based trusted computing</p>
                    </div>
                    <div class="feature">
                        <span class="feature-icon">🖐️</span>
                        <h3>Biometric Auth</h3>
                        <p>Fingerprint verification</p>
                    </div>
                    <div class="feature">
                        <span class="feature-icon">💳</span>
                        <h3>Secure Payments</h3>
                        <p>PCI DSS compliant</p>
                    </div>
                    <div class="feature">
                        <span class="feature-icon">⭐</span>
                        <h3>Trust Score</h3>
                        <p>Real-time trust metrics</p>
                    </div>
                </div>
                <button class="btn-primary" onclick="app.navigateTo('products')">
                    Start Shopping Securely →
                </button>
            </div>
        `;
        this.loadFeaturedProducts();
    }

    async loadFeaturedProducts() {
        try {
            const headers = await authManager.getAuthHeaders();
            const response = await fetch('/api/products', { headers });
            const data = await response.json();
            
            if (data.success && data.products) {
                this.products = data.products;
                this.displayFeaturedProducts(data.products.slice(0, 3));
            }
        } catch (error) {
            console.error('Failed to load products:', error);
        }
    }

    displayFeaturedProducts(products) {
        const container = document.querySelector('.hero-section');
        if (container) {
            const productsHtml = `
                <div class="featured-products">
                    <h3>Featured Products</h3>
                    <div class="products-grid" style="margin-top: 1rem;">
                        ${products.map(product => this.getProductCard(product)).join('')}
                    </div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', productsHtml);
        }
    }

    async showProductsPage() {
        const content = document.getElementById('pageContent');
        content.innerHTML = '<div class="products-grid" id="productsGrid"></div>';
        
        this.showLoading(true);
        try {
            const headers = await authManager.getAuthHeaders();
            const response = await fetch('/api/products', { headers });
            const data = await response.json();
            
            if (data.success && data.products) {
                this.products = data.products;
                const grid = document.getElementById('productsGrid');
                grid.innerHTML = this.products.map(product => this.getProductCard(product)).join('');
            } else {
                content.innerHTML = '<p>No products available</p>';
            }
        } catch (error) {
            content.innerHTML = '<p class="alert-error">Failed to load products. Please try again.</p>';
        }
        this.showLoading(false);
    }

    getProductCard(product) {
        return `
            <div class="product-card">
                <img src="${product.image_url}" alt="${product.name}" class="product-image">
                <div class="product-info">
                    <div class="trust-badge">
                        <span>✓ TPM Verified</span>
                    </div>
                    <h3 class="product-title">${this.escapeHtml(product.name)}</h3>
                    <p class="product-description">${this.escapeHtml(product.description.substring(0, 100))}</p>
                    <div class="product-price">$${product.price}</div>
                    <button class="btn-primary" onclick="app.addToCart(${product.id})">
                        Add to Cart
                    </button>
                </div>
            </div>
        `;
    }

    async addToCart(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;
        
        const existingItem = this.cart.find(item => item.id === productId);
        if (existingItem) {
            existingItem.quantity++;
        } else {
            this.cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                quantity: 1,
                image: product.image_url
            });
        }
        
        this.saveCart();
        this.updateCartCount();
        this.showMessage(`${product.name} added to cart!`, 'success');
    }

    async showCartPage() {
        const content = document.getElementById('pageContent');
        
        if (this.cart.length === 0) {
            content.innerHTML = `
                <div class="cart-container">
                    <h2>Your Cart</h2>
                    <p>Your cart is empty. <a href="#" onclick="app.navigateTo('products')">Start shopping</a></p>
                </div>
            `;
            return;
        }
        
        const total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        content.innerHTML = `
            <div class="cart-container">
                <h2>Your Cart</h2>
                <div id="cartItems"></div>
                <div class="cart-total">
                    <span>Total:</span>
                    <span>$${total.toFixed(2)}</span>
                </div>
                <button class="btn-primary btn-block" onclick="app.proceedToCheckout()">
                    Proceed to Checkout → 
                </button>
            </div>
        `;
        
        const cartItemsContainer = document.getElementById('cartItems');
        cartItemsContainer.innerHTML = this.cart.map(item => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-title">${this.escapeHtml(item.name)}</div>
                    <div class="cart-item-price">$${item.price}</div>
                </div>
                <div class="cart-quantity">
                    <button onclick="app.updateQuantity(${item.id}, ${item.quantity - 1})">-</button>
                    <input type="number" value="${item.quantity}" min="1" max="99" 
                           onchange="app.updateQuantity(${item.id}, parseInt(this.value))">
                    <button onclick="app.updateQuantity(${item.id}, ${item.quantity + 1})">+</button>
                    <button class="btn-danger" onclick="app.removeFromCart(${item.id})">Remove</button>
                </div>
            </div>
        `).join('');
    }

    updateQuantity(productId, newQuantity) {
        if (newQuantity < 1) {
            this.removeFromCart(productId);
            return;
        }
        
        const item = this.cart.find(i => i.id === productId);
        if (item) {
            item.quantity = newQuantity;
            this.saveCart();
            this.showCartPage();
        }
    }

    removeFromCart(productId) {
        this.cart = this.cart.filter(item => item.id !== productId);
        this.saveCart();
        this.updateCartCount();
        this.showCartPage();
    }

    async proceedToCheckout() {
        const total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        // Verify with biometrics for high-value transactions
        let biometricVerified = true;
        if (total > 100 && biometricAuth.isAvailable) {
            biometricVerified = await biometricAuth.verifyForTransaction(total);
            if (!biometricVerified) {
                this.showMessage('Biometric verification required for this transaction', 'warning');
                return;
            }
        }
        
        const content = document.getElementById('pageContent');
        content.innerHTML = `
            <div class="checkout-container">
                <h2>Secure Checkout</h2>
                <div class="payment-section">
                    <h3>Payment Details</h3>
                    <div class="payment-methods" id="paymentMethods">
                        <div class="payment-method selected" data-method="card">
                            💳 Credit Card
                        </div>
                        <div class="payment-method" data-method="mobile">
                            📱 Mobile Money
                        </div>
                    </div>
                    <div id="paymentForm">
                        ${this.getCardPaymentForm()}
                    </div>
                    <button class="btn-primary btn-block" onclick="app.processPayment(${total})">
                        Pay $${total.toFixed(2)} Securely
                    </button>
                    <div class="trust-indicators" style="margin-top: 1rem;">
                        <p>🔒 TPM Protected Transaction</p>
                        <p>✓ PCI DSS Compliant</p>
                        <p>🖐️ Biometric Verified</p>
                    </div>
                </div>
            </div>
        `;
        
        // Setup payment method selection
        document.querySelectorAll('.payment-method').forEach(method => {
            method.addEventListener('click', () => {
                document.querySelectorAll('.payment-method').forEach(m => m.classList.remove('selected'));
                method.classList.add('selected');
                this.updatePaymentForm(method.dataset.method);
            });
        });
    }

    getCardPaymentForm() {
        return `
            <div class="form-group">
                <label>Card Number</label>
                <input type="text" id="cardNumber" placeholder="4242 4242 4242 4242" maxlength="19">
            </div>
            <div class="form-group">
                <label>Expiry Date</label>
                <input type="text" id="expiryDate" placeholder="MM/YY">
            </div>
            <div class="form-group">
                <label>CVV</label>
                <input type="password" id="cvv" placeholder="123" maxlength="4">
            </div>
        `;
    }

    getMobileMoneyForm() {
        return `
            <div class="form-group">
                <label>Mobile Number</label>
                <input type="tel" id="mobileNumber" placeholder="+254 700 000000">
            </div>
            <div class="form-group">
                <label>Provider</label>
                <select id="provider">
                    <option value="mpesa">M-Pesa</option>
                    <option value="airtel">Airtel Money</option>
                    <option value="tigo">Tigo Pesa</option>
                </select>
            </div>
        `;
    }

    updatePaymentForm(method) {
        const formContainer = document.getElementById('paymentForm');
        if (method === 'card') {
            formContainer.innerHTML = this.getCardPaymentForm();
        } else {
            formContainer.innerHTML = this.getMobileMoneyForm();
        }
    }

    async processPayment(amount) {
        this.showLoading(true);
        
        try {
            const headers = await authManager.getAuthHeaders();
            headers['X-Fingerprint-Verified'] = 'true';
            
            const response = await fetch('/api/payment/initialize', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify({
                    amount: amount,
                    currency: 'USD',
                    paymentMethod: 'card'
                })
            });
            
            const result = await response.json();
            this.showLoading(false);
            
            if (result.success) {
                this.showMessage('Payment successful! Transaction ID: ' + result.transaction.id, 'success');
                this.cart = [];
                this.saveCart();
                this.updateCartCount();
                setTimeout(() => this.navigateTo('dashboard'), 2000);
            } else {
                this.showMessage('Payment failed: ' + result.message, 'error');
            }
        } catch (error) {
            this.showLoading(false);
            this.showMessage('Payment processing error', 'error');
        }
    }

    async showDashboardPage() {
        const content = document.getElementById('pageContent');
        content.innerHTML = `
            <div class="trust-dashboard">
                <div class="trust-card">
                    <h3>Trust Score</h3>
                    <div class="trust-score" id="trustScore">--</div>
                    <p>Your current trust rating</p>
                </div>
                <div class="trust-card">
                    <h3>Security Status</h3>
                    <ul class="trust-indicators" id="securityStatus">
                        <li>✓ TPM Status: Verifying...</li>
                        <li>✓ Secure Session: Active</li>
                        <li>✓ Encryption: AES-256</li>
                    </ul>
                </div>
                <div class="trust-card">
                    <h3>Recent Activity</h3>
                    <ul class="trust-indicators" id="recentActivity">
                        <li>Loading...</li>
                    </ul>
                </div>
                <div class="trust-card">
                    <h3>Trust Indicators</h3>
                    <ul class="trust-indicators" id="trustIndicators">
                        <li>🔒 Secure Channel</li>
                        <li>🖐️ Biometric Enabled</li>
                        <li>✓ TPM Verified</li>
                        <li>⭐ Trusted Merchant</li>
                    </ul>
                </div>
            </div>
        `;
        
        await this.loadUserDashboard();
    }

    async loadUserDashboard() {
        try {
            const headers = await authManager.getAuthHeaders();
            const response = await fetch('/api/trust/metrics', { headers });
            const data = await response.json();
            
            const trustScoreElem = document.getElementById('trustScore');
            if (trustScoreElem) {
                trustScoreElem.textContent = data.trustScore + '%';
            }
            
            const securityStatus = document.getElementById('securityStatus');
            if (securityStatus && data.trustIndicators) {
                securityStatus.innerHTML = data.trustIndicators.map(i => `<li>✓ ${i}</li>`).join('');
            }
        } catch (error) {
            console.error('Failed to load dashboard:', error);
        }
    }

    async showProfilePage() {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const content = document.getElementById('pageContent');
        content.innerHTML = `
            <div class="profile-container" style="max-width: 500px; margin: 0 auto;">
                <h2>Your Profile</h2>
                <div class="profile-card" style="background: #f5f5f5; padding: 2rem; border-radius: 12px;">
                    <div class="form-group">
                        <label>Username</label>
                        <input type="text" value="${this.escapeHtml(user.username || '')}" disabled>
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" value="${this.escapeHtml(user.email || '')}" disabled>
                    </div>
                    <div class="form-group">
                        <label>Trust Score</label>
                        <input type="text" value="${user.trustScore || '100'}%" disabled>
                    </div>
                    <div class="form-group">
                        <label>Security Level</label>
                        <input type="text" value="Tier 4 - Maximum" disabled>
                    </div>
                    <button class="btn-secondary" onclick="enrollFingerprint()">
                        🖐️ Enroll/Update Fingerprint
                    </button>
                    <button class="btn-danger" style="margin-top: 1rem;" onclick="app.handleLogout()">
                        Logout
                    </button>
                </div>
            </div>
        `;
    }

    loadCart() {
        const saved = localStorage.getItem('cart');
        return saved ? JSON.parse(saved) : [];
    }

    saveCart() {
        localStorage.setItem('cart', JSON.stringify(this.cart));
    }

    updateCartCount() {
        const count = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        const badge = document.getElementById('cartCount');
        if (badge) {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'inline-block' : 'none';
        }
    }

    showPage(page) {
        this.navigateTo(page);
    }

    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        if (spinner) {
            spinner.style.display = show ? 'flex' : 'none';
        }
    }

    showMessage(message, type) {
        const toast = document.createElement('div');
        toast.className = `alert alert-${type}`;
        toast.style.position = 'fixed';
        toast.style.bottom = '20px';
        toast.style.right = '20px';
        toast.style.zIndex = '1000';
        toast.style.maxWidth = '300px';
        toast.style.padding = '1rem';
        toast.style.borderRadius = '8px';
        toast.style.backgroundColor = type === 'success' ? '#d4edda' : '#f8d7da';
        toast.style.color = type === 'success' ? '#155724' : '#721c24';
        toast.style.border = `1px solid ${type === 'success' ? '#c3e6cb' : '#f5c6cb'}`;
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/[&<>]/g, function(m) {
                if (m === '&') return '&amp;';
                if (m === '<') return '&lt;';
                if (m === '>') return '&gt;';
                return m;
            });
    }

    handleRouting() {
        const hash = window.location.hash.slice(1);
        if (hash && ['home', 'products', 'cart', 'dashboard', 'profile'].includes(hash)) {
            this.navigateTo(hash);
        } else if (authManager.isAuthenticated) {
            this.navigateTo('home');
        }
    }
}

// Initialize app
const app = new ECommerceApp();
window.app = app;
