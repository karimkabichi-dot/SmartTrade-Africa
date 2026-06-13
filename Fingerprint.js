// Fingerprint Biometric Authentication Module
class BiometricAuth {
    constructor() {
        this.isAvailable = false;
        this.fingerprintData = null;
        this.deviceId = this.generateDeviceId();
        this.checkAvailability();
    }

    generateDeviceId() {
        let deviceId = localStorage.getItem('device_id');
        if (!deviceId) {
            deviceId = 'dev_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
            localStorage.setItem('device_id', deviceId);
        }
        return deviceId;
    }

    async checkAvailability() {
        // Check if WebAuthn/Web Authentication API is available
        if (window.PublicKeyCredential && 
            typeof window.PublicKeyCredential === 'function') {
            this.isAvailable = true;
            this.updateUI(true);
            return true;
        }
        
        // Fallback for fingerprint simulation on web
        if (window.TouchEvent && 'ontouchstart' in window) {
            console.log('Touch device detected - fingerprint simulation available');
            this.isAvailable = true;
            this.updateUI(true);
            return true;
        }
        
        console.log('Biometric authentication not available');
        this.updateUI(false);
        return false;
    }

    updateUI(available) {
        const statusElement = document.getElementById('fingerprintStatus');
        if (statusElement) {
            if (available) {
                statusElement.innerHTML = '<span class="fingerprint-icon">🖐️</span><span>Biometric Ready</span>';
                statusElement.style.opacity = '1';
            } else {
                statusElement.innerHTML = '<span class="fingerprint-icon">🔒</span><span>Biometric Unavailable</span>';
                statusElement.style.opacity = '0.6';
            }
        }
    }

    async enrollFingerprint() {
        if (!this.isAvailable) {
            this.showMessage('Biometric authentication not available on this device', 'warning');
            return null;
        }

        this.showFingerprintModal('Place your finger on the sensor to enroll');

        return new Promise((resolve) => {
            // Simulate fingerprint capture
            setTimeout(() => {
                const fakeFingerprint = this.generateFakeFingerprint();
                this.fingerprintData = fakeFingerprint;
                localStorage.setItem('fingerprint_enrolled', 'true');
                localStorage.setItem('fingerprint_hash', this.hashFingerprint(fakeFingerprint));
                this.closeFingerprintModal();
                this.showMessage('Fingerprint enrolled successfully!', 'success');
                resolve(fakeFingerprint);
            }, 2000);
        });
    }

    async authenticate() {
        if (!this.isAvailable) {
            this.showMessage('Biometric authentication not available', 'warning');
            return false;
        }

        const enrolled = localStorage.getItem('fingerprint_enrolled');
        if (!enrolled) {
            this.showMessage('Please enroll your fingerprint first', 'warning');
            return false;
        }

        this.showFingerprintModal('Place your finger on the sensor to authenticate');

        return new Promise((resolve) => {
            setTimeout(() => {
                const success = Math.random() > 0.1; // 90% success rate for demo
                this.closeFingerprintModal();
                
                if (success) {
                    this.showMessage('Fingerprint verified successfully!', 'success');
                    resolve(true);
                } else {
                    this.showMessage('Fingerprint verification failed. Please try again.', 'error');
                    resolve(false);
                }
            }, 1500);
        });
    }

    generateFakeFingerprint() {
        // Simulate fingerprint data (in real app, this would be actual sensor data)
        const fingerprint = {
            timestamp: Date.now(),
            deviceId: this.deviceId,
            pattern: Array.from({ length: 50 }, () => Math.random().toString(36).substring(2, 3)).join(''),
            confidence: 0.95
        };
        return fingerprint;
    }

    hashFingerprint(fingerprintData) {
        // Simple hash simulation - in production use proper crypto
        const str = JSON.stringify(fingerprintData);
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16);
    }

    showFingerprintModal(message) {
        const modal = document.getElementById('fingerprintModal');
        const messageElement = document.getElementById('fingerprintMessage');
        if (modal && messageElement) {
            messageElement.textContent = message;
            modal.style.display = 'flex';
            
            // Auto-close after 30 seconds
            if (this.modalTimeout) clearTimeout(this.modalTimeout);
            this.modalTimeout = setTimeout(() => {
                this.closeFingerprintModal();
            }, 30000);
        }
    }

    closeFingerprintModal() {
        const modal = document.getElementById('fingerprintModal');
        if (modal) {
            modal.style.display = 'none';
        }
        if (this.modalTimeout) {
            clearTimeout(this.modalTimeout);
        }
    }

    showMessage(message, type) {
        // Create toast notification
        const toast = document.createElement('div');
        toast.className = `alert alert-${type}`;
        toast.style.position = 'fixed';
        toast.style.bottom = '20px';
        toast.style.right = '20px';
        toast.style.zIndex = '1000';
        toast.style.maxWidth = '300px';
        toast.style.animation = 'slideIn 0.3s ease';
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    async verifyForTransaction(amount) {
        if (!this.isAvailable) {
            return false;
        }
        
        this.showFingerprintModal(`Verify fingerprint to complete $${amount} payment`);
        
        return new Promise((resolve) => {
            setTimeout(() => {
                this.closeFingerprintModal();
                const verified = true; // Simulate successful verification
                if (verified) {
                    this.showMessage('Biometric verification successful!', 'success');
                    resolve(true);
                } else {
                    this.showMessage('Biometric verification failed', 'error');
                    resolve(false);
                }
            }, 2000);
        });
    }
}

// Initialize biometric authentication
const biometricAuth = new BiometricAuth();

window.closeFingerprintModal = () => biometricAuth.closeFingerprintModal();
window.enrollFingerprint = () => biometricAuth.enrollFingerprint();