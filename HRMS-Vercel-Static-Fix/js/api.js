/**
 * HRMS REST API Client Layer
 * Connects frontend to JSON Server REST APIs with async/await & fetch().
 * Gracefully synchronizes with localStorage and provides offline fallback.
 */

const HRMSApi = (() => {
    // Determine API Base URL
    const getBaseUrl = () => {
        if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) {
            return window.location.origin;
        }
        return 'http://localhost:5000';
    };

    let API_BASE = getBaseUrl();
    let isLive = false;
    let checkedStatus = false;

    /**
     * Set custom API Base URL if running on a custom port
     */
    function setBaseUrl(url) {
        API_BASE = url.replace(/\/+$/, '');
    }

    /**
     * Check if JSON Server REST API is online
     * @returns {Promise<boolean>}
     */
    async function checkStatus() {
        // Vercel static deployment has no persistent Node server/API. Use the
        // built-in LocalStorage mode there instead of calling a server function.
        if (typeof window !== 'undefined' && window.location &&
            window.location.hostname.endsWith('.vercel.app')) {
            isLive = false;
            checkedStatus = true;
            updateApiStatusBadge(false);
            return false;
        }
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 1200);
            const res = await fetch(`${API_BASE}/api/status`, {
                method: 'GET',
                signal: controller.signal,
                headers: { 'Accept': 'application/json' }
            });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                isLive = data.status === 'online';
                checkedStatus = true;
                updateApiStatusBadge(true, data);
                return true;
            }
        } catch (e) {
            isLive = false;
            checkedStatus = true;
        }
        updateApiStatusBadge(false);
        return false;
    }

    /**
     * Render or update live connection badge in the UI navbar
     */
    function updateApiStatusBadge(online, details = null) {
        if (typeof document === 'undefined') return;

        let badge = document.getElementById('hrmsApiStatusBadge');
        if (!badge) {
            const headerRight = document.querySelector('.header-right') || document.querySelector('.topbar-right');
            if (headerRight) {
                badge = document.createElement('div');
                badge.id = 'hrmsApiStatusBadge';
                badge.className = 'd-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill me-2';
                badge.style.fontSize = '11.5px';
                badge.style.cursor = 'pointer';
                badge.title = 'Click to re-check API connection or switch mode';
                badge.onclick = () => {
                    checkStatus().then(online => {
                        if (typeof HRMSApp !== 'undefined' && HRMSApp.showToast) {
                            HRMSApp.showToast(online ? 'Connected to live JSON Server REST API!' : 'REST Server offline. Operating in LocalStorage mode.', online ? 'success' : 'info');
                        }
                    });
                };
                headerRight.prepend(badge);
            }
        }

        if (badge) {
            if (online) {
                badge.className = 'd-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill me-2 bg-success-subtle text-success border border-success';
                badge.innerHTML = '<span style="width:7px; height:7px; background:#10b981; border-radius:50%; display:inline-block;"></span> <strong>REST API: Live</strong>';
            } else {
                badge.className = 'd-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill me-2 bg-warning-subtle text-warning-emphasis border border-warning';
                badge.innerHTML = '<span style="width:7px; height:7px; background:#f59e0b; border-radius:50%; display:inline-block;"></span> LocalStorage Mode';
            }
        }
    }

    /**
     * Generic REST Request Wrapper
     */
    async function request(endpoint, options = {}) {
        const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
        const defaultHeaders = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };

        const config = {
            ...options,
            headers: {
                ...defaultHeaders,
                ...(options.headers || {})
            }
        };

        const response = await fetch(url, config);
        let data = null;
        try {
            data = await response.json();
        } catch (e) {
            data = null;
        }
        if (!response.ok) {
            const err = new Error((data && (data.message || data.error)) || response.statusText || `HTTP ${response.status}`);
            err.status = response.status;
            err.isHttpError = true;
            err.data = data;
            throw err;
        }
        return data;
    }

    // =========================================================================
    // 1. AUTHENTICATION & USERS APIS
    // =========================================================================

    /**
     * Authenticate user credentials via REST API
     * Returns API response ({ success, ... }) when server responds (even on 401/404),
     * or null ONLY when the REST server is unreachable/offline.
     */
    async function login(username, password, role) {
        try {
            if (await checkStatus()) {
                return await request('/api/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({ username, password, role })
                });
            }
        } catch (e) {
            if (e && e.isHttpError) {
                return { success: false, message: e.message };
            }
            console.warn('API login unreachable, using offline fallback:', e.message);
        }
        return null;
    }

    /**
     * Get all users
     */
    async function getUsers() {
        if (await checkStatus()) {
            return await request('/api/users');
        }
        return [];
    }

    // =========================================================================
    // 2. EMPLOYEE CRUD APIS
    // =========================================================================

    async function getEmployees(filters = {}) {
        if (await checkStatus()) {
            const params = new URLSearchParams(filters).toString();
            const endpoint = `/api/employees${params ? '?' + params : ''}`;
            const data = await request(endpoint);
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.saveEmployees(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getEmployees() : [];
    }

    async function getEmployeeById(id) {
        if (await checkStatus()) {
            return await request(`/api/employees/${id}`);
        }
        const emps = (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getEmployees() : [];
        return emps.find(e => e.id === id) || null;
    }

    async function createEmployee(employeeData) {
        if (await checkStatus()) {
            const created = await request('/api/employees', {
                method: 'POST',
                body: JSON.stringify(employeeData)
            });
            return created;
        }
        return employeeData;
    }

    async function updateEmployee(id, employeeData) {
        if (await checkStatus()) {
            const updated = await request(`/api/employees/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(employeeData)
            });
            return updated;
        }
        return employeeData;
    }

    async function deleteEmployee(id) {
        if (await checkStatus()) {
            return await request(`/api/employees/${id}`, {
                method: 'DELETE'
            });
        }
        return { success: true };
    }

    // =========================================================================
    // 3. ATTENDANCE APIS
    // =========================================================================

    async function getAttendance(filters = {}) {
        if (await checkStatus()) {
            const params = new URLSearchParams(filters).toString();
            const data = await request(`/api/attendance${params ? '?' + params : ''}`);
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.saveAttendance(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getAttendance() : [];
    }

    async function addAttendance(attendanceRecord) {
        if (await checkStatus()) {
            return await request('/api/attendance', {
                method: 'POST',
                body: JSON.stringify(attendanceRecord)
            });
        }
        return attendanceRecord;
    }

    async function updateAttendance(id, updateData) {
        if (await checkStatus()) {
            return await request(`/api/attendance/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(updateData)
            });
        }
        return updateData;
    }

    async function deleteAttendance(id) {
        if (await checkStatus()) {
            return await request(`/api/attendance/${id}`, { method: 'DELETE' });
        }
        return { success: true };
    }

    // =========================================================================
    // 4. LEAVES APIS
    // =========================================================================

    async function getLeaves(filters = {}) {
        if (await checkStatus()) {
            const params = new URLSearchParams(filters).toString();
            const data = await request(`/api/leaves${params ? '?' + params : ''}`);
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.saveLeaves(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getLeaves() : [];
    }

    async function applyLeave(leaveRecord) {
        if (await checkStatus()) {
            return await request('/api/leaves', {
                method: 'POST',
                body: JSON.stringify(leaveRecord)
            });
        }
        return leaveRecord;
    }

    async function updateLeave(id, updateData) {
        if (await checkStatus()) {
            return await request(`/api/leaves/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(updateData)
            });
        }
        return updateData;
    }

    async function deleteLeave(id) {
        if (await checkStatus()) {
            return await request(`/api/leaves/${id}`, { method: 'DELETE' });
        }
        return { success: true };
    }

    // =========================================================================
    // 5. PAYROLL APIS
    // =========================================================================

    async function getPayroll(filters = {}) {
        if (await checkStatus()) {
            const params = new URLSearchParams(filters).toString();
            const data = await request(`/api/payroll${params ? '?' + params : ''}`);
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.savePayroll(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getPayroll() : [];
    }

    async function generatePayroll(payrollRecord) {
        if (await checkStatus()) {
            return await request('/api/payroll', {
                method: 'POST',
                body: JSON.stringify(payrollRecord)
            });
        }
        return payrollRecord;
    }

    // =========================================================================
    // 6. FEEDBACK & COMPLAINTS APIS
    // =========================================================================

    async function getFeedback() {
        if (await checkStatus()) {
            const data = await request('/api/feedback');
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.saveFeedback(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getFeedback() : [];
    }

    async function submitFeedback(feedbackRecord) {
        if (await checkStatus()) {
            return await request('/api/feedback', {
                method: 'POST',
                body: JSON.stringify(feedbackRecord)
            });
        }
        return feedbackRecord;
    }

    async function updateFeedback(id, updateData) {
        if (await checkStatus()) {
            return await request(`/api/feedback/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(updateData)
            });
        }
        return updateData;
    }

    async function getComplaints() {
        if (await checkStatus()) {
            const data = await request('/api/complaints');
            if (Array.isArray(data) && typeof HRMSStorage !== 'undefined') {
                HRMSStorage.saveComplaints(data);
            }
            return data;
        }
        return (typeof HRMSStorage !== 'undefined') ? HRMSStorage.getComplaints() : [];
    }

    async function submitComplaint(complaintRecord) {
        if (await checkStatus()) {
            return await request('/api/complaints', {
                method: 'POST',
                body: JSON.stringify(complaintRecord)
            });
        }
        return complaintRecord;
    }

    async function updateComplaint(id, updateData) {
        if (await checkStatus()) {
            return await request(`/api/complaints/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(updateData)
            });
        }
        return updateData;
    }

    /**
     * Initial auto-connect
     */
    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', () => {
            checkStatus();
        });
    }

    return {
        getBaseUrl,
        setBaseUrl,
        checkStatus,
        isOnline: () => isLive,
        login,
        getUsers,
        getEmployees,
        getEmployeeById,
        createEmployee,
        updateEmployee,
        deleteEmployee,
        getAttendance,
        addAttendance,
        updateAttendance,
        deleteAttendance,
        getLeaves,
        applyLeave,
        updateLeave,
        deleteLeave,
        getPayroll,
        generatePayroll,
        getFeedback,
        submitFeedback,
        updateFeedback,
        getComplaints,
        submitComplaint,
        updateComplaint
    };
})();

// Attach globally
if (typeof window !== 'undefined') {
    window.HRMSApi = HRMSApi;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HRMSApi;
}
