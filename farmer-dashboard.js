// Farmer Dashboard Logic

// Ensure a demo farmer exists and is logged in for local testing
document.addEventListener('DOMContentLoaded', function() {
    try {
        if (typeof auth !== 'undefined' && typeof auth.ensureDemoFarmer === 'function') {
            auth.ensureDemoFarmer();
        }
    } catch (e) {
        console.warn('Could not ensure demo farmer:', e);
    }
});

if (!auth.isLoggedIn() || auth.getCurrentUser().role !== 'farmer') {
    window.location.href = 'login.html';
}

const currentUser = auth.getCurrentUser();
let farmerProducts = [];
let farmerSales = [];

// Load profile information
function loadProfile() {
    const user = currentUser;
    document.getElementById('profileName').textContent = user.name || 'Not set';
    document.getElementById('profileEmail').textContent = user.email || 'Not set';
    document.getElementById('profileFarmName').textContent = user.farmName || 'Not set';
    document.getElementById('profileLocation').textContent = user.address || 'Not set';
    document.getElementById('profilePhone').textContent = user.phone || 'Not set';
    document.getElementById('profileRole').textContent = '🌾 Farmer';
    document.getElementById('profileDate').textContent = user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Not set';
    
    // Wallet info
    document.getElementById('walletBalanceProfile').textContent = '₹' + (user.wallet.balance || 0).toLocaleString();
    document.getElementById('totalEarned').textContent = '₹' + (user.wallet.transactions.filter(t => t.type === 'credit').reduce((sum, t) => sum + t.amount, 0)).toLocaleString();
    
    // Wallet transactions
    const transactions = user.wallet.transactions.slice(-10).reverse(); // Last 10 transactions
    const walletTransactions = document.getElementById('walletTransactions');
    if (transactions.length === 0) {
        walletTransactions.innerHTML = '<p>No transactions yet</p>';
    } else {
        walletTransactions.innerHTML = transactions.map(txn => `
            <div class="transaction-item ${txn.type}">
                <div class="transaction-info">
                    <span class="transaction-desc">${txn.description}</span>
                    <span class="transaction-date">${new Date(txn.date).toLocaleDateString()}</span>
                </div>
                <span class="transaction-amount ${txn.type}">${txn.type === 'credit' ? '+' : '-'}₹${txn.amount.toLocaleString()}</span>
            </div>
        `).join('');
    }
}

// Initialize dashboard
function initFarmerDashboard() {
    loadDashboardStats();
    loadMyProducts();
    loadSalesOrders();
    loadBlockchainTransactions();
    loadProfile();
    setupEventListeners();
    
    // Clean up localStorage on init to free space
    try {
        cleanupLocalStorage();
    } catch (err) {
        console.warn('Could not check localStorage size:', err);
    }

    // ✅ AUTO-REFRESH: Refresh product availability every 5 seconds
    // This ensures real-time updates when orders are placed by other users
    setInterval(() => {
        loadMyProducts();
        loadDashboardStats();
        loadSalesOrders();
    }, 5000);
}

function loadDashboardStats() {
    farmerProducts = products.getFarmerProducts();
    farmerSales = orders.getFarmerSales();

    const activeProducts = farmerProducts.filter(p => p.quantity > 0).length;
    const totalOrders = farmerSales.length;
    const walletBalance = currentUser.wallet.balance;
    
    let totalRevenue = 0;
    currentUser.wallet.transactions.forEach(txn => {
        if (txn.type === 'credit') {
            totalRevenue += txn.amount;
        }
    });

    document.getElementById('activeProducts').textContent = activeProducts;
    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('walletBalance').textContent = '₹' + walletBalance.toLocaleString();
    document.getElementById('totalRevenue').textContent = '₹' + totalRevenue.toLocaleString();

    // Load recent orders
    const recentOrders = farmerSales.slice(-5).reverse();
    const recentOrdersList = document.getElementById('recentOrdersList');
    
    if (recentOrders.length === 0) {
        recentOrdersList.innerHTML = '<p class="empty-state">No orders yet</p>';
    } else {
        recentOrdersList.innerHTML = recentOrders.map(order => `
            <div class="order-item">
                <div class="order-header">
                    <h4>${order.productName}</h4>
                    <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
                <div class="order-details">
                    <p><strong>Buyer:</strong> ${order.buyerName} (${order.buyerRole})</p>
                    <p><strong>Phone:</strong> ${order.buyerPhone || 'Not provided'}</p>
                    <p><strong>Quantity:</strong> ${order.quantity} kg @ ₹${order.unitPrice}/kg</p>
                    <p><strong>Total:</strong> ₹${order.totalPrice.toLocaleString()}</p>
                    <p><strong>Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
                </div>
                ${order.status === 'Pending' ? `
                    <div class="order-actions">
                        <button class="btn btn-small btn-success" onclick="confirmOrder('${order.id}')">✅ Accept Order</button>
                        <button class="btn btn-small" style="background: #f44336; color: white;" onclick="rejectOrder('${order.id}')">❌ Reject Order</button>
                    </div>
                ` : ''}
            </div>
        `).join('');
    }
}

function confirmOrder(orderId) {
    const result = orders.confirmOrder(orderId);
    if (result.success) {
        showNotification('Order confirmed! Payment transferred to your wallet', 'success');
        loadDashboardStats();
        loadSalesOrders();
    } else {
        showNotification('Failed to confirm order', 'error');
    }
}

function rejectOrder(orderId) {
    const reason = prompt('Enter reason for rejection (optional):');
    if (reason === null) return; // User cancelled

    const result = orders.rejectOrder(orderId, reason);
    if (result.success) {
        showNotification('✅ Order rejected! Product quantity restored and buyer refunded', 'success');
        loadDashboardStats();
        loadSalesOrders();
    } else {
        showNotification('❌ ' + (result.message || 'Failed to reject order'), 'error');
    }
}

function loadMyProducts() {
    farmerProducts = products.getFarmerProducts();
    const myProductsList = document.getElementById('myProductsList');

    if (farmerProducts.length === 0) {
        myProductsList.innerHTML = '<p class="empty-state">No products added yet. Create your first product!</p>';
        return;
    }

    myProductsList.innerHTML = farmerProducts.map(product => `
        <div class="product-card">
            <div class="product-header">
                <h4>${product.name}</h4>
                <span class="status-badge status-${product.status.toLowerCase()}">${product.status}</span>
            </div>
            <div class="product-details">
                <p class="category-badge">${product.category}</p>
                <p><strong>Available:</strong> ${product.quantity} kg</p>
                <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                <p><strong>Total Value:</strong> ₹${(product.quantity * product.pricePerUnit).toLocaleString()}</p>
                ${product.harvestingDate ? `<p><strong>Harvested:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
            </div>
            <div class="product-actions">
                <button class="btn btn-small" onclick="viewProductDetails('${product.id}')">View Details</button>
                <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">View Blockchain</button>
            </div>
        </div>
    `).join('');
}

function viewProductDetails(productId) {
    const product = products.getProductDetails(productId);
    // Build a detailed view with proper styling
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; border: 2px solid var(--primary-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h3 style="color: var(--primary-color); margin: 0;">${product.name}</h3>
            <button class="btn btn-small" onclick="document.getElementById('productDetailsView').style.display='none'" style="background: #f0f0f0; color: #333;">✕ Close</button>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Details</h4>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <div style="flex: 1;">
                    <p><strong>Category:</strong> ${product.category}</p>
                    <p><strong>Quantity:</strong> ${product.quantity} kg</p>
                    <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                    <p><strong>Status:</strong> <span class="status-badge status-${product.status.toLowerCase()}">${product.status}</span></p>
                    <p><strong>Created:</strong> ${new Date(product.createdAt).toLocaleDateString()}</p>
                    ${product.harvestingDate ? `<p><strong>Harvesting Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                    ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="productImagePreview-${product.id}"></div>
                    <div id="productQrPreview-${product.id}" style="margin-top: 0.5rem;"></div>
                </div>
            </div>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Description</h4>
            <p style="color: #555;">${product.description}</p>
        </div>
        
        <div id="productCertificates-${product.id}" style="background: white; padding: 1.5rem; border-radius: 8px;"></div>
    </div>`;

    // Render content in productDetailsView container
    const detailsContainer = document.getElementById('productDetailsView');
    if (!detailsContainer) {
        showNotification('Details container not found', 'error');
        console.error('productDetailsView container not found');
        return;
    }
    detailsContainer.innerHTML = html;
    detailsContainer.style.display = 'block';
    
    // Scroll to details section
    setTimeout(() => {
        detailsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    // Display product image and QR if present (with delay for DOM update)
    setTimeout(() => {
        if (product.image) {
            try {
                displayImage(product.image, `productImagePreview-${product.id}`);
            } catch (err) {
                console.error('Error displaying image:', err);
            }
        }
        // Generate QR for this product into the preview container
        try {
            generateProductQRCode(product.id, `productQrPreview-${product.id}`);
        } catch (err) {
            console.error('Error generating QR code:', err);
        }

        // Display certificates
        const certContainerId = `productCertificates-${product.id}`;
        const certContainer = document.getElementById(certContainerId);
        if (product.certificates && product.certificates.length > 0 && certContainer) {
            certContainer.innerHTML = '<h4>Certificates</h4>' + product.certificates.map((c, idx) => `<div style="margin-bottom:0.8rem;"><p style="margin:0; font-size:0.95rem;"><strong>${c.inspectorName || 'Inspector'}</strong> — ${c.certificateNumber || ''}</p><div id="certPreview-${product.id}-${idx}"></div></div>`).join('');
            product.certificates.forEach((c, idx) => {
                try {
                    displayCertificate(c.data, `certPreview-${product.id}-${idx}`);
                } catch (err) {
                    console.error('Error displaying certificate:', err);
                }
            });
        }
    }, 100);

    // Add close button functionality
    const closeBtn = detailsContainer.querySelector('button');
    if (closeBtn) {
        closeBtn.onclick = () => {
            detailsContainer.style.display = 'none';
        };
    }
}

function viewProductBlockchain(productId) {
    const blockchain = products.getProductBlockchain(productId);
    switchTab(null, 'blockchain');
    displayBlockchainForProduct(productId);
}

function loadSalesOrders() {
    farmerSales = orders.getFarmerSales();
    const salesList = document.getElementById('salesList');

    if (farmerSales.length === 0) {
        salesList.innerHTML = '<p class="empty-state">No sales orders yet</p>';
        return;
    }

    salesList.innerHTML = farmerSales.map(order => `
        <div class="order-card">
            <div class="order-header">
                <h3>${order.productName}</h3>
                <span class="blockchain-badge">⛓️ ${order.blockchainConfirmed ? 'Confirmed' : 'Pending'}</span>
            </div>
            <div class="order-details">
                <div class="detail-row">
                    <span>Buyer:</span>
                    <strong>${order.buyerName} (${order.buyerRole})</strong>
                </div>
                <div class="detail-row">
                    <span>Phone:</span>
                    <strong>${order.buyerPhone || 'Not provided'}</strong>
                </div>
                <div class="detail-row">
                    <span>Quantity:</span>
                    <strong>${order.quantity} kg @ ₹${order.unitPrice}/kg</strong>
                </div>
                <div class="detail-row">
                    <span>Total Amount:</span>
                    <strong>₹${order.totalPrice.toLocaleString()}</strong>
                </div>
                <div class="detail-row">
                    <span>Status:</span>
                    <strong><span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span></strong>
                </div>
                <div class="detail-row">
                    <span>Smart Contract ID:</span>
                    <code>${order.smartContractId}</code>
                </div>
                ${order.transactionHash ? `
                    <div class="detail-row">
                        <span>Transaction Hash:</span>
                        <code>${order.transactionHash}</code>
                    </div>
                ` : ''}
                <div class="detail-row">
                    <span>Order Date:</span>
                    <span>${new Date(order.orderDate).toLocaleDateString()}</span>
                </div>
            </div>
            ${order.status === 'Pending' && !order.blockchainConfirmed ? `
                <div class="order-actions">
                    <button class="btn btn-success" onclick="confirmOrder('${order.id}')">Accept & Execute Smart Contract</button>
                </div>
            ` : ''}
            ${order.status === 'Confirmed' && !order.shippedDate ? `
                <div class="order-actions">
                    <button class="btn btn-primary" onclick="shipOrder('${order.id}')">Mark as Shipped</button>
                </div>
            ` : ''}
        </div>
    `).join('');
}

function shipOrder(orderId) {
    const trackingNumber = prompt('Enter tracking number:');
    if (trackingNumber) {
        const result = orders.shipOrder(orderId, trackingNumber);
        if (result.success) {
            showNotification('Order marked as shipped', 'success');
            loadSalesOrders();
        } else {
            showNotification('Failed to ship order', 'error');
        }
    }
}

function loadBlockchainTransactions() {
    const allTransactions = products.getAllBlockchainTransactions();
    const farmerTransactions = allTransactions.filter(txn => 
        farmerProducts.some(p => p.id === txn.productId)
    );
    
    displayBlockchainTransactions(farmerTransactions);
}

function displayBlockchainForProduct(productId) {
    const blockchain = products.getProductBlockchain(productId);
    displayBlockchainTransactions(blockchain);
}

function displayBlockchainTransactions(transactionList) {
    const blockchainList = document.getElementById('blockchainList');

    if (transactionList.length === 0) {
        blockchainList.innerHTML = '<p class="empty-state">No blockchain transactions</p>';
        return;
    }

    blockchainList.innerHTML = transactionList.reverse().map(txn => `
        <div class="blockchain-item">
            <div class="blockchain-header">
                <span class="txn-type">${getTxnTypeLabel(txn.type)}</span>
                <span class="txn-status ${txn.confirmed ? 'confirmed' : 'pending'}">
                    ${txn.confirmed ? '✓ Confirmed' : 'Pending'}
                </span>
            </div>
            <div class="blockchain-details">
                <p><strong>Transaction ID:</strong> <code>${txn.id}</code></p>
                <p><strong>Product ID:</strong> <code>${txn.productId}</code></p>
                ${txn.userId ? `<p><strong>User ID:</strong> <code>${txn.userId}</code></p>` : ''}
                <p><strong>Hash:</strong> <code>${txn.hash}</code></p>
                <p><strong>Timestamp:</strong> ${new Date(txn.timestamp).toLocaleString()}</p>
                <p><strong>Data:</strong> <pre>${JSON.stringify(txn.data, null, 2)}</pre></p>
            </div>
        </div>
    `).join('');
}

function getTxnTypeLabel(type) {
    const labels = {
        'PRODUCT_CREATED': '🌾 Product Created',
        'PRODUCT_STATUS_UPDATED': '📝 Status Updated',
        'ORDER_CREATED': '📦 Order Created',
        'ORDER_CONFIRMED': '✓ Order Confirmed',
        'ORDER_SHIPPED': '🚚 Order Shipped',
        'ORDER_DELIVERED': '📥 Delivery Confirmed',
        'INSPECTION_RECORD': '✔️ Inspection Added'
    };
    return labels[type] || type;
}

function loadProfile() {
    const user = auth.getCurrentUser();
    
    document.getElementById('profileName').textContent = user.name;
    document.getElementById('profileEmail').textContent = user.email;
    document.getElementById('profileFarmName').textContent = user.farmName || '-';
    document.getElementById('profileLocation').textContent = user.address;
    document.getElementById('profilePhone').textContent = user.phone || '-';
    document.getElementById('profileDate').textContent = new Date(user.createdAt).toLocaleDateString();
    document.getElementById('walletBalanceProfile').textContent = '₹' + user.wallet.balance.toLocaleString();

    // Initialize edit form fields
    document.getElementById('editProfileName').value = user.name;
    document.getElementById('editProfileEmail').value = user.email;
    document.getElementById('editProfileFarmName').value = user.farmName || '';
    document.getElementById('editProfileLocation').value = user.address;
    document.getElementById('editProfilePhone').value = user.phone || '';

    let totalEarned = 0;
    user.wallet.transactions.forEach(txn => {
        if (txn.type === 'credit') {
            totalEarned += txn.amount;
        }
    });
    document.getElementById('totalEarned').textContent = '₹' + totalEarned.toLocaleString();

    // Load wallet transactions
    const transactionsList = document.getElementById('walletTransactions');
    if (user.wallet.transactions.length === 0) {
        transactionsList.innerHTML = '<p style="text-align: center; padding: 2rem;">No transactions yet</p>';
    } else {
        transactionsList.innerHTML = `
            <h4>Recent Transactions</h4>
            <div class="transactions-table">
                ${user.wallet.transactions.slice(-10).reverse().map(txn => `
                    <div class="transaction-row">
                        <span class="txn-type ${txn.type}">${txn.type === 'credit' ? '🔼 Credit' : '🔽 Debit'}</span>
                        <span class="txn-desc">${txn.description}</span>
                        <span class="txn-amount ${txn.type}">${txn.type === 'credit' ? '+' : '-'}₹${txn.amount.toLocaleString()}</span>
                        <span class="txn-date">${new Date(txn.date).toLocaleDateString()}</span>
                    </div>
                `).join('')}
            </div>
        `;
    }
}

function toggleEditMode() {
    const viewMode = document.getElementById('profileViewMode');
    const editMode = document.getElementById('profileEditMode');
    const editBtn = document.getElementById('editProfileBtn');

    if (editMode.style.display === 'none') {
        // Switch to edit mode
        viewMode.style.display = 'none';
        editMode.style.display = 'block';
        editBtn.textContent = '👁️ View Profile';
    } else {
        // Switch to view mode
        viewMode.style.display = 'block';
        editMode.style.display = 'none';
        editBtn.textContent = '✏️ Edit Profile';
    }
}

function saveProfileChanges() {
    const name = document.getElementById('editProfileName').value.trim();
    const email = document.getElementById('editProfileEmail').value.trim();
    const farmName = document.getElementById('editProfileFarmName').value.trim();
    const location = document.getElementById('editProfileLocation').value.trim();
    const phone = document.getElementById('editProfilePhone').value.trim();

    // Validation
    if (!name || !email || !location) {
        showNotification('❌ Name, Email, and Location are required', 'error');
        return;
    }

    if (!email.includes('@')) {
        showNotification('❌ Please enter a valid email address', 'error');
        return;
    }

    // Update user profile in auth system
    const user = auth.getCurrentUser();
    user.name = name;
    user.email = email;
    user.farmName = farmName;
    user.address = location;
    user.phone = phone;

    // Save to localStorage
    auth.users[user.email] = user;
    auth.currentUser = user;
    localStorage.setItem('users', JSON.stringify(auth.users));
    localStorage.setItem('currentUser', JSON.stringify(auth.currentUser));

    // Show success notification and refresh profile display
    showNotification('✅ Profile updated successfully!', 'success');
    loadProfile();
    toggleEditMode();
}

function setupEventListeners() {
    const addProductForm = document.getElementById('addProductForm');
    const editProfileForm = document.getElementById('editProfileForm');
    
    addProductForm.addEventListener('submit', function(e) {
        e.preventDefault();

        const name = document.getElementById('productName').value.trim();
        const quantity = parseInt(document.getElementById('productQuantity').value);
        const price = parseInt(document.getElementById('productPrice').value);
        const category = document.getElementById('productCategory').value;
        const description = document.getElementById('productDescription').value.trim();
        const harvestingDate = document.getElementById('harvestingDate').value || null;

        // Handle file inputs
        const imageFile = document.getElementById('productImage').files[0];
        const certFile = document.getElementById('productCertificate').files[0];

        // Show processing notification
        if (imageFile) {
            showNotification('📸 Processing & compressing images...', 'info');
        }

        (async () => {
            let imageBase64 = '';
            if (imageFile) {
                try {
                    imageBase64 = await fileToBase64(imageFile);
                    displayImage(imageBase64, 'imagePreview');
                } catch (err) {
                    console.error('Image conversion failed', err);
                    showNotification('Error processing image', 'error');
                }
            }

            let certBase64 = null;
            if (certFile) {
                try {
                    certBase64 = await fileToBase64(certFile);
                    displayCertificate(certBase64, 'certificatePreview');
                } catch (err) {
                    console.error('Certificate conversion failed', err);
                }
            }

            try {
                const result = products.addProduct(name, quantity, price, category, description, imageBase64, null, null, harvestingDate);

                if (result.success) {
                    const newId = result.productId;
                    // If certificate uploaded, attach it
                    if (certBase64) {
                        products.addProductCertificate(newId, certBase64, (currentUser.name || 'Inspector'), `CERT_${Date.now()}`);
                    }

                    // Generate QR and show preview
                    generateProductQRCode(newId, 'lastQrPreview');

                    showNotification('✅ Product added to blockchain successfully!', 'success');
                    addProductForm.reset();
                    document.getElementById('imagePreview').innerHTML = '';
                    document.getElementById('certificatePreview').innerHTML = '';
                    loadMyProducts();
                    loadDashboardStats();
                } else {
                    showNotification('❌ Failed to add product: ' + (result.message || 'Unknown error'), 'error');
                }
            } catch (err) {
                if (err.name === 'QuotaExceededError') {
                    showNotification('⚠️ Storage full! Please delete some old products or clear cache.', 'error');
                    console.error('localStorage quota exceeded. Try clearing old data.', err);
                } else {
                    showNotification('❌ Error: ' + err.message, 'error');
                    console.error('Error adding product:', err);
                }
            }
        })();
    });

    // Edit Profile Form Submit Handler
    editProfileForm.addEventListener('submit', function(e) {
        e.preventDefault();
        saveProfileChanges();
    });
}

// Save profile changes
function saveProfileChanges() {
    const name = document.getElementById('editProfileName').value.trim();
    const email = document.getElementById('editProfileEmail').value.trim();
    const farmName = document.getElementById('editProfileFarmName').value.trim();
    const phone = document.getElementById('editProfilePhone').value.trim();
    const location = document.getElementById('editProfileLocation').value.trim();

    if (!name || !email || !location) {
        showNotification('Please fill in all required fields', 'error');
        return;
    }

    const updates = {
        name,
        farmName,
        phone,
        address: location
    };

    const result = auth.updateProfile(updates);
    if (result.success) {
        showNotification('Profile updated successfully!', 'success');
        loadProfile();
        toggleEditMode();
    } else {
        showNotification('Failed to update profile', 'error');
    }
}

// Toggle edit mode
function toggleEditMode() {
    const viewMode = document.getElementById('profileViewMode');
    const editMode = document.getElementById('profileEditMode');
    const editBtn = document.getElementById('editProfileBtn');

    if (viewMode.style.display === 'none') {
        // Switch to view mode
        viewMode.style.display = 'block';
        editMode.style.display = 'none';
        editBtn.textContent = '✏️ Edit Profile';
        loadProfile(); // Refresh view data
    } else {
        // Switch to edit mode
        viewMode.style.display = 'none';
        editMode.style.display = 'block';
        editBtn.textContent = '👁️ View Profile';
        
        // Populate edit form with current data
        const user = currentUser;
        document.getElementById('editProfileName').value = user.name || '';
        document.getElementById('editProfileEmail').value = user.email || '';
        document.getElementById('editProfileFarmName').value = user.farmName || '';
        document.getElementById('editProfilePhone').value = user.phone || '';
        document.getElementById('editProfileLocation').value = user.address || '';
    }
}

    // Capture location button
    // Location capture removed

// Initialize on load
document.addEventListener('DOMContentLoaded', initFarmerDashboard);
