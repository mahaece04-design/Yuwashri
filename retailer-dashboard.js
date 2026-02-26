// Retailer Dashboard Logic

// Ensure a demo retailer exists and is logged in for local testing
function safeString(value, fallback = '') {
    if (typeof value === 'string' && value !== null && value !== undefined) {
        return value.replace(/'/g, "\\'");
    }
    if (typeof fallback === 'string' && fallback !== null && fallback !== undefined) {
        return fallback.replace(/'/g, "\\'");
    }
    return '';
}
document.addEventListener('DOMContentLoaded', function() {
    try {
        if (typeof auth !== 'undefined' && typeof auth.ensureDemoRetailer === 'function') {
            auth.ensureDemoRetailer();
        }
    } catch (e) {
        console.warn('Could not ensure demo retailer:', e);
    }

    // Check login status after ensuring demo retailer
    if (!auth.isLoggedIn() || auth.getCurrentUser().role !== 'retailer') {
        window.location.href = 'login.html';
        return;
    }
    
    // Initialize dashboard
    initRetailerDashboard();
});

// Note: Login check is performed in DOMContentLoaded above
const currentUser = auth.getCurrentUser && auth.getCurrentUser() ? auth.getCurrentUser() : null;
let retailerOrders = [];
let retailerInventory = [];

// Initialize dashboard
function initRetailerDashboard() {
    loadDashboardStats();
    loadMarketplace();
    loadMyOrders();
    loadInventory();
    loadAddProductForm();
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
    retailerOrders = orders.getBuyerOrders();
    
    const pendingOrders = retailerOrders.filter(o => o.status === 'Pending').length;
    const totalOrders = retailerOrders.length;
    const walletBalance = currentUser.wallet.balance;

    // calculate sales (orders where retailer acted as seller)
    const salesOrders = orders.getRetailerSales ? orders.getRetailerSales() : [];
    const totalSales = salesOrders.length;
    
    let totalSpent = 0;
    currentUser.wallet.transactions.forEach(txn => {
        if (txn.type === 'debit') {
            totalSpent += txn.amount;
        }
    });

    document.getElementById('totalOrders').textContent = totalOrders;
    if (document.getElementById('totalSales')) {
        document.getElementById('totalSales').textContent = totalSales;
    }
    document.getElementById('pendingOrders').textContent = pendingOrders;
    document.getElementById('walletBalance').textContent = '₹' + walletBalance.toLocaleString();
    document.getElementById('totalSpent').textContent = '₹' + totalSpent.toLocaleString();

    // Load recent orders
    const recentOrders = retailerOrders.slice(-5).reverse();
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
    console.log('All products:', allProducts);
    console.log('Number of products:', allProducts.length);
    
    // ✅ RETAILER ONLY VIEWS MANUFACTURED PRODUCTS
    // Filter to show ONLY products from Manufacturer/Distributor (productType = 'distributor')
    // AND manufactured products (category = 'Manufactured')
    const availableProducts = allProducts.filter(p => 
        p.status === 'Available' && 
        p.quantity > 0 && 
        ((p.category === 'Manufactured' && p.manufacturerId) || p.productType === 'distributor')
    );
    
    console.log('Available products after filtering:', availableProducts);
    console.log('Number of available products:', availableProducts.length);
    
    const marketplaceProducts = document.getElementById('marketplaceProducts');
    
    if (availableProducts.length === 0) {
        marketplaceProducts.innerHTML = '<p class="empty-state">No manufactured products available. Check back soon!</p>';
        return;
    }

    marketplaceProducts.innerHTML = availableProducts.map(product => {
        // Handle different product types
        let producerName = 'Unknown Producer', producerLabel = 'Producer', locationName = 'Unknown', locationLabel = 'Location', dateLabel = 'Date', dateValue = 'N/A';
        
        if (product.sellerRole === 'retailer') {
            producerName = product.sellerName || 'Unknown Retailer';
            producerLabel = 'Retailer';
            locationName = product.location || 'Unknown';
            locationLabel = 'Store';
            dateLabel = 'Listed Date';
            dateValue = product.createdAt ? new Date(product.createdAt).toLocaleDateString() : 'N/A';
        } else if (product.productType === 'distributor') {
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
                <span class="product-type-badge ${product.productType || 'farmer'}">${product.productType === 'distributor' ? '🏪 Distributor' : product.category === 'Manufactured' ? '🏭 Manufactured' : '🌾 Farmer'}</span>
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
                <button class="btn btn-small" onclick="viewProductDetails('${product.id}')">📋 View Details</button>
                <button class="btn btn-primary btn-small" onclick="openBuyDialog('${product.id}', '${safeString(product.name, 'Unknown Product')}', ${product.quantity}, ${product.pricePerUnit}, '${safeString(producerName, 'Unknown Producer')}')">Purchase</button>
            </div>
        </div>
    `}).join('');
}

function openBuyDialog(productId, productName, availableQty, unitPrice, farmerName) {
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

    // Create order
    const result = orders.createOrder(
        window.currentOrderProduct.id, 
        quantity, 
        'retailer', 
        deliveryAddress,
        phoneNumber
    );

    if (result.success) {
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
        showNotification(result.message || 'Failed to place order', 'error');
    }
}

function viewProductBlockchain(productId) {
    const blockchain = products.getProductBlockchain(productId);
    switchTab(null, 'blockchain');
    displayBlockchainForProduct(productId);
}

function loadMyOrders() {
    const buyerOrders = orders.getBuyerOrders();
    const salesOrders = orders.getRetailerSales ? orders.getRetailerSales() : [];
    const myOrdersList = document.getElementById('myOrdersList');

    // Display buyer orders
    let html = '';
    if (buyerOrders.length === 0) {
        html += '<p class="empty-state">No orders placed yet</p>';
    } else {
        html += '<h4>Your Purchases</h4>';
        html += buyerOrders.map(order => `
            <div class="order-card">
                <div class="order-header">
                    <h3>${order.productName}</h3>
                    <span class="blockchain-badge">⛓️ ${order.blockchainConfirmed ? 'Confirmed' : 'Pending'}</span>
                </div>
                <div class="order-details">
                    <div class="detail-row">
                        <span>Farmer:</span>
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
                    <div class="detail-row">`).join('');
    }

    // Display sales orders if any
    if (salesOrders && salesOrders.length > 0) {
        html += '<h4 style="margin-top:2rem;">Products Sold to Consumers</h4>';
        html += salesOrders.map(order => `
            <div class="order-card">
                <div class="order-header">
                    <h3>${order.productName}</h3>
                    <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
                <div class="order-details">
                    <div class="detail-row">
                        <span>Buyer:</span>
                        <strong>${order.buyerName}</strong>
                    </div>
                    <div class="detail-row">
                        <span>Quantity:</span>
                        <strong>${order.quantity} kg @ ₹${order.unitPrice}/kg</strong>
                    </div>
                    <div class="detail-row">
                        <span>Total:</span>
                        <strong>₹${order.totalPrice.toLocaleString()}</strong>
                    </div>
                    <div class="detail-row">
                        <span>Date:</span>
                        <span>${new Date(order.orderDate).toLocaleDateString()}</span>
                    </div>
                </div>
                <!-- action buttons for retailer sales -->
                <div class="order-actions">
                    ${order.status === 'Pending' ? `
                        <button class="btn btn-success" onclick="confirmRetailerSale('${order.id}')">✓ Confirm Order</button>
                        <button class="btn btn-small" style="background: #f44336; color: white;" onclick="cancelRetailerOrder('${order.id}')">❌ Reject Order</button>
                    ` : ''}
                    ${order.status === 'Confirmed' ? `
                        <button class="btn btn-primary" onclick="shipRetailerSale('${order.id}')">📦 Ship Order</button>
                        <button class="btn btn-small" style="background: #f44336; color: white;" onclick="cancelRetailerOrder('${order.id}')">❌ Cancel Order</button>
                    ` : ''}
                    ${order.status === 'Shipped' && !order.deliveredDate ? `
                        <button class="btn btn-success" onclick="deliverRetailerSale('${order.id}')">📥 Mark Delivered</button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    myOrdersList.innerHTML = html;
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

// --- Retailer sale management helpers ---
function confirmRetailerSale(orderId) {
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
        showNotification('✓ Sale confirmed! Payment has been processed.', 'success');
        loadMyOrders();
        loadDashboardStats();
    } else {
        showNotification(result.message || 'Failed to confirm sale', 'error');
    }
}

function shipRetailerSale(orderId) {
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
        showNotification('📦 Sale marked as shipped.', 'success');
        loadMyOrders();
        loadDashboardStats();
    } else {
        showNotification(result.message || 'Failed to ship sale', 'error');
    }
}

function deliverRetailerSale(orderId) {
    const result = orders.deliverOrder(orderId);
    if (result.success) {
        showNotification('✅ Sale marked as delivered.', 'success');
        loadMyOrders();
        loadDashboardStats();
    } else {
        showNotification('Failed to mark delivery', 'error');
    }
}

function cancelRetailerOrder(orderId) {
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
    retailerOrders = orders.getBuyerOrders();
    
    // Build inventory from delivered orders; track remainingQuantity for resale
    retailerInventory = retailerOrders
        .filter(o => o.status === 'Delivered' || o.status === 'Completed')
        .map(order => ({
            ...order,
            remainingQuantity: order.remainingQuantity !== undefined ? order.remainingQuantity : order.quantity,
            id: 'INV_' + order.id,
            type: 'inventory'
        }));

    const inventoryList = document.getElementById('inventoryList');

    if (retailerInventory.length === 0) {
        inventoryList.innerHTML = '<p class="empty-state">No inventory yet. Purchase and receive orders to build inventory!</p>';
        return;
    }

    inventoryList.innerHTML = retailerInventory.map(item => `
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
                <p style="margin-top: 0.5rem; color: #666; font-size: 0.9rem; border-top: 1px solid #e0e0e0; padding-top: 0.5rem;">Received on ${new Date(item.deliveredDate || item.orderDate).toLocaleDateString()}</p>
            </div>
            <div class="product-actions">
                <button class="btn btn-small" onclick="openResaleDialog('${item.id}', ${item.remainingQuantity}, ${item.unitPrice})">List for Sale</button>
            </div>
        </div>
    `).join('');
}

// Prompt retailer to list a portion of inventory for sale
function openResaleDialog(orderId, maxQty, unitPrice) {
    const order = orders.getOrderDetails(orderId);
    if (!order) {
        showNotification('Order not found', 'error');
        return;
    }
    const remaining = order.remainingQuantity !== undefined ? order.remainingQuantity : order.quantity;
    let qty = prompt(`Enter quantity to list for resale (max ${remaining} kg):`, remaining);
    qty = parseFloat(qty);
    if (isNaN(qty) || qty <= 0 || qty > remaining) {
        showNotification('Invalid quantity', 'error');
        return;
    }
    let price = prompt('Enter selling price per kg (₹):', unitPrice);
    price = parseFloat(price);
    if (isNaN(price) || price <= 0) {
        showNotification('Invalid price', 'error');
        return;
    }

    // create a new product listing as retailer
    const result = products.addProduct(order.productName + ' (Retail)', qty, price, 'Retail', `Resale from order ${order.id}`, order.productImage || '');
    if (result.success) {
        showNotification('✅ Product listed for resale!', 'success');
        // store reference to original product for provenance
        const newProd = products.getProductDetails(result.productId);
        if (newProd) {
            newProd.sourceProductId = order.productId;
            newProd.sourceOrderId = order.id; // link back to retailer inventory order
            // also copy some original metadata if available
            const orig = products.getProductDetails(order.productId);
            if (orig) {
                newProd.farmName = orig.farmName;
                newProd.farmerName = orig.farmerName;
                newProd.distributorName = orig.distributorName;
                newProd.manufacturerName = orig.manufacturerName;
            }
            localStorage.setItem('products', JSON.stringify(products.products));
        }

        // Also add this resale listing into retailer_products table so stock tracking works
        try {
            const tableKey = 'retailer_products';
            const table = JSON.parse(localStorage.getItem(tableKey) || '[]');
            const entry = {
                retailer_product_id: 'RPROD_' + Date.now(),
                retailer_id: auth.getCurrentUser().id,
                manufactured_product_id: order.productId, // original product id
                selling_price: price,
                stock_quantity: qty,
                product_id: result.productId,
                source_order_id: order.id,
                created_at: new Date().toISOString()
            };
            table.push(entry);
            localStorage.setItem(tableKey, JSON.stringify(table));
            console.log('✅ Added resale listing to retailer_products table', entry);
        } catch (err) {
            console.warn('Could not update retailer_products table for resale listing:', err);
        }

        // deduct from remaining quantity on order
        order.remainingQuantity = remaining - qty;
        if (order.remainingQuantity <= 0) {
            order.remainingQuantity = 0;
            order.status = 'Completed';
        }
        localStorage.setItem('orders', JSON.stringify(orders.orders));
        // refresh views
        loadInventory();
        loadMarketplace();
    } else {
        showNotification('Failed to list product: ' + (result.message || ''), 'error');
    }
}

function loadBlockchainTransactions() {
    const allTransactions = products.getAllBlockchainTransactions();
    const retailerTransactions = allTransactions.filter(txn => 
        retailerOrders.some(o => o.productId === txn.productId)
    );
    
    displayBlockchainTransactions(retailerTransactions);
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
        const filtered = allProducts.filter(p => {
            // match marketplace rules: available manufactured products (or with manufacturerId)
            if (!(p.status === 'Available' && p.quantity > 0 && (p.category === 'Manufactured' || p.manufacturerId))) return false;
            
            // Determine the appropriate location/producer name to search
            let searchableText = p.name.toLowerCase();
            
            if (p.sellerRole === 'retailer') {
                searchableText += ' ' + (p.sellerName || '').toLowerCase();
            }
            if (p.productType === 'distributor') {
                searchableText += ' ' + (p.distributorName || '').toLowerCase();
                searchableText += ' ' + (p.distributorAddress || '').toLowerCase();
            } else if (p.category === 'Manufactured') {
                searchableText += ' ' + (p.manufacturerName || '').toLowerCase();
                searchableText += ' ' + (p.manufacturerAddress || '').toLowerCase();
            } else {
                searchableText += ' ' + (p.farmerName || '').toLowerCase();
                searchableText += ' ' + (p.farmName || '').toLowerCase();
            }
            
            return searchableText.includes(query);
        });

        const marketplaceProducts = document.getElementById('marketplaceProducts');
        if (filtered.length === 0) {
            marketplaceProducts.innerHTML = '<p class="empty-state">No products match your search</p>';
        } else {
            marketplaceProducts.innerHTML = filtered.map(product => {
                // Handle different product types
                let producerName = 'Unknown Producer', producerLabel = 'Producer', locationName = 'Unknown', locationLabel = 'Location', dateLabel = 'Date', dateValue = 'N/A';
                
                if (product.sellerRole === 'retailer') {
                    producerName = product.sellerName || 'Unknown Retailer';
                    producerLabel = 'Retailer';
                    locationName = product.location || 'Unknown';
                    locationLabel = 'Store';
                    dateLabel = 'Listed Date';
                    dateValue = product.createdAt ? new Date(product.createdAt).toLocaleDateString() : 'N/A';
                } else if (product.productType === 'distributor') {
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
<button class="btn btn-primary btn-small"
    onclick="openBuyDialog(
        '${product.id}',
        '${safeString(product.name, "Unknown Product")}',
        ${product.quantity},
        ${product.pricePerUnit},
        '${safeString(producerName, "Unknown")}'
    )">
    Purchase
</button>
                        <button class="btn btn-small" onclick="viewProductBlockchain('${product.id}')">View Blockchain</button>
                    </div>
                </div>
            `}).join('');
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
                    const walletBalance = auth.getCurrentUser().wallet.balance;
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

// --- Retailer: Add Product (create retail listings from manufactured products) ---
function loadAddProductForm() {
    const select = document.getElementById('manufacturedSelect');
    if (!select) return;
    // populate with manufactured products
    const all = products.getAllProducts();
    const manufactured = all.filter(p => p.category === 'Manufactured' || p.manufacturerId);
    select.innerHTML = manufactured.length === 0 ? '<option value="">No manufactured products available</option>' : '<option value="">Select product...</option>' + manufactured.map(p => `<option value="${p.id}">${p.name} — ${p.manufacturerName || 'Manufacturer'} — Available: ${p.quantity} kg</option>`).join('');

    const form = document.getElementById('retailerAddProductForm');
    if (form) {
        form.removeEventListener('submit', submitRetailerProduct);
        form.addEventListener('submit', submitRetailerProduct);
    }
}

function submitRetailerProduct(e) {
    e.preventDefault();
    const manufacturedId = document.getElementById('manufacturedSelect').value;
    const price = parseFloat(document.getElementById('retailerPrice').value);
    const qty = parseFloat(document.getElementById('retailerQty').value);
    const desc = document.getElementById('retailerDesc').value.trim();

    if (!manufacturedId) return showNotification('Please select a manufactured product', 'error');
    if (!price || price <= 0) return showNotification('Enter a valid selling price', 'error');
    if (!qty || qty <= 0) return showNotification('Enter a valid stock quantity', 'error');

    const manufactured = products.getProductDetails(manufacturedId);
    if (!manufactured) return showNotification('Selected product not found', 'error');

    // Create a retail product entry via products API so marketplace shows it
    const name = manufactured.name + ' (Retail)';
    const result = products.addProduct(name, qty, price, 'Retail', desc || `Retail listing of ${manufactured.name}`, manufactured.image || '');
    if (!result || !result.success) return showNotification('Failed to create retail listing', 'error');

    // Link new product to original manufactured product for provenance
    const newProd = products.getProductDetails(result.productId);
    if (newProd) {
        newProd.sourceProductId = manufacturedId;
        newProd.sourceManufacturerId = manufactured.manufacturerId || manufactured.distributorId || null;
        newProd.manufacturerName = manufactured.manufacturerName || manufactured.distributorName || '';
        // persist
        localStorage.setItem('products', JSON.stringify(products.products));
    }

    // Maintain a retailer_products table in localStorage (simple JSON array)
    const tableKey = 'retailer_products';
    const table = JSON.parse(localStorage.getItem(tableKey) || '[]');
    const entry = {
        retailer_product_id: 'RPROD_' + Date.now(),
        retailer_id: auth.getCurrentUser().id,
        manufactured_product_id: manufacturedId,
        selling_price: price,
        stock_quantity: qty,
        product_id: result.productId,
        created_at: new Date().toISOString()
    };
    table.push(entry);
    localStorage.setItem(tableKey, JSON.stringify(table));

    showNotification('✅ Retail listing created', 'success');
    document.getElementById('retailerAddProductForm').reset();
    loadAddProductForm();
    loadMarketplace();
    loadInventory();
}

// \u2705 VIEW PRODUCT DETAILS - Show all farmer, manufacturer, blockchain details
function viewProductDetails(productId) {
    const product = products.getProductDetails(productId);
    if (!product) {
        showNotification('Product not found', 'error');
        return;
    }

    const blockchain = products.getProductBlockchain(productId);
    let detailsHtml = `<div class="details-modal-overlay" onclick="closeProductDetailsModal(event)">
        <div class="details-modal" onclick="event.stopPropagation()">
            <div class="details-modal-header">
                <h3>\ud83d\udccb Complete Product Details</h3>
                <button class="modal-close" onclick="closeProductDetailsModal()">&times;</button>
            </div>
            <div class="details-modal-body">`;

    // PRODUCT OVERVIEW
    detailsHtml += `<div class="details-section">
        <h4>\ud83d\udcca Product Overview</h4>
        <div class="details-grid">
            <div class="detail-item">
                <strong>Product Name:</strong> ${product.name}
            </div>
            <div class="detail-item">
                <strong>Category:</strong> ${product.category}
            </div>
            <div class="detail-item">
                <strong>Price per kg:</strong> \u20b9${product.pricePerUnit}
            </div>
            <div class="detail-item">
                <strong>Available Stock:</strong> ${product.quantity} kg
            </div>
            <div class="detail-item">
                <strong>Status:</strong> <span class="status-badge status-${product.status.toLowerCase()}">${product.status}</span>
            </div>
            <div class="detail-item">
                <strong>Product ID:</strong> <code>${product.id}</code>
            </div>
        </div>
        <div class="detail-item" style="margin-top: 1rem;">
            <strong>Description:</strong>
            <p style="color: #666;">${product.description}</p>
        </div>
    </div>`;

    // FARMER DETAILS (if from farmer)
    if (product.farmerName) {
        detailsHtml += `<div class="details-section">
            <h4>\ud83d\udc68\u200d\ud83c\udf3e Farmer Information</h4>
            <div class="details-grid">
                <div class="detail-item">
                    <strong>Farmer Name:</strong> ${product.farmerName}
                </div>
                <div class="detail-item">
                    <strong>Farm Name:</strong> ${product.farmName || 'N/A'}
                </div>
                <div class="detail-item">
                    <strong>Farm Location:</strong> ${product.location || 'N/A'}
                </div>
                <div class="detail-item">
                    <strong>Harvesting Date:</strong> ${product.harvestingDate ? new Date(product.harvestingDate).toLocaleDateString() : 'N/A'}
                </div>
                ${product.latitude && product.longitude ? `<div class="detail-item">
                    <strong>GPS Coordinates:</strong> ${product.latitude}, ${product.longitude}
                </div>` : ''}
            </div>
        </div>`;
    }

    // MANUFACTURER DETAILS (if manufactured product)
    if (product.manufacturerName) {
        detailsHtml += `<div class="details-section">
            <h4>\ud83c\udfed Manufacturer Information</h4>
            <div class="details-grid">
                <div class="detail-item">
                    <strong>Manufacturer Name:</strong> ${product.manufacturerName}
                </div>
                <div class="detail-item">
                    <strong>Factory Address:</strong> ${product.manufacturerAddress || product.location || 'N/A'}
                </div>
                <div class="detail-item">
                    <strong>Manufacturing Date:</strong> ${product.manufacturingDate ? new Date(product.manufacturingDate).toLocaleDateString() : 'N/A'}
                </div>
                ${product.manufacturingProcess ? `<div class="detail-item">
                    <strong>Process:</strong> ${product.manufacturingProcess}
                </div>` : ''}
                ${product.qualityParameters && product.qualityParameters.length > 0 ? `<div class="detail-item">
                    <strong>Quality Parameters:</strong> ${product.qualityParameters.join(', ')}
                </div>` : ''}
            </div>
        </div>`;
    }

    // CERTIFICATES & COMPLIANCE
    if (product.certificates && product.certificates.length > 0) {
        detailsHtml += `<div class="details-section">
            <h4>\ud83d\udcc4 Certificates & Compliance</h4>
            <div class="details-grid">`;
        product.certificates.forEach((cert, idx) => {
            detailsHtml += `<div class="detail-item">
                <strong>Certificate #${idx + 1}:</strong>
                <p>Inspector: ${cert.inspectorName}</p>
                <p>Certificate #: ${cert.certificateNumber}</p>
                <p>Date: ${new Date(cert.addedAt).toLocaleDateString()}</p>
                ${cert.data ? `<a href="${cert.data}" target="_blank" class="btn btn-small"\ud83d\udd0d View Certificate</a>` : ''}
            </div>`;
        });
        detailsHtml += `</div></div>`;
    }

    // BLOCKCHAIN HISTORY
    if (blockchain && blockchain.length > 0) {
        detailsHtml += `<div class="details-section">
            <h4>\u26d3\ufe0f Blockchain & Transaction History</h4>
            <div style="max-height: 300px; overflow-y: auto;">`;
        blockchain.reverse().forEach(txn => {
            const txnLabel = txn.type === 'PRODUCT_CREATED' ? '\ud83d\udc4b Created' :
                           txn.type === 'PRODUCT_PURCHASED' ? '\ud83d\udcc5 Purchased' :
                           txn.type === 'PRODUCT_DELIVERED' ? '\ud83d\udea6 Delivered' :
                           txn.type === 'CERTIFICATE_UPLOADED' ? '\ud83d\udcc4 Certificate Uploaded' :
                           'Transaction';
            detailsHtml += `<div style="margin-bottom: 1rem; padding: 0.8rem; background: #f9f9f9; border-left: 4px solid #37B7C3; border-radius: 4px;">
                <p><strong>${txnLabel}</strong></p>
                <p style="font-size: 0.85rem; color: #666;">Hash: <code>${txn.hash}</code></p>
                <p style="font-size: 0.85rem; color: #666;">Date: ${new Date(txn.timestamp).toLocaleDateString()}</p>
            </div>`;
        });
        detailsHtml += `</div></div>`;
    }

    // IMAGE (if available)
    if (product.image) {
        detailsHtml += `<div class="details-section">
            <h4>\ud83d\udcc8 Product Image</h4>
            <img src="${product.image}" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 1rem;">
        </div>`;
    }

    detailsHtml += `</div>
            <div class="details-modal-footer">
                <button class="btn btn-primary" onclick="openBuyDialog('${product.id}', '${safeString(product.name, 'Product')}', ${product.quantity}, ${product.pricePerUnit}, '${safeString(product.manufacturerName || product.farmerName || 'Producer', 'Unknown')}'); closeProductDetailsModal();">Purchase This Product</button>
                <button class="btn" onclick="closeProductDetailsModal();">Close</button>
            </div>
        </div>
    </div>`;

    // Inject modal into DOM
    let modalContainer = document.getElementById('productDetailsContainer');
    if (!modalContainer) {
        modalContainer = document.createElement('div');
        modalContainer.id = 'productDetailsContainer';
        document.body.appendChild(modalContainer);
    }
    modalContainer.innerHTML = detailsHtml;
    modalContainer.style.display = 'block';
}

function closeProductDetailsModal(event) {
    if (event && event.target.id !== 'productDetailsContainer') return;
    const container = document.getElementById('productDetailsContainer');
    if (container) {
        container.style.display = 'none';
        container.innerHTML = '';
    }
}
