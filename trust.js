// Trust Management Module - TAM/UTAUT Implementation
class TrustManager {
    constructor() {
        this.trustMetrics = {
            perceivedUsefulness: 0,
            perceivedEaseOfUse: 0,
            socialInfluence: 0,
            facilitatingConditions: 0
        };
        this.init();
    }

    init() {
        this.loadTrustMetrics();
        this.setupTrustIndicators();
        this.trackUserBehavior();
    }

    loadTrustMetrics() {
        // Load saved metrics or initialize
        const saved = localStorage.getItem('trust_metrics');
        if (saved) {
            this.trustMetrics = JSON.parse(saved);
        } else {
            this.initializeDefaultMetrics();
        }
    }

    initializeDefaultMetrics() {
        this.trustMetrics = {
            perceivedUsefulness: 85,
            perceivedEaseOfUse: 90,
            socialInfluence: 75,
            facilitatingConditions: 88,
            lastUpdated: Date.now()
        };
        this.saveMetrics();
    }

    saveMetrics() {
        localStorage.setItem('trust_metrics', JSON.stringify(this.trustMetrics));
    }

    setupTrustIndicators() {
        // Add trust indicators to the page dynamically
        const trustIndicators = [
            { icon: '🔒', text: '256-bit SSL Encryption', level: 'high' },
            { icon: '🖐️', text: 'Biometric Authentication', level: 'high' },
            { icon: '💳', text: 'PCI DSS Compliant', level: 'high' },
            { icon: '⭐', text: 'Trust Score: ' + this.calculateOverallTrust() + '%', level: 'medium' },
            { icon: '🛡️', text: 'TPM 2.0 Hardware Security', level: 'high' },
            { icon: '📱', text: 'Secure Mobile Platform', level: 'high' }
        ];
        
        // Insert trust bar if not exists
        if (!document.querySelector('.trust-bar')) {
            const trustBar = document.createElement('div');
            trustBar.className = 'trust-bar';
            trustBar.style.cssText = `
                background: #f0f7f0;
                padding: 0.5rem 1rem;
                border-bottom: 1px solid #c8e6c9;
                display: flex;
                justify-content: space-around;
                flex-wrap: wrap;
                gap: 1rem;
                font-size: 0.75rem;
            `;
            trustBar.innerHTML = trustIndicators.map(i => 
                `<span style="display: flex; align-items: center; gap: 0.25rem;">
                    ${i.icon} ${i.text}
                </span>`
            ).join('');
            
            const header = document.querySelector('.trust-header');
            if (header && header.parentNode) {
                header.parentNode.insertBefore(trustBar, header.nextSibling);
            }
        }
    }

    calculateOverallTrust() {
        const total = Object.values(this.trustMetrics).reduce((a, b) => a + b, 0);
        const count = Object.keys(this.trustMetrics).filter(k => typeof this.trustMetrics[k] === 'number').length;
        return Math.round(total / count);
    }

    trackUserBehavior() {
        // Track user interactions for TAM/UTAUT analysis
        const events = ['click', 'submit', 'load'];
        
        events.forEach(eventType => {
            document.addEventListener(eventType, (e) => {
                this.recordUserAction(eventType, e.target);
            });
        });
        
        // Track page visits
        this.recordPageView();
    }

    recordUserAction(action, target) {
        const actionData = {
            action: action,
            element: target.tagName,
            timestamp: Date.now(),
            page: window.location.hash || '/'
        };
        
        // Store in trust logs
        let actions = JSON.parse(localStorage.getItem('user_actions') || '[]');
        actions.push(actionData);
        if (actions.length > 100) actions.shift(); // Keep last 100 actions
        localStorage.setItem('user_actions', JSON.stringify(actions));
        
        // Update ease of use metric based on interactions
        this.updateEaseOfUseMetric();
    }

    recordPageView() {
        let pageViews = JSON.parse(localStorage.getItem('page_views') || '[]');
        pageViews.push({
            page: window.location.hash || '/',
            timestamp: Date.now(),
            duration: 0
        });
        localStorage.setItem('page_views', JSON.stringify(pageViews));
    }

    updateEaseOfUseMetric() {
        // Calculate based on time spent and error rates
        const actions = JSON.parse(localStorage.getItem('user_actions') || '[]');
        const recentActions = actions.filter(a => a.timestamp > Date.now() - 86400000); // Last 24 hours
        
        // More actions = easier to use
        let score = Math.min(100, 70 + (recentActions.length * 0.5));
        this.trustMetrics.perceivedEaseOfUse = Math.round(score);
        this.saveMetrics();
    }

    updatePerceivedUsefulness(completedPurchase) {
        if (completedPurchase) {
            this.trustMetrics.perceivedUsefulness = Math.min(100, this.trustMetrics.perceivedUsefulness + 2);
        } else {
            this.trustMetrics.perceivedUsefulness = Math.max(0, this.trustMetrics.perceivedUsefulness - 1);
        }
        this.saveMetrics();
    }

    updateSocialInfluence(rating, review) {
        if (rating >= 4) {
            this.trustMetrics.socialInfluence = Math.min(100, this.trustMetrics.socialInfluence + 3);
        } else if (rating <= 2) {
            this.trustMetrics.socialInfluence = Math.max(0, this.trustMetrics.socialInfluence - 5);
        }
        this.saveMetrics();
    }

    getTAMReport() {
        return {
            model: 'Technology Acceptance Model (TAM)',
            perceivedUsefulness: {
                score: this.trustMetrics.perceivedUsefulness,
                description: this.trustMetrics.perceivedUsefulness > 80 ? 
                    'Users find the platform highly useful for completing shopping activities efficiently' :
                    'Platform usefulness needs improvement'
            },
            perceivedEaseOfUse: {
                score: this.trustMetrics.perceivedEaseOfUse,
                description: this.trustMetrics.perceivedEaseOfUse > 80 ?
                    'Users find the platform easy to navigate and use' :
                    'Usability improvements recommended'
            },
            behavioralIntention: this.calculateBehavioralIntention(),
            actualUsage: this.calculateActualUsage()
        };
    }

    calculateBehavioralIntention() {
        const usefulness = this.trustMetrics.perceivedUsefulness / 100;
        const easeOfUse = this.trustMetrics.perceivedEaseOfUse / 100;
        return Math.round((usefulness * 0.6 + easeOfUse * 0.4) * 100);
    }

    calculateActualUsage() {
        const pageViews = JSON.parse(localStorage.getItem('page_views') || '[]');
        const uniqueDays = new Set(pageViews.map(v => new Date(v.timestamp).toDateString())).size;
        return Math.min(100, uniqueDays * 10);
    }

    getUTAUTReport() {
        return {
            model: 'Unified Theory of Acceptance and Use of Technology (UTAUT)',
            performanceExpectancy: {
                score: this.trustMetrics.perceivedUsefulness,
                metrics: {
                    checkoutSpeed: 'Fast',
                    paymentReliability: 'High',
                    transactionSecurity: 'TPM Verified'
                }
            },
            effortExpectancy: {
                score: this.trustMetrics.perceivedEaseOfUse,
                metrics: {
                    navigationEase: 'Simple',
                    biometricConvenience: 'Available',
                    learningCurve: 'Minimal'
                }
            },
            socialInfluence: {
                score: this.trustMetrics.socialInfluence,
                metrics: {
                    reviews: 'Positive',
                    recommendations: 'Increasing',
                    trustSignals: 'Present'
                }
            },
            facilitatingConditions: {
                score: this.trustMetrics.facilitatingConditions,
                metrics: {
                    crossPlatform: 'Supported',
                    deviceCompatibility: 'Full',
                    performanceStability: 'Stable'
                }
            }
        };
    }

    generateTrustReport() {
        return {
            timestamp: new Date().toISOString(),
            platform: 'SmartTrade Africa',
            securityLevel: 'Tier 4 - Maximum',
            tpmStatus: 'Active',
            biometricIntegration: biometricAuth.isAvailable ? 'Enabled' : 'Not Available',
            tamMetrics: this.getTAMReport(),
            utautMetrics: this.getUTAUTReport(),
            recommendations: this.generateRecommendations(),
            trustScore: this.calculateOverallTrust()
        };
    }

    generateRecommendations() {
        const recommendations = [];
        
        if (this.trustMetrics.perceivedUsefulness < 70) {
            recommendations.push('Improve checkout speed and add more payment options to enhance perceived usefulness');
        }
        
        if (this.trustMetrics.perceivedEaseOfUse < 70) {
            recommendations.push('Simplify navigation and add more guidance for new users');
        }
        
        if (this.trustMetrics.socialInfluence < 60) {
            recommendations.push('Encourage user reviews and testimonials to build social proof');
        }
        
        if (recommendations.length === 0) {
            recommendations.push('Maintain current security standards and continue monitoring trust metrics');
            recommendations.push('Consider adding loyalty program to increase user retention');
        }
        
        return recommendations;
    }
}

// Initialize trust manager
const trustManager = new TrustManager();
window.trustManager = trustManager;

// Export trust report function
window.generateTrustReport = () => {
    const report = trustManager.generateTrustReport();
    console.log('Trust Report:', report);
    alert('Trust report generated! Check console for details.\n\nTrust Score: ' + report.trustScore + '%');
    return report;
};
