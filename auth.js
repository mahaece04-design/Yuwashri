// Agricultural Supply Chain - Authentication & Data Management System

class AuthSystem {
    constructor() {
        this.users = JSON.parse(localStorage.getItem('users')) || {};
        this.currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
        this.products = JSON.parse(localStorage.getItem('products')) || [];
        this.transactions = JSON.parse(localStorage.getItem('transactions')) || [];
        this.orders = JSON.parse(localStorage.getItem('orders')) || [];
    }

    // User Registration
    register(email, password, name, role, address = '', farmName = '', phone = '', factoryName = '') {
        if (this.users[email]) {
            return { success: false, message: 'User already exists' };
        }

        const userId = 'USER_' + Date.now();
        this.users[email] = {
            id: userId,
            email,
            password, // In production, use bcrypt
            name,
            phone,
            role, // 'farmer', 'distributor', 'consumer', 'retailer'
            address,
            farmName,
            factoryName: role === 'distributor' ? factoryName : undefined,
            createdAt: new Date().toISOString(),
            wallet: {
                balance: role === 'farmer' ? 50000 : role === 'distributor' ? 100000 : role === 'retailer' ? 75000 : 20000,
                transactions: []
            }
        };

        localStorage.setItem('users', JSON.stringify(this.users));
        return { success: true, message: 'Registration successful', userId };
    }

    // User Login
    login(email, password) {
        const user = this.users[email];
        
        if (!user || user.password !== password) {
            return { success: false, message: 'Invalid credentials' };
        }

        this.currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        return { success: true, message: 'Login successful', user };
    }

    // Logout
    logout() {
        this.currentUser = null;
        localStorage.removeItem('currentUser');
        return { success: true, message: 'Logged out successfully' };
    }

    // Check if user is logged in
    isLoggedIn() {
        return this.currentUser !== null;
    }

    // Get current user
    getCurrentUser() {
        return this.currentUser;
    }

    // Update user profile
    updateProfile(updates) {
        if (!this.currentUser) return { success: false, message: 'Not logged in' };

        const email = this.currentUser.email;
        this.users[email] = { ...this.users[email], ...updates };
        this.currentUser = this.users[email];

        localStorage.setItem('users', JSON.stringify(this.users));
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        return { success: true, message: 'Profile updated' };
    }

    // Reset password for a given email
    resetPassword(email, newPassword) {
        if (!email || !newPassword) return { success: false, message: 'Email and new password required' };
        const user = this.users[email];
        if (!user) return { success: false, message: 'User not found' };
        user.password = newPassword; // In production, hash the password
        this.users[email] = user;
        localStorage.setItem('users', JSON.stringify(this.users));
        // If currentUser is the same account, update session
        if (this.currentUser && this.currentUser.email === email) {
            this.currentUser = user;
            localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        }
        return { success: true, message: 'Password updated successfully' };
    }
}

class ProductSystem {
    constructor(authSystem) {
        this.auth = authSystem;
        this.products = JSON.parse(localStorage.getItem('products')) || [];
        this.blockchainLedger = JSON.parse(localStorage.getItem('blockchainLedger')) || [];
        
        // Add sample products if none exist
        if (this.products.length === 0) {
            this.initializeSampleProducts();
        }
    }

    initializeSampleProducts() {
        const sampleProducts = [
            {
                id: 'PROD_SAMPLE_1',
                farmerId: 'FARMER_SAMPLE_1',
                farmerName: 'Rajesh Kumar',
                farmName: 'Green Valley Farm',
                name: 'Organic Tomatoes',
                quantity: 500,
                pricePerUnit: 25,
                category: 'Vegetables',
                description: 'Fresh organic tomatoes grown without pesticides. Perfect for retail and wholesale.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                harvestingDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 2 days ago
                location: 'Mysore, Karnataka',
                latitude: 12.2958,
                longitude: 76.6394,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null
            },
            {
                id: 'PROD_SAMPLE_2',
                farmerId: 'FARMER_SAMPLE_2',
                farmerName: 'Priya Sharma',
                farmName: 'Sunrise Organics',
                name: 'Fresh Potatoes',
                quantity: 1000,
                pricePerUnit: 15,
                category: 'Vegetables',
                description: 'High-quality potatoes suitable for various culinary uses.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                harvestingDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 1 day ago
                location: 'Bangalore Rural, Karnataka',
                latitude: 12.9716,
                longitude: 77.5946,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null
            },
            {
                id: 'PROD_SAMPLE_3',
                farmerId: 'FARMER_SAMPLE_3',
                farmerName: 'Amit Singh',
                farmName: 'Golden Harvest',
                name: 'Premium Rice',
                quantity: 2000,
                pricePerUnit: 45,
                category: 'Grains',
                description: 'Premium quality basmati rice, organically grown.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                harvestingDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 3 days ago
                location: 'Hassan, Karnataka',
                latitude: 13.0068,
                longitude: 76.0996,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null
            },
            {
                id: 'DIST_PROD_SAMPLE_1',
                distributorId: 'DISTRIBUTOR_SAMPLE_1',
                distributorName: 'Global Foods Wholesale',
                distributorAddress: 'Industrial Area, Mumbai',
                name: 'Wholesale Basmati Rice',
                quantity: 5000,
                pricePerUnit: 85,
                category: 'Wholesale',
                description: 'Premium quality basmati rice, perfect for wholesale distribution. Sourced from certified suppliers.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                procurementDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 5 days ago
                location: 'Mumbai, Maharashtra',
                latitude: 19.0760,
                longitude: 72.8777,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null,
                productType: 'distributor'
            },
            {
                id: 'DIST_PROD_SAMPLE_2',
                distributorId: 'DISTRIBUTOR_SAMPLE_2',
                distributorName: 'Fresh Produce Distributors',
                distributorAddress: 'Market Complex, Delhi',
                name: 'Packaged Mixed Spices',
                quantity: 2000,
                pricePerUnit: 120,
                category: 'Packaged',
                description: 'Premium mixed spices blend, packaged for retail distribution. Includes turmeric, coriander, cumin, and more.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                procurementDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 3 days ago
                location: 'Delhi, India',
                latitude: 28.7041,
                longitude: 77.1025,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null,
                productType: 'distributor'
            },
            {
                id: 'PROD_MANUFACTURED_SAMPLE_1',
                manufacturerId: 'DISTRIBUTOR_SAMPLE_1',
                manufacturerName: 'Global Foods Manufacturing',
                manufacturerAddress: 'Industrial Area, Mumbai',
                name: 'Organic Tomato Paste',
                quantity: 200,
                pricePerUnit: 180,
                category: 'Manufactured',
                description: 'Manufactured from fresh organic tomatoes. Perfect for food processing industry.',
                status: 'Available',
                createdAt: new Date().toISOString(),
                manufacturingDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 2 days ago
                location: 'Mumbai, Maharashtra',
                latitude: 19.0760,
                longitude: 72.8777,
                image: '',
                certifications: [],
                inspections: [],
                qrCode: null,
                rawMaterials: [
                    { id: 'PROD_SAMPLE_1', name: 'Organic Tomatoes', quantity: 500, unitPrice: 25, totalCost: 12500 }
                ],
                manufacturingProcess: 'Washed, crushed, concentrated, and pasteurized using food-grade equipment.',
                qualityParameters: ['Organic', 'Vegan'],
                manufacturingCost: 12500,
                profitMargin: 28.57
            }
        ];
        
        this.products = sampleProducts;
        localStorage.setItem('products', JSON.stringify(this.products));
        
        // Log blockchain transactions for sample products
        sampleProducts.forEach(product => {
            const userId = product.farmerId || product.distributorId || product.manufacturerId || null;
            this.logBlockchainTransaction('PRODUCT_CREATED', product.id, userId, product);
        });
    }

    // Farmer adds product
    addProduct(name, quantity, pricePerUnit, category, description, imageBase64 = '', latitude = null, longitude = null, harvestingDate = null) {
        if (!this.auth.isLoggedIn()) {
            return { success: false, message: 'Not logged in' };
        }

        const user = this.auth.getCurrentUser();
        if (user.role !== 'farmer' && user.role !== 'distributor' && user.role !== 'retailer') {
            return { success: false, message: 'Only farmers, distributors or retailers can add products' };
        }

        // Determine id prefix and seller fields based on role
        let productId;
        let sellerFields = {};
        let prodCategory = category;
        if (user.role === 'farmer') {
            productId = 'PROD_' + Date.now();
            sellerFields = {
                farmerId: user.id,
                farmerName: user.name,
                farmName: user.farmName,
                harvestingDate: harvestingDate,
                latitude: latitude,
                longitude: longitude
            };
        } else if (user.role === 'distributor') {
            productId = 'DIST_PROD_' + Date.now();
            sellerFields = {
                distributorId: user.id,
                distributorName: user.name,
                distributorAddress: user.address,
                procurementDate: harvestingDate, // For distributors, this is procurement date
                latitude: latitude,
                longitude: longitude
            };
            prodCategory = category === 'Wholesale' ? 'Wholesale' : 'Distributor';
        } else if (user.role === 'retailer') {
            productId = 'RETAIL_' + Date.now();
            sellerFields = {
                sellerId: user.id,
                sellerName: user.name,
                sellerRole: 'retailer'
            };
            prodCategory = 'Retail';
        }

        const product = {
            id: productId,
            ...sellerFields,
            name,
            quantity,
            pricePerUnit,
            category: prodCategory,
            description,
            status: 'Available',
            createdAt: new Date().toISOString(),
            location: user.address,
            image: imageBase64,
            certifications: [],
            inspections: [],
            qrCode: null,
            // productType is used for display/badges
            productType: user.role === 'farmer' ? 'farmer' : user.role === 'distributor' ? 'distributor' : 'retailer'
        };

        this.products.push(product);
        localStorage.setItem('products', JSON.stringify(this.products));

        // Log blockchain transaction
        this.logBlockchainTransaction('PRODUCT_CREATED', productId, user.id, product);

        return { success: true, message: 'Product added', productId, product };
    }

    // Add product image
    addProductImage(productId, imageBase64) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        product.image = imageBase64;
        localStorage.setItem('products', JSON.stringify(this.products));
        this.logBlockchainTransaction('PRODUCT_IMAGE_UPDATED', productId, null, { imageUpdated: true });

        return { success: true, message: 'Product image updated' };
    }

    // Add product location (GPS coordinates)
    addProductLocation(productId, latitude, longitude) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        product.latitude = latitude;
        product.longitude = longitude;
        localStorage.setItem('products', JSON.stringify(this.products));
        this.logBlockchainTransaction('PRODUCT_LOCATION_UPDATED', productId, null, { latitude, longitude });

        return { success: true, message: 'Product location updated' };
    }

    // Add inspection certificate
    addProductCertificate(productId, certificateBase64, inspectorName, certificateNumber) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        const certificate = {
            id: 'CERT_' + Date.now(),
            data: certificateBase64,
            inspectorName,
            certificateNumber,
            addedAt: new Date().toISOString()
        };

        if (!product.certificates) {
            product.certificates = [];
        }
        product.certificates.push(certificate);
        
        localStorage.setItem('products', JSON.stringify(this.products));
        this.logBlockchainTransaction('CERTIFICATE_UPLOADED', productId, null, certificate);

        return { success: true, message: 'Certificate added', certificate };
    }

    // Add manufactured product (for distributors/manufacturers)
    addManufacturedProduct(manufacturedProductData) {
        if (!this.auth.isLoggedIn()) {
            return { success: false, message: 'Not logged in' };
        }

        const manufacturer = this.auth.getCurrentUser();
        if (manufacturer.role !== 'distributor') {
            return { success: false, message: 'Only distributors can manufacture products' };
        }

        const productId = 'MANUFACTURED_' + Date.now();
        const product = {
            id: productId,
            manufacturerId: manufacturer.id,
            manufacturerName: manufacturer.name,
            manufacturerAddress: manufacturer.address,
            name: manufacturedProductData.name,
            quantity: manufacturedProductData.quantity,
            pricePerUnit: manufacturedProductData.pricePerUnit,
            category: 'Manufactured',
            description: manufacturedProductData.description,
            status: 'Available',
            createdAt: new Date().toISOString(),
            manufacturingDate: manufacturedProductData.manufacturingDate,
            location: manufacturer.address,
            image: manufacturedProductData.imageBase64,
            certifications: [],
            inspections: [],
            qrCode: null,
            productType: 'distributor', // show distributor/manufacturer badge
            // Manufacturing specific fields
            rawMaterials: manufacturedProductData.rawMaterials,
            manufacturingProcess: manufacturedProductData.manufacturingProcess,
            qualityParameters: manufacturedProductData.qualityParameters,
            manufacturingCost: manufacturedProductData.rawMaterials && manufacturedProductData.rawMaterials.length > 0 
                ? manufacturedProductData.rawMaterials.reduce((sum, m) => sum + m.totalCost, 0) 
                : 0,
            profitMargin: manufacturedProductData.rawMaterials && manufacturedProductData.rawMaterials.length > 0
                ? ((manufacturedProductData.pricePerUnit * manufacturedProductData.quantity) - 
                   manufacturedProductData.rawMaterials.reduce((sum, m) => sum + m.totalCost, 0)) / 
                  (manufacturedProductData.pricePerUnit * manufacturedProductData.quantity) * 100
                : 0
        };

        this.products.push(product);
        localStorage.setItem('products', JSON.stringify(this.products));

        // Log blockchain transaction
        this.logBlockchainTransaction('PRODUCT_MANUFACTURED', productId, manufacturer.id, product);

        return { success: true, message: 'Manufactured product added', productId, product };
    }

    // Get all products
    getAllProducts() {
        return this.products;
    }

    // Get farmer's products
    getFarmerProducts() {
        if (!this.auth.isLoggedIn()) return [];
        const user = this.auth.getCurrentUser();
        if (user.role === 'farmer') {
            return this.products.filter(p => p.farmerId === user.id);
        } else if (user.role === 'distributor') {
            return this.products.filter(p => p.distributorId === user.id || p.manufacturerId === user.id);
        }
        return [];
    }

    // Get product details
    getProductDetails(productId) {
        return this.products.find(p => p.id === productId);
    }

    // Update product status
    updateProductStatus(productId, status) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        product.status = status;
        localStorage.setItem('products', JSON.stringify(this.products));

        this.logBlockchainTransaction('PRODUCT_STATUS_UPDATED', productId, null, { status });

        return { success: true, message: 'Product status updated' };
    }

    // Add inspection record
    addInspection(productId, inspectorName, result, certificationNumber) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        const inspection = {
            id: 'INSP_' + Date.now(),
            inspectorName,
            result,
            certificationNumber,
            date: new Date().toISOString()
        };

        product.inspections.push(inspection);
        product.certifications.push(certificationNumber);
        localStorage.setItem('products', JSON.stringify(this.products));

        this.logBlockchainTransaction('INSPECTION_RECORD', productId, null, inspection);

        return { success: true, message: 'Inspection added', inspection };
    }

    // Log blockchain transaction
    logBlockchainTransaction(type, productId, userId, data) {
        const transaction = {
            id: 'TXN_' + Date.now(),
            type,
            productId,
            userId,
            timestamp: new Date().toISOString(),
            data,
            hash: this.generateHash(productId + Date.now()),
            confirmed: true
        };

        this.blockchainLedger.push(transaction);
        localStorage.setItem('blockchainLedger', JSON.stringify(this.blockchainLedger));
        return transaction;
    }

    // Generate mock hash
    generateHash(input) {
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
            const char = input.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16);
    }

    // Get blockchain history for product (include source chain if this is a resale listing)
    getProductBlockchain(productId) {
        // gather blockchain entries for the given product and relevant ancestors
        let chain = this.blockchainLedger.filter(txn => txn.productId === productId);
        const product = this.products.find(p => p.id === productId);
        if (product) {
            // if product is a resale listing, include original product history
            if (product.sourceProductId) {
                const sourceChain = this.blockchainLedger.filter(txn => txn.productId === product.sourceProductId);
                chain = chain.concat(sourceChain);
                // also recursively chains for the source
                const more = this.getProductBlockchain(product.sourceProductId);
                chain = chain.concat(more.filter(txn => txn.productId !== product.sourceProductId));
            }
            // if product has rawMaterials (manufactured items), include their history
            if (product.rawMaterials && Array.isArray(product.rawMaterials)) {
                product.rawMaterials.forEach(mat => {
                    const matChain = this.getProductBlockchain(mat.id);
                    chain = chain.concat(matChain);
                });
            }
        }
        // remove duplicate transactions by id
        const seen = new Set();
        chain = chain.filter(txn => {
            if (seen.has(txn.id)) return false;
            seen.add(txn.id);
            return true;
        });
        return chain;
    }

    // Get all blockchain transactions
    getAllBlockchainTransactions() {
        return this.blockchainLedger;
    }

    // Persist products to storage (centralized)
    saveProducts() {
        localStorage.setItem('products', JSON.stringify(this.products));
    }
}

class OrderSystem {
    constructor(authSystem, productSystem) {
        this.auth = authSystem;
        this.products = productSystem;
        this.orders = JSON.parse(localStorage.getItem('orders')) || [];
        this.users = JSON.parse(localStorage.getItem('users')) || {};
    }

    // Create order (Distributor or Consumer buys from Farmer)
    createOrder(productId, quantity, buyerType = 'distributor', deliveryAddress = '', buyerPhone = '') {
        if (!this.auth.isLoggedIn()) {
            return { success: false, message: 'Not logged in' };
        }

        const buyer = this.auth.getCurrentUser();
        const product = this.products.getProductDetails(productId);

        if (!product) {
            return { success: false, message: 'Product not found' };
        }

        if (product.quantity < quantity) {
            return { success: false, message: 'Insufficient quantity' };
        }

        const totalPrice = product.pricePerUnit * quantity;

        // determine seller information (farmer/distributor/manufacturer/retailer)
        let sellerId = null;
        let sellerName = '';
        let sellerRole = '';
        if (product.farmerId) {
            sellerId = product.farmerId;
            sellerName = product.farmerName;
            sellerRole = 'farmer';
        } else if (product.distributorId) {
            sellerId = product.distributorId;
            sellerName = product.distributorName;
            sellerRole = 'distributor';
        } else if (product.manufacturerId) {
            sellerId = product.manufacturerId;
            sellerName = product.manufacturerName;
            sellerRole = 'manufacturer';
        } else if (product.sellerId) {
            sellerId = product.sellerId;
            sellerName = product.sellerName;
            sellerRole = product.sellerRole || 'retailer';
        }


        const order = {
            id: 'ORD_' + Date.now(),
            productId,
            productName: product.name,
            sellerId,
            sellerName,
            sellerRole,
            farmerId: sellerId,      // preserved for compatibility
            farmerName: sellerName,
            buyerId: buyer.id,
            buyerName: buyer.name,
            buyerPhone: buyerPhone || buyer.phone,
            buyerRole: buyer.role,
            quantity,
            unitPrice: product.pricePerUnit,
            totalPrice,
            status: 'Pending', // Pending, Confirmed, Processing, Shipped, Delivered, Completed
            orderDate: new Date().toISOString(),
            smartContractId: 'SC_' + Date.now(),
            blockchainConfirmed: false,
            transactionHash: null,
            deliveryAddress: deliveryAddress,
            deliveryDate: null,
            productImage: product.image,
            productLocation: {
                latitude: product.latitude,
                longitude: product.longitude
            },
            certificates: product.certificates || []
        };

        this.orders.push(order);
        localStorage.setItem('orders', JSON.stringify(this.orders));

        // ✅ REDUCE PRODUCT AVAILABILITY IMMEDIATELY WHEN ORDER IS CREATED
        product.quantity -= quantity;
        if (product.quantity === 0) {
            product.status = 'Out of Stock';
        }
        // Save updated products to storage
        this.products.saveProducts();
        console.log(`✅ Product quantity reduced: ${product.name} now has ${product.quantity} units available`);

        // If this product corresponds to a retailer listing, update retailer_products table stock too
        try {
            const tableKey = 'retailer_products';
            const table = JSON.parse(localStorage.getItem(tableKey) || '[]');
            const entryIndex = table.findIndex(t => t.product_id === productId);
            if (entryIndex !== -1) {
                table[entryIndex].stock_quantity = Math.max(0, (table[entryIndex].stock_quantity || 0) - quantity);
                if (table[entryIndex].stock_quantity <= 0) {
                    table[entryIndex].stock_quantity = 0;
                    table[entryIndex].status = 'SoldOut';
                }
                localStorage.setItem(tableKey, JSON.stringify(table));
                console.log(`✅ Updated retailer_products table for ${productId}: remaining ${table[entryIndex].stock_quantity}`);
            }
        } catch (err) {
            console.warn('Could not update retailer_products table:', err);
        }

        // If this product was a retailer listing linked to an original order, deduct from that order's remaining quantity
        if (product.sourceOrderId) {
            const origOrder = this.orders.find(o => o.id === product.sourceOrderId);
            if (origOrder) {
                const prev = origOrder.remainingQuantity !== undefined ? origOrder.remainingQuantity : origOrder.quantity;
                origOrder.remainingQuantity = Math.max(0, prev - quantity);
                if (origOrder.remainingQuantity === 0) {
                    origOrder.status = 'Completed';
                }
                localStorage.setItem('orders', JSON.stringify(this.orders));
                console.log(`✅ Updated source order ${origOrder.id} remaining quantity to ${origOrder.remainingQuantity}`);
            }
        }

        // Log blockchain transaction
        this.products.logBlockchainTransaction('ORDER_CREATED', productId, buyer.id, order);

        return { success: true, message: 'Order created', orderId: order.id, order };
    }

    // Update delivery address
    updateDeliveryAddress(orderId, deliveryAddress) {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        order.deliveryAddress = deliveryAddress;
        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('DELIVERY_ADDRESS_UPDATED', order.productId, order.buyerId, { orderId, deliveryAddress });

        return { success: true, message: 'Delivery address updated' };
    }

    // Confirm order (Farmer accepts order)
    confirmOrder(orderId) {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        order.status = 'Confirmed';
        order.blockchainConfirmed = true;
        order.transactionHash = 'TXN_' + this.generateHash(orderId);

        // ✅ QUANTITY ALREADY REDUCED when order was created, no need to reduce again
        // Just update product status if all sold out
        const product = this.products.getProductDetails(order.productId);
        if (product && product.quantity === 0) {
            product.status = 'Sold';
            this.products.saveProducts();
        }

        // Process payment
        this.processPayment(order);

        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('ORDER_CONFIRMED', order.productId, order.farmerId, order);

        return { success: true, message: 'Order confirmed', order };
    }

    // ✅ NEW: Reject/Cancel order (restore quantity)
    rejectOrder(orderId, reason = '') {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        // Only allow rejection if order is still Pending
        if (order.status !== 'Pending') {
            return { success: false, message: 'Can only reject pending orders' };
        }

        order.status = 'Rejected';
        order.rejectionReason = reason;
        order.rejectedDate = new Date().toISOString();

        // ✅ RESTORE PRODUCT QUANTITY when order is rejected
        const product = this.products.getProductDetails(order.productId);
        if (product) {
            product.quantity += order.quantity;
            product.status = 'Available'; // Restore to Available if it was Out of Stock
            this.products.saveProducts();
            console.log(`✅ Quantity restored: ${product.name} now has ${product.quantity} units (order rejected)`);
        }

        // Reverse payment if it was processed
        if (order.blockchainConfirmed) {
            this.reversePayment(order);
        }

        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('ORDER_REJECTED', order.productId, order.farmerId, order);

        return { success: true, message: 'Order rejected, quantity restored', order };
    }

    // ✅ NEW: Cancel order (restore quantity) - for buyers
    cancelOrder(orderId, reason = '') {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        // Only allow cancellation if order is Pending or Confirmed (not yet shipped)
        if (!['Pending', 'Confirmed'].includes(order.status)) {
            return { success: false, message: 'Can only cancel pending or confirmed orders' };
        }

        order.status = 'Cancelled';
        order.cancellationReason = reason;
        order.cancelledDate = new Date().toISOString();

        // ✅ RESTORE PRODUCT QUANTITY when order is cancelled
        const product = this.products.getProductDetails(order.productId);
        if (product) {
            product.quantity += order.quantity;
            product.status = 'Available'; // Restore to Available if it was Out of Stock
            this.products.saveProducts();
            console.log(`✅ Quantity restored: ${product.name} now has ${product.quantity} units (order cancelled)`);
        }

        // Reverse payment
        this.reversePayment(order);

        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('ORDER_CANCELLED', order.productId, order.buyerId, order);

        return { success: true, message: 'Order cancelled, quantity restored', order };
    }

    // ✅ NEW: Reverse payment (for rejected/cancelled orders)
    reversePayment(order) {
        const buyer = this.users[Object.keys(this.users).find(k => this.users[k].id === order.buyerId)];
        const farmer = this.users[Object.keys(this.users).find(k => this.users[k].id === order.farmerId)];

        if (buyer && farmer) {
            // Refund to buyer
            buyer.wallet.balance += order.totalPrice;
            buyer.wallet.transactions.push({
                type: 'credit',
                amount: order.totalPrice,
                description: `Refund: ${order.productName} (Order ${order.status})`,
                date: new Date().toISOString(),
                orderId: order.id
            });

            // Reverse farmer's credit
            farmer.wallet.balance -= order.totalPrice;
            farmer.wallet.transactions.push({
                type: 'debit',
                amount: order.totalPrice,
                description: `Refunded ${order.productName} to ${order.buyerName}`,
                date: new Date().toISOString(),
                orderId: order.id
            });

            localStorage.setItem('users', JSON.stringify(this.users));
            console.log(`✅ Payment reversed for order ${order.id}`);
        }
    }

    // Process payment
    processPayment(order) {
        const buyer = this.users[Object.keys(this.users).find(k => this.users[k].id === order.buyerId)];
        const farmer = this.users[Object.keys(this.users).find(k => this.users[k].id === order.farmerId)];

        if (buyer && farmer) {
            buyer.wallet.balance -= order.totalPrice;
            farmer.wallet.balance += order.totalPrice;

            buyer.wallet.transactions.push({
                type: 'debit',
                amount: order.totalPrice,
                description: `Purchased ${order.productName}`,
                date: new Date().toISOString(),
                orderId: order.id
            });

            farmer.wallet.transactions.push({
                type: 'credit',
                amount: order.totalPrice,
                description: `Sold ${order.productName} to ${order.buyerName}`,
                date: new Date().toISOString(),
                orderId: order.id
            });

            localStorage.setItem('users', JSON.stringify(this.users));
        }
    }

    // Ship order
    shipOrder(orderId, trackingNumber) {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        order.status = 'Shipped';
        order.trackingNumber = trackingNumber;
        order.shippedDate = new Date().toISOString();

        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('ORDER_SHIPPED', order.productId, order.farmerId, order);

        return { success: true, message: 'Order shipped', order };
    }

    // Deliver order
    deliverOrder(orderId) {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) {
            return { success: false, message: 'Order not found' };
        }

        order.status = 'Delivered';
        order.deliveredDate = new Date().toISOString();

        localStorage.setItem('orders', JSON.stringify(this.orders));
        this.products.logBlockchainTransaction('ORDER_DELIVERED', order.productId, order.buyerId, order);

        return { success: true, message: 'Order delivered', order };
    }

    // Get buyer's orders
    getBuyerOrders() {
        if (!this.auth.isLoggedIn()) return [];
        const buyer = this.auth.getCurrentUser();
        return this.orders.filter(o => o.buyerId === buyer.id);
    }

    // Get farmer's sales
    getFarmerSales() {
        if (!this.auth.isLoggedIn()) return [];
        const farmer = this.auth.getCurrentUser();
        return this.orders.filter(o => o.farmerId === farmer.id);
    }

    // Get distributor's sales (orders placed by consumers/retailers for distributor products)
    getDistributorSales() {
        if (!this.auth.isLoggedIn()) return [];
        const distributor = this.auth.getCurrentUser();
        // Get all products
        const allProducts = this.products.getAllProducts();
        // Get all orders
        const allOrders = this.orders;
        const distributorSales = [];
        
        // Check each order to see if it's for a distributor's product
        allOrders.forEach(order => {
            const product = allProducts.find(p => p.id === order.productId);
            if (product && (product.manufacturerId === distributor.id || product.distributorId === distributor.id)) {
                distributorSales.push(order);
            }
        });
        
        return distributorSales;
    }

    // Get retailer's sales (orders where current user acted as seller)
    getRetailerSales() {
        if (!this.auth.isLoggedIn()) return [];
        const retailer = this.auth.getCurrentUser();
        return this.orders.filter(o => o.sellerId === retailer.id);
    }

    // Get order details
    getOrderDetails(orderId) {
        return this.orders.find(o => o.id === orderId);
    }

    // Generate hash
    generateHash(input) {
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
            const char = input.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16).substring(0, 16);
    }

    // Get all orders
    getAllOrders() {
        return this.orders;
    }

    // Ensure a demo retailer account exists and log in for testing
    ensureDemoRetailer() {
        try {
            const demoEmail = 'retailer@example.com';
            if (!this.users[demoEmail]) {
                // Create demo retailer with default wallet
                this.register(demoEmail, 'password', 'Demo Retailer', 'retailer', 'Bangalore', 'Demo Retail');
            }
            // Auto-login demo retailer for convenience in local dev
            this.currentUser = this.users[demoEmail];
            localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
            return { success: true, message: 'Demo retailer ensured and logged in', user: this.currentUser };
        } catch (err) {
            console.error('ensureDemoRetailer error', err);
            return { success: false, message: 'Failed to ensure demo retailer' };
        }
    }

    // Ensure a demo farmer account exists and log in for testing
    ensureDemoFarmer() {
        try {
            const demoEmail = 'farmer@example.com';
            if (!this.users[demoEmail]) {
                // Create demo farmer with default wallet
                this.register(demoEmail, 'password', 'Demo Farmer', 'farmer', 'Mysore, Karnataka', 'Green Valley Farm', '+91 9876543210');
            }
            const farmerUser = this.users[demoEmail];
            
            // ✅ UPDATE SAMPLE PRODUCTS: Link sample products to the real demo farmer
            const allProducts = JSON.parse(localStorage.getItem('products')) || [];
            let productsUpdated = false;
            
            // Update first 3 sample farmer products to link to real farmer
            allProducts.forEach((p, idx) => {
                if (p.id && p.id.includes('PROD_SAMPLE') && !p.distributorId && !p.manufacturerId) {
                    if (p.farmerId !== farmerUser.id) {
                        p.farmerId = farmerUser.id;
                        p.farmerName = farmerUser.name;
                        p.farmName = farmerUser.farmName;
                        productsUpdated = true;
                    }
                }
            });
            
            if (productsUpdated) {
                localStorage.setItem('products', JSON.stringify(allProducts));
                console.log('✅ Updated sample products to link with real demo farmer');
            }
            
            // Auto-login demo farmer for convenience in local dev
            this.currentUser = farmerUser;
            localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
            return { success: true, message: 'Demo farmer ensured and logged in', user: this.currentUser };
        } catch (err) {
            console.error('ensureDemoFarmer error', err);
            return { success: false, message: 'Failed to ensure demo farmer' };
        }
    }

    // Ensure a demo distributor account exists and log in for testing
    ensureDemoDistributor() {
        try {
            const demoEmail = 'distributor@example.com';
            if (!this.users[demoEmail]) {
                // Create demo distributor with default wallet
                this.register(demoEmail, 'password', 'Demo Distributor', 'distributor', 'Mumbai', 'Demo Distribution', '', 'Global Foods Processing');
            }
            // Auto-login demo distributor for convenience in local dev
            this.currentUser = this.users[demoEmail];
            localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
            return { success: true, message: 'Demo distributor ensured and logged in', user: this.currentUser };
        } catch (err) {
            console.error('ensureDemoDistributor error', err);
            return { success: false, message: 'Failed to ensure demo distributor' };
        }
    }
}

// Initialize global instances
const auth = new AuthSystem();
const products = new ProductSystem(auth);
const orders = new OrderSystem(auth, products);

// Demo accounts and auto-initialization removed.
// Previous demo initialization logic was removed to disable demo access.
// If you need to re-enable demo accounts for testing, reintroduce an initialization function here.
