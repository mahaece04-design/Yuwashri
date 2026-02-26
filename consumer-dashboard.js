// Consumer Dashboard Logic

if (!auth.isLoggedIn() || auth.getCurrentUser().role !== 'consumer') {
    window.location.href = 'login.html';
}

const currentUser = auth.getCurrentUser();
let consumerOrders = [];

// Initialize dashboard
function initConsumerDashboard() {
    loadDashboardStats();
    loadShop();
    loadMyPurchases();
    loadProfile();
    setupEventListeners();
    
    // Clean up localStorage on init to free space
    try {
        cleanupLocalStorage();
    } catch (err) {
        console.warn('Could not check localStorage size:', err);
    }

    // ✅ AUTO-REFRESH: Refresh product availability every 5 seconds
    // This ensures consumer sees real-time available products
    setInterval(() => {
        loadShop();
        loadDashboardStats();
    }, 5000);
}

function loadDashboardStats() {
    consumerOrders = orders.getBuyerOrders();
    
    const inTransit = consumerOrders.filter(o => o.status === 'Shipped').length;
    const totalOrders = consumerOrders.length;
    const walletBalance = currentUser.wallet.balance;
    
    let totalSpent = 0;
    currentUser.wallet.transactions.forEach(txn => {
        if (txn.type === 'debit') {
            totalSpent += txn.amount;
        }
    });

    document.getElementById('totalPurchases').textContent = totalOrders;
    document.getElementById('inTransit').textContent = inTransit;
    document.getElementById('walletBalance').textContent = '₹' + walletBalance.toLocaleString();
    document.getElementById('totalSpent').textContent = '₹' + totalSpent.toLocaleString();

    // Load recent orders
    const recentOrders = consumerOrders.slice(-5).reverse();
    const recentOrdersList = document.getElementById('recentOrdersList');
    
    if (recentOrders.length === 0) {
        recentOrdersList.innerHTML = '<p class="empty-state">No purchases yet. Browse shop to find products!</p>';
    } else {
        recentOrdersList.innerHTML = recentOrders.map(order => `
            <div class="order-item">
                <div class="order-header">
                    <h4>${order.productName}</h4>
                    <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
                <div class="order-details">
                    <p><strong>Farmer/Distributor:</strong> ${order.farmerName}</p>
                    <p><strong>Quantity:</strong> ${order.quantity} kg @ ₹${order.unitPrice}/kg</p>
                    <p><strong>Total:</strong> ₹${order.totalPrice.toLocaleString()}</p>
                    ${order.deliveryAddress ? `<p><strong>📍 Delivery:</strong> ${order.deliveryAddress}</p>` : ''}
                    <p><strong>Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
                </div>
            </div>
        `).join('');
    }
}

function loadShop() {
    const allProducts = products.getAllProducts();
    // CONSUMER MARKETPLACE: Only see RETAILER/WHOLESALER products
    // Filter products that are:
    // 1. Listed by retailers (category = 'Retail' or sellerRole = 'retailer')
    // 2. Products resold by retailers from manufacturers
    const availableProducts = allProducts.filter(p => 
        p.status === 'Available' && 
        p.quantity > 0 && 
        (p.sellerRole === 'retailer' || p.category === 'Retail' || p.productType === 'retailer')
    );
    
    const shopProducts = document.getElementById('shopProducts');
    
    if (availableProducts.length === 0) {
        shopProducts.innerHTML = '<p class="empty-state">No retail products available. Check back soon!</p>';
        return;
    }

    displayProducts(availableProducts);
}

function displayProducts(productsToDisplay) {
    const shopProducts = document.getElementById('shopProducts');
    
    if (productsToDisplay.length === 0) {
        shopProducts.innerHTML = '<p class="empty-state">No products match your criteria</p>';
        return;
    }

    shopProducts.innerHTML = productsToDisplay.map(product => `
        <div class="product-card">
            <div class="product-header">
                <h4>${product.name}</h4>
                <span class="status-badge status-available">In Stock</span>
            </div>
            <div class="product-details">
                <p style="background: #f5f5f5; padding: 0.6rem; border-radius: 6px; margin-bottom: 0.8rem; color: #666; font-size: 0.85rem;">
                    <strong>Product ID:</strong><br>
                    <code style="color: #37B7C3; font-weight: bold; word-break: break-all;">${product.id}</code>
                </p>
                <p class="category-badge">${product.category}</p>
                <p><strong>Seller:</strong> ${product.sellerName || product.farmerName || product.distributorName || product.manufacturerName || 'Unknown'}</p>
                <p><strong>Location:</strong> ${product.location}</p>
                <p><strong>Available:</strong> ${product.quantity} kg</p>
                <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
            </div>
            <div class="product-actions">
                <button class="btn btn-small" onclick="viewShopProductDetails('${product.id}')">📋 View Details</button>
                <button class="btn btn-primary btn-small" onclick="openBuyDialog('${product.id}', '${product.name}', ${product.quantity}, ${product.pricePerUnit})">Buy Now</button>
                <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">Verify Origin</button>
            </div>
        </div>
    `).join('');
}

function openBuyDialog(productId, productName, availableQty, unitPrice) {
    // Step 1: Get quantity
    const quantity = prompt(`How many kg of "${productName}" would you like to buy?\n\nAvailable: ${availableQty} kg\nPrice: ₹${unitPrice}/kg`, '5');
    
    if (!quantity || isNaN(quantity) || quantity <= 0) {
        return;
    }

    if (parseFloat(quantity) > availableQty) {
        showNotification('Quantity exceeds available stock', 'error');
        return;
    }

    const totalPrice = parseFloat(quantity) * unitPrice;
    if (currentUser.wallet.balance < totalPrice) {
        showNotification('Insufficient wallet balance', 'error');
        return;
    }

    // Step 2: Get delivery address
    const deliveryAddress = prompt(`Enter your delivery address:\n\n(Subtotal: ₹${totalPrice.toLocaleString()})`, 'Your address here');
    
    if (!deliveryAddress) {
        showNotification('Delivery address is required', 'error');
        return;
    }

    // Step 3: Get phone number
    const phoneNumber = prompt(`Enter your contact phone number for order updates:\n\n(Delivery Address: ${deliveryAddress})`, currentUser.phone || '');
    
    if (!phoneNumber || !/^\+?[\d\s-()]{10,}$/.test(phoneNumber.trim())) {
        showNotification('Please enter a valid phone number', 'error');
        return;
    }

    try {
        const result = orders.createOrder(productId, parseFloat(quantity), 'consumer', deliveryAddress.trim(), phoneNumber.trim());
        if (result.success) {
            showNotification(`✅ Order placed! Total: ₹${totalPrice.toLocaleString()}`, 'success');
            loadDashboardStats();
            loadShop();
            loadMyPurchases();
        } else {
            showNotification('❌ ' + (result.message || 'Failed to place order'), 'error');
        }
    } catch (err) {
        if (err.name === 'QuotaExceededError') {
            showNotification('⚠️ Storage full! Please try again or clear cache.', 'error');
        } else {
            showNotification('❌ Error: ' + err.message, 'error');
        }
    }
}

function viewProductBlockchain(productId) {
    const blockchain = products.getProductBlockchain(productId);
    
    let html = '<div style="padding:1rem;">';
    html += '<h4 style="margin-bottom: 1rem;">Product Blockchain History</h4>';

    if (blockchain.length === 0) {
        html += '<p class="empty-state">No blockchain records found</p>';
    } else {
        html += '<div style="max-height:400px; overflow-y:auto;">';
        html += blockchain.reverse().map(txn => `
            <div style="margin-bottom: 1rem; padding:0.8rem; background:#f9f9f9; border-radius:6px; border-left:4px solid ${txn.confirmed ? '#2d5016' : '#ffa500'};">
                <p><strong>${getTxnTypeLabel(txn.type)}</strong></p>
                <p style="font-size:0.9rem;color:#666;">ID: <code>${txn.id}</code></p>
                <p style="font-size:0.85rem;color:#999;">${new Date(txn.timestamp).toLocaleString()}</p>
            </div>
        `).join('');
        html += '</div>';
    }

    html += '</div>';
    showVerificationModal(html, `Blockchain - ${productId}`);
}

function loadMyPurchases() {
    consumerOrders = orders.getBuyerOrders();
    const myPurchasesList = document.getElementById('myPurchasesList');

    if (consumerOrders.length === 0) {
        myPurchasesList.innerHTML = '<p class="empty-state">No purchases yet</p>';
        return;
    }

    myPurchasesList.innerHTML = consumerOrders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <h3>${order.productName}</h3>
                <span class="blockchain-badge">⛓️ ${order.blockchainConfirmed ? 'Confirmed' : 'Pending'}</span>
            </div>
            <div class="order-details">
                <div class="detail-row" style="background: #f5f5f5; padding: 0.75rem; border-radius: 6px; margin-bottom: 1rem;">
                    <div style="margin-bottom: 0.5rem;">
                        <span style="color: #666; font-size: 0.85rem;">Order ID:</span>
                        <code style="display: block; font-weight: bold; color: #37B7C3; word-break: break-all;">${order.id}</code>
                    </div>
                    <div>
                        <span style="color: #666; font-size: 0.85rem;">Product ID:</span>
                        <code style="display: block; font-weight: bold; color: #37B7C3; word-break: break-all;">${order.productId}</code>
                    </div>
                </div>
                <div class="detail-row">
                    <span>Seller:</span>
                    <strong>${order.farmerName}</strong>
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
                    <span>Order Status:</span>
                    <strong><span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span></strong>
                </div>
                ${order.deliveryAddress ? `
                    <div class="detail-row">
                        <span>📍 Delivery Address:</span>
                        <strong>${order.deliveryAddress}</strong>
                    </div>
                ` : ''}
                ${order.trackingNumber ? `
                    <div class="detail-row">
                        <span>Tracking Number:</span>
                        <code>${order.trackingNumber}</code>
                    </div>
                ` : ''}
                <div class="detail-row">
                    <span>Order Date:</span>
                    <span>${new Date(order.orderDate).toLocaleDateString()}</span>
                </div>
            </div>
            <div class="product-actions">
                <button class="btn btn-small" onclick="viewPurchaseProductDetails('${order.id}', '${order.productId}')">📋 View Details</button>
                <button class="btn btn-small" onclick="viewBlockchainForOrder('${order.productId}')">View Blockchain</button>
                <button class="btn btn-small" onclick="viewProvenanceDetails('${order.id}')">View Provenance</button>
                ${['Pending', 'Confirmed'].includes(order.status) ? `
                    <button class="btn btn-small" style="background: #f44336; color: white;" onclick="cancelMyOrder('${order.id}')">❌ Cancel Order</button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

function viewBlockchainForOrder(productId) {
    const blockchain = products.getProductBlockchain(productId);
    const verificationResult = document.getElementById('verificationResult');
    
    let html = '<div class="result-card" style="background: #f0f8f9; padding: 1.5rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">';
    html += '<h4 style="margin-bottom: 1rem; color: var(--primary-color);">✓ Product Blockchain Verified</h4>';
    
    if (blockchain.length === 0) {
        html += '<p>No blockchain records yet</p>';
    } else {
        html += '<div style="max-height: 400px; overflow-y: auto;">';
        html += blockchain.reverse().map(txn => `
            <div style="background: white; padding: 1rem; margin-bottom: 0.8rem; border-radius: 4px; border-left: 4px solid var(--primary-color);">
                <p><strong>${getTxnTypeLabel(txn.type)}</strong></p>
                <p style="font-size: 0.9rem; color: #666;">ID: ${txn.id}</p>
                <p style="font-size: 0.85rem; color: #999;">${new Date(txn.timestamp).toLocaleString()}</p>
            </div>
        `).join('');
        html += '</div>';
    }
    
    html += '</div>';
    showVerificationModal(html, `Blockchain - ${productId}`);
}

function viewProvenanceDetails(orderId) {
    const order = orders.getOrderDetails(orderId);
    const product = products.getProductDetails(order.productId);
    
    const verificationResult = document.getElementById('verificationResult');
    
    let html = `
        <div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">
            <h3 style="color: var(--primary-color); margin-bottom: 1.5rem;">🌾 Complete Provenance & Supply Chain Tracking</h3>
            
            <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
                <h4>Product Information</h4>
                <p><strong>Product Name:</strong> ${product.name}</p>
                <p><strong>Category:</strong> ${product.category}</p>
                <p><strong>Description:</strong> ${product.description}</p>
                <p><strong>Created Date:</strong> ${new Date(product.createdAt).toLocaleDateString()}</p>
            </div>

            <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
                <h4>Seller Information</h4>
                <p><strong>Seller Name:</strong> ${product.sellerName || product.farmerName || ''}</p>
                <p><strong>Location:</strong> ${product.location}</p>
                ${product.farmName ? `<p><strong>Farm Name:</strong> ${product.farmName}</p>` : ''}
            </div>
            ${product.sourceProductId ? (() => {
                const src = products.getProductDetails(product.sourceProductId);
                if (src) {
                    return `
            <div style="background: #fafafa; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
                <h4>Original Producer Details</h4>
                <p><strong>Farm Name:</strong> ${src.farmName || 'N/A'}</p>
                <p><strong>Farmer Name:</strong> ${src.farmerName || 'N/A'}</p>
                <p><strong>Location:</strong> ${src.location || 'N/A'}</p>
                ${src.harvestingDate ? `<p><strong>Harvest Date:</strong> ${new Date(src.harvestingDate).toLocaleDateString()}</p>` : ''}
            </div>
                    `;
                }
                return '';
            })() : ''}

            <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
                <h4>Quality & Certifications</h4>
                <p><strong>Certifications:</strong> ${product.certifications.length > 0 ? product.certifications.join(', ') : 'Pending certification'}</p>
                <p><strong>Inspections:</strong> ${product.inspections.length} records</p>
                ${product.inspections.length > 0 ? `
                    <div style="margin-top: 1rem;">
                        ${product.inspections.map(insp => `
                            <div style="background: #f9f9f9; padding: 0.8rem; border-radius: 4px; margin-bottom: 0.5rem;">
                                <p><strong>Inspector:</strong> ${insp.inspectorName}</p>
                                <p><strong>Result:</strong> ${insp.result}</p>
                                <p><strong>Cert #:</strong> ${insp.certificationNumber}</p>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            </div>
            ${product.rawMaterials && product.rawMaterials.length > 0 ? `
            <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
                <h4>Manufacturing Details</h4>
                <p><strong>Process:</strong> ${product.manufacturingProcess || 'N/A'}</p>
                <p><strong>Ingredients / Raw Materials:</strong></p>
                <ul>
                    ${product.rawMaterials.map(m => `<li>${m.name} - ${m.quantity} kg @ ₹${m.unitPrice}/kg</li>`).join('')}
                </ul>
                ${product.qualityParameters && product.qualityParameters.length > 0 ? `<p><strong>Quality Parameters:</strong> ${product.qualityParameters.join(', ')}</p>` : ''}
            </div>
            ` : ''}

            <div style="background: white; padding: 1.5rem; border-radius: 8px;">
                <h4>Your Purchase & Delivery</h4>
                <p><strong>Quantity:</strong> ${order.quantity} kg</p>
                <p><strong>Price per kg:</strong> ₹${order.unitPrice}</p>
                <p><strong>Total Cost:</strong> ₹${order.totalPrice.toLocaleString()}</p>
                ${order.deliveryAddress ? `
                    <p><strong>📍 Delivery Address:</strong> ${order.deliveryAddress}</p>
                ` : ''}
                <p><strong>Order Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
                <p><strong>Smart Contract ID:</strong> <code>${order.smartContractId}</code></p>
                <p><strong>Blockchain Status:</strong> ${order.blockchainConfirmed ? '✓ Confirmed on blockchain' : 'Pending confirmation'}</p>
            </div>
        </div>
    `;
    
    showVerificationModal(html, `Provenance - ${order.id}`);
}

function cancelMyOrder(orderId) {
    const order = orders.getOrderDetails(orderId);
    if (!order) {
        showNotification('Order not found', 'error');
        return;
    }

    // Check if order can be cancelled
    if (!['Pending', 'Confirmed'].includes(order.status)) {
        showNotification(`❌ Cannot cancel order with status '${order.status}'. Only Pending or Confirmed orders can be cancelled.`, 'error');
        return;
    }

    const reason = prompt(`Are you sure you want to cancel order #${order.id.substring(4)}?\n\nEnter reason (optional):`);
    if (reason === null) return; // User cancelled

    const result = orders.cancelOrder(orderId, reason);
    if (result.success) {
        showNotification('✅ Order cancelled! Product quantity restored and payment refunded to your wallet', 'success');
        loadDashboardStats();
        loadMyPurchases();
    } else {
        showNotification('❌ ' + (result.message || 'Failed to cancel order'), 'error');
    }
}

function verifyProduct() {
    const verifyId = document.getElementById('verifyId').value.trim();
    
    if (!verifyId) {
        showNotification('Please enter a product or order ID', 'error');
        return;
    }

    // Check if it's a product ID
    let product = products.getProductDetails(verifyId);
    if (product) {
        // Show full product details + blockchain for consumer verification
        displayProductFromQR(verifyId);
        return;
    }

    // Check if it's an order ID
    const order = orders.getOrderDetails(verifyId);
    if (order) {
        viewProvenanceDetails(verifyId);
        return;
    }

    showNotification('Product or order not found', 'error');
}

// QR image upload scanning
document.addEventListener('DOMContentLoaded', function() {
    const qrInput = document.getElementById('qrImageInput');
    if (qrInput) {
        qrInput.addEventListener('change', handleQrImageUpload);
    }
});

async function handleQrImageUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const dataUrl = await fileToBase64(file);
    const img = new Image();
    img.onload = () => {
        const canvas = document.getElementById('qrCanvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        try {
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            if (code && code.data) {
                const parsed = parseQRData(code.data);
                if (parsed && parsed.type === 'product' && parsed.productId) {
                    displayProductFromQR(parsed.productId);
                } else if (parsed && parsed.productId) {
                    displayProductFromQR(parsed.productId);
                } else {
                    showNotification('QR data not recognized', 'error');
                }
            } else {
                showNotification('No QR code detected in image', 'error');
            }
        } catch (err) {
            console.error('QR decode failed', err);
            showNotification('Failed to decode QR', 'error');
        }
    };
    img.src = dataUrl;
}

// Camera-based scanning (simple implementation using video frames)
let _cameraStream = null;
function startCameraScan() {
    const preview = document.getElementById('cameraPreview');
    const canvas = document.getElementById('qrCanvas');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showNotification('Camera access not supported', 'error');
        return;
    }

    if (_cameraStream) {
        // stop stream
        _cameraStream.getTracks().forEach(t => t.stop());
        _cameraStream = null;
        preview.innerHTML = '';
        preview.style.display = 'none';
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then(stream => {
            _cameraStream = stream;
            preview.style.display = 'block';
            const video = document.createElement('video');
            video.autoplay = true;
            video.playsInline = true;
            video.srcObject = stream;
            video.style.maxWidth = '100%';
            preview.innerHTML = '';
            preview.appendChild(video);

            const ctx = canvas.getContext('2d');
            canvas.width = 400;
            canvas.height = 300;

            const scanLoop = () => {
                if (!_cameraStream) return;
                try {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(imageData.data, imageData.width, imageData.height);
                    if (code && code.data) {
                        const parsed = parseQRData(code.data);
                        if (parsed && parsed.productId) {
                            // stop camera
                            _cameraStream.getTracks().forEach(t => t.stop());
                            _cameraStream = null;
                            preview.innerHTML = '';
                            preview.style.display = 'none';
                            displayProductFromQR(parsed.productId);
                            return;
                        }
                    }
                } catch (err) {
                    // ignore frame errors
                }
                requestAnimationFrame(scanLoop);
            };
            requestAnimationFrame(scanLoop);
        })
        .catch(err => {
            console.error('Camera error', err);
            showNotification('Camera access denied or unavailable', 'error');
        });
}

function displayProductFromQR(productId) {
    const product = products.getProductDetails(productId);
    if (!product) {
        showNotification('Product not found', 'error');
        return;
    }

    // Get blockchain history
    const blockchain = products.getProductBlockchain(productId);

    // Build product detail view with blockchain history
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 1.5rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">
        <h3 style="color: var(--primary-color); margin-bottom: 1rem;">🔎 Product Details & Blockchain History</h3>
        <div style="display:flex; gap:1rem; align-items:flex-start;">
            <div style="flex:1;">
                <p><strong>Product:</strong> ${product.name}</p>
                <p><strong>Category:</strong> ${product.category}</p>
                <p><strong>Seller:</strong> ${product.sellerName || product.farmerName || product.distributorName || product.manufacturerName || ''}</p>
                <p><strong>Available:</strong> ${product.quantity} kg</p>
                <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                ${product.harvestingDate ? `<p><strong>Harvesting Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
            </div>
            <div style="width:260px; text-align:center;">
                <div id="consumerProductImage-${product.id}"></div>
                <div id="consumerProductQr-${product.id}" style="margin-top:0.5rem;"></div>
            </div>
        </div>
        <div style="margin-top:1rem;">
            <h4>Description</h4>
            <p style="color:#555;">${product.description}</p>
        </div>
        <div id="consumerCertificates-${product.id}" style="margin-top:1rem;"></div>
        
        <!-- Blockchain History Section -->
        <div class="blockchain-container" style="margin-top: 2rem; border-top: 1px solid #e0e0e0; padding-top: 1rem;">
            <h4 style="margin-bottom: 1rem;">📋 Product Blockchain History</h4>
            
            ${blockchain.length === 0 ? 
                '<p class="empty-state">No blockchain records found</p>' :
                blockchain.reverse().map(txn => `
                    <div class="blockchain-item" style="margin-bottom: 1rem; padding: 1rem; background: #f9f9f9; border-radius: 6px; border-left: 4px solid ${txn.confirmed ? '#2d5016' : '#ffa500'};">
                        <div class="blockchain-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                            <span class="txn-type" style="font-weight: bold; color: #2d5016;">${getTxnTypeLabel(txn.type)}</span>
                            <span class="txn-status ${txn.confirmed ? 'confirmed' : 'pending'}" style="font-size: 0.9rem; padding: 0.2rem 0.5rem; border-radius: 4px; background: ${txn.confirmed ? '#d4edda' : '#fff3cd'}; color: ${txn.confirmed ? '#155724' : '#856404'};">
                                ${txn.confirmed ? '✓ Confirmed' : '⏳ Pending'}
                            </span>
                        </div>
                        <div class="blockchain-details" style="font-size: 0.9rem; color: #666;">
                            <p><strong>Transaction ID:</strong> <code style="background: #f0f0f0; padding: 0.1rem 0.3rem; border-radius: 3px;">${txn.id}</code></p>
                            <p><strong>Hash:</strong> <code style="background: #f0f0f0; padding: 0.1rem 0.3rem; border-radius: 3px; word-break: break-all;">${txn.hash}</code></p>
                            <p><strong>Timestamp:</strong> ${new Date(txn.timestamp).toLocaleString()}</p>
                        </div>
                    </div>
                `).join('')
            }
        </div>
    </div>`;

    showVerificationModal(html, `Product - ${product.id}`);
    setTimeout(() => {
        if (product.image) displayImage(product.image, `consumerProductImage-${product.id}`);
        generateProductQRCode(product.id, `consumerProductQr-${product.id}`);
        if (product.certificates && product.certificates.length > 0) {
            const container = document.getElementById(`consumerCertificates-${product.id}`);
            if (container) {
                container.innerHTML = '<h4>Certificates</h4>' + product.certificates.map((c, idx) => `\n            <div style="margin-bottom:0.6rem;"><div id="consumerCert-${product.id}-${idx}"></div></div>`).join('');
                product.certificates.forEach((c, idx) => displayCertificate(c.data, `consumerCert-${product.id}-${idx}`));
            }
        }
    }, 100);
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
    document.getElementById('profileLocation').textContent = user.address;
    document.getElementById('profileDate').textContent = new Date(user.createdAt).toLocaleDateString();
    document.getElementById('walletBalanceProfile').textContent = '₹' + user.wallet.balance.toLocaleString();

    let totalSpent = 0;
    user.wallet.transactions.forEach(txn => {
        if (txn.type === 'debit') {
            totalSpent += txn.amount;
        }
    });
    document.getElementById('totalSpentProfile').textContent = '₹' + totalSpent.toLocaleString();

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

function setupEventListeners() {
    const searchInput = document.getElementById('searchProducts');
    const categoryFilter = document.getElementById('categoryFilter');
    
    function filterProducts() {
        const query = (searchInput.value || '').toLowerCase();
        const category = categoryFilter.value;
        const allProducts = products.getAllProducts();
        
        let filtered = allProducts.filter(p => 
            // only retailer/wholesaler resale products are visible to consumers
            p.status === 'Available' && p.quantity > 0 && (
                p.sellerRole === 'retailer' || p.sellerRole === 'wholesaler' || p.category === 'Retail' || p.productType === 'retailer'
            ) &&
            (p.name.toLowerCase().includes(query) ||
             (p.sellerName || p.farmerName || '').toLowerCase().includes(query) ||
             (p.location || '').toLowerCase().includes(query))
        );

        if (category) {
            filtered = filtered.filter(p => p.category === category);
        }

        displayProducts(filtered);
    }

    searchInput.addEventListener('input', filterProducts);
    categoryFilter.addEventListener('change', filterProducts);
}

function viewShopProductDetails(productId) {
    const product = products.getProductDetails(productId);
    if (!product) {
        showNotification('Product not found', 'error');
        return;
    }

    // Build comprehensive product detail view
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h3 style="color: var(--primary-color); margin: 0;">📋 Product Details</h3>
            <button class="btn btn-small" onclick="document.getElementById('shopProductDetailsView').style.display='none'" style="background: #f0f0f0; color: #333;">✕ Close</button>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Information</h4>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <div style="flex: 1;">
                    <p><strong>Product Name:</strong> ${product.name}</p>
                    <p><strong>Category:</strong> ${product.category}</p>
                    <p><strong>Farm Name:</strong> ${product.farmName}</p>
                    <p><strong>Farmer Name:</strong> ${product.farmerName}</p>
                    <p><strong>Location:</strong> ${product.location}</p>
                    <p><strong>Available Quantity:</strong> ${product.quantity} kg</p>
                    <p><strong>Price per kg:</strong> ₹${product.pricePerUnit}</p>
                    ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
                    ${product.harvestingDate ? `<p><strong>Harvesting Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="shopProductImage-${product.id}"></div>
                    <div id="shopProductQr-${product.id}" style="margin-top: 1rem;"></div>
                </div>
            </div>
        </div>

        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Description</h4>
            <p style="color: #555;">${product.description}</p>
        </div>
        
        <div id="shopProductCertificates-${product.id}" style="background: white; padding: 1.5rem; border-radius: 8px;"></div>
    </div>`;

    const detailsContainer = document.getElementById('shopProductDetailsView');
    if (!detailsContainer) {
        showNotification('Details container not found', 'error');
        return;
    }

    detailsContainer.innerHTML = html;
    detailsContainer.style.display = 'block';
    
    // Scroll to details
    setTimeout(() => {
        detailsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    // Display image, QR, and certificates with delay
    setTimeout(() => {
        if (product.image) {
            try {
                displayImage(product.image, `shopProductImage-${product.id}`);
            } catch (err) {
                console.error('Error displaying image:', err);
            }
        }
        try {
            generateProductQRCode(product.id, `shopProductQr-${product.id}`);
        } catch (err) {
            console.error('Error generating QR code:', err);
        }

        // Display certificates
        if (product.certificates && product.certificates.length > 0) {
            const certContainer = document.getElementById(`shopProductCertificates-${product.id}`);
            if (certContainer) {
                certContainer.innerHTML = '<h4>Certifications & Inspections</h4>' + product.certificates.map((c, idx) => `
                    <div style="margin-bottom: 0.8rem;">
                        <p style="margin: 0; font-size: 0.95rem;"><strong>${c.inspectorName || 'Inspector'}</strong> — ${c.certificateNumber || 'N/A'}</p>
                        <div id="shopProductCert-${product.id}-${idx}"></div>
                    </div>`).join('');
                product.certificates.forEach((c, idx) => {
                    try {
                        displayCertificate(c.data, `shopProductCert-${product.id}-${idx}`);
                    } catch (err) {
                        console.error('Error displaying certificate:', err);
                    }
                });
            }
        }
    }, 100);
}

function viewPurchaseProductDetails(orderId, productId) {
    const order = orders.getOrderDetails(orderId);
    const product = products.getProductDetails(productId);
    
    if (!order || !product) {
        showNotification('Product or order details not found', 'error');
        return;
    }

    // Build comprehensive purchase product detail view
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h3 style="color: var(--primary-color); margin: 0;">📦 Purchase Product Details</h3>
            <button class="btn btn-small" onclick="document.getElementById('purchaseProductDetailsView').style.display='none'" style="background: #f0f0f0; color: #333;">✕ Close</button>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Information</h4>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <div style="flex: 1;">
                    <p><strong>Product Name:</strong> ${product.name}</p>
                    <p><strong>Category:</strong> ${product.category}</p>
                    <p><strong>Farm Name:</strong> ${product.farmName || ''}</p>
                    <p><strong>Seller Name:</strong> ${product.sellerName || product.farmerName || ''}</p>
                    <p><strong>Location:</strong> ${product.location}</p>
                    ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
                    ${product.harvestingDate ? `<p><strong>Harvesting Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="purchaseProductImage-${product.id}"></div>
                    <div id="purchaseProductQr-${product.id}" style="margin-top: 1rem;"></div>
                </div>
            </div>
        </div>

        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Your Purchase Information</h4>
            <p><strong>Order ID:</strong> <code>${order.id}</code></p>
            <p><strong>Quantity Purchased:</strong> ${order.quantity} kg</p>
            <p><strong>Price per kg:</strong> ₹${order.unitPrice}</p>
            <p><strong>Total Cost:</strong> ₹${order.totalPrice.toLocaleString()}</p>
            <p><strong>Order Status:</strong> <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span></p>
            <p><strong>Order Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
            ${order.deliveryAddress ? `<p><strong>📍 Delivery Address:</strong> ${order.deliveryAddress}</p>` : ''}
        </div>

        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Description</h4>
            <p style="color: #555;">${product.description}</p>
        </div>
        
        <div id="purchaseProductCertificates-${product.id}" style="background: white; padding: 1.5rem; border-radius: 8px;"></div>
    </div>`;

    const detailsContainer = document.getElementById('purchaseProductDetailsView');
    if (!detailsContainer) {
        showNotification('Details container not found', 'error');
        return;
    }

    detailsContainer.innerHTML = html;
    detailsContainer.style.display = 'block';
    
    // Scroll to details
    setTimeout(() => {
        detailsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    // Display image, QR, and certificates with delay
    setTimeout(() => {
        if (product.image) {
            try {
                displayImage(product.image, `purchaseProductImage-${product.id}`);
            } catch (err) {
                console.error('Error displaying image:', err);
            }
        }
        try {
            generateProductQRCode(product.id, `purchaseProductQr-${product.id}`);
        } catch (err) {
            console.error('Error generating QR code:', err);
        }

        // Display certificates
        if (product.certificates && product.certificates.length > 0) {
            const certContainer = document.getElementById(`purchaseProductCertificates-${product.id}`);
            if (certContainer) {
                certContainer.innerHTML = '<h4>Certifications & Inspections</h4>' + product.certificates.map((c, idx) => `
                    <div style="margin-bottom: 0.8rem;">
                        <p style="margin: 0; font-size: 0.95rem;"><strong>${c.inspectorName || 'Inspector'}</strong> — ${c.certificateNumber || 'N/A'}</p>
                        <div id="purchaseProductCert-${product.id}-${idx}"></div>
                    </div>`).join('');
                product.certificates.forEach((c, idx) => {
                    try {
                        displayCertificate(c.data, `purchaseProductCert-${product.id}-${idx}`);
                    } catch (err) {
                        console.error('Error displaying certificate:', err);
                    }
                });
            }
        }
    }, 100);
}

// Verification modal helper - injects modal container and shows HTML
function showVerificationModal(htmlContent, title = 'Verification') {
    let container = document.getElementById('verificationModalContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'verificationModalContainer';
        document.body.appendChild(container);
    }

    const modalHtml = `
        <div class="details-modal-overlay" id="verificationModalOverlay" onclick="closeVerificationModal(event)">
            <div class="details-modal" onclick="event.stopPropagation()">
                <div class="details-modal-header">
                    <h3>${title}</h3>
                    <button class="modal-close" onclick="closeVerificationModal()">&times;</button>
                </div>
                <div class="details-modal-body">
                    ${htmlContent}
                </div>
                <div class="details-modal-footer">
                    <button class="btn" onclick="closeVerificationModal()">Close</button>
                </div>
            </div>
        </div>
    `;

    container.innerHTML = modalHtml;
    container.style.display = 'block';
}

function closeVerificationModal(event) {
    if (event && event.target && event.target.id && event.target.id !== 'verificationModalOverlay') return;
    const container = document.getElementById('verificationModalContainer');
    if (container) {
        container.innerHTML = '';
        container.style.display = 'none';
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', initConsumerDashboard);
