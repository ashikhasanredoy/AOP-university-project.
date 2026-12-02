/**
 * PawHub Admin Table Markings & Multi-Action System
 * Provides row selection, select-all, floating action bar with Delete button, CSV/Excel/PDF export, and custom batch operations.
 */

class AdminMarkings {
    constructor(options = {}) {
        this.entityType = options.entityType || 'users';
        this.entityLabel = options.entityLabel || this.entityType.charAt(0).toUpperCase() + this.entityType.slice(1);
        this.tableSelector = options.tableSelector || '.table-card table, table.admin-table, table.data-table, table.order-table, table.orders-table, #ordersMainTable, #result_list, table';
        this.rowSelector = options.rowSelector || '.order-row-item, tbody tr';
        this.checkboxSelector = options.checkboxSelector || '.row-select-checkbox, input[type="checkbox"][name="_selected_action"], .ph-row-checkbox, .order-chk';
        this.selectAllSelector = options.selectAllSelector || '#selectAllCheckbox, #selectAllSellers, #selectAllProducts, #selectAllOrders, .ph-select-all, input[type="checkbox"]#action-toggle';
        this.customActions = options.actions || null;
        this.getId = options.getId || ((row) => {
            const cb = row.querySelector(this.checkboxSelector) || row.querySelector('.row-select-checkbox, input[type="checkbox"][name="_selected_action"], .ph-row-checkbox, .order-chk');
            if (cb && cb.value && cb.value !== 'on') return cb.value;
            const match = row.id ? row.id.match(/\d+/) : null;
            return match ? match[0] : (cb ? cb.value : null);
        });
        this.onActionSuccess = options.onActionSuccess || null;
        this.onDeleteSuccess = options.onDeleteSuccess || null;
        this.selectedIds = new Set();

        this.init();
    }

    init() {
        this.injectStyles();
        this.ensureFloatingBarAndModal();
        this.bindEvents();
    }

    injectStyles() {
        if (document.getElementById('pawhubBulkActionStyles')) return;
        const style = document.createElement('style');
        style.id = 'pawhubBulkActionStyles';
        style.textContent = `
            tr.row-marked {
                background-color: #f0fdf4 !important;
                box-shadow: inset 4px 0 0 #10b981 !important;
            }
            .bulk-actions-floating-bar {
                position: fixed !important;
                bottom: 30px !important;
                left: 50% !important;
                transform: translateX(-50%) translateY(140px) scale(0.92) !important;
                background: rgba(15, 23, 42, 0.95) !important;
                backdrop-filter: blur(24px) saturate(180%) !important;
                -webkit-backdrop-filter: blur(24px) saturate(180%) !important;
                border: 1.5px solid rgba(255, 255, 255, 0.18) !important;
                border-radius: 9999px !important;
                padding: 8px 14px 8px 18px !important;
                box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.6), 0 4px 12px rgba(0, 0, 0, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.25) !important;
                display: none;
                align-items: center !important;
                gap: 12px !important;
                z-index: 999999 !important;
                opacity: 0;
                pointer-events: none;
                transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s ease !important;
                color: #ffffff !important;
                font-family: 'Outfit', 'Inter', system-ui, sans-serif !important;
            }
            .bulk-actions-floating-bar.active {
                display: flex !important;
                opacity: 1 !important;
                pointer-events: auto !important;
                transform: translateX(-50%) translateY(0) scale(1) !important;
            }
            .bulk-count-chip {
                display: inline-flex !important;
                align-items: center !important;
                gap: 8px !important;
                padding-right: 4px !important;
            }
            .bulk-count-badge {
                background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%) !important;
                color: #ffffff !important;
                font-family: 'Outfit', sans-serif !important;
                font-size: 0.82rem !important;
                font-weight: 900 !important;
                padding: 3px 10px !important;
                border-radius: 999px !important;
                min-width: 26px !important;
                height: 24px !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-shadow: 0 2px 10px rgba(59, 130, 246, 0.45) !important;
            }
            .bulk-count-label {
                font-family: 'Outfit', sans-serif !important;
                font-weight: 700 !important;
                font-size: 0.88rem !important;
                color: #f1f5f9 !important;
                white-space: nowrap !important;
            }
            .bulk-actions-divider {
                width: 1px !important;
                height: 24px !important;
                background: rgba(255, 255, 255, 0.2) !important;
                margin: 0 2px !important;
            }
            .bulk-btn-deselect {
                background: transparent !important;
                border: 1px solid transparent !important;
                color: #94a3b8 !important;
                font-family: inherit !important;
                font-size: 0.82rem !important;
                font-weight: 600 !important;
                cursor: pointer !important;
                padding: 7px 12px !important;
                border-radius: 999px !important;
                transition: all 0.2s ease !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 6px !important;
                white-space: nowrap !important;
            }
            .bulk-btn-deselect:hover {
                background: rgba(255, 255, 255, 0.1) !important;
                color: #ffffff !important;
            }
            .bulk-btn-delete {
                background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%) !important;
                border: 1px solid rgba(255, 255, 255, 0.22) !important;
                color: #ffffff !important;
                font-family: 'Outfit', sans-serif !important;
                font-size: 0.86rem !important;
                font-weight: 800 !important;
                padding: 8px 20px !important;
                border-radius: 999px !important;
                cursor: pointer !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 8px !important;
                box-shadow: 0 4px 16px rgba(239, 68, 68, 0.5) !important;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
                white-space: nowrap !important;
            }
            .bulk-btn-delete:hover {
                transform: translateY(-2px) scale(1.02) !important;
                box-shadow: 0 6px 24px rgba(239, 68, 68, 0.65) !important;
                background: linear-gradient(135deg, #f87171 0%, #dc2626 100%) !important;
            }
            .bulk-btn-export {
                background: rgba(255, 255, 255, 0.1) !important;
                border: 1px solid rgba(255, 255, 255, 0.18) !important;
                color: #ffffff !important;
                font-family: 'Outfit', sans-serif !important;
                font-size: 0.82rem !important;
                font-weight: 700 !important;
                padding: 7px 15px !important;
                border-radius: 999px !important;
                cursor: pointer !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 7px !important;
                transition: all 0.2s ease !important;
                white-space: nowrap !important;
            }
            .bulk-btn-export:hover {
                background: rgba(255, 255, 255, 0.2) !important;
                color: #ffffff !important;
            }
            .bulk-btn-action-menu {
                background: rgba(255, 255, 255, 0.12) !important;
                border: 1px solid rgba(255, 255, 255, 0.2) !important;
                color: #ffffff !important;
                font-family: 'Outfit', sans-serif !important;
                font-size: 0.82rem !important;
                font-weight: 700 !important;
                padding: 7px 15px !important;
                border-radius: 999px !important;
                cursor: pointer !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 7px !important;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
                white-space: nowrap !important;
            }
            .bulk-btn-action-menu:hover,
            .bulk-btn-action-menu.active {
                background: rgba(255, 255, 255, 0.22) !important;
                border-color: rgba(255, 255, 255, 0.35) !important;
                transform: translateY(-1px) !important;
            }
            .bulk-modal-overlay {
                position: fixed !important;
                inset: 0 !important;
                background: rgba(15, 23, 42, 0.7) !important;
                backdrop-filter: blur(10px) !important;
                -webkit-backdrop-filter: blur(10px) !important;
                z-index: 1000000 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 20px !important;
                opacity: 0 !important;
                visibility: hidden !important;
                transition: all 0.25s ease !important;
            }
            .bulk-modal-overlay.active {
                opacity: 1 !important;
                visibility: visible !important;
            }
            .bulk-modal-card {
                background: #ffffff !important;
                border-radius: 24px !important;
                padding: 36px 32px 28px 32px !important;
                max-width: 440px !important;
                width: 100% !important;
                text-align: center !important;
                box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.3) !important;
                transform: scale(0.92) !important;
                transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
            }
            .bulk-modal-overlay.active .bulk-modal-card {
                transform: scale(1) !important;
            }
            .bulk-modal-icon {
                width: 64px !important;
                height: 64px !important;
                border-radius: 50% !important;
                background: #fee2e2 !important;
                color: #ef4444 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                font-size: 1.6rem !important;
                margin: 0 auto 20px auto !important;
            }
            .bulk-modal-title {
                font-family: 'Outfit', sans-serif !important;
                font-size: 1.4rem !important;
                font-weight: 800 !important;
                color: #0f172a !important;
                margin: 0 0 10px 0 !important;
            }
            .bulk-modal-desc {
                font-family: 'Inter', sans-serif !important;
                font-size: 0.92rem !important;
                color: #64748b !important;
                line-height: 1.5 !important;
                margin: 0 0 28px 0 !important;
            }
            .bulk-modal-actions {
                display: flex !important;
                gap: 12px !important;
                justify-content: center !important;
            }
            .bulk-modal-btn-cancel {
                flex: 1 !important;
                padding: 12px 20px !important;
                background: #f1f5f9 !important;
                border: none !important;
                border-radius: 14px !important;
                font-family: 'Outfit', sans-serif !important;
                font-weight: 700 !important;
                font-size: 0.92rem !important;
                color: #475569 !important;
                cursor: pointer !important;
                transition: background 0.15s ease !important;
            }
            .bulk-modal-btn-cancel:hover {
                background: #e2e8f0 !important;
                color: #1e293b !important;
            }
            .bulk-modal-btn-confirm {
                flex: 1 !important;
                padding: 12px 20px !important;
                background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%) !important;
                border: none !important;
                border-radius: 14px !important;
                font-family: 'Outfit', sans-serif !important;
                font-weight: 800 !important;
                font-size: 0.92rem !important;
                color: #ffffff !important;
                cursor: pointer !important;
                box-shadow: 0 4px 14px rgba(239, 68, 68, 0.4) !important;
                transition: all 0.2s ease !important;
            }
            .bulk-modal-btn-confirm:hover {
                transform: translateY(-1px) !important;
                box-shadow: 0 6px 20px rgba(239, 68, 68, 0.55) !important;
            }
        `;
        document.head.appendChild(style);
    }

    getCsrfToken() {
        const input = document.querySelector('[name=csrfmiddlewaretoken]');
        if (input && input.value) return input.value;
        const cookieVal = document.cookie.match('(^|;) ?csrftoken=([^;]*)(;|$)');
        return cookieVal ? cookieVal[2] : '';
    }

    getEntityActions() {
        if (this.customActions && this.customActions.length > 0) {
            return this.customActions;
        }

        switch (this.entityType) {
            case 'bookings':
                return [
                    { label: 'Mark as Paid', icon: 'fa-solid fa-circle-dollar-to-slot', action: 'payment_status', value: 'paid', color: '#10b981' },
                    { label: 'Mark as Unpaid', icon: 'fa-solid fa-clock-rotate-left', action: 'payment_status', value: 'unpaid', color: '#f59e0b' },
                    { label: 'Confirm Bookings', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'confirmed', color: '#3b82f6' },
                    { label: 'Complete Bookings', icon: 'fa-solid fa-flag-checkered', action: 'status_update', value: 'completed', color: '#8b5cf6' },
                    { label: 'Cancel Bookings', icon: 'fa-solid fa-ban', action: 'status_update', value: 'cancelled', color: '#ef4444', danger: true }
                ];
            case 'adoptions':
                return [
                    { label: 'Approve Requests', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'accepted', color: '#10b981' },
                    { label: 'Reject Requests', icon: 'fa-solid fa-circle-xmark', action: 'status_update', value: 'rejected', color: '#ef4444', danger: true },
                    { label: 'Mark as Pending', icon: 'fa-solid fa-clock', action: 'status_update', value: 'pending', color: '#f59e0b' }
                ];
            case 'appointments':
                return [
                    { label: 'Confirm Appointments', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'confirmed', color: '#10b981' },
                    { label: 'Complete Appointments', icon: 'fa-solid fa-flag-checkered', action: 'status_update', value: 'completed', color: '#8b5cf6' },
                    { label: 'Cancel Appointments', icon: 'fa-solid fa-ban', action: 'status_update', value: 'cancelled', color: '#ef4444', danger: true }
                ];
            case 'users':
                return [
                    { label: 'Activate Accounts', icon: 'fa-solid fa-user-check', action: 'toggle_active', value: true, color: '#10b981' },
                    { label: 'Deactivate Accounts', icon: 'fa-solid fa-user-slash', action: 'toggle_active', value: false, color: '#ef4444', danger: true }
                ];
            case 'products':
                return [
                    { label: 'Mark as Featured', icon: 'fa-solid fa-star', action: 'toggle_featured', value: true, color: '#f59e0b' },
                    { label: 'Remove Featured', icon: 'fa-regular fa-star', action: 'toggle_featured', value: false, color: '#94a3b8' }
                ];
            case 'payments':
                return [
                    { label: 'Mark Completed', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'completed', color: '#10b981' },
                    { label: 'Mark Failed', icon: 'fa-solid fa-circle-xmark', action: 'status_update', value: 'failed', color: '#ef4444', danger: true },
                    { label: 'Mark Refunded', icon: 'fa-solid fa-rotate-left', action: 'status_update', value: 'refunded', color: '#f59e0b' }
                ];
            case 'complaints':
                return [
                    { label: 'Mark In Review', icon: 'fa-solid fa-magnifying-glass', action: 'status_update', value: 'REVIEWING', color: '#3b82f6' },
                    { label: 'Mark Resolved', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'RESOLVED', color: '#10b981' }
                ];
            case 'notifications':
                return [
                    { label: 'Mark as Read', icon: 'fa-solid fa-envelope-open', action: 'mark_read', value: true, color: '#10b981' },
                    { label: 'Mark as Unread', icon: 'fa-solid fa-envelope', action: 'mark_read', value: false, color: '#f59e0b' }
                ];
            case 'reviews':
                return [
                    { label: 'Verify Reviews', icon: 'fa-solid fa-shield-halved', action: 'verify', value: true, color: '#10b981' },
                    { label: 'Unverify Reviews', icon: 'fa-regular fa-shield', action: 'verify', value: false, color: '#94a3b8' }
                ];
            case 'pets':
                return [
                    { label: 'Mark Available', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'available', color: '#10b981' },
                    { label: 'Mark Adopted', icon: 'fa-solid fa-house-chimney-heart', action: 'status_update', value: 'adopted', color: '#8b5cf6' }
                ];
            case 'orders':
                return [
                    { label: 'Mark Completed', icon: 'fa-solid fa-circle-check', action: 'status_update', value: 'completed', color: '#10b981' },
                    { label: 'Mark Failed', icon: 'fa-solid fa-circle-xmark', action: 'status_update', value: 'failed', color: '#ef4444', danger: true },
                    { label: 'Mark as Paid', icon: 'fa-solid fa-money-bill-wave', action: 'payment_status', value: 'paid', color: '#10b981' },
                    { label: 'Mark Shipped', icon: 'fa-solid fa-truck-fast', action: 'status_update', value: 'shipped', color: '#3b82f6' },
                    { label: 'Mark Pending', icon: 'fa-solid fa-clock', action: 'status_update', value: 'pending', color: '#f59e0b' },
                    { label: 'Mark Refunded', icon: 'fa-solid fa-rotate-left', action: 'payment_status', value: 'refunded', color: '#f59e0b' }
                ];
            default:
                return [];
        }
    }

    ensureFloatingBarAndModal() {
        const actions = this.getEntityActions();
        let quickActionsHtml = '';
        let actionsDropdownHtml = '';

        const directActions = actions.slice(0, 2);
        const moreActions = actions.slice(2);

        if (directActions.length > 0) {
            quickActionsHtml = directActions.map((act, idx) => `
                <button type="button" class="bulk-btn-quick ${act.danger ? 'danger' : (act.color === '#10b981' ? 'success' : 'primary')}" data-quick-idx="${idx}" title="${act.label}">
                    <i class="${act.icon}"></i> <span>${act.label}</span>
                </button>
            `).join('');
        }

        if (moreActions.length > 0) {
            actionsDropdownHtml = `
                <div class="bulk-dropdown-container">
                    <button type="button" class="bulk-btn-action-menu" id="bulkActionsMenuBtn">
                        <i class="fa-solid fa-ellipsis"></i> More <i class="fa-solid fa-chevron-up" style="font-size: 0.72rem;"></i>
                    </button>
                    <div class="bulk-actions-menu" id="bulkActionsMenu">
                        ${moreActions.map((act, idx) => `
                            <button type="button" class="bulk-action-item ${act.danger ? 'danger' : ''}" data-more-idx="${idx + 2}">
                                <i class="${act.icon}" ${act.color ? `style="color:${act.color};"` : ''}></i>
                                <span>${act.label}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        let bar = document.getElementById('bulkActionsFloatingBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'bulkActionsFloatingBar';
            bar.className = 'bulk-actions-floating-bar';
            document.body.appendChild(bar);
        }

        bar.innerHTML = `
            <div class="bulk-count-chip">
                <span class="bulk-count-badge" id="bulkSelectedCount">0</span>
                <span class="bulk-count-label" id="bulkSelectedText">Selected</span>
            </div>
            <div class="bulk-actions-divider"></div>
            <button type="button" class="bulk-btn-deselect" id="bulkDeselectBtn" title="Clear selection">
                <i class="fa-solid fa-xmark"></i> <span>Deselect</span>
            </button>
            <div class="bulk-dropdown-container">
                <button type="button" class="bulk-btn-export" id="bulkExportBtn" title="Export marked rows">
                    <i class="fa-solid fa-file-export"></i> <span>Export</span>
                </button>
            </div>
            ${quickActionsHtml}
            ${actionsDropdownHtml}
            <button type="button" class="bulk-btn-delete" id="bulkDeleteBtn">
                <i class="fa-solid fa-trash-can"></i> <span id="bulkDeleteBtnText">Delete Marked (0)</span>
            </button>
        `;

        // Confirmation modal
        if (!document.getElementById('bulkDeleteConfirmModal')) {
            const modal = document.createElement('div');
            modal.id = 'bulkDeleteConfirmModal';
            modal.className = 'bulk-modal-overlay';
            modal.innerHTML = `
                <div class="bulk-modal-card">
                    <div class="bulk-modal-icon">
                        <i class="fa-solid fa-trash-can"></i>
                    </div>
                    <h3 class="bulk-modal-title">Delete Marked Records?</h3>
                    <p class="bulk-modal-desc" id="bulkModalMessage">
                        Are you sure you want to permanently delete the selected items? This action cannot be reversed.
                    </p>
                    <div class="bulk-modal-actions">
                        <button type="button" class="bulk-modal-btn-cancel" id="bulkModalCancelBtn">Cancel</button>
                        <button type="button" class="bulk-modal-btn-confirm" id="bulkModalConfirmBtn">
                            <i class="fa-solid fa-trash-can"></i> Yes, Delete
                        </button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
    }

    bindEvents() {
        // Universal event delegation for row checkboxes and select-all
        document.addEventListener('change', (e) => {
            const cb = e.target;
            
            // 1. Select all checkbox changed
            if (cb.matches(this.selectAllSelector) || cb.matches('#selectAllCheckbox, #selectAllSellers, #selectAllProducts, #selectAllOrders, .ph-select-all, input[type="checkbox"]#action-toggle')) {
                this.toggleSelectAll(cb.checked);
                return;
            }

            // 2. Individual row checkbox changed
            if (cb.matches(this.checkboxSelector) || cb.matches('.row-select-checkbox, input[type="checkbox"][name="_selected_action"], .ph-row-checkbox, .order-chk')) {
                const row = cb.closest('tr');
                if (row) {
                    const id = this.getId(row);
                    if (id) {
                        if (cb.checked) {
                            this.selectedIds.add(id);
                            row.classList.add('row-marked');
                        } else {
                            this.selectedIds.delete(id);
                            row.classList.remove('row-marked');
                        }
                        this.updateUiState();
                    }
                }
            }
        });

        // Button clicks
        document.addEventListener('click', (e) => {
            const deselectBtn = e.target.closest('#bulkDeselectBtn');
            if (deselectBtn) {
                e.preventDefault();
                this.deselectAll();
                return;
            }

            const deleteBtn = e.target.closest('#bulkDeleteBtn');
            if (deleteBtn) {
                e.preventDefault();
                this.openConfirmModal();
                return;
            }

            const cancelBtn = e.target.closest('#bulkModalCancelBtn');
            if (cancelBtn) {
                e.preventDefault();
                this.closeConfirmModal();
                return;
            }

            const confirmBtn = e.target.closest('#bulkModalConfirmBtn');
            if (confirmBtn) {
                e.preventDefault();
                this.executeBulkDelete();
                return;
            }

            const exportBtn = e.target.closest('#bulkExportBtn');
            if (exportBtn) {
                e.preventDefault();
                if (window._adminExporterInstance) {
                    window._adminExporterInstance.export('csv');
                } else {
                    this.exportMarkedToCsv();
                }
                return;
            }

            const quickBtn = e.target.closest('.bulk-btn-quick');
            if (quickBtn) {
                e.preventDefault();
                const idx = parseInt(quickBtn.getAttribute('data-quick-idx'), 10);
                const actions = this.getEntityActions();
                if (actions[idx]) {
                    this.executeBulkAction(actions[idx]);
                }
                return;
            }

            const menuBtn = e.target.closest('#bulkActionsMenuBtn');
            if (menuBtn) {
                e.preventDefault();
                e.stopPropagation();
                const menu = document.getElementById('bulkActionsMenu');
                if (menu) {
                    menu.classList.toggle('open');
                    menuBtn.classList.toggle('active');
                }
                return;
            }

            const itemBtn = e.target.closest('.bulk-action-item');
            if (itemBtn) {
                e.preventDefault();
                e.stopPropagation();
                const menu = document.getElementById('bulkActionsMenu');
                if (menu) menu.classList.remove('open');
                const menuBtnEl = document.getElementById('bulkActionsMenuBtn');
                if (menuBtnEl) menuBtnEl.classList.remove('active');

                const idx = parseInt(itemBtn.getAttribute('data-more-idx'), 10);
                const actions = this.getEntityActions();
                if (actions[idx]) {
                    this.executeBulkAction(actions[idx]);
                }
                return;
            }

            // Click outside dropdown closes it
            if (!e.target.closest('.bulk-dropdown-container')) {
                const menu = document.getElementById('bulkActionsMenu');
                if (menu && menu.classList.contains('open')) {
                    menu.classList.remove('open');
                    const menuBtnEl = document.getElementById('bulkActionsMenuBtn');
                    if (menuBtnEl) menuBtnEl.classList.remove('active');
                }
            }
        });

        // Close on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (document.getElementById('bulkDeleteConfirmModal')?.classList.contains('active')) {
                    this.closeConfirmModal();
                } else if (this.selectedIds.size > 0) {
                    this.deselectAll();
                }
            }
        });
    }

    toggleSelectAll(checked) {
        const rows = document.querySelectorAll(this.rowSelector);
        rows.forEach(row => {
            const cb = row.querySelector(this.checkboxSelector) || row.querySelector('.row-select-checkbox, input[type="checkbox"][name="_selected_action"], .ph-row-checkbox, .order-chk');
            const id = this.getId(row);
            if (cb && id) {
                cb.checked = checked;
                if (checked) {
                    this.selectedIds.add(id);
                    row.classList.add('row-marked');
                } else {
                    this.selectedIds.delete(id);
                    row.classList.remove('row-marked');
                }
            }
        });
        this.updateUiState();
    }

    deselectAll() {
        this.selectedIds.clear();
        document.querySelectorAll(this.selectAllSelector).forEach(cb => {
            cb.checked = false;
            cb.indeterminate = false;
        });

        document.querySelectorAll(this.rowSelector).forEach(row => {
            const cb = row.querySelector(this.checkboxSelector) || row.querySelector('.row-select-checkbox, input[type="checkbox"][name="_selected_action"], .ph-row-checkbox, .order-chk');
            if (cb) cb.checked = false;
            row.classList.remove('row-marked');
        });

        this.updateUiState();
    }

    updateUiState() {
        const count = this.selectedIds.size;
        const bar = document.getElementById('bulkActionsFloatingBar');
        const countBadge = document.getElementById('bulkSelectedCount');
        const countText = document.getElementById('bulkSelectedText');
        const deleteText = document.getElementById('bulkDeleteBtnText');

        if (bar) {
            if (countBadge) countBadge.textContent = count;
            if (countText) countText.textContent = count === 1 ? 'item marked' : 'items marked';
            if (deleteText) deleteText.textContent = `Delete Marked (${count})`;

            if (count > 0) {
                bar.classList.add('active');
                bar.style.display = 'flex';
                bar.style.opacity = '1';
                bar.style.pointerEvents = 'auto';
                bar.style.transform = 'translateX(-50%) translateY(0) scale(1)';
            } else {
                bar.classList.remove('active');
                bar.style.opacity = '0';
                bar.style.pointerEvents = 'none';
                bar.style.transform = 'translateX(-50%) translateY(140px) scale(0.92)';
                setTimeout(() => {
                    if (this.selectedIds.size === 0) bar.style.display = 'none';
                }, 300);
            }
        }

        // Update select all checkbox indeterminate state
        const selectAllCbs = document.querySelectorAll(this.selectAllSelector);
        selectAllCbs.forEach(selectAllCb => {
            const allCbs = Array.from(document.querySelectorAll(`${this.rowSelector} ${this.checkboxSelector}, ${this.rowSelector} .row-select-checkbox, ${this.rowSelector} input[type="checkbox"][name="_selected_action"], ${this.rowSelector} .order-chk`));
            const checkedCount = allCbs.filter(c => c.checked).length;
            const totalCount = allCbs.length;

            if (checkedCount === 0) {
                selectAllCb.checked = false;
                selectAllCb.indeterminate = false;
            } else if (checkedCount === totalCount && totalCount > 0) {
                selectAllCb.checked = true;
                selectAllCb.indeterminate = false;
            } else {
                selectAllCb.checked = false;
                selectAllCb.indeterminate = true;
            }
        });
    }

    openConfirmModal() {
        const count = this.selectedIds.size;
        if (count === 0) return;

        const modal = document.getElementById('bulkDeleteConfirmModal');
        const msgEl = document.getElementById('bulkModalMessage');
        const confirmBtn = document.getElementById('bulkModalConfirmBtn');

        if (msgEl) {
            msgEl.innerHTML = `Are you sure you want to permanently delete <strong>${count} marked ${this.entityLabel.toLowerCase()}</strong> record${count > 1 ? 's' : ''}? This action cannot be reversed.`;
        }

        if (confirmBtn) {
            confirmBtn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Yes, Delete (${count})`;
            confirmBtn.disabled = false;
        }

        if (modal) modal.classList.add('active');
    }

    closeConfirmModal() {
        const modal = document.getElementById('bulkDeleteConfirmModal');
        if (modal) modal.classList.remove('active');
    }

    showToast(message, isError = false) {
        let toast = document.getElementById('adminMarkingsToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'adminMarkingsToast';
            toast.className = 'toast-notify';
            document.body.appendChild(toast);
        }

        toast.style.background = isError ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #0f172a, #1e293b)';
        toast.style.color = '#ffffff';
        toast.innerHTML = `
            <i class="fa-solid ${isError ? 'fa-circle-xmark' : 'fa-circle-check'}" style="color: ${isError ? '#fecaca' : '#4ade80'};"></i>
            <span>${message}</span>
        `;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3500);
    }

    exportMarkedToCsv() {
        const idsArray = Array.from(this.selectedIds);
        if (idsArray.length === 0) return;

        const table = document.querySelector(this.tableSelector);
        if (!table) return;

        const headers = [];
        table.querySelectorAll('thead th').forEach((th, idx) => {
            const text = th.innerText.trim();
            if (text && !th.classList.contains('row-checkbox-cell') && !text.toLowerCase().includes('action')) {
                headers.push({ idx, text });
            }
        });

        const csvRows = [];
        csvRows.push(headers.map(h => `"${h.text.replace(/"/g, '""')}"`).join(','));

        const rows = document.querySelectorAll(this.rowSelector);
        rows.forEach(row => {
            const id = this.getId(row);
            if (this.selectedIds.has(id)) {
                const cells = row.querySelectorAll('td');
                const rowValues = headers.map(h => {
                    const cell = cells[h.idx];
                    const val = cell ? cell.innerText.trim().replace(/\s+/g, ' ') : '';
                    return `"${val.replace(/"/g, '""')}"`;
                });
                csvRows.push(rowValues.join(','));
            }
        });

        const csvContent = '\uFEFF' + csvRows.join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.entityType}_marked_${new Date().toISOString().slice(0,10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast(`Exported ${idsArray.length} marked records to CSV.`);
    }

    executeBulkAction(act) {
        const idsArray = Array.from(this.selectedIds);
        if (idsArray.length === 0) return;

        fetch(`/admin/bulk-action/${this.entityType}/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': this.getCsrfToken()
            },
            body: JSON.stringify({
                ids: idsArray,
                action: act.action,
                value: act.value
            })
        })
        .then(r => r.json())
        .then(res => {
            if (res.ok) {
                this.showToast(res.message || `Action executed on ${idsArray.length} items.`);
                this.deselectAll();
                if (this.onActionSuccess) {
                    this.onActionSuccess(act, idsArray, res);
                } else {
                    setTimeout(() => window.location.reload(), 800);
                }
            } else {
                this.showToast(res.message || 'Failed to perform bulk action.', true);
            }
        })
        .catch(err => {
            this.showToast('Network error while executing action.', true);
        });
    }

    executeBulkDelete() {
        const idsArray = Array.from(this.selectedIds);
        if (idsArray.length === 0) return;

        const confirmBtn = document.getElementById('bulkModalConfirmBtn');
        if (confirmBtn) {
            confirmBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Deleting...`;
            confirmBtn.disabled = true;
        }

        fetch(`/admin/bulk-action/${this.entityType}/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': this.getCsrfToken()
            },
            body: JSON.stringify({
                ids: idsArray,
                action: 'delete'
            })
        })
        .then(r => r.json())
        .then(res => {
            this.closeConfirmModal();
            if (res.ok) {
                idsArray.forEach(id => {
                    const rows = document.querySelectorAll(this.rowSelector);
                    rows.forEach(r => {
                        if (this.getId(r) == id) {
                            r.style.transition = 'all 0.35s ease';
                            r.style.opacity = '0';
                            r.style.transform = 'scale(0.96) translateY(-4px)';
                            setTimeout(() => r.remove(), 350);
                        }
                    });
                });

                this.selectedIds.clear();
                this.updateUiState();
                this.showToast(res.message || `Successfully deleted ${idsArray.length} items.`);

                if (this.onDeleteSuccess) {
                    this.onDeleteSuccess(idsArray, res);
                }
            } else {
                this.showToast(res.message || 'Failed to delete selected items.', true);
            }
        })
        .catch(err => {
            this.closeConfirmModal();
            this.showToast('Network error while performing bulk delete.', true);
        });
    }
}

window.AdminMarkings = AdminMarkings;

// Auto-initialize singleton
function autoInitAdminMarkings() {
    const loc = (window.location.pathname + ' ' + window.location.hash + ' ' + (document.title || '')).toLowerCase();
    const explicitEl = document.querySelector('[data-entity-type]') || document.querySelector('table[data-entity-type]');
    
    let entityType = 'users';
    let rowSelector = 'table tbody tr';

    if (explicitEl && explicitEl.getAttribute('data-entity-type')) {
        entityType = explicitEl.getAttribute('data-entity-type');
    } else if (loc.includes('order') || loc.includes('fulfillment')) {
        entityType = 'orders';
        rowSelector = '.order-row-item, tbody tr';
    } else if (loc.includes('review') || loc.includes('rating')) {
        entityType = 'reviews';
        rowSelector = '.review-row-item, tbody tr';
    } else if (loc.includes('pet')) {
        entityType = 'pets';
        rowSelector = '.pet-row-item, tbody tr';
    } else if (loc.includes('user') || loc.includes('account')) {
        entityType = 'users';
        rowSelector = 'table tbody tr';
    } else if (loc.includes('adoption')) {
        entityType = 'adoptions';
        rowSelector = '.adoption-row-item, tbody tr';
    } else if (loc.includes('booking')) {
        entityType = 'bookings';
        rowSelector = '.booking-row-item, tbody tr';
    } else if (loc.includes('appointment') || loc.includes('doctor')) {
        entityType = 'appointments';
        rowSelector = '.appointment-row-item, tbody tr';
    } else if (loc.includes('health')) {
        entityType = 'health_records';
        rowSelector = '.record-row-item, tbody tr';
    } else if (loc.includes('product') || loc.includes('item')) {
        entityType = 'products';
        rowSelector = '.product-row-item, tbody tr';
    } else if (loc.includes('payment') || loc.includes('transaction')) {
        entityType = 'payments';
        rowSelector = '.payment-row-item, tbody tr';
    } else if (loc.includes('complaint')) {
        entityType = 'complaints';
        rowSelector = '.complaint-row-item, tbody tr';
    } else if (loc.includes('notification')) {
        entityType = 'notifications';
        rowSelector = '.notif-row-item, tbody tr';
    } else if (loc.includes('seller') || loc.includes('vendor')) {
        entityType = 'sellers';
        rowSelector = 'table tbody tr';
    } else if (loc.includes('shelter')) {
        entityType = 'shelters';
        rowSelector = 'table tbody tr';
    } else {
        // Extract model name from Django admin URL path: /admin/<app>/<model>/
        const match = window.location.pathname.match(/\/admin\/[^\/]+\/([^\/]+)/);
        if (match && match[1]) {
            entityType = match[1];
        }
    }

    if (window._adminMarkingsInstance) {
        if (window._adminMarkingsInstance.entityType !== entityType) {
            window._adminMarkingsInstance.deselectAll();
            window._adminMarkingsInstance = new AdminMarkings({
                entityType: entityType,
                rowSelector: rowSelector
            });
        }
        return;
    }

    window._adminMarkingsInstance = new AdminMarkings({
        entityType: entityType,
        rowSelector: rowSelector
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitAdminMarkings);
} else {
    autoInitAdminMarkings();
}
