/**
 * app.js — Main Application Logic
 * 
 * Handles UI interactions, daily usage tracking, language switching,
 * API key management, and page routing.
 */

(function() {
    'use strict';

    // ============================================
    // STATE
    // ============================================
    const STATE = {
        currentLang: 'zh',          // 'zh' or 'en'
        currentPlatform: 'xiaohongshu',
        currentTone: 'normal',
        isGenerating: false,
        currentPage: 'generator',
        generatedTitles: []
    };

    // ============================================
    // DAILY USAGE
    // ============================================
    const DAILY_KEY = 'titlegen_daily_usage';
    const DAILY_LIMIT_FREE = 5;
    const DAILY_LIMIT_PRO = 99999;

    function getDailyUsage() {
        const today = new Date().toDateString();
        try {
            const raw = localStorage.getItem(DAILY_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                if (data.date === today) {
                    return data.count;
                }
            }
        } catch(e) {}
        return 0;
    }

    function incrementDailyUsage() {
        const today = new Date().toDateString();
        const currentCount = getDailyUsage();
        localStorage.setItem(DAILY_KEY, JSON.stringify({
            date: today,
            count: currentCount + 1
        }));
    }

    function getDailyLimit() {
        return Payment.hasProAccess() ? DAILY_LIMIT_PRO : DAILY_LIMIT_FREE;
    }

    function getRemainingDaily() {
        return Math.max(0, getDailyLimit() - getDailyUsage());
    }

    function updateDailyCounter() {
        const el = document.getElementById('dailyCount');
        if (el) {
            const remaining = getRemainingDaily();
            const limit = getDailyLimit();
            const label = limit === DAILY_LIMIT_PRO ? '∞' : remaining;
            el.textContent = label;
        }
    }

    // ============================================
    // LANGUAGE
    // ============================================
    function switchLanguage(lang) {
        STATE.currentLang = lang;
        
        // Update all elements with data-zh/data-en
        document.querySelectorAll('[data-zh], [data-en]').forEach(el => {
            if (lang === 'en' && el.getAttribute('data-en')) {
                el.innerHTML = el.getAttribute('data-en');
            } else if (lang === 'zh' && el.getAttribute('data-zh')) {
                el.innerHTML = el.getAttribute('data-zh');
            }
        });

        // Update input placeholders
        document.querySelectorAll('input[data-en-placeholder], input[data-zh-placeholder]').forEach(el => {
            if (lang === 'en' && el.getAttribute('data-en-placeholder')) {
                el.placeholder = el.getAttribute('data-en-placeholder');
            } else if (lang === 'zh' && el.getAttribute('data-zh-placeholder')) {
                el.placeholder = el.getAttribute('data-zh-placeholder');
            }
        });

        // Update lang toggle label
        document.getElementById('langLabel').textContent = lang === 'zh' ? 'EN' : '中';

        // Save preference
        localStorage.setItem('titlegen_lang', lang);
    }

    // ============================================
    // TOAST NOTIFICATION
    // ============================================
    function showToast(message, duration = 2500) {
        const toast = document.getElementById('toast');
        if (!toast) return;
        
        toast.textContent = message;
        toast.classList.add('visible');
        
        clearTimeout(toast._hideTimer);
        toast._hideTimer = setTimeout(() => {
            toast.classList.remove('visible');
        }, duration);
    }

    // ============================================
    // LOADING
    // ============================================
    function showLoading() {
        document.getElementById('loadingOverlay').classList.add('visible');
    }

    function hideLoading() {
        document.getElementById('loadingOverlay').classList.remove('visible');
    }

    // ============================================
    // TITLE GENERATION
    // ============================================
    async function handleGenerate() {
        const btn = document.getElementById('generateBtn');
        
        // Check if already generating
        if (STATE.isGenerating) return;
        STATE.isGenerating = true;
        btn.disabled = true;

        try {
            // Check API key
            if (!API.hasApiKey()) {
                showToast(STATE.currentLang === 'zh' 
                    ? '请先配置你的DeepSeek API Key（点击下方链接）' 
                    : 'Please configure your DeepSeek API Key first');
                document.getElementById('apiKeySection').classList.add('visible');
                STATE.isGenerating = false;
                btn.disabled = false;
                return;
            }

            // Check daily limit
            if (getRemainingDaily() <= 0) {
                showToast(STATE.currentLang === 'zh'
                    ? '今日免费次数已用完，升级Pro可无限使用 ✨'
                    : 'Daily limit reached. Upgrade to Pro for unlimited usage ✨');
                STATE.isGenerating = false;
                btn.disabled = false;
                return;
            }

            // Get input
            const keywords = document.getElementById('keywordInput').value.trim();
            if (!keywords) {
                showToast(STATE.currentLang === 'zh' 
                    ? '请输入内容主题描述' 
                    : 'Please describe your content topic');
                STATE.isGenerating = false;
                btn.disabled = false;
                return;
            }

            // Get platform and tone
            const platform = STATE.currentPlatform;
            const tone = STATE.currentTone;

            // Show loading
            showLoading();
            showToast(STATE.currentLang === 'zh' ? '正在生成爆款标题...' : 'Generating viral titles...');

            // Call API
            const titles = await API.generateTitles(platform, keywords, tone);
            
            // Store results
            STATE.generatedTitles = titles;
            
            // Increment usage
            incrementDailyUsage();
            
            // Display results
            displayTitles(titles, platform);
            
            // Update daily counter
            updateDailyCounter();
            
            // Show results section
            document.getElementById('resultsSection').classList.add('visible');
            
            // Scroll to results
            document.getElementById('resultsSection').scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });

            showToast(STATE.currentLang === 'zh' 
                ? `✅ 成功生成 ${titles.length} 个爆款标题！` 
                : `✅ Generated ${titles.length} viral titles!`);

        } catch (error) {
            console.error('Generation error:', error);
            
            let errorMsg = error.message;
            if (errorMsg.includes('API key')) {
                errorMsg = STATE.currentLang === 'zh'
                    ? 'API Key无效，请检查后重试'
                    : 'Invalid API Key. Please check and try again.';
            } else if (errorMsg.includes('401') || errorMsg.includes('403')) {
                errorMsg = STATE.currentLang === 'zh'
                    ? 'API认证失败，请检查API Key是否正确'
                    : 'API authentication failed. Please check your API Key.';
            } else if (errorMsg.includes('429') || errorMsg.includes('rate')) {
                errorMsg = STATE.currentLang === 'zh'
                    ? 'API请求过于频繁，请稍后重试'
                    : 'Too many requests. Please try again later.';
            } else if (errorMsg.includes('fetch') || errorMsg.includes('network') || errorMsg.includes('NetworkError')) {
                errorMsg = STATE.currentLang === 'zh'
                    ? '网络连接失败，请检查网络后重试'
                    : 'Network error. Please check your connection.';
            }
            
            showToast(`❌ ${errorMsg}`);
        } finally {
            hideLoading();
            STATE.isGenerating = false;
            btn.disabled = false;
        }
    }

    // ============================================
    // DISPLAY TITLES
    // ============================================
    function displayTitles(titles, platform) {
        const container = document.getElementById('titleList');
        if (!container) return;

        const platformTags = {
            xiaohongshu: '<span class="platform-tag xiaohongshu">小红书</span>',
            bilibili: '<span class="platform-tag bilibili">B站</span>',
            douyin: '<span class="platform-tag douyin">抖音</span>',
            zhihu: '<span class="platform-tag zhihu">知乎</span>'
        };

        container.innerHTML = titles.map((title, index) => `
            <div class="title-item" data-title="${escapeHtml(title)}">
                <span class="index-badge">${index + 1}</span>
                <span class="title-text">${escapeHtml(title)}</span>
                <div class="platform-tags">
                    ${platformTags[platform] || ''}
                </div>
                <button class="copy-btn" onclick="copyTitle('${escapeHtml(title).replace(/'/g, "\\'")}')" title="复制">
                    📋
                </button>
            </div>
        `).join('');
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ============================================
    // COPY
    // ============================================
    window.copyTitle = function(title) {
        navigator.clipboard.writeText(title).then(() => {
            showToast(STATE.currentLang === 'zh' ? '✅ 已复制到剪贴板' : '✅ Copied to clipboard');
        }).catch(() => {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = title;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showToast(STATE.currentLang === 'zh' ? '✅ 已复制到剪贴板' : '✅ Copied to clipboard');
        });
    };

    function copyAllTitles() {
        if (STATE.generatedTitles.length === 0) return;
        
        const text = STATE.generatedTitles.map((t, i) => `${i + 1}. ${t}`).join('\n');
        
        navigator.clipboard.writeText(text).then(() => {
            showToast(STATE.currentLang === 'zh' ? '✅ 已全部复制' : '✅ All copied!');
        }).catch(() => {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showToast(STATE.currentLang === 'zh' ? '✅ 已全部复制' : '✅ All copied!');
        });
    }

    // ============================================
    // PAGE ROUTING (SPA)
    // ============================================
    function navigateTo(pageName) {
        STATE.currentPage = pageName;
        
        // Hide all pages
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        
        // Show target page
        const targetPage = document.getElementById(`page-${pageName}`);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        // Update nav links
        document.querySelectorAll('.nav a').forEach(a => a.classList.remove('active'));
        const navMap = {
            'generator': '.nav a:first-child',
            'pricing': 'a[href="#pricing"]',
            'about': 'a[href="#about"]'
        };
        const selector = navMap[pageName];
        if (selector) {
            const navLink = document.querySelector(selector);
            if (navLink) navLink.classList.add('active');
        }

        // Close mobile menu
        closeMobileMenu();

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });

        // Update URL hash
        const hashMap = { generator: '', pricing: 'pricing', about: 'about' };
        window.location.hash = hashMap[pageName] || '';
    }

    function closeMobileMenu() {
        document.getElementById('nav').classList.remove('open');
    }

    // ============================================
    // API KEY MANAGEMENT
    // ============================================
    function initApiKeyUI() {
        const toggleEl = document.getElementById('apiKeyToggle');
        const inputGroup = document.getElementById('apiKeyInputGroup');
        const input = document.getElementById('apiKeyInput');
        const saveBtn = document.getElementById('saveApiKeyBtn');
        const clearBtn = document.getElementById('clearApiKeyBtn');

        // Pre-fill if exists
        if (API.hasApiKey()) {
            input.value = '••••••••••••••••';
            input.disabled = true;
        }

        // Toggle input visibility
        toggleEl.addEventListener('click', () => {
            inputGroup.style.display = inputGroup.style.display === 'none' ? 'flex' : 'none';
            if (inputGroup.style.display === 'flex' && !API.hasApiKey()) {
                input.focus();
            }
        });

        // Save API Key
        saveBtn.addEventListener('click', () => {
            let key = input.value.trim();
            
            // If already has key and input shows masked, let user unmask
            if (API.hasApiKey() && input.value.startsWith('••••')) {
                input.disabled = false;
                input.value = '';
                input.focus();
                return;
            }

            if (!key) {
                showToast(STATE.currentLang === 'zh' ? '请输入API Key' : 'Please enter an API Key');
                return;
            }

            if (key.startsWith('••••')) return;

            if (!key.startsWith('sk-')) {
                showToast(STATE.currentLang === 'zh' 
                    ? 'DeepSeek API Key 通常以 sk- 开头，请确认是否正确' 
                    : 'DeepSeek API keys usually start with "sk-". Please verify.');
                return;
            }

            API.saveApiKey(key);
            input.value = '••••••••••••••••';
            input.disabled = true;
            showToast(STATE.currentLang === 'zh' ? '✅ API Key 已保存' : '✅ API Key saved');
        });

        // Clear API Key
        clearBtn.addEventListener('click', () => {
            API.clearApiKey();
            input.value = '';
            input.disabled = false;
            input.focus();
            showToast(STATE.currentLang === 'zh' ? 'API Key 已清除' : 'API Key cleared');
        });
    }

    // ============================================
    // PRICING TOGGLE
    // ============================================
    function initPricingToggle() {
        const toggle = document.getElementById('billingToggle');
        const monthlyLabel = document.getElementById('monthlyLabel');
        const yearlyLabel = document.getElementById('yearlyLabel');
        const proPrice = document.getElementById('proPrice');
        const proPeriod = document.getElementById('proPeriod');
        const proOriginal = document.getElementById('proOriginal');

        let isYearly = false;

        toggle.addEventListener('click', () => {
            isYearly = !isYearly;
            toggle.classList.toggle('active');
            monthlyLabel.classList.toggle('active', !isYearly);
            yearlyLabel.classList.toggle('active', isYearly);

            if (isYearly) {
                proPrice.textContent = '¥199';
                proPeriod.textContent = STATE.currentLang === 'zh' ? '/年' : '/year';
                proOriginal.style.display = 'inline';
                updatePricingButtons('yearly');
            } else {
                proPrice.textContent = '¥19.9';
                proPeriod.textContent = STATE.currentLang === 'zh' ? '/月' : '/month';
                proOriginal.style.display = 'none';
                updatePricingButtons('monthly');
            }
        });
    }

    function updatePricingButtons(billing) {
        const proBtn = document.getElementById('proPricingBtn');
        proBtn.dataset.billing = billing;
    }

    // ============================================
    // INITIALIZATION
    // ============================================
    function init() {
        // Load language preference
        const savedLang = localStorage.getItem('titlegen_lang') || 'zh';
        switchLanguage(savedLang);

        // Update daily counter
        updateDailyCounter();

        // Platform selector
        document.querySelectorAll('.platform-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.platform-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                STATE.currentPlatform = btn.dataset.platform;
            });
        });

        // Tone selector
        document.querySelectorAll('.tone-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tone-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                STATE.currentTone = btn.dataset.tone;
            });
        });

        // Generate button
        document.getElementById('generateBtn').addEventListener('click', handleGenerate);
        
        // Enter key in keyword input
        document.getElementById('keywordInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleGenerate();
            }
        });

        // Copy all button
        document.getElementById('copyAllBtn').addEventListener('click', copyAllTitles);

        // Regenerate button
        document.getElementById('regenerateBtn').addEventListener('click', handleGenerate);

        // Language toggle
        document.getElementById('langToggle').addEventListener('click', () => {
            switchLanguage(STATE.currentLang === 'zh' ? 'en' : 'zh');
        });

        // API Key UI
        initApiKeyUI();

        // Pricing toggle
        initPricingToggle();

        // Pricing buttons
        document.getElementById('proPricingBtn').addEventListener('click', () => {
            const billing = document.getElementById('proPricingBtn').dataset.billing || 'monthly';
            Payment.openCheckout('pro', billing);
        });

        document.getElementById('businessPricingBtn').addEventListener('click', () => {
            Payment.openCheckout('business', 'monthly');
        });

        // Free plan button
        document.querySelectorAll('.btn-pricing')[0]?.addEventListener('click', () => {
            navigateTo('generator');
        });

        // Mobile menu toggle
        document.getElementById('menuToggle').addEventListener('click', () => {
            document.getElementById('nav').classList.toggle('open');
        });

        // Close mobile menu on link click
        document.querySelectorAll('.nav a').forEach(a => {
            a.addEventListener('click', (e) => {
                closeMobileMenu();
            });
        });

        // SPA routing
        document.querySelector('.nav a:first-child').addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo('generator');
        });

        document.querySelector('a[href="#pricing"]').addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo('pricing');
        });

        document.querySelector('a[href="#about"]').addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo('about');
        });

        // Footer links
        document.querySelectorAll('.footer-links a').forEach(a => {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                const href = a.getAttribute('href');
                if (href === '#pricing') navigateTo('pricing');
                else if (href === '#about') navigateTo('about');
                else navigateTo('generator');
            });
        });

        // Header scroll effect
        window.addEventListener('scroll', () => {
            const header = document.getElementById('header');
            if (window.scrollY > 50) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        });

        // Handle hash on load
        const hash = window.location.hash.replace('#', '');
        if (hash === 'pricing') navigateTo('pricing');
        else if (hash === 'about') navigateTo('about');
        else navigateTo('generator');

        // Check if API key exists, show section if not
        if (!API.hasApiKey()) {
            document.getElementById('apiKeySection').classList.add('visible');
        }

        console.log('🎯 AI Title Generator initialized');
        console.log(`📊 Language: ${STATE.currentLang}`);
        console.log(`🔑 API Key: ${API.hasApiKey() ? 'configured' : 'not set'}`);
        console.log(`💎 Plan: ${Payment.getSubscription().tier}`);
        console.log(`📅 Today's usage: ${getDailyUsage()}/${getDailyLimit()}`);
    }

    // ============================================
    // START
    // ============================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
