/**
 * payment.js — LemonSqueezy Payment Integration
 * 
 * Handles subscription purchases and license validation.
 * Works as a mock/fallback when no LemonSqueezy is configured,
 * and real integration when store IDs are set.
 */

const Payment = (function() {
    'use strict';

    // ============================================
    // CONFIGURATION
    // ============================================
    const CONFIG = {
        // LemonSqueezy store configuration
        // Replace with your actual LemonSqueezy IDs after deployment
        storeId: null,          // e.g., '123456'
        
        // Product Variant IDs (get these from LemonSqueezy dashboard)
        products: {
            pro: {
                monthlyVariantId: null,   // e.g., '654321'
                yearlyVariantId: null     // e.g., '654322'
            },
            business: {
                monthlyVariantId: null    // e.g., '654323'
            }
        },

        // API endpoint
        apiEndpoint: '/api/lemon-squeezy',  // Vercel function
    };

    // ============================================
    // SUBSCRIPTION STATE
    // ============================================
    const STORAGE_KEY = 'titlegen_subscription';

    const SUBSCRIPTION_TIERS = {
        FREE: 'free',
        PRO: 'pro',
        BUSINESS: 'business'
    };

    /**
     * Get current subscription info from localStorage
     */
    function getSubscription() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const sub = JSON.parse(raw);
                // Check if expired
                if (sub.expiresAt && Date.now() > sub.expiresAt) {
                    clearSubscription();
                    return { tier: SUBSCRIPTION_TIERS.FREE, plan: 'free' };
                }
                return sub;
            }
        } catch(e) {
            // ignore
        }
        return { tier: SUBSCRIPTION_TIERS.FREE, plan: 'free' };
    }

    /**
     * Save subscription info
     */
    function saveSubscription(sub) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            ...sub,
            savedAt: Date.now()
        }));
    }

    /**
     * Clear subscription
     */
    function clearSubscription() {
        localStorage.removeItem(STORAGE_KEY);
    }

    /**
     * Check if user has Pro or Business access
     */
    function hasProAccess() {
        const sub = getSubscription();
        return sub.tier === SUBSCRIPTION_TIERS.PRO || sub.tier === SUBSCRIPTION_TIERS.BUSINESS;
    }

    /**
     * Check if user has Business access
     */
    function hasBusinessAccess() {
        const sub = getSubscription();
        return sub.tier === SUBSCRIPTION_TIERS.BUSINESS;
    }

    // ============================================
    // LEMONSQUEEZY CHECKOUT
    // ============================================

    /**
     * Open LemonSqueezy checkout
     * @param {string} plan - 'pro' or 'business'
     * @param {string} billing - 'monthly' or 'yearly'
     */
    function openCheckout(plan, billing = 'monthly') {
        // Check if LemonSqueezy is configured
        if (!CONFIG.storeId) {
            showDemoDialog(plan, billing);
            return;
        }

        // Find the right variant ID
        const product = CONFIG.products[plan];
        if (!product) {
            alert('Invalid plan selected.');
            return;
        }

        const variantId = billing === 'yearly' 
            ? product.yearlyVariantId 
            : product.monthlyVariantId;

        if (!variantId) {
            showDemoDialog(plan, billing);
            return;
        }

        // Real LemonSqueezy checkout URL
        const checkoutUrl = `https://app.lemonsqueezy.com/checkout/buy/${CONFIG.storeId}/${variantId}`;
        
        // Open in new tab
        window.open(checkoutUrl, '_blank');
    }

    /**
     * Demo dialog for when LemonSqueezy isn't configured yet
     */
    function showDemoDialog(plan, billing) {
        const planNames = {
            pro: 'Pro',
            business: 'Business'
        };
        
        const billingText = billing === 'yearly' ? '年付' : '月付';
        const prices = {
            pro: { monthly: '¥19.9', yearly: '¥199' },
            business: { monthly: '¥49.9' }
        };
        
        const price = prices[plan]?.[billing] || prices[plan]?.monthly || '';

        // Create a nice modal
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed; top:0; left:0; right:0; bottom:0;
            background: rgba(0,0,0,0.4);
            backdrop-filter: blur(4px);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        `;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: white;
            border-radius: 24px;
            padding: 40px 32px;
            max-width: 440px;
            width: 100%;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0,0,0,0.15);
            animation: fadeInUp 0.3s ease;
        `;

        modal.innerHTML = `
            <div style="font-size: 48px; margin-bottom: 16px;">🎉</div>
            <h2 style="font-size: 22px; font-weight: 700; margin-bottom: 8px; color: #2D2D2D;">
                ${planNames[plan]} ${plan === 'pro' ? '专业版' : '企业版'}
            </h2>
            <p style="font-size: 36px; font-weight: 800; color: #FF6B81; margin: 16px 0;">
                ${price}
                <span style="font-size: 16px; font-weight: 400; color: #999;">/${billing === 'yearly' ? '年' : '月'}</span>
            </p>
            <p style="color: #666; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
                演示模式：LemonSqueezy 尚未配置。<br>
                部署后在 payment.js 中设置 storeId 和 variantId 即可启用真实支付。
            </p>
            <div style="display: flex; gap: 12px; justify-content: center;">
                <button id="demoCloseBtn" style="
                    padding: 12px 28px;
                    background: #FF6B81;
                    color: white;
                    border: none;
                    border-radius: 16px;
                    font-size: 15px;
                    font-weight: 600;
                    cursor: pointer;
                ">我知道了</button>
                <button id="demoActivateBtn" style="
                    padding: 12px 28px;
                    background: #FFF0F3;
                    color: #FF6B81;
                    border: 2px solid #FF6B81;
                    border-radius: 16px;
                    font-size: 15px;
                    font-weight: 600;
                    cursor: pointer;
                ">🔑 激活试用</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        // Close handler
        document.getElementById('demoCloseBtn').onclick = () => {
            document.body.removeChild(overlay);
        };

        // Demo activate - gives free Pro access for testing
        document.getElementById('demoActivateBtn').onclick = () => {
            saveSubscription({
                tier: SUBSCRIPTION_TIERS.PRO,
                plan: 'pro',
                billing: billing,
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days demo
                isDemo: true
            });
            document.body.removeChild(overlay);
            alert('✅ Pro功能已激活（演示模式，7天有效）');
            window.location.reload();
        };

        overlay.onclick = (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        };
    }

    /**
     * Verify license key via Vercel function
     */
    async function verifyLicense(licenseKey) {
        try {
            const response = await fetch(`${CONFIG.apiEndpoint}/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ licenseKey })
            });
            return await response.json();
        } catch(e) {
            console.error('License verification failed:', e);
            return { valid: false, error: e.message };
        }
    }

    // ============================================
    // PUBLIC API
    // ============================================
    return {
        getSubscription,
        saveSubscription,
        clearSubscription,
        hasProAccess,
        hasBusinessAccess,
        openCheckout,
        verifyLicense,
        SUBSCRIPTION_TIERS,
        CONFIG
    };
})();
