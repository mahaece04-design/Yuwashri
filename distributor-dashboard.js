// Distributor Dashboard Logic

// Ensure a demo distributor exists and is logged in for local testing
document.addEventListener('DOMContentLoaded', function() {
    try {
        if (typeof auth !== 'undefined' && typeof auth.ensureDemoDistributor === 'function') {
            auth.ensureDemoDistributor();
        }
    } catch (e) {
        console.warn('Could not ensure demo distributor:', e);
    }
});

if (!auth.isLoggedIn() || auth.getCurrentUser().role !== 'distributor') {
    window.location.href = 'login.html';
}

const currentUser = auth.getCurrentUser();
let distributorOrders = [];
let distributorInventory = [];

// Initialize dashboard
function initDistributorDashboard() {
    loadDashboardStats();
    loadMyProducts();
    loadManufacturingHistory();
    loadMarketplace();
    loadMyOrders();
    loadInventory();
    loadBlockchainTransactions();
    loadProfile();
    setupEventListeners();
    setupOrderFormListeners();
    
    // Clean up localStorage on init to free space
    try {
        cleanupLocalStorage();
    } catch (err) {
        console.warn('Could not check localStorage size:', err);
    }

    // ✅ AUTO-REFRESH: Refresh product availability every 5 seconds
    // This ensures real-time updates on marketplace
    setInterval(() => {
        loadMarketplace();
        loadDashboardStats();
    }, 5000);
}

function loadDashboardStats() {
    distributorOrders = orders.getBuyerOrders();
    
    const pendingOrders = distributorOrders.filter(o => o.status === 'Pending').length;
    const totalOrders = distributorOrders.length;
    const walletBalance = currentUser.wallet.balance;
    
    let totalSpent = 0;
    currentUser.wallet.transactions.forEach(txn => {
        if (txn.type === 'debit') {
            totalSpent += txn.amount;
        }
    });

    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('pendingOrders').textContent = pendingOrders;
    document.getElementById('walletBalance').textContent = '₹' + walletBalance.toLocaleString();
    document.getElementById('totalSpent').textContent = '₹' + totalSpent.toLocaleString();

    // Load recent orders
    const recentOrders = distributorOrders.slice(-5).reverse();
    const recentOrdersList = document.getElementById('recentOrdersList');
    
    if (recentOrders.length === 0) {
        recentOrdersList.innerHTML = '<p class="empty-state">No orders yet. Browse marketplace to purchase!</p>';
    } else {
        recentOrdersList.innerHTML = recentOrders.map(order => `
            <div class="order-item">
                <div class="order-header">
                    <h4>${order.productName}</h4>
                    <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
                <div class="order-details">
                    <p><strong>Farmer:</strong> ${order.farmerName}</p>
                    <p><strong>Quantity:</strong> ${order.quantity} kg @ ₹${order.unitPrice}/kg</p>
                    <p><strong>Total:</strong> ₹${order.totalPrice.toLocaleString()}</p>
                    ${order.deliveryAddress ? `<p><strong>📍 Delivery:</strong> ${order.deliveryAddress}</p>` : ''}
                    <p><strong>Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
                </div>
            </div>
        `).join('');
    }
}

function loadMarketplace() {
    const allProducts = products.getAllProducts();
    // only raw farmer produce should appear for manufacturers/distributors
    const availableProducts = allProducts.filter(p => p.status === 'Available' && p.quantity > 0 && (p.farmerId || p.sellerRole === 'farmer'));
    
    const marketplaceProducts = document.getElementById('marketplaceProducts');
    
    if (availableProducts.length === 0) {
        marketplaceProducts.innerHTML = '<p class="empty-state">No products available in marketplace</p>';
        return;
    }

    marketplaceProducts.innerHTML = availableProducts.map(product => {
        // Handle different product types
        let producerName, producerLabel, locationName, locationLabel, dateLabel, dateValue;
        
        if (product.productType === 'distributor') {
            producerName = product.distributorName || 'Unknown Distributor';
            producerLabel = 'Distributor';
            locationName = product.distributorAddress || product.location;
            locationLabel = 'Warehouse';
            dateLabel = 'Procurement Date';
            dateValue = product.procurementDate ? new Date(product.procurementDate).toLocaleDateString() : 'N/A';
        } else if (product.category === 'Manufactured') {
            producerName = product.manufacturerName || 'Unknown Manufacturer';
            producerLabel = 'Manufacturer Factory Name';
            locationName = product.manufacturerAddress || product.location;
            locationLabel = 'Manufacturer location';
            dateLabel = 'Manufacturing Date';
            dateValue = product.manufacturingDate ? new Date(product.manufacturingDate).toLocaleDateString() : 'N/A';
        } else {
            // Farmer product
            producerName = product.farmerName || 'Unknown Farmer';
            producerLabel = 'Farmer';
            locationName = product.farmName || product.location;
            locationLabel = 'Farm';
            dateLabel = 'Harvesting Date';
            dateValue = product.harvestingDate ? new Date(product.harvestingDate).toLocaleDateString() : 'N/A';
        }
        
        return `
        <div class="product-card">
            <div class="product-header">
                <h4>${product.name}</h4>
                <span class="status-badge status-available">Available</span>
                <span class="product-type-badge ${product.productType || 'farmer'} ${product.category === 'Manufactured' ? 'Manufactured' : ''}">${product.productType === 'distributor' ? '🏪 Distributor' : product.category === 'Manufactured' ? '🏭 Manufactured' : '🌾 Farmer'}</span>
            </div>
            <div class="product-details">
                <p class="category-badge">${product.category}</p>
                <p><strong>${locationLabel}:</strong> ${locationName || 'Unknown'}</p>
                <p><strong>${producerLabel}:</strong> ${producerName}</p>
                <p><strong>Location:</strong> ${product.location || 'Unknown'}</p>
                <p><strong>${dateLabel}:</strong> ${dateValue}</p>
                <p><strong>Available:</strong> ${product.quantity} kg</p>
                <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
            </div>
            <div class="product-actions">
                <button class="btn btn-primary btn-small" onclick="openBuyDialog('${product.id}', '${(product.name || '').replace(/'/g, "\\'")}', ${product.quantity}, ${product.pricePerUnit}, '${producerName.replace(/'/g, "\\'")}')">Purchase</button>
                <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">View Blockchain</button>
            </div>
        </div>
    `}).join('');
}

function openBuyDialog(productId, productName, availableQty, unitPrice, farmerName) {
    console.log('openBuyDialog called', { productId, productName, availableQty, unitPrice, farmerName });
    // Store product info for form
    window.currentOrderProduct = {
        id: productId,
        name: productName,
        availableQty: availableQty,
        unitPrice: unitPrice,
        farmerName: farmerName
    };

    // Fill modal with product info
    document.getElementById('orderProductName').textContent = productName;
    document.getElementById('orderFarmerName').textContent = farmerName;
    document.getElementById('orderUnitPrice').textContent = '₹' + unitPrice + '/kg';
    document.getElementById('availableQty').textContent = 'Available: ' + availableQty + ' kg';
    
    // Reset form
    document.getElementById('orderForm').reset();
    document.getElementById('totalCost').textContent = '';
    
    // Show modal
    const modal = document.getElementById('orderModal');
    modal.classList.remove('modal-hidden');
    modal.classList.add('modal-visible');
    
    // Focus on quantity input for better UX
    setTimeout(() => {
        document.getElementById('orderQuantity').focus();
    }, 100);
}

function closeOrderModal() {
    const modal = document.getElementById('orderModal');
    modal.classList.add('modal-hidden');
    modal.classList.remove('modal-visible');
    document.getElementById('orderForm').reset();
    window.currentOrderProduct = null;
}

function handleModalClick(event) {
    if (event.target.id === 'orderModal') {
        closeOrderModal();
    }
}

function submitOrder(event) {
    event.preventDefault();
    console.log('submitOrder invoked', { currentOrderProduct: window.currentOrderProduct });
    
    if (!window.currentOrderProduct) {
        showNotification('Product information missing', 'error');
        return;
    }

    // Refresh current user data
    const latestUser = auth.getCurrentUser();
    
    const quantity = parseFloat(document.getElementById('orderQuantity').value);
    const deliveryAddress = document.getElementById('orderAddress').value.trim();
    const phoneNumber = document.getElementById('orderPhone').value.trim();
    
    if (!quantity || quantity <= 0) {
        showNotification('Please enter a valid quantity', 'error');
        return;
    }

    if (quantity > window.currentOrderProduct.availableQty) {
        showNotification('Quantity exceeds available stock', 'error');
        return;
    }

    const totalPrice = quantity * window.currentOrderProduct.unitPrice;
    
    if (latestUser.wallet.balance < totalPrice) {
        showNotification('Insufficient wallet balance. Required: ₹' + totalPrice.toLocaleString() + ', Available: ₹' + latestUser.wallet.balance.toLocaleString(), 'error');
        return;
    }

    if (!deliveryAddress) {
        showNotification('Delivery address is required', 'error');
        return;
    }

    if (!phoneNumber || !/^\+?[\d\s-()]{10,}$/.test(phoneNumber)) {
        showNotification('Please enter a valid phone number', 'error');
        return;
    }

    // Create order (wrapped in try/catch to log any runtime errors)
    try {
        const result = orders.createOrder(
            window.currentOrderProduct.id, 
            quantity, 
            'distributor', 
            deliveryAddress,
            phoneNumber
        );

        console.log('createOrder result', result);

        if (result && result.success) {
            showNotification('Order placed successfully! Your order #' + result.orderId.substring(4) + ' is pending farmer confirmation.', 'success');
            closeOrderModal();
            
            // Reload all data
            setTimeout(() => {
                loadDashboardStats();
                loadMarketplace();
                loadMyOrders();
                loadInventory();
            }, 500);
        } else {
            showNotification((result && result.message) || 'Failed to place order', 'error');
        }
    } catch (err) {
        console.error('submitOrder error', err);
        if (err.name === 'QuotaExceededError') {
            showNotification('Storage full! Please try again or clear cache.', 'error');
        } else {
            showNotification('An unexpected error occurred while placing the order', 'error');
        }
    }
}

function viewInventoryDetails(inventoryId) {
    // Find the inventory item
    const inventoryItem = distributorInventory.find(item => item.id === inventoryId);
    if (!inventoryItem) {
        showNotification('Inventory item not found', 'error');
        console.error('Inventory item not found:', inventoryId);
        return;
    }

    // Get product details
    const product = products.getProductDetails(inventoryItem.productId);
    if (!product) {
        showNotification('Product details not found', 'error');
        console.error('Product not found for:', inventoryItem.productId);
        return;
    }

    // Build comprehensive product detail view
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; margin-top: 1rem; border: 2px solid var(--primary-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h3 style="color: var(--primary-color); margin: 0;">📦 Inventory Product Details</h3>
            <button class="btn btn-small" onclick="document.getElementById('inventoryDetailsView').style.display='none'" style="background: #f0f0f0; color: #333;">Hide</button>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Information</h4>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <div style="flex: 1;">
                    <p><strong>Product Name:</strong> ${product.name}</p>
                    <p><strong>Category:</strong> ${product.category}</p>
                    <p><strong>Description:</strong> ${product.description}</p>
                    <p><strong>Original Quantity Received:</strong> ${inventoryItem.quantity} kg</p>
                    <p><strong>Farm Name:</strong> ${product.farmName}</p>
                    <p><strong>Farmer Name:</strong> ${product.farmerName}</p>
                    <p><strong>Location:</strong> ${product.location}</p>
                    ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
                    ${product.harvestingDate ? `<p><strong>Harvesting Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="inventoryProductImage-${product.id}"></div>
                    <div id="inventoryProductQr-${product.id}" style="margin-top: 1rem;"></div>
                </div>
            </div>
        </div>

        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Inventory & Cost Information</h4>
            <p><strong>Cost per kg:</strong> ₹${inventoryItem.unitPrice}</p>
            <p><strong>Total Cost Paid:</strong> ₹${inventoryItem.totalPrice.toLocaleString()}</p>
            <p><strong>Order ID:</strong> <code>${inventoryItem.smartContractId}</code></p>
            <p><strong>Date Received:</strong> ${new Date(inventoryItem.deliveredDate || inventoryItem.orderDate).toLocaleDateString()}</p>
            <p><strong>Order Status:</strong> <span class="status-badge status-${inventoryItem.status.toLowerCase()}">${inventoryItem.status}</span></p>
        </div>
        ${product.certificates && product.certificates.length > 0 ? `
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Certifications & Inspections</h4>
            <div id="inventoryCertificates-${product.id}"></div>
        </div>` : ''}

        <div style="background: white; padding: 1.5rem; border-radius: 8px;">
            <h4>Blockchain & Supply Chain History</h4>
            <div id="inventoryBlockchain-${product.id}"></div>
        </div>
    </div>`;

    const detailsContainer = document.getElementById('inventoryDetailsView');
    if (!detailsContainer) {
        showNotification('Details container not found', 'error');
        console.error('inventoryDetailsView container not found');
        return;
    }

    detailsContainer.innerHTML = html;
    detailsContainer.style.display = 'block';
    
    // Scroll to details section
    setTimeout(() => {
        detailsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    // Display product image and QR after DOM update
    setTimeout(() => {
        if (product.image) {
            try {
                displayImage(product.image, `inventoryProductImage-${product.id}`);
            } catch (err) {
                console.error('Error displaying image:', err);
            }
        }
        try {
            generateProductQRCode(product.id, `inventoryProductQr-${product.id}`);
        } catch (err) {
            console.error('Error generating QR code:', err);
        }

        // Display certificates
        if (product.certificates && product.certificates.length > 0) {
            const certContainer = document.getElementById(`inventoryCertificates-${product.id}`);
            if (certContainer) {
                certContainer.innerHTML = product.certificates.map((c, idx) => `
                    <div style="margin-bottom: 0.8rem;">
                        <p style="margin: 0; font-size: 0.95rem;"><strong>${c.inspectorName || 'Inspector'}</strong> — ${c.certificateNumber || 'N/A'}</p>
                        <div id="inventoryCert-${product.id}-${idx}"></div>
                    </div>`).join('');
                product.certificates.forEach((c, idx) => {
                    try {
                        displayCertificate(c.data, `inventoryCert-${product.id}-${idx}`);
                    } catch (err) {
                        console.error('Error displaying certificate:', err);
                    }
                });
            }
        }

        // Display blockchain history
        const blockchain = products.getProductBlockchain(product.id);
        const blockchainContainer = document.getElementById(`inventoryBlockchain-${product.id}`);
        if (blockchainContainer) {
            if (blockchain.length === 0) {
                blockchainContainer.innerHTML = '<p class="empty-state">No blockchain records</p>';
            } else {
                blockchainContainer.innerHTML = blockchain.reverse().map(txn => `
                    <div style="background: #f9f9f9; padding: 1rem; margin-bottom: 0.8rem; border-radius: 4px; border-left: 4px solid var(--primary-color);">
                        <p style="margin: 0 0 0.5rem 0;"><strong>${getTxnTypeLabel(txn.type)}</strong> — <span style="color: ${txn.confirmed ? '#27ae60' : '#f39c12'};">${txn.confirmed ? '✓ Confirmed' : 'Pending'}</span></p>
                        <p style="margin: 0; font-size: 0.85rem; color: #666;">ID: ${txn.id}</p>
                        <p style="margin: 0; font-size: 0.85rem; color: #999;">${new Date(txn.timestamp).toLocaleString()}</p>
                    </div>`).join('');
            }
        }
    }, 100);
}

function viewProductBlockchain(productId) {
    const blockchain = products.getProductBlockchain(productId);
    switchTab(null, 'blockchain');
    displayBlockchainForProduct(productId);
}

function loadMyOrders() {
    // Get orders placed FOR this distributor (incoming orders from consumers/retailers)
    distributorOrders = orders.getDistributorSales();
    const myOrdersList = document.getElementById('myOrdersList');

    if (distributorOrders.length === 0) {
        myOrdersList.innerHTML = '<p class="empty-state">No orders placed yet</p>';
        return;
    }

    myOrdersList.innerHTML = distributorOrders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <h3>${order.productName}</h3>
                <span class="blockchain-badge">⛓️ ${order.blockchainConfirmed ? 'Confirmed' : 'Pending'}</span>
            </div>
            <div class="order-details">
                <div class="detail-row">
                    <span>Buyer:</span>
                    <strong>${order.buyerName || order.farmerName}</strong>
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
                ${order.deliveryAddress ? `
                    <div class="detail-row">
                        <span>📍 Delivery Address:</span>
                        <strong>${order.deliveryAddress}</strong>
                    </div>
                ` : ''}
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
            ${order.status === 'Pending' ? `
                <div class="order-actions">
                    <button class="btn btn-success" onclick="confirmDistributorOrder('${order.id}')">✓ Confirm Order</button>
                    <button class="btn btn-small" style="background: #f44336; color: white;" onclick="cancelDistributorOrder('${order.id}')">❌ Reject Order</button>
                </div>
            ` : ''}
            ${order.status === 'Confirmed' ? `
                <div class="order-actions">
                    <button class="btn btn-primary" onclick="shipDistributorOrder('${order.id}')">📦 Ship Order</button>
                    <button class="btn btn-small" style="background: #f44336; color: white;" onclick="cancelDistributorOrder('${order.id}')">❌ Cancel Order</button>
                </div>
            ` : ''}
            ${order.status === 'Shipped' && !order.deliveredDate ? `
                <div class="order-actions">
                    <button class="btn btn-success" onclick="receiveOrder('${order.id}')">Confirm Receipt</button>
                </div>
            ` : ''}
        </div>
    `).join('');
}

function confirmDistributorOrder(orderId) {
    const order = orders.getOrderDetails(orderId);
    if (!order) {
        showNotification('Order not found', 'error');
        return;
    }

    if (order.status !== 'Pending') {
        showNotification('❌ Only pending orders can be confirmed', 'error');
        return;
    }

    const result = orders.confirmOrder(orderId);
    if (result.success) {
        showNotification('✓ Order confirmed! You can now ship it.', 'success');
        loadMyOrders();
        loadDashboardStats();
    } else {
        showNotification(result.message || 'Failed to confirm order', 'error');
    }
}

function shipDistributorOrder(orderId) {
    const order = orders.getOrderDetails(orderId);
    if (!order) {
        showNotification('Order not found', 'error');
        return;
    }

    if (order.status !== 'Confirmed') {
        showNotification('❌ Only confirmed orders can be shipped', 'error');
        return;
    }

    const result = orders.shipOrder(orderId);
    if (result.success) {
        showNotification('📦 Order shipped! Awaiting delivery confirmation.', 'success');
        loadMyOrders();
        loadDashboardStats();
    } else {
        showNotification(result.message || 'Failed to ship order', 'error');
    }
}

function receiveOrder(orderId) {
    const result = orders.deliverOrder(orderId);
    if (result.success) {
        showNotification('Order received and confirmed', 'success');
        loadMyOrders();
        loadInventory();
        loadDashboardStats();
    } else {
        showNotification('Failed to confirm receipt', 'error');
    }
}

function cancelDistributorOrder(orderId) {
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
        loadMyOrders();
    } else {
        showNotification('❌ ' + (result.message || 'Failed to cancel order'), 'error');
    }
}

function loadInventory() {
    distributorOrders = orders.getBuyerOrders();
    
    // Build inventory from delivered orders
    distributorInventory = distributorOrders
        .filter(o => o.status === 'Delivered' || o.status === 'Completed')
        .map(order => ({
            ...order,
            id: 'INV_' + order.id,
            type: 'inventory'
        }));

    console.log('Inventory loaded:', distributorInventory.length, 'items');

    const inventoryList = document.getElementById('inventoryList');

    if (distributorInventory.length === 0) {
        inventoryList.innerHTML = '<p class="empty-state">No inventory yet. Purchase and receive orders to build inventory!</p>';
        return;
    }

    inventoryList.innerHTML = distributorInventory.map(item => `
        <div class="product-card">
            <div class="product-header">
                <h4>${item.productName}</h4>
                <span class="status-badge status-available">In Stock</span>
            </div>
            <div class="product-details">
                <p><strong>From Farmer:</strong> ${item.farmerName}</p>
                <p><strong>Original Quantity:</strong> ${item.quantity} kg</p>
                <p><strong>Cost per kg:</strong> ₹${item.unitPrice}</p>
                <p><strong>Total Cost:</strong> ₹${item.totalPrice.toLocaleString()}</p>
                <p><strong>Order ID:</strong> ${item.smartContractId}</p>
                <p><strong>Product ID:</strong> ${item.productId}</p>
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem; border-top: 1px solid #e0e0e0; padding-top: 0.5rem;">Received on ${new Date(item.deliveredDate || item.orderDate).toLocaleDateString()}</p>
            </div>
            <div class="product-actions">
                <button class="btn btn-small" onclick="viewInventoryDetails('${item.id}')">📋 View Details</button>
                <button class="btn btn-small" onclick="alert('Sell to consumers or other distributors feature coming soon!')">List for Sale</button>
            </div>
        </div>
    `).join('');
}

function loadBlockchainTransactions() {
    const allTransactions = products.getAllBlockchainTransactions();
    const distributorTransactions = allTransactions.filter(txn => 
        distributorOrders.some(o => o.productId === txn.productId)
    );
    
    displayBlockchainTransactions(distributorTransactions);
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
    document.getElementById('profileLocation').textContent = user.address;
    document.getElementById('profileFactoryName').textContent = user.factoryName || 'Not specified';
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
    searchInput.addEventListener('input', function() {
        const query = this.value.toLowerCase();
        const allProducts = products.getAllProducts();
        const filtered = allProducts.filter(p => 
            // apply same marketplace restrictions: only available raw farmer produce
            (p.status === 'Available' && p.quantity > 0 && (p.farmerId || p.sellerRole === 'farmer')) &&
            // perform search on name, farm or farmer
            (p.name.toLowerCase().includes(query) || p.farmName.toLowerCase().includes(query) || p.farmerName.toLowerCase().includes(query))
        );

        const marketplaceProducts = document.getElementById('marketplaceProducts');
        if (filtered.length === 0) {
            marketplaceProducts.innerHTML = '<p class="empty-state">No products match your search</p>';
        } else {
            marketplaceProducts.innerHTML = filtered.map(product => `
                <div class="product-card">
                    <div class="product-header">
                        <h4>${product.name}</h4>
                        <span class="status-badge status-available">Available</span>
                    </div>
                    <div class="product-details">
                        <p class="category-badge">${product.category}</p>
                        <p><strong>Farm:</strong> ${product.farmName}</p>
                        <p><strong>Farmer:</strong> ${product.farmerName}</p>
                        <p><strong>Location:</strong> ${product.location}</p>
                        <p><strong>Available:</strong> ${product.quantity} kg</p>
                        <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                        <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
                    </div>
                    <div class="product-actions">
                        <button class="btn btn-primary btn-small" onclick="openBuyDialog('${product.id}', '${product.name.replace(/'/g, "\\'")}', ${product.quantity}, ${product.pricePerUnit}, '${product.farmerName.replace(/'/g, "\\'")}')">Purchase</button>
                        <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">View Blockchain</button>
                    </div>
                </div>
            `).join('');
        }
    });
}

function setupOrderFormListeners() {
    const quantityInput = document.getElementById('orderQuantity');
    const totalCostDisplay = document.getElementById('totalCost');
    
    if (quantityInput) {
        quantityInput.addEventListener('input', function() {
            if (window.currentOrderProduct && this.value) {
                const quantity = parseFloat(this.value);
                if (quantity > 0) {
                    const totalCost = quantity * window.currentOrderProduct.unitPrice;
                    const walletBalance = currentUser.wallet.balance;
                    const statusText = walletBalance >= totalCost 
                        ? `Total: ₹${totalCost.toLocaleString()}` 
                        : `Total: ₹${totalCost.toLocaleString()} (Insufficient balance: ₹${walletBalance.toLocaleString()})`;
                    totalCostDisplay.textContent = statusText;
                    totalCostDisplay.style.color = walletBalance >= totalCost ? '#27ae60' : '#e74c3c';
                } else {
                    totalCostDisplay.textContent = '';
                }
            }
        });
    }
}

// My Products functionality for distributors
function loadMyProducts() {
    const allMyProducts = products.getFarmerProducts(); // Get all products
    const manufacturedProducts = allMyProducts.filter(p => p.category === 'Manufactured');

    // Load Manufactured Products
    const manufacturedContainer = document.getElementById('myManufacturedProducts');
    if (!manufacturedContainer) return; // Safety check
    
    if (manufacturedProducts.length === 0) {
        manufacturedContainer.innerHTML = '<p class="empty-state">No manufactured products yet</p>';
    } else {
        manufacturedContainer.innerHTML = manufacturedProducts.map(product => `
            <div class="product-card">
                <div class="product-header">
                    <h4>${product.name}</h4>
                    <span class="status-badge status-${product.status.toLowerCase()}">${product.status}</span>
                    <span class="product-type-badge Manufactured">🏭 Manufactured</span>
                </div>
                <div class="product-details">
                    <p class="category-badge">${product.category}</p>
                    <p><strong>Factory:</strong> ${product.manufacturerAddress || product.location}</p>
                    <p><strong>Batch Size:</strong> ${product.quantity} kg</p>
                    <p><strong>Manufacturing Date:</strong> ${product.manufacturingDate ? new Date(product.manufacturingDate).toLocaleDateString() : 'N/A'}</p>
                    <p><strong>Cost:</strong> ₹${product.manufacturingCost?.toLocaleString() || 'N/A'}</p>
                    <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
                    <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
                </div>
                <div class="product-actions">
                    <button class="btn btn-small" onclick="viewManufacturingDetails('${product.id}')">View Details</button>
                    <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">Blockchain</button>
                </div>
            </div>
        `).join('');
    }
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
                    ${product.harvestingDate ? `<p><strong>Procurement Date:</strong> ${new Date(product.harvestingDate).toLocaleDateString()}</p>` : ''}
                    ${product.latitude && product.longitude ? `<p><strong>Coordinates:</strong> ${product.latitude.toFixed(4)}, ${product.longitude.toFixed(4)}</p>` : ''}
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="productImagePreview-${product.id}"></div>
                    <div id="productQrPreview-${product.id}" style="margin-top: 0.5rem;"></div>
                </div>
            </div>
            
            <div style="margin-top: 1rem;">
                <h5>Description</h5>
                <p style="color: #666; line-height: 1.5;">${product.description}</p>
            </div>
        </div>`;

    // Add image if exists
    if (product.image) {
        html += `
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Image</h4>
            <img src="${product.image}" alt="${product.name}" style="max-width: 100%; max-height: 300px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        </div>`;
    }

    // Add certificates if any
    if (product.certifications && product.certifications.length > 0) {
        html += `
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Quality Certificates</h4>
            <div style="display: flex; flex-wrap: wrap; gap: 1rem;">`;
        
        product.certifications.forEach(cert => {
            html += `
                <div style="border: 1px solid #e0e0e0; border-radius: 8px; padding: 1rem; background: #f9f9f9;">
                    <p><strong>Inspector:</strong> ${cert.inspectorName}</p>
                    <p><strong>Certificate:</strong> ${cert.certificateNumber}</p>
                    <p><strong>Date:</strong> ${new Date(cert.addedAt).toLocaleDateString()}</p>
                    <button class="btn btn-small" onclick="viewCertificate('${cert.data}')">View Certificate</button>
                </div>`;
        });
        
        html += `</div></div>`;
    }

    html += `</div>`;

    const productDetailsView = document.getElementById('productDetailsView');
    productDetailsView.innerHTML = html;
    productDetailsView.style.display = 'block';

    // Generate QR code for this product
    setTimeout(() => {
        generateProductQRCode(productId, `productQrPreview-${product.id}`);
        if (product.image) {
            displayImage(product.image, `productImagePreview-${product.id}`);
        }
    }, 100);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', initDistributorDashboard);

// Manufacturing functionality
let selectedRawMaterials = [];

function openRawMaterialSelector() {
    const allProducts = products.getAllProducts();
    const availableProducts = allProducts.filter(p => p.status === 'Available' && p.quantity > 0);
    
    const rawMaterialsGrid = document.getElementById('rawMaterialsGrid');
    rawMaterialsGrid.innerHTML = availableProducts.map(product => `
        <div class="product-card">
            <div class="product-header">
                <h4>${product.name}</h4>
                <span class="status-badge status-available">Available</span>
            </div>
            <div class="product-details">
                <p class="category-badge">${product.category}</p>
                <p><strong>Farm:</strong> ${product.farmName}</p>
                <p><strong>Available:</strong> ${product.quantity} kg</p>
                <p><strong>Price:</strong> ₹${product.pricePerUnit}/kg</p>
            </div>
            <div class="product-actions">
                <div class="form-row" style="margin-bottom: 0.5rem;">
                    <input type="number" id="qty-${product.id}" placeholder="Quantity (kg)" min="1" max="${product.quantity}" style="width: 120px; padding: 0.5rem; border: 1px solid #e0e0e0; border-radius: 4px;">
                </div>
                <button class="btn btn-small" onclick="addToRawMaterials('${product.id}', '${product.name.replace(/'/g, "\\'")}', ${product.pricePerUnit})">Add to Manufacturing</button>
            </div>
        </div>
    `).join('');

    const modal = document.getElementById('rawMaterialModal');
    modal.classList.remove('modal-hidden');
    modal.classList.add('modal-visible');
}

function closeRawMaterialModal() {
    const modal = document.getElementById('rawMaterialModal');
    modal.classList.add('modal-hidden');
    modal.classList.remove('modal-visible');
}

function filterRawMaterials() {
    const searchTerm = document.getElementById('rawMaterialSearch').value.toLowerCase();
    const productCards = document.querySelectorAll('#rawMaterialsGrid .product-card');
    
    productCards.forEach(card => {
        const productName = card.querySelector('h4').textContent.toLowerCase();
        const farmName = card.querySelector('p strong').nextSibling.textContent.toLowerCase();
        
        if (productName.includes(searchTerm) || farmName.includes(searchTerm)) {
            card.style.display = 'block';
        } else {
            card.style.display = 'none';
        }
    });
}

function addToRawMaterials(productId, productName, unitPrice) {
    const quantityInput = document.getElementById(`qty-${productId}`);
    const quantity = parseInt(quantityInput.value);
    
    if (!quantity || quantity <= 0) {
        showNotification('Please enter a valid quantity', 'error');
        return;
    }

    // Check if already added
    const existingIndex = selectedRawMaterials.findIndex(m => m.id === productId);
    if (existingIndex >= 0) {
        selectedRawMaterials[existingIndex].quantity += quantity;
    } else {
        selectedRawMaterials.push({
            id: productId,
            name: productName,
            quantity: quantity,
            unitPrice: unitPrice,
            totalCost: quantity * unitPrice
        });
    }
    
    updateRawMaterialsDisplay();
    showNotification(`Added ${quantity}kg of ${productName} to manufacturing`, 'success');
}

function updateRawMaterialsDisplay() {
    const rawMaterialsList = document.getElementById('rawMaterialsList');
    
    if (selectedRawMaterials.length === 0) {
        rawMaterialsList.innerHTML = '<p style="color: #666; margin: 0;">No raw materials selected</p>';
        return;
    }

    const totalCost = selectedRawMaterials.reduce((sum, material) => sum + material.totalCost, 0);
    
    rawMaterialsList.innerHTML = `
        <div style="margin-bottom: 1rem;">
            <h5>Selected Raw Materials:</h5>
            ${selectedRawMaterials.map(material => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem; background: #f9f9f9; border-radius: 4px; margin-bottom: 0.5rem;">
                    <div>
                        <strong>${material.name}</strong> - ${material.quantity}kg @ ₹${material.unitPrice}/kg
                    </div>
                    <div>
                        <span>₹${material.totalCost.toLocaleString()}</span>
                        <button class="btn btn-small" onclick="removeRawMaterial('${material.id}')" style="margin-left: 0.5rem; background: #e74c3c; color: white;">×</button>
                    </div>
                </div>
            `).join('')}
        </div>
        <div style="border-top: 1px solid #e0e0e0; padding-top: 0.5rem;">
            <strong>Total Raw Material Cost: ₹${totalCost.toLocaleString()}</strong>
        </div>
    `;
}

function removeRawMaterial(productId) {
    selectedRawMaterials = selectedRawMaterials.filter(m => m.id !== productId);
    updateRawMaterialsDisplay();
}

function confirmRawMaterialSelection() {
    closeRawMaterialModal();
}

// Manufacturing form submission
document.addEventListener('DOMContentLoaded', function() {
    const manufactureForm = document.getElementById('manufactureProductForm');
    if (manufactureForm) {
        manufactureForm.addEventListener('submit', function(e) {
            e.preventDefault();

            if (selectedRawMaterials.length === 0) {
                showNotification('Please select at least one raw material', 'error');
                return;
            }

            const name = document.getElementById('manufacturedName').value.trim();
            const quantity = parseInt(document.getElementById('manufacturedQuantity').value);
            const price = parseInt(document.getElementById('manufacturedPrice').value);
            const manufacturingDate = document.getElementById('manufacturingDate').value;
            const process = document.getElementById('manufacturingProcess').value.trim();

            // Handle file inputs
            const imageFile = document.getElementById('manufacturedImage').files[0];
            const certFile = document.getElementById('manufacturingCertificate').files[0];

            // Get quality parameters
            const qualityParams = [];
            if (document.getElementById('organic').checked) qualityParams.push('Organic');
            if (document.getElementById('nonGMO').checked) qualityParams.push('Non-GMO');
            if (document.getElementById('halal').checked) qualityParams.push('Halal');
            if (document.getElementById('kosher').checked) qualityParams.push('Kosher');
            if (document.getElementById('vegan').checked) qualityParams.push('Vegan');

            (async () => {
                let imageBase64 = '';
                if (imageFile) {
                    try {
                        imageBase64 = await fileToBase64(imageFile);
                        displayImage(imageBase64, 'manufacturedImagePreview');
                    } catch (err) {
                        console.error('Image conversion failed', err);
                        showNotification('Error processing image', 'error');
                    }
                }

                let certBase64 = null;
                if (certFile) {
                    try {
                        certBase64 = await fileToBase64(certFile);
                        displayCertificate(certBase64, 'manufacturingCertPreview');
                    } catch (err) {
                        console.error('Certificate conversion failed', err);
                    }
                }

                try {
                    // Create manufactured product
                    const manufacturedProduct = {
                        name: name,
                        quantity: quantity,
                        pricePerUnit: price,
                        category: 'Manufactured',
                        description: `Manufactured product using: ${selectedRawMaterials.map(m => m.name).join(', ')}. ${process}`,
                        image: imageBase64,
                        manufacturingDate: manufacturingDate,
                        rawMaterials: selectedRawMaterials,
                        qualityParameters: qualityParams,
                        manufacturingProcess: process
                    };

                    const result = products.addManufacturedProduct(manufacturedProduct);

                    if (result.success) {
                        const newId = result.productId;
                        
                        // Add manufacturing certificate if uploaded
                        if (certBase64) {
                            products.addProductCertificate(newId, certBase64, (currentUser.name || 'Manufacturer'), `MANUFACTURING_CERT_${Date.now()}`);
                        }

                        // Generate QR and show preview
                        generateProductQRCode(newId, 'manufacturedQrPreview');

                        showNotification('🏭 Manufactured product added to blockchain successfully!', 'success');
                        
                        // Reset form
                        manufactureForm.reset();
                        selectedRawMaterials = [];
                        updateRawMaterialsDisplay();
                        document.getElementById('manufacturedImagePreview').innerHTML = '';
                        document.getElementById('manufacturingCertPreview').innerHTML = '';
                        
                        // Refresh displays
                        loadMyProducts();
                        loadManufacturingHistory();
                        loadMarketplace();
                    } else {
                        showNotification('❌ Failed to manufacture product: ' + (result.message || 'Unknown error'), 'error');
                    }
                } catch (err) {
                    if (err.name === 'QuotaExceededError') {
                        showNotification('⚠️ Storage full! Please delete some old products or clear cache.', 'error');
                        console.error('localStorage quota exceeded. Try clearing old data.', err);
                    } else {
                        showNotification('❌ Error: ' + err.message, 'error');
                        console.error('Error manufacturing product:', err);
                    }
                }
            })();
        });
    }
});

function loadManufacturingHistory() {
    const allProducts = products.getAllProducts();
    const manufacturedProducts = allProducts.filter(p => p.manufacturerId === currentUser.id);
    
    const historyDiv = document.getElementById('manufacturingHistory');
    
    if (manufacturedProducts.length === 0) {
        historyDiv.innerHTML = '<p class="empty-state">No manufacturing operations yet</p>';
        return;
    }

    historyDiv.innerHTML = manufacturedProducts.map(product => `
        <div class="order-item">
            <div class="order-header">
                <h4>${product.name}</h4>
                <span class="status-badge status-${product.status.toLowerCase()}">${product.status}</span>
            </div>
            <div class="order-details">
                <p><strong>Batch Size:</strong> ${product.quantity} kg</p>
                <p><strong>Manufacturing Date:</strong> ${new Date(product.manufacturingDate).toLocaleDateString()}</p>
                <p><strong>Raw Materials Cost:</strong> ₹${product.manufacturingCost?.toLocaleString() || 'N/A'}</p>
                <p><strong>Selling Price:</strong> ₹${product.pricePerUnit}/kg</p>
                <p><strong>Quality:</strong> ${product.qualityParameters?.join(', ') || 'Standard'}</p>
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">${product.description}</p>
            </div>
            <div class="order-actions">
                <button class="btn btn-small" onclick="viewManufacturingDetails('${product.id}')">View Details</button>
                <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">Blockchain</button>
            </div>
        </div>
    `).join('');
}

function viewManufacturingDetails(productId) {
    const product = products.getProductDetails(productId);
    
    let html = `<div class="result-card" style="background: linear-gradient(135deg, #f0f8f9 0%, #e0f2f7 100%); padding: 2rem; border-radius: 8px; border: 2px solid var(--primary-color);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h3 style="color: var(--primary-color); margin: 0;">🏭 ${product.name}</h3>
            <button class="btn btn-small" onclick="document.getElementById('productDetailsView').style.display='none'" style="background: #f0f0f0; color: #333;">✕ Close</button>
        </div>
        
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Manufacturing Details</h4>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <div style="flex: 1;">
                    <p><strong>Batch Size:</strong> ${product.quantity} kg</p>
                    <p><strong>Manufacturing Date:</strong> ${new Date(product.manufacturingDate).toLocaleDateString()}</p>
                    <p><strong>Raw Materials Cost:</strong> ₹${product.manufacturingCost?.toLocaleString() || 'N/A'}</p>
                    <p><strong>Selling Price:</strong> ₹${product.pricePerUnit}/kg</p>
                    <p><strong>Profit Margin:</strong> ${product.profitMargin?.toFixed(2) || 'N/A'}%</p>
                    <p><strong>Quality Parameters:</strong> ${product.qualityParameters?.join(', ') || 'Standard'}</p>
                </div>
                <div style="width: 280px; text-align: center;">
                    <div id="manufacturingImagePreview-${product.id}"></div>
                    <div id="manufacturingQrPreview-${product.id}" style="margin-top: 0.5rem;"></div>
                </div>
            </div>
            
            <div style="margin-top: 1rem;">
                <h5>Manufacturing Process</h5>
                <p style="color: #666; line-height: 1.5;">${product.manufacturingProcess || 'Not specified'}</p>
            </div>
        </div>`;

    // Add raw materials breakdown
    if (product.rawMaterials && product.rawMaterials.length > 0) {
        html += `
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Raw Materials Used</h4>
            <div style="display: flex; flex-wrap: wrap; gap: 1rem;">`;
        
        product.rawMaterials.forEach(material => {
            html += `
                <div style="border: 1px solid #e0e0e0; border-radius: 8px; padding: 1rem; background: #f9f9f9; min-width: 200px;">
                    <p><strong>${material.name}</strong></p>
                    <p>Quantity: ${material.quantity} kg</p>
                    <p>Cost: ₹${material.totalCost.toLocaleString()}</p>
                </div>`;
        });
        
        html += `</div></div>`;
    }

    // Add image if exists
    if (product.image) {
        html += `
        <div style="background: white; padding: 1.5rem; border-radius: 8px; margin-bottom: 1rem;">
            <h4>Product Image</h4>
            <img src="${product.image}" alt="${product.name}" style="max-width: 100%; max-height: 300px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        </div>`;
    }

    html += `</div>`;

    const productDetailsView = document.getElementById('productDetailsView');
    productDetailsView.innerHTML = html;
    productDetailsView.style.display = 'block';

    // Generate QR code and display image
    setTimeout(() => {
        generateProductQRCode(productId, `manufacturingQrPreview-${product.id}`);
        if (product.image) {
            displayImage(product.image, `manufacturingImagePreview-${product.id}`);
        }
    }, 100);
}
