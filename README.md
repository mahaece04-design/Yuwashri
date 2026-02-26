# Yuva Blockchain - Agricultural Supply Chain Platform

A complete blockchain-based agricultural supply chain solution for transparent, trustworthy transactions between farmers, distributors, and consumers.

## 📋 Platform Overview

Yuva Blockchain eliminates intermediaries and builds trust through distributed ledger technology, enabling:
- **Farmers** to list raw produce and add harvest/certification data
- **Distributors / Manufacturers** to buy raw farm products, manufacture new items and add processing details
- **Retailers / Wholesalers** to purchase manufactured goods, resell to consumers and track stock
- **Consumers** to verify product authenticity and provenance (only retailer listings visible)

## 🚀 Quick Start

### Demo Accounts
Three demo accounts are pre-configured with sample data:

**Farmer Account:**
- Email: farmer@demo.com
- Password: password123
- Farm: Royal Mango Farm (Uttar Pradesh)
- Initial Balance: ₹50,000

**Distributor Account:**
- Email: distributor@demo.com
- Password: password123
- Business: Logistics & Distribution (Uttar Pradesh)
- Initial Balance: ₹100,000

**Consumer Account:**
- Email: consumer@demo.com
- Password: password123
- Location: Germany
- Initial Balance: ₹20,000

### Getting Started
1. Open **index.html** in a web browser
2. Click "Get Started - Sign Up" to create a new account OR
3. Click "Already Registered? Log In" to use demo credentials
4. Select your role (Farmer, Distributor, or Consumer)
5. Start using the platform

## 📊 User Roles & Features

### 🌾 Farmer/Producer Dashboard
**Features:**
- Add new agricultural products with details (name, quantity, price, category, description)
- Track all sales orders and customer purchases
- Monitor wallet balance and payment receipts
- View blockchain transactions for each product
- Accept orders and process payments automatically
- Track product status from harvest to delivery

**Workflow:**
1. Add products to marketplace
2. Review incoming orders from distributors/consumers
3. Accept orders (payment automatically transfers to wallet)
4. Track shipments and deliveries
5. View complete transaction history on blockchain

### 🚚 Distributor / Manufacturer Dashboard
**Features:**
- Access raw farmer products marketplace (retailers/consumers cannot see these)
- Search and filter by name, farm or category
- Verify harvest certificates, quality data and blockchain history before buying
- Place bulk orders via smart contracts
- Procure raw materials and track inventory
- Create and publish manufactured products with full processing details, ingredients and certificates
- Manufactured goods are restricted to retailer marketplace (hidden from farmers/consumers)
- Monitor spending, wallet balance and sales from manufactured products

**Workflow:**
1. Browse raw produce marketplace
2. Place orders and await confirmation
3. Payment automatically transfers to farmer once order confirmed
4. Receive goods and convert into manufactured products via Manufacturing tab
5. Add manufacturing details and certification to blockchain
6. Manufactured items appear exclusively in retailer/wholesaler marketplace
7. Track all transactions on blockchain for traceability

### �️ Retailer / Wholesaler Dashboard
**Features:**
- Browse manufactured product marketplace (only available to retailers/wholesalers)
- Purchase goods from manufacturers or distributors
- Verify both farmer and manufacturer data before buying
- Convert purchased stock into reseller listings
- Set selling price and quantity for consumer marketplace
- Inventory management with remaining quantity tracking
- View blockchain history and provenance for each item

**Workflow:**
1. Browse manufactured marketplace
2. Place orders and confirm receipt
3. Manage inventory and list products for resale
4. Each reseller listing retains link to original product for provenance
5. Retailer listings appear to consumers in final marketplace

### 👤 Consumer Dashboard
**Features:**
- Shop products only from retailers/wholesalers (full lifecycle visibility)
- Search and filter by product name, seller or category
- Verify product authenticity and origin including raw farm data and manufacturing details
- Track delivery status and view inspection certificates
- Monitor purchase history and spending

**Workflow:**
1. Browse consumer marketplace (retailer listings only)
2. View complete product journey from farm through manufacturing to retail
3. Place order and track status
4. Verify blockchain history at any time
5. View provenance and smart contract details

## ⛓️ Blockchain Features

### Product Tracking
Every product has a complete blockchain history:
- **Product Creation**: Initial registration by farmer
- **Status Updates**: Changes in product condition/location
- **Inspection Records**: Quality certifications and approvals
- **Order Creation**: Customer transaction initiated
- **Order Confirmation**: Smart contract execution and payment transfer
- **Shipment**: Logistics tracking begins
- **Delivery**: Final confirmation by buyer

### Smart Contracts
Automated agreements between parties:
- Execute automatically upon mutual agreement
- Deduct payment from buyer's wallet
- Transfer funds to seller's wallet
- Create immutable blockchain records
- Eliminate need for intermediaries

### Transaction Security
- All transactions cryptographically hashed
- Immutable ledger records
- Consensus-based confirmation
- Complete audit trail

## 💰 Wallet & Payment System

### Features
- Blockchain-based digital wallet
- Instant payment execution
- Transaction history tracking
- No intermediary processing delays

### Payment Flow
1. **Customer places order** → Smart contract created
2. **Farmer accepts order** → Payment deducted from buyer
3. **Payment transferred** → Instant credit to seller account
4. **Transaction recorded** → Added to blockchain
5. **Delivery confirmed** → Order completes

## 🔍 Product Verification

### For Consumers
Enter any Product ID or Order ID to verify:
- Complete farming and handling history
- Quality certifications
- Inspection records
- Geographic origin
- Seller authentication
- Transportation details
- All blockchain transactions

### Provenance Information Available
- Farm location and name
- Farmer identity and reputation
- Product specifications
- Certification numbers
- Inspection dated records
- Quality metrics
- Complete supply chain path

## 📁 File Structure

### Core Files
- `index.html` - Landing page
- `signup.html` - User registration
- `login.html` - User authentication
- `auth.js` - Authentication & data management system
- `auth-styles.css` - Login/signup styling

### Dashboards
- `farmer-dashboard.html` - Farmer interface
- `farmer-dashboard.js` - Farmer functionality
- `distributor-dashboard.html` - Distributor interface
- `distributor-dashboard.js` - Distributor functionality
- `consumer-dashboard.html` - Consumer interface
- `consumer-dashboard.js` - Consumer functionality

### Shared Resources
- `dashboard-common.js` - Tab switching, utilities, notifications
- `dashboard-styles.css` - All dashboard styling
- `styles.css` - Landing page styling
- `script.js` - Landing page functionality

## 🔐 Data Storage

All data is stored in the browser's **localStorage**:
- User accounts and profiles
- Products and inventory
- Orders and transactions
- Wallet information
- Blockchain ledger
- Transaction history

**Note:** Data persists across browser sessions until cleared. For production, use a backend database and secure server.

## 🌟 Key Workflows

### Complete Supply Chain Example

**Step 1: Farmer Lists Product**
- Raj Kishore logs in as farmer
- Adds "Alphonso Mangoes" (500 kg @ ₹150/kg)
- Product created on blockchain

**Step 2: Distributor Purchases**
- Mohan logs in as distributor
- Searches and finds Raj's mangoes
- Orders 100 kg for ₹15,000
- Smart contract created, payment deducted

**Step 3: Order Confirmation**
- Raj accepts the order
- Smart contract executes
- ₹15,000 credited to Raj's wallet
- Status changes to "Confirmed"

**Step 4: Shipping**
- Raj marks order as "Shipped"
- Tracking number provided
- Transaction recorded on blockchain

**Step 5: Delivery & Consumer Access**
- Mohan receives order, confirms delivery
- Consumer searches product on marketplace
- Views complete blockchain history
- Verifies farmer identity and certifications
- Makes informed purchase decision

## 🎯 Technical Implementation

### Authentication System
- Email-based user registration
- Password-protected accounts
- Role-based access control
- Session management with localStorage

### Product Management
- Product creation with metadata
- Status tracking (Available, Sold, Inspected, Shipped, Delivered)
- Quantity management
- Certification tracking
- Inspection records

### Order Processing
- Order creation with automatic pricing
- Smart contract generation
- Payment processing
- Order status tracking
- Delivery confirmation

### Blockchain Simulation
- Transaction hashing
- Immutable ledger records
- Consensus-based confirmation
- Complete audit trail
- Cryptographic verification

## 📱 Responsive Design

- Full desktop support
- Tablet optimization
- Mobile-friendly interface
- Touch-optimized buttons
- Responsive grid layouts

## 🔄 Current Limitations & Future Enhancements

### Current (Demo Version)
- Client-side storage only
- Simulated blockchain (educational)
- Basic hashing mechanism
- No actual cryptocurrency
- Single browser instance

### Future Enhancements
- Connect to actual blockchain (Ethereum, Hyperledger)
- Backend server integration
- Real cryptocurrency payments
- Mobile native apps
- API for third-party integration
- Advanced analytics and reporting
- Multi-stakeholder notifications
- Insurance integration
- Government certification body integration
- Real-time tracking with GPS

## 🛠️ Customization

### Add New Product Categories
In `auth.js`, update ProductSystem or form select:
```javascript
<option value="Honey">🍯 Honey</option>
<option value="Organic">🌿 Organic Produce</option>
```

### Modify Initial Wallet Balance
In `auth.js`, AuthSystem.register():
```javascript
wallet: {
    balance: role === 'farmer' ? 50000 : 100000
}
```

### Change Pricing or Quantities
Edit demo data initialization in `auth.js` initializeDemoData() function

## 📞 Support & Features Request

For questions or feature requests:
1. Review the complete blockchain history in Blockchain tab
2. Check wallet and transaction details in Profile
3. Use the Verify Product feature to understand data flow

## ✨ Key Benefits Summary

| Aspect | Benefit |
|--------|---------|
| **Transparency** | All transactions visible on blockchain |
| **Trust** | Eliminates intermediaries through smart contracts |
| **Speed** | Instant payment execution and confirmation |
| **Traceability** | Complete product history from farm to consumer |
| **Efficiency** | Reduced paperwork and processing delays |
| **Fair Pricing** | Direct farmer-to-buyer relationships |
| **Quality Verification** | Certifications and inspection records permanently stored |
| **Global Access** | Cross-border transactions without intermediaries |

---

**Version:** 1.0  
**Last Updated:** February 10, 2026  
**Platform:** Yuva Blockchain Agricultural Supply Chain
