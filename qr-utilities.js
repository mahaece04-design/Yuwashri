// QR Code Utility Functions

// Include QR Code library
if (!window.QRCode) {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    document.head.appendChild(script);
}

// Generate QR Code for Product
function generateProductQRCode(productId, containerId) {
    // Wait for library to load
    const checkLibrary = setInterval(() => {
        if (window.QRCode) {
            clearInterval(checkLibrary);
            
            const container = document.getElementById(containerId);
            if (container) {
                container.innerHTML = ''; // Clear previous
                
                const qrContent = {
                    type: 'product',
                    productId: productId,
                    timestamp: new Date().toISOString()
                };
                
                new QRCode(container, {
                    text: JSON.stringify(qrContent),
                    width: 200,
                    height: 200,
                    colorDark: '#2d5016',
                    colorLight: '#ffffff',
                    correctLevel: QRCode.CorrectLevel.H
                });
            }
        }
    }, 100);
}

// Download QR Code as Image
function downloadQRCode(productId) {
    const canvas = document.querySelector(`#qr-${productId} canvas`);
    if (canvas) {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `product-qr-${productId}.png`;
        link.click();
    }
}

// Parse QR Code Data
function parseQRData(qrText) {
    try {
        return JSON.parse(qrText);
    } catch (e) {
        return null;
    }
}

// Convert image file to Base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            // Compress image before resolving
            const base64String = reader.result;
            if (file.type.startsWith('image/')) {
                compressImage(base64String).then(resolve).catch(() => resolve(base64String)); // Use original if compression fails
            } else {
                resolve(base64String);
            }
        };
        reader.onerror = error => reject(error);
    });
}

// Compress image to reduce localStorage usage
function compressImage(base64String, quality = 0.6, maxWidth = 800, maxHeight = 600) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            // Calculate new dimensions while maintaining aspect ratio
            if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
            }
            if (height > maxHeight) {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // Compress to JPEG with reduced quality
            const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
            resolve(compressedBase64);
        };
        img.onerror = () => resolve(base64String); // Return original if compression fails
        img.src = base64String;
    });
}

// Display image from Base64
function displayImage(base64, containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        const img = document.createElement('img');
        img.src = base64;
        img.style.maxWidth = '100%';
        img.style.maxHeight = '300px';
        img.style.borderRadius = '8px';
        img.style.marginBottom = '1rem';
        container.innerHTML = '';
        container.appendChild(img);
    }
}

// Format coordinates for map display
function displayMapLocation(latitude, longitude, containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        const mapUrl = `https://www.google.com/maps/embed/v1/place?key=AIzaSyDummyKey&q=${latitude},${longitude}`;
        container.innerHTML = `
            <div style="position: relative; width: 100%; height: 300px; border-radius: 8px; overflow: hidden; margin-bottom: 1rem;">
                <iframe 
                    width="100%" 
                    height="100%" 
                    frameborder="0" 
                    src="https://www.google.com/maps?q=${latitude},${longitude}&z=15&output=embed" 
                    allowfullscreen="" 
                    loading="lazy">
                </iframe>
            </div>
            <p style="color: #666; font-size: 0.9rem;">
                📍 <strong>Coordinates:</strong> ${latitude.toFixed(4)}, ${longitude.toFixed(4)}
                <br/>
                <a href="https://maps.google.com/?q=${latitude},${longitude}" target="_blank" style="color: #2d5016;">Open in Google Maps →</a>
            </p>
        `;
    }
}

// Get GPS coordinates (requires permission)
function getGPSCoordinates(callback) {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                callback({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            (error) => {
                console.error('Geolocation error:', error);
                callback(null);
            }
        );
    } else {
        console.error('Geolocation not supported');
        callback(null);
    }
}

// Calculate geohash for location
function encodeGeohash(lat, lon, precision = 10) {
    const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
    let idx = 0;
    let bit = 0;
    let evenBit = true;
    let geohash = '';

    lat = (lat + 90) / 180;
    lon = (lon + 180) / 360;

    while (geohash.length < precision) {
        if (evenBit) {
            let mask = 0.5;
            if (lon > mask) {
                idx = (idx << 1) + 1;
                lon -= mask;
            } else {
                idx <<= 1;
            }
        } else {
            let mask = 0.5;
            if (lat > mask) {
                idx = (idx << 1) + 1;
                lat -= mask;
            } else {
                idx <<= 1;
            }
        }
        evenBit = !evenBit;

        if (++bit == 5) {
            geohash += BASE32[idx];
            bit = 0;
            idx = 0;
        }
    }
    return geohash;
}

// Display certificate
function displayCertificate(base64, containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        if (base64.includes('application/pdf')) {
            container.innerHTML = `
                <div style="background: #f5f5f5; padding: 1rem; border-radius: 8px; text-align: center;">
                    <p style="color: #666; margin-bottom: 1rem;">📄 PDF Certificate</p>
                    <iframe src="${base64}" width="100%" height="400" style="border: 1px solid #e0e0e0; border-radius: 4px;"></iframe>
                </div>
            `;
        } else {
            const img = document.createElement('img');
            img.src = base64;
            img.style.maxWidth = '100%';
            img.style.maxHeight = '400px';
            img.style.borderRadius = '8px';
            container.innerHTML = '';
            container.appendChild(img);
        }
    }
}

// Clean up localStorage to free space
function cleanupLocalStorage() {
    const estimatedSize = JSON.stringify(localStorage).length / (1024 * 1024); // Size in MB
    console.log(`Current localStorage size: ~${estimatedSize.toFixed(2)} MB`);
    return estimatedSize;
}

// Remove old/test data to free localStorage space
function clearOldProductData() {
    try {
        const products = JSON.parse(localStorage.getItem('products') || '[]');
        // Keep only active products with real data
        const cleaned = products.filter(p => p && p.name && p.quantity > 0);
        localStorage.setItem('products', JSON.stringify(cleaned));
        const newSize = JSON.stringify(localStorage).length / (1024 * 1024);
        console.log(`Cleaned localStorage. New size: ~${newSize.toFixed(2)} MB`);
        return newSize;
    } catch (err) {
        console.error('Error cleaning localStorage:', err);
    }
}
