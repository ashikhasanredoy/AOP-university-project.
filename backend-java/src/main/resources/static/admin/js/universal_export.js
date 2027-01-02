/**
 * PawHub Universal Admin Exporter (Excel, CSV, PDF, Print)
 * Connects directly to server-side database export endpoint (/admin/export-dataset/)
 * ensuring 100% of matching database records are exported with ZERO pagination limits.
 */

class AdminExporter {
    constructor(options = {}) {
        this.tableSelector = options.tableSelector || '.table-card table, table.admin-table, table.data-table, table.order-table, #result_list, table';
        this.rowSelector = options.rowSelector || 'tbody tr';
        this.entityLabel = options.entityLabel || document.title.split('—')[0].split('|')[0].trim() || 'Data';
        this.filenamePrefix = (options.filenamePrefix || this.entityLabel.toLowerCase().replace(/[^a-z0-9]/g, '_')).replace(/_+/g, '_');
        this.init();
    }

    init() {
        this.bindDropdowns();
    }

    bindDropdowns() {
        // Global click handler for dropdown toggles and items (registered only once on document)
        if (!window._adminExportDropdownsBound) {
            window._adminExportDropdownsBound = true;
            document.addEventListener('click', (e) => {
                const btn = e.target.closest('.btn-export-dropdown, #adminExportBtn, #userExportBtn, #adoptionExportBtn, #doctorExportBtn, #shelterExportBtn, #blogExportBtn, #vacExportBtn, #recordExportBtn, #bookingExportBtn, #appointmentExportBtn, #complaintExportBtn, #paymentExportBtn, #reviewExportBtn, #notificationExportBtn, #bootcampExportBtn, #productExportBtn, [data-export-toggle]');
                const item = e.target.closest('.export-menu-item, .admin-export-option');
                const wrapper = (btn || item || e.target).closest('.export-dropdown-wrapper, .admin-export-wrapper');

                if (btn && wrapper) {
                    e.preventDefault();
                    e.stopPropagation();
                    const willOpen = !wrapper.classList.contains('open');
                    // Close all dropdowns
                    document.querySelectorAll('.export-dropdown-wrapper.open, .admin-export-wrapper.open').forEach(w => {
                        if (w !== wrapper) w.classList.remove('open');
                    });
                    if (willOpen) {
                        const rect = wrapper.getBoundingClientRect();
                        if (rect.left + 280 > window.innerWidth - 16) {
                            wrapper.classList.add('align-right');
                        } else {
                            wrapper.classList.remove('align-right');
                        }
                        wrapper.classList.add('open');
                    } else {
                        wrapper.classList.remove('open');
                    }
                    return;
                }

                if (item && wrapper) {
                    e.preventDefault();
                    e.stopPropagation();
                    wrapper.classList.remove('open');
                    const format = item.getAttribute('data-format') || 
                                   (item.innerText.toLowerCase().includes('pdf') ? 'pdf' : 
                                    item.innerText.toLowerCase().includes('excel') || item.innerText.toLowerCase().includes('xlsx') || item.innerText.toLowerCase().includes('xl') ? 'excel' : 
                                    item.innerText.toLowerCase().includes('csv') ? 'csv' : 'print');
                    if (format) {
                        const exporter = window._adminExporterInstance || this;
                        exporter.export(format, item || wrapper);
                    }
                    return;
                }

                if (!wrapper) {
                    document.querySelectorAll('.export-dropdown-wrapper.open, .admin-export-wrapper.open').forEach(w => w.classList.remove('open'));
                }
            });

            // Close on Escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    document.querySelectorAll('.export-dropdown-wrapper.open, .admin-export-wrapper.open').forEach(w => w.classList.remove('open'));
                }
            });
        }

        // Direct binding to any export buttons currently in the DOM
        if (typeof window.initAdminExportDropdowns === 'function') {
            window.initAdminExportDropdowns();
        }
    }

    getModuleFromContext(sourceEl = null) {
        // 1. Direct explicit attribute on trigger or wrapper
        if (sourceEl) {
            const m = sourceEl.getAttribute('data-module') || 
                      sourceEl.closest('[data-module]')?.getAttribute('data-module') ||
                      sourceEl.closest('.export-dropdown-wrapper')?.getAttribute('data-module');
            if (m) return m;
        }

        // 2. Check injected SPA host (#adminFrame)
        const adminFrame = document.getElementById('adminFrame');
        if (adminFrame) {
            const frameModule = adminFrame.getAttribute('data-export-module') || 
                               adminFrame.getAttribute('data-module') || 
                               adminFrame.querySelector('[data-module]')?.getAttribute('data-module');
            if (frameModule) return frameModule;
        }

        // 3. Check explicit attribute anywhere in the DOM
        const bodyModule = document.body.getAttribute('data-export-module');
        if (bodyModule) return bodyModule;
        
        const wrapper = document.querySelector('.export-dropdown-wrapper[data-module], .admin-export-wrapper[data-module], [data-export-module]');
        if (wrapper) {
            const m = wrapper.getAttribute('data-module') || wrapper.getAttribute('data-export-module');
            if (m) return m;
        }

        // 4. Check active URL pathname AND hash (handles SPA overlay e.g. /admin/#/admin/premium-adoptions/)
        const pathAndHash = ((window.location.pathname || '') + ' ' + (window.location.hash || '')).toLowerCase();
        
        if (pathAndHash.includes('adoption')) return 'adoptions';
        if (pathAndHash.includes('premium-users') || pathAndHash.includes('auth/customuser') || pathAndHash.includes('accounts/customuser')) return 'users';
        if (pathAndHash.includes('premium-orders') || pathAndHash.includes('products/order')) return 'orders';
        if (pathAndHash.includes('premium-products') || pathAndHash.includes('products/product')) return 'products';
        if (pathAndHash.includes('premium-doctors') || pathAndHash.includes('sections/doctor') || pathAndHash.includes('veterinary/doctorprofile') || pathAndHash.includes('doctor')) return 'doctors';
        if (pathAndHash.includes('premium-shelters') || pathAndHash.includes('sections/shelter') || pathAndHash.includes('shelters/shelter') || pathAndHash.includes('shelter')) return 'shelters';
        if (pathAndHash.includes('premium-blogs') || pathAndHash.includes('veterinary/healthblog') || pathAndHash.includes('blog')) return 'blogs';
        if (pathAndHash.includes('premium-vaccinations') || pathAndHash.includes('pets/vaccinationrecord') || pathAndHash.includes('vaccination')) return 'vaccinations';
        if (pathAndHash.includes('premium-health-records') || pathAndHash.includes('pets/healthrecord') || pathAndHash.includes('healthrecord')) return 'healthrecords';
        if (pathAndHash.includes('premium-bookings') || pathAndHash.includes('bookings/booking') || pathAndHash.includes('booking')) return 'bookings';
        if (pathAndHash.includes('premium-appointments') || pathAndHash.includes('appointments/appointment') || pathAndHash.includes('appointment')) return 'appointments';
        if (pathAndHash.includes('premium-complaints') || pathAndHash.includes('complaints/complaint') || pathAndHash.includes('complaint')) return 'complaints';
        if (pathAndHash.includes('premium-payments') || pathAndHash.includes('payments/payment') || pathAndHash.includes('payment')) return 'payments';
        if (pathAndHash.includes('premium-reviews') || pathAndHash.includes('reviews/review') || pathAndHash.includes('review')) return 'reviews';
        if (pathAndHash.includes('premium-notifications') || pathAndHash.includes('notifications/notification') || pathAndHash.includes('notification')) return 'notifications';
        if (pathAndHash.includes('premium-bootcamps') || pathAndHash.includes('bootcamps/bootcamp') || pathAndHash.includes('bootcamp')) return 'bootcamps';
        if (pathAndHash.includes('sections/seller') || pathAndHash.includes('seller')) return 'sellers';
        if (pathAndHash.includes('sections/activity-log') || pathAndHash.includes('core/activitylog') || pathAndHash.includes('activity')) return 'core.activitylog';
        if (pathAndHash.includes('premium-pets') || pathAndHash.includes('pets/pet') || pathAndHash.includes('pet')) return 'pets';

        // 5. Check active sidebar link in SPA navigation
        const activeNav = document.querySelector('.sidebar-nav-link.active, .sidebar-sub-link.active');
        if (activeNav) {
            const navHref = (activeNav.getAttribute('href') || '').toLowerCase();
            if (navHref.includes('adoption')) return 'adoptions';
            if (navHref.includes('user')) return 'users';
            if (navHref.includes('order')) return 'orders';
            if (navHref.includes('product')) return 'products';
            if (navHref.includes('doctor')) return 'doctors';
            if (navHref.includes('shelter')) return 'shelters';
            if (navHref.includes('blog')) return 'blogs';
            if (navHref.includes('vaccin')) return 'vaccinations';
            if (navHref.includes('health')) return 'healthrecords';
            if (navHref.includes('booking')) return 'bookings';
            if (navHref.includes('appointment')) return 'appointments';
            if (navHref.includes('complaint')) return 'complaints';
            if (navHref.includes('payment')) return 'payments';
            if (navHref.includes('review')) return 'reviews';
            if (navHref.includes('notification')) return 'notifications';
            if (navHref.includes('bootcamp')) return 'bootcamps';
            if (navHref.includes('seller')) return 'sellers';
            if (navHref.includes('activity')) return 'core.activitylog';
            if (navHref.includes('pet')) return 'pets';
        }

        // 6. Check page heading / H1 text
        const heading = (document.querySelector('#adminFrame h1, .page-header h1, .page-title h1, h1')?.textContent || '').toLowerCase();
        if (heading.includes('adoption')) return 'adoptions';
        if (heading.includes('order')) return 'orders';
        if (heading.includes('user')) return 'users';
        if (heading.includes('doctor') || heading.includes('veterinarian')) return 'doctors';
        if (heading.includes('shelter')) return 'shelters';
        if (heading.includes('blog') || heading.includes('article')) return 'blogs';
        if (heading.includes('vaccin')) return 'vaccinations';
        if (heading.includes('health') || heading.includes('medical')) return 'healthrecords';
        if (heading.includes('booking')) return 'bookings';
        if (heading.includes('appointment')) return 'appointments';
        if (heading.includes('complaint')) return 'complaints';
        if (heading.includes('payment')) return 'payments';
        if (heading.includes('review')) return 'reviews';
        if (heading.includes('notification')) return 'notifications';
        if (heading.includes('bootcamp')) return 'bootcamps';
        if (heading.includes('seller') || heading.includes('vendor')) return 'sellers';
        if (heading.includes('activity')) return 'core.activitylog';
        if (heading.includes('pet')) return 'pets';

        // 7. Check specific table row item classes in DOM
        if (document.querySelector('.adoption-row-item')) return 'adoptions';
        if (document.querySelector('.user-row-item')) return 'users';
        if (document.querySelector('.order-row-item')) return 'orders';
        if (document.querySelector('.doctor-row-item')) return 'doctors';
        if (document.querySelector('.shelter-row-item')) return 'shelters';
        if (document.querySelector('.blog-row-item')) return 'blogs';
        if (document.querySelector('.booking-row-item')) return 'bookings';
        if (document.querySelector('.appointment-row-item')) return 'appointments';
        if (document.querySelector('.complaint-row-item')) return 'complaints';
        if (document.querySelector('.payment-row-item')) return 'payments';
        if (document.querySelector('.review-row-item')) return 'reviews';
        if (document.querySelector('.notification-row-item')) return 'notifications';
        if (document.querySelector('.bootcamp-row-item, .timeline-tab')) return 'bootcamps';
        if (document.querySelector('.pet-row-item')) return 'pets';

        // 8. Django ModelAdmin changelist pattern: /admin/<app>/<model>/
        const match = pathAndHash.match(/\/admin\/([a-z0-9_]+)\/([a-z0-9_]+)\/?/);
        if (match && match[1] && match[2] && match[1] !== 'sections' && match[1] !== 'export-dataset') {
            return `${match[1]}.${match[2]}`;
        }

        return null;
    }

    getSelectedIds() {
        const checked = document.querySelectorAll(
            '.row-select-checkbox:checked, .action-select:checked, input[type="checkbox"][name="_selected_action"]:checked, tbody tr.selected input[type="checkbox"]:checked'
        );
        const ids = [];
        checked.forEach(cb => {
            const val = (cb.value || '').trim();
            if (val && val !== 'on' && val !== 'true' && val !== 'all' && !isNaN(val)) {
                ids.push(val);
            } else {
                const tr = cb.closest('tr');
                if (tr) {
                    const trId = tr.getAttribute('data-id') || tr.getAttribute('data-pk') || tr.getAttribute('data-user-id') || tr.getAttribute('data-order-id');
                    if (trId && !isNaN(trId)) ids.push(trId);
                }
            }
        });
        return [...new Set(ids)];
    }

    export(format, triggerEl = null) {
        const normFormat = (format || '').toLowerCase().trim();
        const finalFormat = (normFormat === 'excel' || normFormat === 'xls' || normFormat === 'xlsx' || normFormat === 'xl') ? 'xlsx' : 
                            (normFormat === 'pdf' ? 'pdf' : (normFormat === 'print' ? 'print' : 'csv'));

        const module = this.getModuleFromContext(triggerEl);
        const selectedIds = this.getSelectedIds();

        if (!module) {
            console.error('Universal Export: Could not determine module context.');
            this.showToast('Unable to identify dataset module. Please refresh the page.', true);
            return;
        }

        // Collect active URL search parameters from current page URL
        const currentParams = new URLSearchParams(window.location.search);
        
        // Also parse query parameters from hash if running inside SPA overlay (e.g. #/admin/premium-adoptions/?status=pending)
        if (window.location.hash && window.location.hash.includes('?')) {
            const hashQuery = window.location.hash.split('?')[1];
            const hashParams = new URLSearchParams(hashQuery);
            hashParams.forEach((val, key) => {
                if (!currentParams.has(key)) currentParams.set(key, val);
            });
        }

        // Check active filter pills/tabs in UI if not already in URL
        const activeFilterPill = document.querySelector('.filter-pill.active, .tab.active, .timeline-tab.active');
        if (activeFilterPill) {
            const statusVal = activeFilterPill.getAttribute('data-status') || 
                              activeFilterPill.getAttribute('onclick')?.match(/apply[A-Za-z]+Filter\(['"]([^'"]+)['"]\)/)?.[1];
            if (statusVal && statusVal !== 'all' && !currentParams.has('status')) {
                currentParams.set('status', statusVal);
            }
        }

        // Check search input value if present and non-empty
        const searchInput = document.querySelector('#adoptionSearchInput, #userSearchInput, #orderSearchInput, #petSearchInput, #doctorSearchInput, #shelterSearchInput, #blogSearchInput, #bookingSearchInput, #appointmentSearchInput, #complaintSearchInput, #paymentSearchInput, #reviewSearchInput, #notificationSearchInput, #bootcampSearchInput, input[name="q"], .search-input');
        if (searchInput && searchInput.value.trim() && !currentParams.has('q')) {
            currentParams.set('q', searchInput.value.trim());
        }

        // Remove pagination parameters so backend exports 100% of matching database records
        currentParams.delete('page');
        currentParams.delete('p');
        currentParams.delete('per_page');
        currentParams.delete('pageSize');
        currentParams.delete('limit');
        currentParams.delete('offset');
        
        // Set required module and target format
        currentParams.set('module', module);
        currentParams.set('format', finalFormat);
        
        if (selectedIds.length > 0) {
            currentParams.set('selected_ids', selectedIds.join(','));
        }

        const token = localStorage.getItem('token') || localStorage.getItem('access') || localStorage.getItem('PawHub_token') || '';
        if (token) {
            currentParams.set('token', token);
        }

        const exportUrl = `/admin/export-dataset/?${currentParams.toString()}`;
        
        const formatDisplay = finalFormat === 'xlsx' ? 'Excel (.xlsx)' : (finalFormat === 'csv' ? 'CSV (.csv)' : 'PDF (.pdf)');
        const scopeDisplay = selectedIds.length > 0 ? ` (${selectedIds.length} Selected Rows)` : ' (All Matching Database Records)';
        
        if (finalFormat === 'print') {
            const printWin = window.open(exportUrl, '_blank');
            if (!printWin) {
                window.location.href = exportUrl;
            }
            return;
        }

        this.showToast(`Exporting ${formatDisplay}${scopeDisplay}... Download started.`);

        // Direct top-level navigation:
        // Navigating to an attachment endpoint triggers the browser download manager directly,
        // saving to the user's Downloads folder without unloading the current page or getting blocked by any iframe sandbox!
        window.location.href = exportUrl;
    }

    showToast(message, isError = false, timeout = 4500) {
        let toast = document.getElementById('adminExportToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'adminExportToast';
            toast.className = 'toast-notify';
            toast.style.position = 'fixed';
            toast.style.bottom = '24px';
            toast.style.right = '24px';
            toast.style.zIndex = '99999';
            toast.style.padding = '14px 22px';
            toast.style.borderRadius = '12px';
            toast.style.boxShadow = '0 10px 30px rgba(0,0,0,0.2)';
            toast.style.fontSize = '0.92rem';
            toast.style.fontWeight = '600';
            toast.style.display = 'flex';
            toast.style.alignItems = 'center';
            toast.style.gap = '10px';
            toast.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
            document.body.appendChild(toast);
        }

        if (this._toastTimer) {
            clearTimeout(this._toastTimer);
        }

        toast.style.background = isError ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #0f172a, #1e293b)';
        toast.style.color = '#ffffff';
        toast.innerHTML = `
            <i class="fa-solid ${isError ? 'fa-circle-xmark' : 'fa-circle-check'}" style="color: ${isError ? '#fecaca' : '#4ade80'};"></i>
            <span>${message}</span>
        `;
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
        this._toastTimer = setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
        }, timeout);
    }
}

window.AdminExporter = AdminExporter;

// Global helper bindings
window.downloadAdminPDF = function(triggerEl) {
    if (!window._adminExporterInstance) window._adminExporterInstance = new AdminExporter();
    window._adminExporterInstance.export('pdf', triggerEl);
};
window.downloadAdminXLSX = function(triggerEl) {
    if (!window._adminExporterInstance) window._adminExporterInstance = new AdminExporter();
    window._adminExporterInstance.export('excel', triggerEl);
};
window.downloadAdminCSV = function(triggerEl) {
    if (!window._adminExporterInstance) window._adminExporterInstance = new AdminExporter();
    window._adminExporterInstance.export('csv', triggerEl);
};
window.downloadAdminPrint = function(triggerEl) {
    if (!window._adminExporterInstance) window._adminExporterInstance = new AdminExporter();
    window._adminExporterInstance.export('print', triggerEl);
};

// Direct toggler and initializer for 100% reliable dropdown behavior
window.toggleAdminExportDropdown = function(triggerEl, event) {
    if (event) {
        try {
            event.preventDefault();
            event.stopPropagation();
        } catch(e) {}
    }
    const target = (triggerEl instanceof Event) ? triggerEl.target : (triggerEl || event?.target);
    const btn = target?.closest ? (target.closest('.btn-export-dropdown, [data-export-toggle]') || target) : target;
    const wrapper = btn?.closest ? btn.closest('.export-dropdown-wrapper, .admin-export-wrapper') : null;
    const finalWrapper = wrapper || document.querySelector('.export-dropdown-wrapper, .admin-export-wrapper');
    if (!finalWrapper) return;

    const willOpen = !finalWrapper.classList.contains('open');
    document.querySelectorAll('.export-dropdown-wrapper.open, .admin-export-wrapper.open').forEach(w => w.classList.remove('open'));
    if (willOpen) {
        finalWrapper.classList.add('open');
    } else {
        finalWrapper.classList.remove('open');
    }
};

window.initAdminExportDropdowns = function() {
    const selector = '.btn-export-dropdown, #adminExportBtn, #userExportBtn, #adoptionExportBtn, #doctorExportBtn, #shelterExportBtn, #blogExportBtn, #vacExportBtn, #recordExportBtn, #bookingExportBtn, #appointmentExportBtn, #complaintExportBtn, #paymentExportBtn, #reviewExportBtn, #notificationExportBtn, #bootcampExportBtn, #productExportBtn, [data-export-toggle]';
    document.querySelectorAll(selector).forEach(btn => {
        if (!btn._exportDropdownBound) {
            btn._exportDropdownBound = true;
            btn.addEventListener('click', function(e) {
                window.toggleAdminExportDropdown(this, e);
            });
        }
    });
};

// Auto-initialize when loaded
function autoInitAdminExporter() {
    if (!window._adminExporterInstance) {
        window._adminExporterInstance = new AdminExporter();
    }
    if (typeof window.initAdminExportDropdowns === 'function') {
        window.initAdminExportDropdowns();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitAdminExporter);
} else {
    autoInitAdminExporter();
}
