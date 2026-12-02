/**
 * PawHub Admin Back-Page Navigation System
 * 
 * Provides intelligent, stack-based Back navigation across all Admin pages.
 * - Tracks admin navigation history in sessionStorage
 * - Preserves query parameters, filters, sorting, and route parameters
 * - Handles browser Back/Forward and popstate seamlessly
 * - Provides fallback to Admin Dashboard when history is exhausted
 * - Exposes window.AdminNavigator for global reuse
 */
(function (window, document) {
    'use strict';

    var STORAGE_KEY = 'pawhub_admin_nav_stack';
    var FALLBACK_URL = '/admin/';

    var AdminNavigator = {
        /**
         * Get the current history stack from sessionStorage
         */
        getStack: function () {
            try {
                var raw = sessionStorage.getItem(STORAGE_KEY);
                return raw ? JSON.parse(raw) : [];
            } catch (e) {
                return [];
            }
        },

        /**
         * Save the history stack to sessionStorage
         */
        saveStack: function (stack) {
            try {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
            } catch (e) {
                // Storage full or unavailable
            }
        },

        /**
         * Record current page URL into the admin navigation stack
         */
        recordCurrentPage: function () {
            var currentUrl = window.location.pathname + window.location.search;
            
            // Only track admin paths, ignore login/logout/transient pages
            if (!window.location.pathname.startsWith('/admin/')) return;
            if (window.location.pathname.includes('/login') || window.location.pathname.includes('/logout')) return;

            var stack = this.getStack();

            // If stack is empty, initialize with Dashboard if not already on it
            if (stack.length === 0) {
                if (currentUrl !== FALLBACK_URL && currentUrl !== '/admin') {
                    stack.push(FALLBACK_URL);
                }
                stack.push(currentUrl);
            } else {
                var lastUrl = stack[stack.length - 1];

                // If user refreshed or navigated to the same URL, keep stack as is
                if (lastUrl === currentUrl) {
                    this.updateUI();
                    return;
                }

                // Check if user navigated BACK to a page already in stack
                var existingIndex = stack.lastIndexOf(currentUrl);
                if (existingIndex !== -1 && existingIndex < stack.length - 1) {
                    // User stepped back — prune stack to current position
                    stack = stack.slice(0, existingIndex + 1);
                } else {
                    // Moving forward/deeper into admin hierarchy — push to stack (limit to max 30 items)
                    stack.push(currentUrl);
                    if (stack.length > 30) stack.shift();
                }
            }

            this.saveStack(stack);
            this.updateUI();
        },

        /**
         * Check if Back navigation is available
         */
        canGoBack: function () {
            var currentUrl = window.location.pathname + window.location.search;
            var isDashboard = (currentUrl === '/admin/' || currentUrl === '/admin');
            var stack = this.getStack();
            return !isDashboard || stack.length > 1;
        },

        /**
         * Navigate back to the previous Admin page
         */
        goBack: function () {
            var stack = this.getStack();
            var currentUrl = window.location.pathname + window.location.search;

            // 1. If we have at least 2 entries in our stack
            if (stack.length > 1) {
                // Remove current page from top of stack
                if (stack[stack.length - 1] === currentUrl) {
                    stack.pop();
                }
                var targetUrl = stack.pop() || FALLBACK_URL;
                this.saveStack(stack);

                // If target is same as current, fallback to dashboard
                if (targetUrl === currentUrl) {
                    targetUrl = FALLBACK_URL;
                }

                window.location.href = targetUrl;
                return;
            }

            // 2. Check browser document.referrer if from same admin origin
            if (document.referrer && document.referrer.includes('/admin/')) {
                try {
                    var refUrl = new URL(document.referrer);
                    var refPath = refUrl.pathname + refUrl.search;
                    if (refPath !== currentUrl) {
                        window.location.href = refPath;
                        return;
                    }
                } catch (e) {}
            }

            // 3. Safe fallback to Admin Dashboard
            if (currentUrl !== FALLBACK_URL && currentUrl !== '/admin') {
                window.location.href = FALLBACK_URL;
            } else if (window.history.length > 1) {
                window.history.back();
            }
        },

        /**
         * Update Back button visibility and attributes
         */
        updateUI: function () {
            var btn = document.getElementById('adminBackNavBtn');
            if (!btn) return;

            var currentUrl = window.location.pathname + window.location.search;
            var isRootDashboard = (currentUrl === '/admin/' || currentUrl === '/admin');

            if (isRootDashboard && this.getStack().length <= 1) {
                btn.style.display = 'none';
            } else {
                btn.style.display = 'inline-flex';
            }
        },

        /**
         * Initialize event listeners and auto-record page
         */
        init: function () {
            this.recordCurrentPage();

            // Keyboard shortcut: Alt + Left Arrow or Alt + Backspace
            document.addEventListener('keydown', function (e) {
                if ((e.altKey && e.key === 'ArrowLeft') || (e.altKey && e.key === 'Backspace')) {
                    var activeTag = (document.activeElement && document.activeElement.tagName) || '';
                    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
                        return;
                    }
                    e.preventDefault();
                    AdminNavigator.goBack();
                }
            });

            // Handle browser popstate
            window.addEventListener('popstate', function () {
                AdminNavigator.recordCurrentPage();
            });
        }
    };

    window.AdminNavigator = AdminNavigator;

    /**
     * Cross-Frame & Cross-Tab Real-Time Admin Mutation Broadcaster
     * Calls dashboard stats updater, clears in-memory caches, and dispatches events.
     */
    window.notifyAdminMutation = function (type) {
        try {
            var now = Date.now().toString();
            var payload = JSON.stringify({ type: type || 'mutation', timestamp: now });
            try { localStorage.setItem('pawhub_admin_mutation', payload); } catch (e) {}
            try { localStorage.setItem('pawhub_last_mutation', now); } catch (e) {}

            // Direct in-window or parent-frame dashboard update
            if (window.parent && typeof window.parent.refreshAdminDashboardStats === 'function') {
                window.parent.refreshAdminDashboardStats(true);
            }
            if (typeof window.refreshAdminDashboardStats === 'function') {
                window.refreshAdminDashboardStats(true);
            }
            // Clear in-memory cache so stale HTML is never re-rendered
            if (window.portalCache && typeof window.portalCache.clear === 'function') {
                window.portalCache.clear();
            }
            if (window.parent && window.parent.portalCache && typeof window.parent.portalCache.clear === 'function') {
                window.parent.portalCache.clear();
            }
            window.dispatchEvent(new CustomEvent('pawhub:stat-changed', { detail: { type: type } }));
        } catch (err) {
            console.warn('notifyAdminMutation warning:', err);
        }
    };

    // Auto-init on DOMContentLoaded or immediate
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            AdminNavigator.init();
        });
    } else {
        AdminNavigator.init();
    }
})(window, document);

