/**
 * PawHub Admin Advanced Universal Auto-Suggestions & Real-Time Filter Search System
 * Consistent across EVERY Admin section: Orders, Products, Users, Doctors, Shelters,
 * Pets, Health Records, Prescriptions, Bootcamps, Blogs, Bookings, Appointments,
 * Payments, Complaints, Notifications, Reviews, Notepad, Sections & Django Admin Changelists.
 */

(function () {
    'use strict';

    class AdminAutoSuggest {
        /**
         * Universal tokenized, case-insensitive, symbol-stripping matcher for any DOM item.
         * @param {HTMLElement} el - Table row, card, or list element
         * @param {string} query - Search query string
         * @returns {boolean}
         */
        static matchesElement(el, query) {
            if (!query || !query.trim()) return true;
            if (!el) return false;

            const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
            if (tokens.length === 0) return true;

            // Collect text from data-attributes, textContent, innerText
            let combined = '';
            
            // 1. All data-* attributes
            if (el.attributes) {
                for (let i = 0; i < el.attributes.length; i++) {
                    const attr = el.attributes[i];
                    if (attr.name.startsWith('data-')) {
                        combined += ' ' + attr.value.toLowerCase();
                    }
                }
            }

            // 2. Element text content
            combined += ' ' + (el.textContent || el.innerText || '').toLowerCase();

            // 3. Normalized identifiers (#67, @ashik, $500, ORD-67, order#67)
            const explicitId = el.getAttribute('data-id') || el.getAttribute('data-order-id') || el.getAttribute('data-bvc') || '';
            if (explicitId) {
                combined += ` #${explicitId.toLowerCase()} ord-${explicitId.toLowerCase()} order#${explicitId.toLowerCase()}`;
            }

            combined = combined.replace(/\s+/g, ' ');

            return tokens.every(token => {
                if (combined.includes(token)) return true;

                // Strip leading symbols: #, @, $, ৳
                const cleanSymbol = token.replace(/^[#@৳$]/, '').trim();
                if (cleanSymbol && combined.includes(cleanSymbol)) return true;

                // Strip common prefixes: order#, ord-, id:, bvc:
                const cleanPrefix = token.replace(/^(order\s*#?|ord-?|id:|bvc:|#)/i, '').trim();
                if (cleanPrefix && combined.includes(cleanPrefix)) return true;

                // Strip dot from abbreviations: dr. -> dr, mr. -> mr
                const cleanDot = token.replace(/\./g, '').trim();
                if (cleanDot && combined.includes(cleanDot)) return true;

                return false;
            });
        }

        // Backward compatibility
        static matchesRow(row, query) {
            return AdminAutoSuggest.matchesElement(row, query);
        }

        constructor(config) {
            this.config = config || {};
            this.input = typeof config.input === 'string' ? document.querySelector(config.input) : config.input;
            if (!this.input) return;

            // Mark as initialized to prevent duplicate attachments
            if (this.input.dataset.autoSuggestInitialized === 'true') return;
            this.input.dataset.autoSuggestInitialized = 'true';

            this.wrapper = typeof config.wrapper === 'string' ? document.querySelector(config.wrapper) : (config.wrapper || this.input.closest('.search-wrapper, .search-container, .search-box, .search-box-wrap, .search-wrap, .modern-search-wrapper') || this.input.parentElement);
            this.panel = typeof config.panel === 'string' ? document.querySelector(config.panel) : config.panel;
            this.clearBtn = typeof config.clearBtn === 'string' ? document.querySelector(config.clearBtn) : (config.clearBtn || (this.wrapper ? this.wrapper.querySelector('.search-clear-btn, #searchClear, [title="Clear search"]') : null));
            this.rowSelector = config.rowSelector || null;
            this.cardSelector = config.cardSelector || null;
            this.itemType = config.itemType || this.detectItemType();
            this.placeholder = config.placeholder || this.input.getAttribute('placeholder') || 'Search records...';
            this.quickFilters = config.quickFilters || this.detectQuickFilters();
            this.onFilter = config.onFilter || null;
            this.emptyStateEl = typeof config.emptyState === 'string' ? document.querySelector(config.emptyState) : config.emptyState;
            this.extractItem = config.extractItem || this.defaultExtractItem.bind(this);
            
            this.selectedIndex = -1;
            this.currentItems = [];

            this.ensurePanel();
            this.init();
        }

        detectItemType() {
            const path = window.location.pathname.toLowerCase();
            if (path.includes('order')) return 'Order';
            if (path.includes('product')) return 'Product';
            if (path.includes('user') || path.includes('account')) return 'User';
            if (path.includes('doctor') || path.includes('veterinary')) return 'Doctor';
            if (path.includes('shelter')) return 'Shelter';
            if (path.includes('pet')) return 'Pet';
            if (path.includes('healthrecord')) return 'Health Record';
            if (path.includes('vaccin')) return 'Vaccination';
            if (path.includes('bootcamp')) return 'Bootcamp';
            if (path.includes('blog')) return 'Article';
            if (path.includes('adoption')) return 'Adoption';
            if (path.includes('booking')) return 'Booking';
            if (path.includes('appointment')) return 'Appointment';
            if (path.includes('payment')) return 'Payment';
            if (path.includes('complaint')) return 'Complaint';
            if (path.includes('notification')) return 'Notification';
            if (path.includes('review')) return 'Review';
            if (path.includes('seller')) return 'Seller';
            return 'Record';
        }

        detectQuickFilters() {
            const pills = document.querySelectorAll('.filter-pill, .timeline-tab, .filter-pills a, .filter-pills button');
            const list = [];
            pills.forEach(pill => {
                const text = pill.textContent.replace(/\(\d+\)/g, '').trim();
                const iconEl = pill.querySelector('i');
                const icon = iconEl ? iconEl.className : '';
                if (text && text.length < 24 && !text.toLowerCase().includes('clear') && !text.toLowerCase().includes('all') && list.length < 5) {
                    list.push({ label: text, value: text.replace(/[^\w\s-]/g, '').trim(), icon: icon });
                }
            });
            return list;
        }

        ensurePanel() {
            if (!this.panel) {
                // Look for existing suggestion panel in wrapper
                if (this.wrapper) {
                    this.panel = this.wrapper.querySelector('.search-suggestions-panel');
                }
            }
            if (!this.panel) {
                this.panel = document.createElement('div');
                this.panel.className = 'search-suggestions-panel';
                if (this.wrapper) {
                    if (window.getComputedStyle(this.wrapper).position === 'static') {
                        this.wrapper.style.position = 'relative';
                    }
                    this.wrapper.appendChild(this.panel);
                } else if (this.input.parentElement) {
                    if (window.getComputedStyle(this.input.parentElement).position === 'static') {
                        this.input.parentElement.style.position = 'relative';
                    }
                    this.input.parentElement.appendChild(this.panel);
                }
            }
        }

        init() {
            // Global keyboard shortcut: ⌘K or Ctrl+K
            document.addEventListener('keydown', (e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                    if (document.activeElement !== this.input) {
                        e.preventDefault();
                        this.input.focus();
                        this.input.select();
                    }
                }
            });

            // Prevent form submit on input ENTER if we want live filtering or dropdown selection
            const form = this.input.closest('form');
            if (form) {
                form.addEventListener('submit', (e) => {
                    if (this.panel && this.panel.classList.contains('active') && this.selectedIndex >= 0) {
                        e.preventDefault();
                        const items = this.panel.querySelectorAll('.suggestion-item');
                        if (items[this.selectedIndex]) {
                            items[this.selectedIndex].click();
                        }
                    }
                });
            }

            // Real-time input listeners across every keystroke
            this.input.addEventListener('focus', () => this.handleFocus());
            this.input.addEventListener('click', () => this.handleFocus());
            this.input.addEventListener('input', () => this.handleInput());
            this.input.addEventListener('keyup', (e) => {
                if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab'].includes(e.key)) return;
                this.handleInput();
            });
            this.input.addEventListener('paste', () => {
                setTimeout(() => this.handleInput(), 10);
            });
            this.input.addEventListener('cut', () => {
                setTimeout(() => this.handleInput(), 10);
            });
            this.input.addEventListener('change', () => this.handleInput());
            this.input.addEventListener('search', () => this.handleInput());
            this.input.addEventListener('keydown', (e) => this.handleKeydown(e));

            // Clear button handling
            if (this.clearBtn) {
                this.clearBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.input.value = '';
                    this.updateClearBtn();
                    this.executeFilter('');
                    this.renderDefaultPanel();
                    this.input.focus();
                });
            }

            // Close suggestions on outside click
            document.addEventListener('click', (e) => {
                if (this.wrapper && !this.wrapper.contains(e.target) && !this.input.contains(e.target)) {
                    this.closePanel();
                }
            });

            this.updateClearBtn();
        }

        updateClearBtn() {
            if (!this.clearBtn) return;
            const hasVal = (this.input.value || '').trim().length > 0;
            this.clearBtn.style.display = hasVal ? 'inline-flex' : 'none';
        }

        handleFocus() {
            const query = (this.input.value || '').trim();
            if (!query) {
                this.renderDefaultPanel();
            } else {
                this.renderSuggestions(query);
            }
            this.openPanel();
        }

        handleInput() {
            this.updateClearBtn();
            const query = (this.input.value || '').trim();
            this.executeFilter(query);

            if (!query) {
                this.renderDefaultPanel();
            } else {
                this.renderSuggestions(query);
            }
            this.openPanel();
        }

        executeFilter(query) {
            // If page provides custom filter function, execute it
            if (typeof this.onFilter === 'function') {
                this.onFilter(query);
                return;
            }

            // Otherwise, execute universal DOM filtering
            this.universalDomFilter(query);
        }

        getTargetElements() {
            // 1. Explicit rowSelector
            if (this.rowSelector) {
                const rows = document.querySelectorAll(this.rowSelector);
                if (rows.length > 0) return Array.from(rows);
            }

            // 2. Explicit cardSelector
            if (this.cardSelector) {
                const cards = document.querySelectorAll(this.cardSelector);
                if (cards.length > 0) return Array.from(cards);
            }

            // 3. Known page containers
            const selectors = [
                '#ordersTableBody tr.order-table-row',
                '#productGridView .product-card',
                '#productTableBody tr',
                '#usersTableBody tr',
                '.doctor-row-item',
                '#shelterTableBody tr',
                '.shelter-row-item',
                '#petsTableBody tr',
                '#healthRecordsTableBody tr',
                '#adoptionsTableBody tr',
                '#bookingsTableBody tr',
                '#appointmentsTableBody tr',
                '#paymentsTableBody tr',
                '#complaintsTableBody tr',
                '#notificationsTableBody tr',
                '#reviewsTableBody tr',
                '.bootcamp-card',
                '.blog-card',
                '#result_list tbody tr',
                '.admin-table tbody tr',
                'table.table tbody tr',
                'table tbody tr'
            ];

            for (let sel of selectors) {
                const els = document.querySelectorAll(sel);
                if (els.length > 0) {
                    // Filter out header or empty-state rows
                    return Array.from(els).filter(el => {
                        return !el.classList.contains('empty-state-row') &&
                               !el.classList.contains('no-results-row') &&
                               !el.id.includes('EmptyState') &&
                               !el.querySelector('th[scope="col"]');
                    });
                }
            }

            return [];
        }

        universalDomFilter(query) {
            const elements = this.getTargetElements();
            if (!elements || elements.length === 0) return;

            let visibleCount = 0;
            const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);

            elements.forEach(el => {
                const isMatch = tokens.length === 0 || AdminAutoSuggest.matchesElement(el, query);
                if (isMatch) {
                    el.style.display = '';
                    visibleCount++;
                } else {
                    el.style.display = 'none';
                }
            });

            // Also check for dual views (e.g. Products has both .product-card and #productTableBody tr)
            const productCards = document.querySelectorAll('.product-card');
            const productRows = document.querySelectorAll('#productTableBody tr');
            if (productCards.length > 0 && productRows.length > 0) {
                productCards.forEach((card, idx) => {
                    const row = productRows[idx];
                    const isMatch = tokens.length === 0 || AdminAutoSuggest.matchesElement(card, query);
                    card.style.display = isMatch ? '' : 'none';
                    if (row) row.style.display = isMatch ? '' : 'none';
                });
            }

            this.updateEmptyState(visibleCount, query);
        }

        updateEmptyState(visibleCount, query) {
            // Find existing empty state element
            const emptyEl = this.emptyStateEl || document.querySelector(
                '#noMatchState, #noDoctorsMatchState, #noSheltersMatchState, #ordersClientEmptyStateRow, #noResultsState, .empty-state'
            );

            if (emptyEl) {
                emptyEl.style.display = visibleCount === 0 ? '' : 'none';
                const queryText = emptyEl.querySelector('.query-text, strong, .empty-query');
                if (queryText && query) {
                    queryText.textContent = query;
                }
            } else {
                // If table exists but no empty state row, handle dynamic empty row in table
                const tableBody = document.querySelector('#result_list tbody, .admin-table tbody, table tbody');
                if (tableBody) {
                    let dynRow = tableBody.querySelector('.universal-dynamic-empty-row');
                    if (visibleCount === 0 && query) {
                        if (!dynRow) {
                            dynRow = document.createElement('tr');
                            dynRow.className = 'universal-dynamic-empty-row';
                            const colSpan = (tableBody.closest('table').querySelector('thead tr')?.children.length) || 8;
                            dynRow.innerHTML = `
                                <td colspan="${colSpan}" style="padding: 36px 20px; text-align: center; color: #64748b; background: #fafafa;">
                                    <div style="font-size: 1.6rem; margin-bottom: 8px; color: #94a3b8;">🔍</div>
                                    <div style="font-size: 0.95rem; font-weight: 700; color: #1e293b;">No matching ${this.escapeHtml(this.itemType)}s found</div>
                                    <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 4px;">No records match "<strong>${this.escapeHtml(query)}</strong>". Try clearing your search query.</div>
                                </td>
                            `;
                            tableBody.appendChild(dynRow);
                        }
                        dynRow.style.display = '';
                    } else if (dynRow) {
                        dynRow.style.display = 'none';
                    }
                }
            }
        }

        handleKeydown(e) {
            if (!this.panel || !this.panel.classList.contains('active')) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    this.openPanel();
                }
                return;
            }

            const items = this.panel.querySelectorAll('.suggestion-item');
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (items.length === 0) return;
                this.selectedIndex = (this.selectedIndex + 1) % items.length;
                this.updateSelection(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (items.length === 0) return;
                this.selectedIndex = (this.selectedIndex - 1 + items.length) % items.length;
                this.updateSelection(items);
            } else if (e.key === 'Enter') {
                if (this.selectedIndex >= 0 && items[this.selectedIndex]) {
                    e.preventDefault();
                    items[this.selectedIndex].click();
                } else {
                    const query = (this.input.value || '').trim();
                    this.executeFilter(query);
                    this.closePanel();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.closePanel();
            }
        }

        updateSelection(items) {
            items.forEach((item, i) => {
                if (i === this.selectedIndex) {
                    item.classList.add('selected');
                    item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                } else {
                    item.classList.remove('selected');
                }
            });
        }

        openPanel() {
            if (!this.panel) return;
            this.panel.classList.add('active');
            this.panel.style.display = 'block';
            this.panel.style.opacity = '1';
            this.panel.style.transform = 'translateY(0) scale(1)';
            this.panel.style.visibility = 'visible';
            this.panel.style.pointerEvents = 'auto';
        }

        closePanel() {
            if (!this.panel) return;
            this.panel.classList.remove('active');
            this.panel.style.opacity = '0';
            this.panel.style.transform = 'translateY(-6px) scale(0.98)';
            this.panel.style.pointerEvents = 'none';
            setTimeout(() => {
                if (this.panel && !this.panel.classList.contains('active')) {
                    this.panel.style.display = 'none';
                }
            }, 200);
            this.selectedIndex = -1;
        }

        defaultExtractItem(el) {
            if (!el) return null;

            const titleEl = el.querySelector(
                '.entity-title, .user-name, .product-title, .doctor-name, .shelter-name, .pet-name, strong, h3, h4, .order-id-badge, [data-title]'
            );
            const subEl = el.querySelector(
                '.entity-sub, .user-email, .product-brand, .doctor-clinic, .shelter-location, .pet-breed, small, .text-muted, [data-sub]'
            );
            const tagEl = el.querySelector(
                '.badge, .status-badge, .pill, .filter-pill, .tag, [data-status]'
            );
            const imgEl = el.querySelector('img');

            const titleText = titleEl ? titleEl.textContent.trim() : (el.getAttribute('data-name') || el.getAttribute('data-title') || el.getAttribute('data-id') || 'Record');
            const subText = subEl ? subEl.textContent.trim() : (el.getAttribute('data-email') || el.getAttribute('data-location') || el.getAttribute('data-brand') || '');
            const tagText = tagEl ? tagEl.textContent.trim() : (el.getAttribute('data-status') || '');
            const searchVal = el.getAttribute('data-search-val') || titleText;

            return {
                title: titleText,
                sub: subText,
                image: imgEl ? imgEl.src : null,
                tag: tagText,
                searchVal: searchVal,
                rawElement: el
            };
        }

        getAllItems() {
            const elements = this.getTargetElements();
            const items = [];
            elements.forEach(el => {
                const data = this.extractItem(el);
                if (data && data.title) {
                    items.push(data);
                }
            });
            return items;
        }

        escapeHtml(str) {
            if (!str) return '';
            return String(str).replace(/[&<>"']/g, m => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
            })[m]);
        }

        highlightMatch(text, query) {
            if (!text) return '';
            if (!query || !query.trim()) return this.escapeHtml(text);

            const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
            if (tokens.length === 0) return this.escapeHtml(text);

            let escaped = this.escapeHtml(text);
            tokens.forEach(token => {
                const cleanToken = token.replace(/^[#@৳$]/, '').trim();
                const tokenToHighlight = cleanToken || token;
                const escapedToken = tokenToHighlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                if (escapedToken) {
                    const regex = new RegExp(`(${escapedToken})`, 'gi');
                    escaped = escaped.replace(regex, '<mark style="background: #fef08a; color: #854d0e; padding: 0 2px; border-radius: 2px; font-weight: 700;">$1</mark>');
                }
            });
            return escaped;
        }

        renderDefaultPanel() {
            let html = '';

            if (this.quickFilters && this.quickFilters.length > 0) {
                html += `
                    <div class="suggestion-section-title">
                        <span><i class="fa-solid fa-bolt" style="color: #f59e0b; margin-right: 4px;"></i> Quick Filters</span>
                    </div>
                    <div class="suggestion-chips-grid">
                        ${this.quickFilters.map(f => `
                            <button type="button" class="suggestion-chip" data-quick-val="${this.escapeHtml(f.value)}">
                                ${f.icon ? `<i class="${f.icon}"></i>` : ''} ${this.escapeHtml(f.label)}
                            </button>
                        `).join('')}
                    </div>
                `;
            }

            // Top items from table/cards (up to 5)
            const allItems = this.getAllItems().slice(0, 5);
            if (allItems.length > 0) {
                html += `
                    <div class="suggestion-section-title" style="margin-top: 6px;">
                        <span><i class="fa-regular fa-clock" style="margin-right: 4px;"></i> Recent ${this.escapeHtml(this.itemType)}s</span>
                        <span style="font-size: 0.7rem; font-weight: 500; color: #94a3b8;">Instant Live Search</span>
                    </div>
                    <div class="suggestion-list">
                        ${allItems.map(item => this.renderSuggestionItemHtml(item, '')).join('')}
                    </div>
                `;
            }

            html += `
                <div class="suggestion-footer" style="padding: 8px 12px 4px; font-size: 0.72rem; color: #94a3b8; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
                    <span>Navigate with <kbd style="font-size: 0.68rem; padding: 1px 4px; background: #e2e8f0; border-radius: 4px; color: #475569;">↑</kbd> <kbd style="font-size: 0.68rem; padding: 1px 4px; background: #e2e8f0; border-radius: 4px; color: #475569;">↓</kbd></span>
                    <span>Instant character search</span>
                </div>
            `;

            this.panel.innerHTML = html;
            this.bindEvents();
        }

        renderSuggestions(query) {
            const allElements = this.getTargetElements();
            const matches = [];

            allElements.forEach(el => {
                if (AdminAutoSuggest.matchesElement(el, query)) {
                    const data = this.extractItem(el);
                    if (data && data.title) {
                        matches.push(data);
                    }
                }
            });

            let html = '';

            if (matches.length === 0) {
                html = `
                    <div class="suggestion-empty" style="padding: 20px 16px; text-align: center; color: #64748b;">
                        <i class="fa-solid fa-magnifying-glass" style="font-size: 1.4rem; color: #cbd5e1; margin-bottom: 8px; display: block;"></i>
                        <div style="font-weight: 700; font-size: 0.88rem; color: #1e293b;">No ${this.escapeHtml(this.itemType)}s matching "<strong>${this.escapeHtml(query)}</strong>"</div>
                        <div style="font-size: 0.75rem; margin-top: 4px; color: #94a3b8;">Auto-filtering is active across all fields</div>
                    </div>
                `;
            } else {
                html += `
                    <div class="suggestion-section-title">
                        <span>Found ${matches.length} matching ${this.escapeHtml(this.itemType)}${matches.length > 1 ? 's' : ''}</span>
                        <span style="font-size: 0.7rem; font-weight: 700; color: #10b981;">● Live Active</span>
                    </div>
                    <div class="suggestion-list">
                        ${matches.slice(0, 6).map(item => this.renderSuggestionItemHtml(item, query)).join('')}
                    </div>
                    <div class="suggestion-footer" style="padding: 8px 12px 4px; font-size: 0.72rem; color: #94a3b8; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
                        <span>Showing top matches</span>
                        <span>Press <kbd style="font-size: 0.68rem; padding: 1px 4px; background: #e2e8f0; border-radius: 4px; color: #475569;">Esc</kbd> to close</span>
                    </div>
                `;
            }

            this.panel.innerHTML = html;
            this.selectedIndex = -1;
            this.bindEvents();
        }

        renderSuggestionItemHtml(item, query) {
            const highlightedTitle = this.highlightMatch(item.title, query);
            const highlightedSub = this.highlightMatch(item.sub, query);
            const initial = item.title ? item.title.replace(/^[^a-zA-Z0-9]+/, '').charAt(0).toUpperCase() || '?' : '?';

            const avatarHtml = item.image ? 
                `<img src="${this.escapeHtml(item.image)}" class="suggestion-avatar" alt="${this.escapeHtml(item.title)}">` :
                `<div class="suggestion-avatar">${initial}</div>`;

            const tagHtml = item.tag ? `<span class="suggestion-tag" style="font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 9999px; background: #e0f2fe; color: #0369a1; margin-left: auto;">${this.escapeHtml(item.tag)}</span>` : '';
            const clickVal = item.searchVal || item.title;

            return `
                <div class="suggestion-item" data-title="${this.escapeHtml(item.title)}" data-val="${this.escapeHtml(clickVal)}">
                    ${avatarHtml}
                    <div class="suggestion-info">
                        <span class="suggestion-title">${highlightedTitle}</span>
                        ${item.sub ? `<span class="suggestion-sub" style="font-size: 0.76rem; color: #64748b; margin-top: 1px;">${highlightedSub}</span>` : ''}
                    </div>
                    ${tagHtml}
                </div>
            `;
        }

        bindEvents() {
            // Quick filter chips click
            this.panel.querySelectorAll('.suggestion-chip').forEach(chip => {
                chip.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const val = chip.getAttribute('data-quick-val');
                    this.input.value = val;
                    this.updateClearBtn();
                    this.executeFilter(val);
                    this.closePanel();
                    this.input.focus();
                });
            });

            // Suggestion items click
            this.panel.querySelectorAll('.suggestion-item').forEach(item => {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const val = item.getAttribute('data-val') || item.getAttribute('data-title') || '';
                    this.input.value = val;
                    this.updateClearBtn();
                    this.executeFilter(val);
                    this.closePanel();
                    this.input.focus();
                });
            });
        }

        /**
         * Global auto-initialization scanning all search bars across PawHub Admin.
         */
        static autoInit() {
            const searchInputSelectors = [
                '#orderSearchInput',
                '#productSearchInput',
                '#userSearchInput',
                '#doctorSearchInput',
                '#shelterSearchInput',
                '#petSearchInput',
                '#healthSearchInput',
                '#vaccineSearchInput',
                '#bootcampSearchInput',
                '#blogSearchInput',
                '#adoptionSearchInput',
                '#bookingSearchInput',
                '#appointmentSearchInput',
                '#paymentSearchInput',
                '#complaintSearchInput',
                '#notificationSearchInput',
                '#reviewSearchInput',
                '#sellerSearchInput',
                '#doctorSearch',
                '#searchbar',
                '.search-input',
                '.search-wrapper input[type="text"]',
                '.search-wrapper input[name="q"]',
                '.search-container input[type="text"]',
                '.search-container input[name="q"]',
                '.search-box input',
                '.search-wrap input',
                '.modern-search-wrapper input',
                'input[name="q"]'
            ];

            const seenInputs = new Set();

            searchInputSelectors.forEach(sel => {
                document.querySelectorAll(sel).forEach(input => {
                    if (input && !seenInputs.has(input) && input.type !== 'hidden' && input.type !== 'checkbox') {
                        seenInputs.add(input);
                        
                        // Pick up section-specific callbacks if registered in window
                        let onFilterCallback = null;
                        if (input.id === 'orderSearchInput' && typeof window.applyOrderFilters === 'function') {
                            onFilterCallback = window.applyOrderFilters;
                        } else if (input.id === 'productSearchInput' && typeof window.filterProductCatalog === 'function') {
                            onFilterCallback = window.filterProductCatalog;
                        } else if (input.id === 'doctorSearchInput' && typeof window.filterDoctorTable === 'function') {
                            onFilterCallback = window.filterDoctorTable;
                        } else if (input.id === 'shelterSearchInput' && typeof window.filterShelterTable === 'function') {
                            onFilterCallback = window.filterShelterTable;
                        } else if (input.id === 'sellerSearchInput' && typeof window.filterSellers === 'function') {
                            onFilterCallback = window.filterSellers;
                        } else if (input.id === 'doctorSearch' && typeof window.filterTable === 'function') {
                            onFilterCallback = window.filterTable;
                        } else if (input.id === 'userSearchInput' && typeof window.applyUserFilters === 'function') {
                            onFilterCallback = window.applyUserFilters;
                        }

                        new AdminAutoSuggest({
                            input: input,
                            onFilter: onFilterCallback
                        });
                    }
                });
            });
        }
    }

    /**
     * AdminCustomSelect: In-page compact scrollable custom select system.
     * Prevents full-screen OS dropdown popovers on macOS and mobile by rendering
     * a beautiful in-page dropdown with maximum height of 240px and live search.
     */
    class AdminCustomSelect {
        constructor(selectEl) {
            this.select = selectEl;
            if (!this.select || this.select.dataset.phSelectInit === 'true') return;
            this.select.dataset.phSelectInit = 'true';
            this.select.classList.add('ph-select-init');

            this.options = Array.from(this.select.options);
            if (this.options.length === 0) return;

            this.isOpen = false;
            this.buildUI();
            this.bindEvents();
            this.observeNativeSelect();
        }

        buildUI() {
            // Check if select should be block-level
            const isFilterBar = Boolean(this.select.closest('.filter-bar, .filters-bar, .search-filter-row, #filterForm'));
            const isBlock = !isFilterBar ||
                            this.select.classList.contains('form-control') ||
                            this.select.classList.contains('form-select') ||
                            this.select.style.width === '100%' ||
                            Boolean(this.select.closest('.form-group, .field-box, .form-row, .ph-field-group, .ph-card, .related-widget-wrapper'));

            // Create wrapper
            this.wrap = document.createElement('div');
            this.wrap.className = 'ph-custom-select-wrap' + (isBlock ? ' ph-select-block' : '');
            
            // Trigger
            this.trigger = document.createElement('div');
            this.trigger.className = 'ph-custom-select-trigger';
            this.trigger.setAttribute('tabindex', '0');
            this.trigger.setAttribute('role', 'combobox');
            this.trigger.setAttribute('aria-haspopup', 'listbox');
            this.trigger.setAttribute('aria-expanded', 'false');

            this.label = document.createElement('span');
            this.label.className = 'ph-custom-select-label';
            const initialOpt = this.select.selectedOptions[0] || this.options[0];
            this.label.textContent = initialOpt ? initialOpt.text : 'Select...';

            this.arrow = document.createElement('i');
            this.arrow.className = 'fas fa-chevron-down ph-custom-select-arrow';

            this.trigger.appendChild(this.label);
            this.trigger.appendChild(this.arrow);

            // Dropdown Menu
            this.menu = document.createElement('div');
            this.menu.className = 'ph-custom-select-menu';
            this.menu.setAttribute('role', 'listbox');

            // Search input only for large lists (>= 8 options) and never for status dropdowns
            const isStatusField = this.select.name === 'status' ||
                                  this.select.name === 'payment_status' ||
                                  this.select.id === 'id_status' ||
                                  this.select.id === 'id_payment_status' ||
                                  this.select.classList.contains('no-search') ||
                                  this.select.dataset.noSearch === 'true' ||
                                  Boolean(this.select.closest('#status, .booking-status, [data-section="status"]'));

            this.hasSearch = this.options.length >= 8 && !isStatusField;
            if (this.hasSearch) {
                this.searchWrap = document.createElement('div');
                this.searchWrap.className = 'ph-custom-select-search';
                this.searchWrap.innerHTML = `
                    <i class="fas fa-search"></i>
                    <input type="text" class="ph-custom-select-search-input" placeholder="Search..." autocomplete="off" spellcheck="false">
                `;
                this.searchInput = this.searchWrap.querySelector('.ph-custom-select-search-input');
                this.menu.appendChild(this.searchWrap);
            }

            // Options container
            this.optionsContainer = document.createElement('div');
            this.optionsContainer.className = 'ph-custom-select-options';

            // No results element
            this.noResults = document.createElement('div');
            this.noResults.className = 'ph-custom-select-no-results';
            this.noResults.innerHTML = '<i class="fas fa-search"></i> No matches found';

            this.menu.appendChild(this.optionsContainer);
            this.menu.appendChild(this.noResults);

            this.renderOptions();

            this.wrap.appendChild(this.trigger);
            this.wrap.appendChild(this.menu);

            // Hide native select accessibly
            this.select.classList.add('ph-native-select-hidden');
            this.select.parentNode.insertBefore(this.wrap, this.select.nextSibling);
        }

        renderOptions() {
            this.options = Array.from(this.select.options);
            this.optionsContainer.innerHTML = '';

            const currentVal = this.select.value;

            this.options.forEach((opt, idx) => {
                const optEl = document.createElement('div');
                const isSelected = opt.value === currentVal || (!currentVal && idx === 0 && !this.select.value);
                optEl.className = 'ph-custom-select-option' + (isSelected ? ' selected' : '');
                optEl.dataset.value = opt.value;
                optEl.dataset.index = idx;
                optEl.setAttribute('role', 'option');
                optEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');

                const textSpan = document.createElement('span');
                textSpan.textContent = opt.text;
                textSpan.className = 'ph-custom-select-option-text';

                const checkIcon = document.createElement('i');
                checkIcon.className = 'fas fa-check ph-opt-check';

                optEl.appendChild(textSpan);
                optEl.appendChild(checkIcon);

                optEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.selectOption(opt.value, opt.text);
                });

                this.optionsContainer.appendChild(optEl);
            });
        }

        selectOption(val, text) {
            this.select.value = val;
            this.label.textContent = text;

            this.optionsContainer.querySelectorAll('.ph-custom-select-option').forEach(el => {
                const match = el.dataset.value === String(val);
                el.classList.toggle('selected', match);
                el.setAttribute('aria-selected', match ? 'true' : 'false');
            });

            this.close();

            // Fire input and change events so filters or validation trigger
            this.select.dispatchEvent(new Event('input', { bubbles: true }));
            this.select.dispatchEvent(new Event('change', { bubbles: true }));
        }

        open() {
            AdminCustomSelect.closeAll(this);
            this.isOpen = true;
            this.trigger.classList.add('active');
            this.trigger.setAttribute('aria-expanded', 'true');
            this.menu.classList.add('show');

            // Elevate parent card / container z-index so dropdown is never hidden behind sibling cards
            const parentCard = this.wrap.closest('.ph-card, .form-group, .field-box, .module');
            if (parentCard) {
                parentCard.classList.add('ph-has-open-select');
                parentCard.style.zIndex = '99999';
            }

            // Positioning flip check
            const rect = this.trigger.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const spaceAbove = rect.top;
            if (spaceBelow < 280 && spaceAbove > spaceBelow) {
                this.menu.classList.add('ph-menu-up');
            } else {
                this.menu.classList.remove('ph-menu-up');
            }

            // Horizontal alignment check: if menu would overflow screen right
            if (rect.left + 360 > window.innerWidth || rect.right > window.innerWidth - 60) {
                this.menu.classList.add('ph-menu-right');
            } else {
                this.menu.classList.remove('ph-menu-right');
            }

            // Reset search filter
            if (this.searchInput) {
                this.searchInput.value = '';
                this.filterOptions('');
                setTimeout(() => this.searchInput.focus(), 50);
            }

            // Scroll selected option into view
            const selectedOpt = this.optionsContainer.querySelector('.ph-custom-select-option.selected');
            if (selectedOpt) {
                selectedOpt.scrollIntoView({ block: 'nearest' });
            }
        }

        close() {
            if (!this.isOpen) return;
            this.isOpen = false;
            this.trigger.classList.remove('active');
            this.trigger.setAttribute('aria-expanded', 'false');
            this.menu.classList.remove('show');
            this.menu.classList.remove('ph-menu-up');
            this.menu.classList.remove('ph-menu-right');

            const parentCard = this.wrap.closest('.ph-card, .form-group, .field-box, .module');
            if (parentCard) {
                parentCard.classList.remove('ph-has-open-select');
                parentCard.style.zIndex = '';
            }
        }

        toggle() {
            if (this.isOpen) {
                this.close();
            } else {
                this.open();
            }
        }

        filterOptions(query) {
            const q = query.toLowerCase().trim();
            let matches = 0;
            this.optionsContainer.querySelectorAll('.ph-custom-select-option').forEach(el => {
                const txt = el.textContent.toLowerCase();
                const visible = !q || txt.includes(q);
                el.style.display = visible ? 'flex' : 'none';
                if (visible) matches++;
            });

            this.noResults.style.display = matches === 0 ? 'flex' : 'none';
        }

        bindEvents() {
            this.trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggle();
            });

            this.trigger.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    this.open();
                } else if (e.key === 'Escape') {
                    this.close();
                }
            });

            if (this.searchInput) {
                this.searchInput.addEventListener('click', (e) => e.stopPropagation());
                this.searchInput.addEventListener('input', (e) => {
                    this.filterOptions(e.target.value);
                });
                this.searchInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        this.close();
                        this.trigger.focus();
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        const firstVisible = this.optionsContainer.querySelector('.ph-custom-select-option:not([style*="display: none"])');
                        if (firstVisible) {
                            firstVisible.click();
                        }
                    }
                });
            }

            // Keep custom select in sync if native select changes programmatically
            this.select.addEventListener('change', () => {
                const opt = this.select.selectedOptions[0];
                if (opt) {
                    this.label.textContent = opt.text;
                    this.optionsContainer.querySelectorAll('.ph-custom-select-option').forEach(el => {
                        el.classList.toggle('selected', el.dataset.value === String(opt.value));
                    });
                }
            });
        }

        observeNativeSelect() {
            // Re-render if options are dynamically changed via JS
            const observer = new MutationObserver(() => {
                this.renderOptions();
                const opt = this.select.selectedOptions[0];
                if (opt) this.label.textContent = opt.text;
            });
            observer.observe(this.select, { childList: true, subtree: true });
        }

        static closeAll(exceptInstance = null) {
            document.querySelectorAll('.ph-has-open-select').forEach(card => {
                if (!exceptInstance || !card.contains(exceptInstance.wrap)) {
                    card.classList.remove('ph-has-open-select');
                    card.style.zIndex = '';
                }
            });

            document.querySelectorAll('.ph-custom-select-menu.show').forEach(menu => {
                if (!exceptInstance || menu !== exceptInstance.menu) {
                    menu.classList.remove('show');
                    menu.classList.remove('ph-menu-up');
                    menu.classList.remove('ph-menu-right');
                    const trigger = menu.parentElement ? menu.parentElement.querySelector('.ph-custom-select-trigger') : null;
                    if (trigger) {
                        trigger.classList.remove('active');
                        trigger.setAttribute('aria-expanded', 'false');
                    }
                }
            });
        }

        static initAll(root = document) {
            if (!root || !root.querySelectorAll) return;

            // Target dropdown selects that have options and are not multiple or explicit opt-outs
            const selector = 'select:not([multiple]):not([size]):not(.no-custom-select):not(.ph-select-init):not([aria-hidden="true"])';
            const selects = root.querySelectorAll(selector);

            selects.forEach(sel => {
                // Ignore hidden template clones or selects with fewer than 2 options
                if (sel.closest('template, .template') || sel.options.length < 2) return;
                
                // Only enhance if it has >= 4 options, or is a styled/filter/form select
                const hasManyOptions = sel.options.length >= 4;
                const isFormOrFilter = sel.classList.contains('form-select') ||
                                       sel.classList.contains('form-control') ||
                                       Boolean(sel.closest('#filterForm, .filter-bar, .filters-bar, .form-group, .field-box, .change-form, .module'));
                
                if (hasManyOptions || isFormOrFilter) {
                    new AdminCustomSelect(sel);
                }
            });
        }
    }

    // Global listener for closing custom select on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.ph-custom-select-wrap')) {
            AdminCustomSelect.closeAll();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            AdminCustomSelect.closeAll();
        }
    });

    /**
     * Prevents plus (+) and edit (pencil) related-widget buttons from opening
     * a separate browser window or tab. All actions stay in the SAME TAB and
     * allow smooth navigation back.
     */
    function initRelatedLinksSameTab() {
        function navigateSameTab(href) {
            if (!href || href === '#' || href.startsWith('javascript:')) return;
            try {
                const url = new URL(href, window.location.origin);
                url.searchParams.delete('_popup');
                
                try {
                    sessionStorage.setItem('ph_return_url', window.location.href);
                } catch (e) {}

                const cleanHref = url.pathname + url.search + url.hash;

                if (window.parent && typeof window.parent.showAdminPortal === 'function') {
                    window.parent.showAdminPortal(cleanHref);
                } else if (typeof window.showAdminPortal === 'function') {
                    window.showAdminPortal(cleanHref);
                } else {
                    window.location.href = cleanHref;
                }
            } catch (err) {
                window.location.href = href;
            }
        }

        // Lock window.showRelatedObjectPopup and window.showAddAnotherPopup with Object.defineProperty
        // so RelatedObjectLookups.js CANNOT overwrite them with window.open
        function lockPopupFunctions() {
            const safePopupHandler = function (triggeringLink) {
                if (!triggeringLink) return false;
                const href = triggeringLink.href || triggeringLink.getAttribute('href');
                if (href) navigateSameTab(href);
                return false;
            };

            try {
                Object.defineProperty(window, 'showRelatedObjectPopup', {
                    value: safePopupHandler,
                    writable: false,
                    configurable: true
                });
                Object.defineProperty(window, 'showAddAnotherPopup', {
                    value: safePopupHandler,
                    writable: false,
                    configurable: true
                });
            } catch (e) {
                window.showRelatedObjectPopup = safePopupHandler;
                window.showAddAnotherPopup = safePopupHandler;
            }
        }

        lockPopupFunctions();
        window.addEventListener('DOMContentLoaded', lockPopupFunctions);
        window.addEventListener('load', lockPopupFunctions);

        // Intercept window.open so any popup creation for admin links redirects in same tab
        const originalWindowOpen = window.open;
        window.open = function(url, name, features) {
            if (url && typeof url === 'string' && (url.includes('/admin/') || url.includes('_popup'))) {
                navigateSameTab(url);
                return {
                    focus: function() {},
                    close: function() {},
                    closed: false,
                    location: { href: url, pathname: url }
                };
            }
            return originalWindowOpen ? originalWindowOpen.apply(window, arguments) : null;
        };

        // Capture phase click interceptor to stop Django/jQuery from calling window.open
        document.addEventListener('click', function (e) {
            const link = e.target.closest('.related-widget-wrapper-link');
            if (!link) return;

            // Check if link is disabled (e.g. edit when no item is selected)
            if (link.getAttribute('aria-disabled') === 'true' || link.classList.contains('disabled')) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                return;
            }

            link.removeAttribute('target');

            let href = link.getAttribute('href');
            if (!href || href === '#' || href.startsWith('javascript:')) {
                const wrapper = link.closest('.related-widget-wrapper');
                const select = wrapper ? wrapper.querySelector('select') : null;
                const template = link.getAttribute('data-href-template');
                if (template && select && select.value) {
                    href = template.replace('__fk__', encodeURIComponent(select.value));
                }
            }

            if (!href || href === '#' || href.startsWith('javascript:')) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                return;
            }

            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            navigateSameTab(href);
        }, true);

        // Smart return for Cancel & Return buttons: smoothly returns to previous change form
        document.addEventListener('click', function (e) {
            const returnBtn = e.target.closest('a.ph-btn-secondary, a.btn-back');
            if (!returnBtn) return;
            const text = (returnBtn.textContent || '').trim();
            if (text.includes('Cancel & Return') || text.includes('Cancel') || text.includes('Return')) {
                const returnUrl = sessionStorage.getItem('ph_return_url');
                if (returnUrl) {
                    e.preventDefault();
                    sessionStorage.removeItem('ph_return_url');
                    if (window.parent && typeof window.parent.showAdminPortal === 'function') {
                        window.parent.showAdminPortal(returnUrl);
                    } else if (typeof window.showAdminPortal === 'function') {
                        window.showAdminPortal(returnUrl);
                    } else {
                        window.location.href = returnUrl;
                    }
                    return;
                }
                if (window.history.length > 1 && document.referrer && document.referrer.includes('/admin/')) {
                    e.preventDefault();
                    window.history.back();
                }
            }
        });
    }

    // Expose globally
    window.AdminAutoSuggest = AdminAutoSuggest;
    window.AdminCustomSelect = AdminCustomSelect;

    const runInit = () => {
        AdminAutoSuggest.autoInit();
        AdminCustomSelect.initAll();
        initRelatedLinksSameTab();
    };

    // Auto-run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runInit);
    } else {
        runInit();
    }
})();
