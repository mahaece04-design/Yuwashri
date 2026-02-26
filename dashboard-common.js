// Dashboard Common Utilities

// Tab switching functionality
function switchTab(e, tabName) {
    if (e) {
        e.preventDefault();
    }

    // Hide all tabs
    const tabs = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => tab.classList.remove('active'));

    // Remove active class from nav links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => link.classList.remove('active'));

    // Show selected tab
    const selectedTab = document.getElementById(tabName);
    if (selectedTab) {
        selectedTab.classList.add('active');
    }

    // Add active class to clicked nav link
    event.target.classList.add('active');

    // Update page title
    const titles = {
        'dashboard': 'Dashboard',
        'add-product': 'Add New Product',
        'manufacturing': 'Manufacturing Operations',
        'my-products': 'My Products',
        'sales': 'Sales Orders',
        'blockchain': 'Blockchain Transactions',
        'profile': 'My Profile'
    };
    document.getElementById('pageTitle').textContent = titles[tabName] || 'Dashboard';
}

// Logout functionality
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        auth.logout();
        window.location.href = 'index.html';
    }
}

// Notification system
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${message}</span>
            <button onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

// Load user info in header
function loadUserInfo() {
    const user = auth.getCurrentUser();
    if (user) {
        document.getElementById('userName').textContent = 'Welcome, ' + user.name;
    }
}

// Format currency
function formatCurrency(amount) {
    return '₹' + amount.toLocaleString('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
}

// Format date
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Check authentication on page load
function checkAuth(requiredRole = null) {
    if (!auth.isLoggedIn()) {
        window.location.href = 'login.html';
        return false;
    }

    if (requiredRole && auth.getCurrentUser().role !== requiredRole) {
        window.location.href = 'index.html';
        return false;
    }

    return true;
}

// Add notification styles
const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        min-width: 300px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 9999;
        animation: slideInRight 0.3s ease;
    }

    .notification-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem;
        gap: 1rem;
    }

    .notification-content button {
        background: none;
        border: none;
        font-size: 1.5rem;
        cursor: pointer;
        color: inherit;
        opacity: 0.7;
        transition: opacity 0.2s;
    }

    .notification-content button:hover {
        opacity: 1;
    }

    .notification-success {
        background: #d4edda;
        color: #155724;
        border-left: 4px solid #28a745;
    }

    .notification-error {
        background: #f8d7da;
        color: #721c24;
        border-left: 4px solid #f5c6cb;
    }

    .notification-info {
        background: #d1ecf1;
        color: #0c5460;
        border-left: 4px solid #17a2b8;
    }

    .notification-warning {
        background: #fff3cd;
        color: #856404;
        border-left: 4px solid #ffc107;
    }

    @keyframes slideInRight {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(notificationStyles);

// Initialize user info when document loads
document.addEventListener('DOMContentLoaded', loadUserInfo);
