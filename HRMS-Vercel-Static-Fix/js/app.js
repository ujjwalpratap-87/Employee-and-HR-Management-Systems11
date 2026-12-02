/**
 * HRMS Core Application Logic
 * Implements Employee CRUD, Attendance, Leave workflows,
 * Payroll calculations, Feedback, Complaints, and UI interactions.
 */

const HRMSApp = (() => {

    // Toast notification utility
    function showToast(message, type = 'success') {
        let container = document.getElementById('hrms-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'hrms-toast-container';
            container.style.cssText = 'position:fixed; top:20px; right:20px; z-index:99999; display:flex; flex-direction:column; gap:10px; max-width:360px;';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        const bgColor = type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6';
        const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle';

        toast.style.cssText = `background:#fff; border-left:4px solid ${bgColor}; border-radius:8px; padding:12px 16px; box-shadow:0 10px 25px rgba(0,0,0,0.12); display:flex; align-items:center; gap:12px; font-size:13px; color:#1e293b; animation:toastIn 0.3s ease;`;
        toast.innerHTML = `
            <i class="fas ${icon}" style="color:${bgColor}; font-size:18px;"></i>
            <div style="flex:1;">${message}</div>
            <button type="button" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">&times;</button>
        `;

        const toastCloseBtn = toast.querySelector('button');
        if (toastCloseBtn) {
            toastCloseBtn.addEventListener('click', () => toast.remove());
        }
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    function setInlineError(boxId, message) {
        const box = document.getElementById(boxId);
        if (!box) return;
        if (!message) {
            box.classList.add('d-none');
            box.innerHTML = '';
            return;
        }
        box.innerHTML = `<i class="fas fa-exclamation-circle me-1"></i> ${escapeHtml(message)}`;
        box.classList.remove('d-none');
    }

    function clearInlineError(boxId) {
        setInlineError(boxId, '');
    }

    async function isServerOnline() {
        if (typeof HRMSApi !== 'undefined' && typeof HRMSApi.checkStatus === 'function') {
            try {
                return await HRMSApi.checkStatus();
            } catch (e) {
                return false;
            }
        }
        return false;
    }

    let confirmActionCallback = null;
    function openActionConfirmModal(title, message, onConfirm) {
        const modal = document.getElementById('modal-confirm-action');
        if (!modal) {
            if (typeof confirm === 'function' && confirm(message)) {
                return Promise.resolve(onConfirm());
            }
            return Promise.resolve(false);
        }

        const titleEl = document.getElementById('confirmActionTitle');
        const msgEl = document.getElementById('confirmActionMessage');
        const okBtn = document.getElementById('btnConfirmActionOk');
        if (titleEl) {
            titleEl.innerHTML = `<i class="fas fa-exclamation-triangle me-2"></i> ${escapeHtml(title)}`;
        }
        if (msgEl) {
            msgEl.textContent = message;
        }

        confirmActionCallback = onConfirm;
        if (okBtn && !okBtn.dataset.bound) {
            okBtn.dataset.bound = '1';
            okBtn.addEventListener('click', async () => {
                if (typeof confirmActionCallback !== 'function') return;
                const origHtml = okBtn.innerHTML;
                okBtn.disabled = true;
                okBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Processing...';
                try {
                    await confirmActionCallback();
                } finally {
                    confirmActionCallback = null;
                    okBtn.disabled = false;
                    okBtn.innerHTML = origHtml;
                    closeModal('modal-confirm-action');
                }
            });
        }
        openModal('modal-confirm-action');
    }

    function resetAttendanceModalState() {
        const form = document.getElementById('markAttendanceForm');
        if (form) form.reset();
        const editEl = document.getElementById('attEditId');
        if (editEl) editEl.value = '';
        const titleEl = document.getElementById('markAttModalTitle');
        if (titleEl) titleEl.innerHTML = '<i class="fas fa-user-clock text-primary me-2"></i> Mark Attendance';
        const btnEl = document.getElementById('btnSaveAttendance');
        if (btnEl) btnEl.textContent = 'Save Attendance';
        const statusEl = document.getElementById('attStatus');
        if (statusEl) statusEl.value = 'Present';
        const inEl = document.getElementById('attCheckIn');
        if (inEl) inEl.value = '09:00';
        const outEl = document.getElementById('attCheckOut');
        if (outEl) outEl.value = '17:30';
    }

    // Modal Helper: open and close modals cleanly with direct flex overlay
    function openModal(modalId, options = {}) {
        const el = document.getElementById(modalId);
        if (!el) return;

        if (typeof el.querySelectorAll === 'function') {
            el.querySelectorAll('.alert-danger[id$="ErrorBox"]').forEach(box => {
                box.classList.add('d-none');
                box.innerHTML = '';
            });
        }

        if (modalId === 'modal-mark-attendance' && !options.preserveEdit) {
            resetAttendanceModalState();
        }
        if (modalId === 'modal-add-employee' && !options.preserveInput) {
            document.getElementById('addEmployeeForm')?.reset();
        }

        el.classList.add('show');
        el.style.display = 'flex';
        document.body.classList.add('modal-open');

        if (modalId === 'modal-notifications') renderNotifications();
        if (modalId === 'modal-quick-team') renderQuickTeam();
        if (modalId === 'modal-calendar-view') {
            initDatePickers();
            renderCompanyCalendar();
        }
        if (modalId === 'modal-add-employee') {
            initDatePickers(true);
        } else if (modalId === 'modal-mark-attendance' || modalId === 'modal-apply-leave') {
            initDatePickers(false);
        }
        if (modalId === 'modal-generate-payroll') {
            populatePayrollMonthOptions();
        }
    }

    function closeModal(modalId) {
        const el = document.getElementById(modalId);
        if (!el) return;
        el.classList.remove('show');
        el.style.display = '';
        if (!document.querySelector('.modal-overlay.show')) {
            document.body.classList.remove('modal-open');
        }
        if (window.location && window.location.hash === '#' + modalId && typeof history !== 'undefined' && history.replaceState) {
            history.replaceState(null, null, window.location.pathname);
        }
    }

    // =========================================================================
    // 1. DASHBOARD CALCULATIONS & METRICS
    // =========================================================================
    function updateDashboardMetrics() {
        const employees = HRMSStorage.getEmployees();
        const attendance = HRMSStorage.getAttendance();
        const leaves = HRMSStorage.getLeaves();
        const payroll = HRMSStorage.getPayroll();
        const today = HRMSStorage.getTodayString();

        // Admin & HR: Total employees
        const totalEmp = employees.length;
        const fullTimeEmp = employees.filter(e => (e.status || '').toLowerCase() === 'full-time').length;
        const freelanceEmp = totalEmp - fullTimeEmp;

        document.querySelectorAll('.metric-total-employees').forEach(el => el.textContent = totalEmp);
        document.querySelectorAll('.metric-fulltime-employees').forEach(el => el.textContent = `${fullTimeEmp} Full-time`);
        document.querySelectorAll('.metric-freelance-employees').forEach(el => el.textContent = `${freelanceEmp} Freelance / Part-time`);

        // Today's attendance stats
        const workingStatuses = ['Present', 'Late', 'Half-day'];
        const todayAttendance = attendance.filter(a => a.date === today);
        const presentToday = todayAttendance.filter(a => workingStatuses.includes(a.status)).length;
        const onLeaveIds = new Set([
            ...todayAttendance.filter(a => a.status === 'On Leave').map(a => a.employeeId),
            ...leaves.filter(l => l.status === 'Approved' && l.startDate <= today && l.endDate >= today).map(l => l.employeeId)
        ]);
        const onLeaveToday = onLeaveIds.size;
        const absentToday = todayAttendance.filter(a => a.status === 'Absent').length;
        const attendanceRate = totalEmp > 0 ? Math.round((presentToday / totalEmp) * 100) : 0;

        document.querySelectorAll('.metric-present-today').forEach(el => el.textContent = presentToday);
        document.querySelectorAll('.metric-attendance-rate').forEach(el => el.textContent = `${attendanceRate}%`);
        document.querySelectorAll('.metric-leave-today').forEach(el => el.textContent = onLeaveToday);
        document.querySelectorAll('.metric-absent-today').forEach(el => el.textContent = absentToday);

        // Pending leaves count
        const pendingLeaves = leaves.filter(l => l.status === 'Pending').length;
        document.querySelectorAll('.metric-pending-leaves').forEach(el => el.textContent = pendingLeaves);
        document.querySelectorAll('.badge-pending-leaves').forEach(el => el.textContent = pendingLeaves);

        // Payroll monthly sum using Array.prototype.reduce (Higher-Order Functions & JS Operators)
        const totalMonthlyCost = payroll.reduce((acc, p) => acc + Number(p.grossSalary || 0), 0);
        const totalNetDisbursed = payroll.reduce((acc, p) => acc + Number(p.netSalary || 0), 0);
        const totalDeductions = payroll.reduce((acc, p) => acc + Number(p.totalDeductions || 0), 0);

        document.querySelectorAll('.metric-payroll-cost').forEach(el => el.textContent = `$${totalMonthlyCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        document.querySelectorAll('.metric-net-disbursed').forEach(el => el.textContent = `$${totalNetDisbursed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        document.querySelectorAll('.metric-tax-deductions').forEach(el => el.textContent = `$${totalDeductions.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

        // Employee-specific dashboard stats
        const currentUser = HRMSAuth.getCurrentUser();
        if (currentUser && currentUser.role === 'employee') {
            const myEmp = employees.find(e => e.id === currentUser.id) || employees[0];
            if (myEmp) {
                const bal = myEmp.leaveBalance || { annual: 14, sick: 8, casual: 5 };
                document.querySelectorAll('.metric-my-annual-leave').forEach(el => el.textContent = `${bal.annual || 0} Days`);
                document.querySelectorAll('.metric-my-sick-leave').forEach(el => el.textContent = `${bal.sick || 0} Days`);
                document.querySelectorAll('.metric-my-casual-leave').forEach(el => el.textContent = `${bal.casual || 0} Days`);

                const myAttendance = attendance.filter(a => a.employeeId === myEmp.id);
                const myPresent = myAttendance.filter(a => workingStatuses.includes(a.status)).length;
                const myRate = myAttendance.length > 0 ? Math.round((myPresent / myAttendance.length) * 100) : 0;
                document.querySelectorAll('.metric-my-attendance-rate').forEach(el => el.textContent = `${myRate}%`);
                document.querySelectorAll('.metric-my-present-days').forEach(el => el.textContent = `${myPresent} / ${myAttendance.length} records`);
            }
        }
    }

    function renderOverviewAnalytics() {
        const deptContainer = document.getElementById('overviewDepartmentBars');
        if (deptContainer) {
            const employees = HRMSStorage.getEmployees();
            if (employees.length === 0) {
                deptContainer.innerHTML = '<div class="text-muted py-3 text-center" style="font-size:13px;">No employees registered yet.</div>';
            } else {
                const counts = {};
                employees.forEach(e => {
                    const dept = e.department || 'Unassigned';
                    counts[dept] = (counts[dept] || 0) + 1;
                });
                const barClasses = ['bar-blue', 'bar-cyan', 'bar-green'];
                const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
                deptContainer.innerHTML = entries.map(([dept, count], idx) => {
                    const pct = Math.round((count / employees.length) * 100);
                    const cls = barClasses[idx % barClasses.length];
                    return `
                        <div class="performance-item">
                            <div class="performance-name">
                                <span>${escapeHtml(dept)}</span>
                                <span class="text-muted" style="font-size:11.5px;">${count} member${count === 1 ? '' : 's'} (${pct}%)</span>
                            </div>
                            <div class="performance-bar">
                                <div class="performance-bar-segment ${cls}" style="width:${pct}%;"></div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        const activityContainer = document.getElementById('adminRecentActivityList');
        if (activityContainer) {
            const leaves = HRMSStorage.getLeaves();
            const complaints = HRMSStorage.getComplaints();
            const payroll = HRMSStorage.getPayroll();
            const attendance = HRMSStorage.getAttendance();
            const today = HRMSStorage.getTodayString();
            const events = [];

            const pendingLeaves = leaves.filter(l => l.status === 'Pending');
            if (pendingLeaves.length > 0) {
                const l = pendingLeaves[0];
                events.push({
                    color: '#ff9f43',
                    text: `<strong>${pendingLeaves.length}</strong> pending leave request(s) — Latest: ${escapeHtml(l.employeeName)} (${escapeHtml(l.leaveType)})`,
                    time: l.appliedDate || 'Pending'
                });
            }

            const openComplaints = complaints.filter(c => c.status !== 'Resolved');
            if (openComplaints.length > 0) {
                const c = openComplaints[0];
                events.push({
                    color: '#ff6b6b',
                    text: `Grievance <strong>${escapeHtml(c.id)}</strong> (${escapeHtml(c.status)}): ${escapeHtml(c.subject)}`,
                    time: c.date || 'Open'
                });
            }

            if (payroll.length > 0) {
                const p = payroll[0];
                events.push({
                    color: '#26de81',
                    text: `Payroll processed for <strong>${escapeHtml(p.employeeName)}</strong> (${escapeHtml(p.monthYear)}) — Net $${Number(p.netSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    time: 'Payroll'
                });
            }

            const todayAttCount = attendance.filter(a => a.date === today && ['Present', 'Late', 'Half-day'].includes(a.status)).length;
            events.push({
                color: '#667eea',
                text: `<strong>${todayAttCount}</strong> staff check-in(s) logged for today (${today}).`,
                time: 'Today'
            });

            activityContainer.innerHTML = events.map(ev => `
                <div class="audit-item">
                    <div class="audit-dot" style="background:${ev.color};"></div>
                    <div class="audit-text">${ev.text}</div>
                    <div class="audit-time">${escapeHtml(ev.time)}</div>
                </div>
            `).join('');
        }
    }

    // =========================================================================
    // 2. EMPLOYEE MANAGEMENT MODULE (CRUD)
    // =========================================================================
    function renderEmployeesTable() {
        const tbody = document.getElementById('employeesTableBody');
        if (!tbody) return;

        const employees = HRMSStorage.getEmployees();
        const searchInput = document.getElementById('employeeSearchInput');
        const deptFilter = document.getElementById('employeeDeptFilter');
        const statusFilter = document.getElementById('employeeStatusFilter');

        const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
        const selectedDept = deptFilter ? deptFilter.value : 'all';
        const selectedStatus = statusFilter ? statusFilter.value : 'all';

        const filtered = employees.filter(emp => {
            const matchesQuery = !query ||
                (emp.name && emp.name.toLowerCase().includes(query)) ||
                (emp.id && emp.id.toLowerCase().includes(query)) ||
                (emp.email && emp.email.toLowerCase().includes(query)) ||
                (emp.designation && emp.designation.toLowerCase().includes(query)) ||
                (emp.department && emp.department.toLowerCase().includes(query)) ||
                (emp.phone && emp.phone.toLowerCase().includes(query)) ||
                (emp.status && emp.status.toLowerCase().includes(query));

            const matchesDept = selectedDept === 'all' || emp.department === selectedDept;
            const matchesStatus = selectedStatus === 'all' || (emp.status || '').toLowerCase() === selectedStatus.toLowerCase();

            return matchesQuery && matchesDept && matchesStatus;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center py-4 text-muted">
                        <i class="fas fa-users-slash d-block fs-3 mb-2 text-secondary"></i>
                        No employee records found matching your filters.
                    </td>
                </tr>
            `;
            return;
        }

        const renderEmployeeRow = (emp) => {
            const initials = (emp.name || 'EM')
                .split(' ')
                .map(n => n[0])
                .join('')
                .substring(0, 2)
                .toUpperCase();

            const statusLower = (emp.status || '').toLowerCase();
            const statusClass = statusLower === 'full-time' ? 'status-full-time' : (statusLower === 'part-time' ? 'status-half-day' : 'status-freelance');

            return `
                <tr>
                    <td><strong class="text-primary">${escapeHtml(emp.id)}</strong></td>
                    <td>
                        <div class="employee-name">
                            <div class="employee-avatar">${escapeHtml(initials)}</div>
                            <div>
                                <span class="fw-bold">${escapeHtml(emp.name)}</span>
                            </div>
                        </div>
                    </td>
                    <td>${escapeHtml(emp.email)}</td>
                    <td>${escapeHtml(emp.phone || 'N/A')}</td>
                    <td>${escapeHtml(emp.designation)}</td>
                    <td>${escapeHtml(emp.department)}</td>
                    <td><span class="status-badge ${statusClass}">● ${escapeHtml(emp.status || 'Active')}</span></td>
                    <td>
                        <div class="d-flex gap-1 flex-wrap">
                            <button type="button" class="btn btn-sm btn-outline-primary view-emp-btn py-1 px-2" data-id="${escapeHtml(emp.id)}" title="View Details">
                                <i class="fas fa-eye me-1"></i> View
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-warning edit-emp-btn py-1 px-2" data-id="${escapeHtml(emp.id)}" title="Edit Employee">
                                <i class="fas fa-edit me-1"></i> Edit
                            </button>
                            <button type="button" class="btn btn-sm btn-danger delete-emp-btn py-1 px-2 text-white" data-id="${escapeHtml(emp.id)}" title="Remove Employee">
                                <i class="fas fa-trash-alt me-1"></i> Remove
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        };

        tbody.innerHTML = filtered.map(renderEmployeeRow).join('');

        // Sync to dashboard table if present
        const dashTbody = document.getElementById('dashboardEmployeesTableBody');
        if (dashTbody) {
            dashTbody.innerHTML = filtered.slice(0, 5).map(renderEmployeeRow).join('');
        }

        // Wire action button listeners for both tables
        document.querySelectorAll('#employeesTableBody, #dashboardEmployeesTableBody').forEach(container => {
            container.querySelectorAll('.view-emp-btn').forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    showEmployeeDetails(b.dataset.id);
                });
            });

            container.querySelectorAll('.edit-emp-btn').forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    openEditEmployeeModal(b.dataset.id);
                });
            });

            container.querySelectorAll('.delete-emp-btn').forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    openDeleteConfirmModal(b.dataset.id);
                });
            });

            container.querySelectorAll('.payslip-emp-btn').forEach(b => {
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    viewEmployeeLatestPayslip(b.dataset.id);
                });
            });
        });
    }

    function showEmployeeDetails(employeeId) {
        const emp = HRMSStorage.getEmployees().find(e => e.id === employeeId);
        if (!emp) return;

        const initials = (emp.name || 'EM').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        
        document.getElementById('viewEmpAvatar').textContent = initials;
        document.getElementById('viewEmpName').textContent = emp.name;
        document.getElementById('viewEmpRoleDept').textContent = `${emp.designation} • ${emp.department}`;
        document.getElementById('viewEmpStatus').textContent = `● ${emp.status || 'Active'}`;
        document.getElementById('viewEmpId').textContent = emp.id;
        document.getElementById('viewEmpEmail').textContent = emp.email;
        document.getElementById('viewEmpPhone').textContent = emp.phone || 'N/A';
        document.getElementById('viewEmpSalary').textContent = `$${Number(emp.basicSalary || 0).toLocaleString()} /mo`;
        document.getElementById('viewEmpJoinDate').textContent = emp.joiningDate || 'N/A';

        const bal = emp.leaveBalance || { annual: 14, sick: 8, casual: 5 };
        document.getElementById('viewEmpLeaves').textContent = `Annual: ${bal.annual} | Sick: ${bal.sick} | Casual: ${bal.casual}`;

        openModal('modal-emp-detail');
    }

    function openEditEmployeeModal(employeeId) {
        const emp = HRMSStorage.getEmployees().find(e => e.id === employeeId);
        if (!emp) return;

        clearInlineError('editEmpErrorBox');
        if (document.getElementById('editEmpId')) document.getElementById('editEmpId').value = emp.id;
        if (document.getElementById('editEmpIdDisplay')) document.getElementById('editEmpIdDisplay').value = emp.id;
        if (document.getElementById('editEmpName')) document.getElementById('editEmpName').value = emp.name;
        if (document.getElementById('editEmpPass')) document.getElementById('editEmpPass').value = '';
        if (document.getElementById('editEmpEmail')) document.getElementById('editEmpEmail').value = emp.email;
        if (document.getElementById('editEmpPhone')) document.getElementById('editEmpPhone').value = emp.phone || '';
        if (document.getElementById('editEmpRole')) document.getElementById('editEmpRole').value = emp.designation;
        if (document.getElementById('editEmpDept')) document.getElementById('editEmpDept').value = emp.department;
        if (document.getElementById('editEmpSalary')) document.getElementById('editEmpSalary').value = emp.basicSalary;
        if (document.getElementById('editEmpStatus')) document.getElementById('editEmpStatus').value = emp.status || 'Full-time';
        if (document.getElementById('editEmpJoinDate')) document.getElementById('editEmpJoinDate').value = emp.joiningDate || '';

        openModal('modal-edit-employee');
    }

    let pendingDeleteEmpId = null;
    function openDeleteConfirmModal(employeeId) {
        pendingDeleteEmpId = employeeId;
        const emp = HRMSStorage.getEmployees().find(e => e.id === employeeId);
        if (!emp) return;

        const nameEl = document.getElementById('deleteEmpNamePrompt');
        if (nameEl) {
            nameEl.innerHTML = `Are you sure you want to permanently remove employee <strong class="text-danger">${escapeHtml(emp.name)}</strong> (ID: <code>${escapeHtml(emp.id)}</code>)?`;
        }
        openModal('modal-delete-confirm');
    }

    /**
     * Save New Employee Handler
     */
    async function handleSaveNewEmployee(e) {
        if (e) e.preventDefault();

        const form = document.getElementById('addEmployeeForm');
        if (!form) return;
        if (form.dataset.submitting === 'true') return;
        form.dataset.submitting = 'true';

        clearInlineError('addEmpErrorBox');
        const btn = document.getElementById('btnSaveNewEmployee');
        const origBtnHtml = btn ? btn.innerHTML : '';

        try {
            const customId = (document.getElementById('addEmpId')?.value || '').trim().toUpperCase();
            const name = (document.getElementById('addEmpName')?.value || '').trim();
            const password = (document.getElementById('addEmpPass')?.value || '').trim();
            const email = (document.getElementById('addEmpEmail')?.value || '').trim();
            const phone = (document.getElementById('addEmpPhone')?.value || '').trim();
            const designation = (document.getElementById('addEmpRole')?.value || '').trim();
            const department = document.getElementById('addEmpDept')?.value;
            const basicSalary = parseFloat(document.getElementById('addEmpSalary')?.value);
            const status = document.getElementById('addEmpStatus')?.value || 'Full-time';
            const joiningDate = document.getElementById('addEmpJoinDate')?.value || HRMSStorage.getTodayString();

            const employees = HRMSStorage.getEmployees();
            const finalId = customId || HRMSStorage.generateEmployeeId();

            const validation = HRMSValidator.validateEmployee({
                name,
                id: customId ? finalId : null,
                password,
                email,
                phone,
                designation,
                basicSalary,
                joiningDate
            }, employees);

            if (!validation.isValid) {
                setInlineError('addEmpErrorBox', validation.error);
                showToast(`Constraint Error: ${validation.error}`, 'error');
                const fieldMap = {
                    name: 'addEmpName',
                    id: 'addEmpId',
                    password: 'addEmpPass',
                    email: 'addEmpEmail',
                    phone: 'addEmpPhone',
                    designation: 'addEmpRole',
                    salary: 'addEmpSalary',
                    joiningDate: 'addEmpJoinDate'
                };
                document.getElementById(fieldMap[validation.field])?.focus();
                return;
            }

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';
            }

            const newEmp = await AsyncHRMSService.saveEmployeeAsync({
                id: finalId,
                name,
                password,
                email,
                phone,
                designation,
                department: department || 'Team Projects',
                basicSalary,
                status,
                joiningDate,
                leaveBalance: { annual: 18, sick: 10, casual: 6 }
            });

            let recordToSave = newEmp.toRawObject();
            if (await isServerOnline()) {
                try {
                    const serverRecord = await HRMSApi.createEmployee(recordToSave);
                    if (serverRecord && serverRecord.id) recordToSave = serverRecord;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to save employee to server.';
                    setInlineError('addEmpErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            employees.unshift(recordToSave);
            HRMSStorage.saveEmployees(employees);

            notificationsDismissed = false;
            closeModal('modal-add-employee');
            form.reset();
            initDatePickers(true);
            renderEmployeesTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            populateEmployeeDropdowns();
            renderNotifications();
            showToast(`Employee "${name}" (${recordToSave.id}) added successfully!`, 'success');
        } finally {
            form.dataset.submitting = 'false';
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origBtnHtml;
            }
        }
    }

    async function handleUpdateEmployee(e) {
        if (e) e.preventDefault();

        const form = document.getElementById('editEmployeeForm');
        if (form && form.dataset.submitting === 'true') return;
        if (form) form.dataset.submitting = 'true';

        clearInlineError('editEmpErrorBox');
        const btn = document.getElementById('btnUpdateEmployee');
        const origBtnHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';
        }

        try {
            const id = document.getElementById('editEmpId')?.value;
            const name = (document.getElementById('editEmpName')?.value || '').trim();
            const password = (document.getElementById('editEmpPass')?.value || '').trim();
            const email = (document.getElementById('editEmpEmail')?.value || '').trim();
            const phone = (document.getElementById('editEmpPhone')?.value || '').trim();
            const designation = (document.getElementById('editEmpRole')?.value || '').trim();
            const department = document.getElementById('editEmpDept')?.value;
            const basicSalary = parseFloat(document.getElementById('editEmpSalary')?.value);
            const status = document.getElementById('editEmpStatus')?.value;
            const joiningDateInput = document.getElementById('editEmpJoinDate')?.value;

            const employees = HRMSStorage.getEmployees();
            const index = employees.findIndex(emp => emp.id === id);
            if (index === -1) {
                setInlineError('editEmpErrorBox', 'Employee record not found.');
                showToast('Employee record not found.', 'error');
                return;
            }

            const finalJoiningDate = joiningDateInput || employees[index].joiningDate || HRMSStorage.getTodayString();
            const validation = HRMSValidator.validateEmployee({
                id,
                name,
                password,
                email,
                phone,
                designation,
                basicSalary,
                joiningDate: finalJoiningDate
            }, employees, { isEdit: true, currentId: id });

            if (!validation.isValid) {
                setInlineError('editEmpErrorBox', validation.error);
                showToast(`Constraint Error: ${validation.error}`, 'error');
                return;
            }

            let updatedRecord = {
                ...employees[index],
                name,
                password: password || employees[index].password || 'emp123',
                email,
                phone,
                designation,
                department,
                basicSalary,
                status,
                joiningDate: finalJoiningDate
            };

            if (await isServerOnline()) {
                try {
                    const serverUpdated = await HRMSApi.updateEmployee(id, updatedRecord);
                    if (serverUpdated && serverUpdated.id) updatedRecord = serverUpdated;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Failed to update employee on server.';
                    setInlineError('editEmpErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            employees[index] = updatedRecord;
            HRMSStorage.saveEmployees(employees);

            closeModal('modal-edit-employee');
            renderEmployeesTable();
            renderAttendanceTable();
            renderLeavesTable();
            renderPayrollTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            renderEmployeePortal();
            populateEmployeeDropdowns();
            showToast(`Employee "${name}" (${id}) updated successfully!`, 'success');
        } finally {
            if (form) form.dataset.submitting = 'false';
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origBtnHtml;
            }
        }
    }

    async function handleConfirmDeleteEmployee() {
        if (!pendingDeleteEmpId) return;

        let employees = HRMSStorage.getEmployees();
        const empToDelete = employees.find(e => e.id === pendingDeleteEmpId);
        if (!empToDelete) {
            closeModal('modal-delete-confirm');
            pendingDeleteEmpId = null;
            return;
        }

        const btn = document.getElementById('btnConfirmDeleteEmployee');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Deleting...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    await HRMSApi.deleteEmployee(empToDelete.id);
                } catch (err) {
                    showToast(err.message || 'Unable to delete employee from server.', 'error');
                    return;
                }
            }

            employees = employees.filter(e => e.id !== pendingDeleteEmpId);
            HRMSStorage.saveEmployees(employees);

            const attendance = HRMSStorage.getAttendance().filter(a => a.employeeId !== pendingDeleteEmpId);
            HRMSStorage.saveAttendance(attendance);

            const leaves = HRMSStorage.getLeaves().filter(l => l.employeeId !== pendingDeleteEmpId);
            HRMSStorage.saveLeaves(leaves);

            const deletedName = empToDelete.name;
            const deletedId = empToDelete.id;
            pendingDeleteEmpId = null;

            closeModal('modal-delete-confirm');
            renderEmployeesTable();
            renderAttendanceTable();
            renderLeavesTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            populateEmployeeDropdowns();
            renderNotifications();
            showToast(`Employee "${deletedName}" (${deletedId}) has been successfully removed.`, 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    // =========================================================================
    // 3. ATTENDANCE MANAGEMENT MODULE
    // =========================================================================
    function renderAttendanceTable() {
        const tbody = document.getElementById('attendanceTableBody');
        if (!tbody) return;

        const attendance = HRMSStorage.getAttendance();
        const dateFilter = document.getElementById('attendanceDateFilter');
        const statusFilter = document.getElementById('attendanceStatusFilter');
        const empSearch = document.getElementById('attendanceSearchInput');

        const filterDate = dateFilter ? dateFilter.value : '';
        const filterStatus = statusFilter ? statusFilter.value : 'all';
        const query = (empSearch ? empSearch.value : '').toLowerCase().trim();

        const filtered = attendance.filter(rec => {
            const matchesDate = !filterDate || rec.date === filterDate;
            const matchesStatus = filterStatus === 'all' || rec.status.toLowerCase() === filterStatus.toLowerCase();
            const matchesQuery = !query || 
                (rec.employeeName && rec.employeeName.toLowerCase().includes(query)) ||
                (rec.employeeId && rec.employeeId.toLowerCase().includes(query));

            return matchesDate && matchesStatus && matchesQuery;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4 text-muted">
                        <i class="fas fa-calendar-times d-block fs-3 mb-2 text-secondary"></i>
                        No attendance records match your filter criteria.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(rec => {
            const initials = (rec.employeeName || 'EM').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
            let statusBadge = 'status-full-time';
            if (rec.status === 'Absent') statusBadge = 'status-absent';
            else if (rec.status === 'On Leave') statusBadge = 'status-freelance';
            else if (rec.status === 'Late') statusBadge = 'status-late';
            else if (rec.status === 'Half-day') statusBadge = 'status-half-day';

            return `
                <tr>
                    <td>
                        <div class="employee-name">
                            <div class="employee-avatar">${escapeHtml(initials)}</div>
                            <div>
                                <strong>${escapeHtml(rec.employeeName)}</strong>
                                <div class="text-muted" style="font-size:11px;">${escapeHtml(rec.employeeId)}</div>
                            </div>
                        </div>
                    </td>
                    <td>${escapeHtml(rec.date)}</td>
                    <td>${escapeHtml(rec.checkIn || '--:--')}</td>
                    <td>${escapeHtml(rec.checkOut || '--:--')}</td>
                    <td>${rec.hours ? `${rec.hours} hrs` : '--'}</td>
                    <td><span class="status-badge ${statusBadge}">● ${escapeHtml(rec.status)}</span></td>
                    <td>
                        <div class="d-flex gap-1">
                            <button type="button" class="btn btn-sm btn-outline-warning py-0 px-2 edit-att-btn" data-id="${escapeHtml(rec.id)}" title="Edit Entry"><i class="fas fa-edit"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 delete-att-btn" data-id="${escapeHtml(rec.id)}" title="Remove Entry">&times;</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.edit-att-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                openEditAttendanceModal(btn.dataset.id);
            });
        });

        tbody.querySelectorAll('.delete-att-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                deleteAttendanceRecord(btn.dataset.id);
            });
        });
    }

    function openMarkAttendanceModal() {
        resetAttendanceModalState();
        openModal('modal-mark-attendance');
        initDatePickers(true);
    }

    function openEditAttendanceModal(attId) {
        const rec = HRMSStorage.getAttendance().find(a => a.id === attId);
        if (!rec) return;

        openModal('modal-mark-attendance', { preserveEdit: true });
        if (document.getElementById('attEditId')) document.getElementById('attEditId').value = rec.id;
        if (document.getElementById('markAttModalTitle')) {
            document.getElementById('markAttModalTitle').innerHTML = '<i class="fas fa-edit text-warning me-2"></i> Edit Attendance Record';
        }
        if (document.getElementById('btnSaveAttendance')) {
            document.getElementById('btnSaveAttendance').textContent = 'Update Attendance';
        }
        if (document.getElementById('attEmpSelect')) document.getElementById('attEmpSelect').value = rec.employeeId;
        if (document.getElementById('attDate')) document.getElementById('attDate').value = rec.date;
        if (document.getElementById('attStatus')) document.getElementById('attStatus').value = rec.status;
        if (document.getElementById('attCheckIn')) {
            document.getElementById('attCheckIn').value = (rec.checkIn && rec.checkIn !== '--:--') ? rec.checkIn : '09:00';
        }
        if (document.getElementById('attCheckOut')) {
            document.getElementById('attCheckOut').value = (rec.checkOut && rec.checkOut !== '--:--') ? rec.checkOut : '17:30';
        }
    }

    function deleteAttendanceRecord(id) {
        openActionConfirmModal(
            'Remove Attendance Entry',
            'Are you sure you want to delete this attendance record?',
            async () => {
                if (await isServerOnline()) {
                    try {
                        await HRMSApi.deleteAttendance(id);
                    } catch (err) {
                        showToast(err.message || 'Unable to delete attendance record from server.', 'error');
                        return;
                    }
                }
                let attendance = HRMSStorage.getAttendance();
                attendance = attendance.filter(a => a.id !== id);
                HRMSStorage.saveAttendance(attendance);
                renderAttendanceTable();
                renderEmployeePortal();
                updateDashboardMetrics();
                renderOverviewAnalytics();
                renderNotifications();
                showToast('Attendance record removed.', 'info');
            }
        );
    }

    async function handleMarkAttendance(e) {
        if (e) e.preventDefault();
        clearInlineError('attErrorBox');

        const editId = (document.getElementById('attEditId')?.value || '').trim();
        const empId = document.getElementById('attEmpSelect')?.value;
        const date = document.getElementById('attDate')?.value;
        const status = document.getElementById('attStatus')?.value;
        const checkIn = document.getElementById('attCheckIn')?.value;
        const checkOut = document.getElementById('attCheckOut')?.value;

        if (!empId || !date || !status) {
            const msg = 'Please select employee, date, and status.';
            setInlineError('attErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const isWorkingStatus = ['Present', 'Late', 'Half-day'].includes(status);
        let hours = 0;
        if (isWorkingStatus) {
            if (checkIn && checkOut) {
                if (checkOut <= checkIn) {
                    const msg = 'Check-out time must be later than check-in time.';
                    setInlineError('attErrorBox', msg);
                    showToast(msg, 'error');
                    return;
                }
                const [inH, inM] = checkIn.split(':').map(Number);
                const [outH, outM] = checkOut.split(':').map(Number);
                hours = parseFloat(((outH + outM / 60) - (inH + inM / 60)).toFixed(2));
            } else if (checkIn) {
                hours = status === 'Half-day' ? 4.0 : 8.0;
            }
        }

        const attendance = HRMSStorage.getAttendance();
        const emp = HRMSStorage.getEmployees().find(e => e.id === empId);
        const btn = document.getElementById('btnSaveAttendance');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';
        }

        try {
            if (editId) {
                const editIdx = attendance.findIndex(a => a.id === editId);
                if (editIdx === -1) {
                    const msg = 'Attendance record not found.';
                    setInlineError('attErrorBox', msg);
                    showToast(msg, 'error');
                    return;
                }
                if (attendance.some(a => a.id !== editId && a.employeeId === empId && a.date === date)) {
                    const msg = `An attendance entry for ${emp ? emp.name : empId} on ${date} already exists.`;
                    setInlineError('attErrorBox', msg);
                    showToast(msg, 'error');
                    return;
                }

                let updatedRecord = {
                    ...attendance[editIdx],
                    employeeId: empId,
                    employeeName: emp ? emp.name : attendance[editIdx].employeeName,
                    date,
                    status,
                    checkIn: isWorkingStatus ? (checkIn || '09:00') : '--:--',
                    checkOut: isWorkingStatus ? (checkOut || '17:30') : '--:--',
                    hours: isWorkingStatus ? hours : 0
                };

                if (await isServerOnline()) {
                    try {
                        const serverUpdated = await HRMSApi.updateAttendance(editId, updatedRecord);
                        if (serverUpdated && serverUpdated.id) updatedRecord = serverUpdated;
                    } catch (err) {
                        const errMsg = err && err.message ? err.message : 'Unable to update attendance on server.';
                        setInlineError('attErrorBox', errMsg);
                        showToast(errMsg, 'error');
                        return;
                    }
                }

                attendance[editIdx] = updatedRecord;
                HRMSStorage.saveAttendance(attendance);
                showToast(`Attendance updated for ${updatedRecord.employeeName}.`, 'success');
            } else {
                const duplicate = attendance.some(a => a.employeeId === empId && a.date === date);
                if (duplicate) {
                    const msg = `Attendance for ${emp ? emp.name : empId} on ${date} already exists. Use the Edit button on the table row to update it.`;
                    setInlineError('attErrorBox', msg);
                    showToast(msg, 'error');
                    return;
                }

                let newRecord = {
                    id: HRMSStorage.generateId('ATT'),
                    employeeId: empId,
                    employeeName: emp ? emp.name : empId,
                    date,
                    status,
                    checkIn: isWorkingStatus ? (checkIn || '09:00') : '--:--',
                    checkOut: isWorkingStatus ? (checkOut || '17:30') : '--:--',
                    hours: isWorkingStatus ? hours : 0
                };

                if (await isServerOnline()) {
                    try {
                        const serverCreated = await HRMSApi.addAttendance(newRecord);
                        if (serverCreated && serverCreated.id) newRecord = serverCreated;
                    } catch (err) {
                        const errMsg = err && err.message ? err.message : 'Unable to save attendance to server.';
                        setInlineError('attErrorBox', errMsg);
                        showToast(errMsg, 'error');
                        return;
                    }
                }

                attendance.unshift(newRecord);
                HRMSStorage.saveAttendance(attendance);
                showToast(`Attendance recorded for ${emp ? emp.name : empId}!`, 'success');
            }

            notificationsDismissed = false;
            resetAttendanceModalState();
            closeModal('modal-mark-attendance');
            renderAttendanceTable();
            renderEmployeePortal();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            renderNotifications();
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    // =========================================================================
    // 4. LEAVE MANAGEMENT MODULE
    // =========================================================================
    function renderLeavesTable() {
        const tbody = document.getElementById('leavesTableBody');
        if (!tbody) return;

        const leaves = HRMSStorage.getLeaves();
        const statusFilter = document.getElementById('leaveStatusFilter')?.value || 'all';
        const searchInput = (document.getElementById('leaveSearchInput')?.value || '').toLowerCase().trim();

        const filtered = leaves.filter(l => {
            const matchesStatus = statusFilter === 'all' || l.status.toLowerCase() === statusFilter.toLowerCase();
            const matchesSearch = !searchInput ||
                (l.employeeName && l.employeeName.toLowerCase().includes(searchInput)) ||
                (l.employeeId && l.employeeId.toLowerCase().includes(searchInput)) ||
                (l.id && l.id.toLowerCase().includes(searchInput)) ||
                (l.leaveType && l.leaveType.toLowerCase().includes(searchInput)) ||
                (l.reason && l.reason.toLowerCase().includes(searchInput));
            return matchesStatus && matchesSearch;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4 text-muted">
                        <i class="fas fa-calendar-check d-block fs-3 mb-2 text-secondary"></i>
                        No leave requests found.
                    </td>
                </tr>
            `;
            return;
        }

        const currentUser = HRMSAuth.getCurrentUser();
        const isEmployee = currentUser && currentUser.role === 'employee';

        tbody.innerHTML = filtered.map(l => {
            let statusBadge = 'status-freelance'; // Pending (yellow)
            if (l.status === 'Approved') statusBadge = 'status-full-time'; // Green
            if (l.status === 'Rejected') statusBadge = 'status-absent';

            let actionHtml = '';
            if (l.status === 'Pending') {
                if (isEmployee) {
                    actionHtml = `<button class="btn btn-sm btn-outline-danger py-0 px-2 cancel-leave-btn" data-id="${escapeHtml(l.id)}">Cancel</button>`;
                } else {
                    actionHtml = `
                        <div class="action-icons">
                            <a href="#" class="approve-leave-btn text-success" data-id="${escapeHtml(l.id)}" title="Approve Request"><i class="fas fa-check-circle fs-5"></i></a>
                            <a href="#" class="reject-leave-btn text-danger ms-2" data-id="${escapeHtml(l.id)}" title="Reject Request"><i class="fas fa-times-circle fs-5"></i></a>
                        </div>
                    `;
                }
            } else if (l.status === 'Rejected' && l.rejectionReason) {
                actionHtml = `<span class="text-muted" style="font-size:11px;" title="${escapeHtml(l.rejectionReason)}">Reason: ${escapeHtml(l.rejectionReason.substring(0, 20))}...</span>`;
            } else {
                actionHtml = `<span class="text-muted" style="font-size:12px;">Processed</span>`;
            }

            return `
                <tr>
                    <td><strong>${escapeHtml(l.id)}</strong></td>
                    <td><strong>${escapeHtml(l.employeeName)}</strong><div class="text-muted" style="font-size:11px;">${escapeHtml(l.employeeId)}</div></td>
                    <td>${escapeHtml(l.leaveType)}</td>
                    <td>${escapeHtml(l.startDate)} to ${escapeHtml(l.endDate)} <span class="badge bg-light text-dark ms-1">(${l.days}d)</span></td>
                    <td>${escapeHtml(l.reason || 'N/A')}</td>
                    <td><span class="status-badge ${statusBadge}">● ${escapeHtml(l.status)}</span></td>
                    <td>${actionHtml}</td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.approve-leave-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                approveLeaveRequest(btn.dataset.id);
            });
        });

        tbody.querySelectorAll('.reject-leave-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                promptRejectLeaveRequest(btn.dataset.id);
            });
        });

        tbody.querySelectorAll('.cancel-leave-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                cancelLeaveRequest(btn.dataset.id);
            });
        });
    }

    async function approveLeaveRequest(leaveId) {
        const leaves = HRMSStorage.getLeaves();
        const leave = leaves.find(l => l.id === leaveId);
        if (!leave) return;

        if (leave.status !== 'Pending') {
            showToast('Only pending leave requests can be approved.', 'warning');
            return;
        }

        const online = await isServerOnline();
        if (online) {
            try {
                await HRMSApi.updateLeave(leave.id, { status: 'Approved' });
            } catch (err) {
                showToast(err.message || 'Unable to approve leave on server.', 'error');
                return;
            }
        }

        leave.status = 'Approved';
        HRMSStorage.saveLeaves(leaves);

        const employees = HRMSStorage.getEmployees();
        const empIndex = employees.findIndex(e => e.id === leave.employeeId);
        if (empIndex !== -1) {
            const emp = employees[empIndex];
            if (!emp.leaveBalance) emp.leaveBalance = { annual: 18, sick: 10, casual: 6 };

            const typeKey = leave.leaveType.toLowerCase().includes('annual') ? 'annual' :
                           leave.leaveType.toLowerCase().includes('sick') ? 'sick' : 'casual';

            emp.leaveBalance[typeKey] = Math.max(0, (emp.leaveBalance[typeKey] || 0) - leave.days);
            if (online) {
                try {
                    await HRMSApi.updateEmployee(emp.id, { leaveBalance: emp.leaveBalance });
                } catch (err) {
                    console.warn('Server balance update error:', err.message);
                }
            }
            HRMSStorage.saveEmployees(employees);
        }

        const attendance = HRMSStorage.getAttendance();
        const today = HRMSStorage.getTodayString();
        if (leave.startDate <= today && leave.endDate >= today) {
            const attToday = attendance.find(a => a.employeeId === leave.employeeId && a.date === today);
            if (attToday) {
                attToday.status = 'On Leave';
                attToday.checkIn = '--:--';
                attToday.checkOut = '--:--';
                attToday.hours = 0;
                if (online && typeof HRMSApi.updateAttendance === 'function') {
                    try {
                        await HRMSApi.updateAttendance(attToday.id, {
                            status: 'On Leave',
                            checkIn: '--:--',
                            checkOut: '--:--',
                            hours: 0
                        });
                    } catch (err) {
                        console.warn('Server attendance update error:', err.message);
                    }
                }
            } else {
                const newAtt = {
                    id: HRMSStorage.generateId('ATT'),
                    employeeId: leave.employeeId,
                    employeeName: leave.employeeName,
                    date: today,
                    status: 'On Leave',
                    checkIn: '--:--',
                    checkOut: '--:--',
                    hours: 0
                };
                if (online && typeof HRMSApi.addAttendance === 'function') {
                    try {
                        const created = await HRMSApi.addAttendance(newAtt);
                        if (created && created.id) newAtt.id = created.id;
                    } catch (err) {
                        console.warn('Server attendance create error:', err.message);
                    }
                }
                attendance.push(newAtt);
            }
            HRMSStorage.saveAttendance(attendance);
        }

        renderLeavesTable();
        renderAttendanceTable();
        updateDashboardMetrics();
        renderOverviewAnalytics();
        renderEmployeePortal();
        renderNotifications();
        showToast(`Leave request ${leave.id} for ${leave.employeeName} approved!`, 'success');
    }

    let pendingRejectLeaveId = null;
    function promptRejectLeaveRequest(leaveId) {
        pendingRejectLeaveId = leaveId;
        const leave = HRMSStorage.getLeaves().find(l => l.id === leaveId);
        if (!leave) return;

        clearInlineError('rejectLeaveErrorBox');
        const infoEl = document.getElementById('rejectLeaveInfo');
        if (infoEl) {
            infoEl.textContent = `${leave.employeeName} — ${leave.leaveType} (${leave.startDate} to ${leave.endDate})`;
        }
        if (document.getElementById('rejectReasonInput')) document.getElementById('rejectReasonInput').value = '';
        openModal('modal-reject-leave');
    }

    async function handleConfirmRejectLeave() {
        if (!pendingRejectLeaveId) return;
        clearInlineError('rejectLeaveErrorBox');
        const reason = (document.getElementById('rejectReasonInput')?.value || '').trim();

        if (!reason) {
            const msg = 'Please provide a reason for rejection.';
            setInlineError('rejectLeaveErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const leaves = HRMSStorage.getLeaves();
        const leave = leaves.find(l => l.id === pendingRejectLeaveId);
        if (!leave) return;

        const btn = document.getElementById('btnConfirmRejectLeave');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Rejecting...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    await HRMSApi.updateLeave(leave.id, { status: 'Rejected', rejectionReason: reason });
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to reject leave on server.';
                    setInlineError('rejectLeaveErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            leave.status = 'Rejected';
            leave.rejectionReason = reason;
            HRMSStorage.saveLeaves(leaves);

            closeModal('modal-reject-leave');
            pendingRejectLeaveId = null;

            renderLeavesTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            renderEmployeePortal();
            renderNotifications();
            showToast(`Leave request ${leave.id} was rejected.`, 'info');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    function cancelLeaveRequest(leaveId) {
        openActionConfirmModal(
            'Cancel Leave Request',
            'Are you sure you want to cancel this pending leave request?',
            async () => {
                if (await isServerOnline() && typeof HRMSApi.deleteLeave === 'function') {
                    try {
                        await HRMSApi.deleteLeave(leaveId);
                    } catch (err) {
                        showToast(err.message || 'Unable to cancel leave request on server.', 'error');
                        return;
                    }
                }
                let leaves = HRMSStorage.getLeaves();
                leaves = leaves.filter(l => l.id !== leaveId);
                HRMSStorage.saveLeaves(leaves);

                renderLeavesTable();
                updateDashboardMetrics();
                renderOverviewAnalytics();
                renderEmployeePortal();
                renderNotifications();
                showToast('Leave request cancelled.', 'info');
            }
        );
    }

    async function handleApplyLeave(e) {
        if (e) e.preventDefault();
        clearInlineError('leaveErrorBox');

        const currentUser = HRMSAuth.getCurrentUser();
        const empSelect = document.getElementById('leaveEmpSelect');
        const empId = empSelect ? empSelect.value : (currentUser ? currentUser.id : 'EMP120124');
        const emp = HRMSStorage.getEmployees().find(e => e.id === empId);

        const leaveType = document.getElementById('leaveTypeSelect')?.value;
        const startDate = document.getElementById('leaveStartDate')?.value;
        const endDate = document.getElementById('leaveEndDate')?.value;
        const reason = (document.getElementById('leaveReasonText')?.value || '').trim();

        if (!empId || !leaveType || !startDate || !endDate || !reason) {
            const msg = 'Please fill in all leave application fields.';
            setInlineError('leaveErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        if (startDate > endDate) {
            const msg = 'Start date cannot be after end date.';
            setInlineError('leaveErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const startMs = new Date(startDate).getTime();
        const endMs = new Date(endDate).getTime();
        const days = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
        if (isNaN(startMs) || isNaN(endMs) || days < 1) {
            const msg = 'Please select valid start and end dates.';
            setInlineError('leaveErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const leaves = HRMSStorage.getLeaves();
        const hasOverlap = leaves.some(l =>
            l.employeeId === empId &&
            l.status !== 'Rejected' &&
            !(endDate < l.startDate || startDate > l.endDate)
        );

        if (hasOverlap) {
            const msg = 'An active or pending leave request already exists within this date range.';
            setInlineError('leaveErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        let newLeave = {
            id: `LV-${Math.floor(1000 + Math.random() * 9000)}`,
            employeeId: empId,
            employeeName: emp ? emp.name : (currentUser ? currentUser.name : 'Hazel Nutt'),
            leaveType,
            startDate,
            endDate,
            days,
            reason,
            status: 'Pending',
            rejectionReason: '',
            appliedDate: HRMSStorage.getTodayString()
        };

        const btn = document.getElementById('btnSubmitLeave');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Submitting...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    const serverCreated = await HRMSApi.applyLeave(newLeave);
                    if (serverCreated && serverCreated.id) newLeave = serverCreated;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to submit leave request to server.';
                    setInlineError('leaveErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            leaves.unshift(newLeave);
            HRMSStorage.saveLeaves(leaves);

            notificationsDismissed = false;
            closeModal('modal-apply-leave');
            document.getElementById('applyLeaveForm')?.reset();
            initDatePickers(true);
            renderLeavesTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            renderEmployeePortal();
            renderNotifications();
            showToast(`Leave request ${newLeave.id} submitted for approval.`, 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    // =========================================================================
    // 5. PAYROLL MANAGEMENT MODULE
    // =========================================================================
    /**
     * Documented Formula:
     * Basic Salary = Stored Basic Salary
     * HRA = 40% of Basic
     * Special Allowance = 20% of Basic
     * Gross Salary = Basic + HRA + Special Allowance (160% of Basic)
     * PF Deduction = 12% of Basic
     * Income Tax = 10% of Basic
     * Total Deductions = PF + Tax (22% of Basic)
     * Net Take-Home Salary = Gross - Total Deductions (138% of Basic)
     */
    /**
     * Mathematical Formula for Payroll Components
     * Uses OOP PayrollCalculator Class with arithmetic operators (+, -, *, /)
     */
    function calculateSalaryComponents(basic) {
        return PayrollCalculator.calculate(basic);
    }

    function renderPayrollTable() {
        const tbody = document.getElementById('payrollTableBody');
        if (!tbody) return;

        const payroll = HRMSStorage.getPayroll();
        const searchInput = (document.getElementById('payrollSearchInput')?.value || '').toLowerCase().trim();
        const monthFilter = document.getElementById('payrollMonthFilter')?.value || 'all';

        const filtered = payroll.filter(p => {
            const matchesSearch = !searchInput || 
                (p.employeeName && p.employeeName.toLowerCase().includes(searchInput)) ||
                (p.employeeId && p.employeeId.toLowerCase().includes(searchInput));
            const matchesMonth = monthFilter === 'all' || p.monthYear === monthFilter;
            return matchesSearch && matchesMonth;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center py-4 text-muted">
                        <i class="fas fa-file-invoice-dollar d-block fs-3 mb-2 text-secondary"></i>
                        No payroll records found for this period.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(p => {
            return `
                <tr>
                    <td><strong>${p.employeeId}</strong></td>
                    <td><strong>${escapeHtml(p.employeeName)}</strong><div class="text-muted" style="font-size:11px;">${p.monthYear}</div></td>
                    <td>${escapeHtml(p.designation)}</td>
                    <td>$${Number(p.basicSalary).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td>$${(Number(p.hra) + Number(p.specialAllowance)).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td class="text-danger">-$${Number(p.totalDeductions).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td class="fw-bold text-success fs-6">$${Number(p.netSalary).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td><span class="badge bg-success-subtle text-success">${p.status || 'Disbursed'}</span></td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary rounded-pill px-3 view-payslip-btn" data-id="${p.id}" style="font-size:11px;">
                            <i class="fas fa-receipt me-1"></i> Payslip
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.view-payslip-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                showPayslipModal(btn.dataset.id);
            });
        });
    }

    function showPayslipModal(payrollId) {
        const p = HRMSStorage.getPayroll().find(item => item.id === payrollId);
        if (!p) return;

        document.getElementById('slipPeriod').textContent = p.monthYear;
        document.getElementById('slipEmpName').textContent = p.employeeName;
        document.getElementById('slipEmpId').textContent = p.employeeId;
        document.getElementById('slipRole').textContent = p.designation;
        document.getElementById('slipDept').textContent = p.department;

        document.getElementById('slipBasic').textContent = `$${Number(p.basicSalary).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        document.getElementById('slipHra').textContent = `$${Number(p.hra).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        document.getElementById('slipSpecial').textContent = `$${Number(p.specialAllowance).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        document.getElementById('slipGross').textContent = `$${Number(p.grossSalary).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

        document.getElementById('slipPf').textContent = `$${Number(p.pfDeduction).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        document.getElementById('slipTax').textContent = `$${Number(p.taxDeduction).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        document.getElementById('slipDeductions').textContent = `$${Number(p.totalDeductions).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

        document.getElementById('slipNet').textContent = `$${Number(p.netSalary).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

        openModal('modal-payslip');
    }

    function viewEmployeeLatestPayslip(employeeId) {
        const payroll = HRMSStorage.getPayroll().filter(p => p.employeeId === employeeId);
        if (payroll.length > 0) {
            showPayslipModal(payroll[0].id);
        } else {
            showToast('No payslip generated for this employee yet.', 'info');
        }
    }

    async function handleGeneratePayroll(e) {
        if (e) e.preventDefault();
        clearInlineError('payrollErrorBox');

        const empId = document.getElementById('payrollEmpSelect')?.value;
        const monthYear = document.getElementById('payrollMonthInput')?.value;

        if (!empId || !monthYear) {
            const msg = 'Please select employee and payroll month.';
            setInlineError('payrollErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const emp = HRMSStorage.getEmployees().find(e => e.id === empId);
        if (!emp) {
            const msg = 'Employee record not found.';
            setInlineError('payrollErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const payroll = HRMSStorage.getPayroll();

        const exists = payroll.some(p => p.employeeId === empId && p.monthYear === monthYear);
        if (exists) {
            const msg = `Payroll for ${emp.name} for ${monthYear} is already generated.`;
            setInlineError('payrollErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const btn = document.getElementById('btnSubmitGeneratePayroll') || document.getElementById('btnSubmitGenPayroll');
        const origBtnHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Generating...';
        }

        try {
            let newRecord = await AsyncHRMSService.generatePayrollAsync(emp, monthYear);

            if (await isServerOnline()) {
                try {
                    const serverCreated = await HRMSApi.generatePayroll(newRecord);
                    if (serverCreated && serverCreated.id) newRecord = serverCreated;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to save payroll record to server.';
                    setInlineError('payrollErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            payroll.unshift(newRecord);
            HRMSStorage.savePayroll(payroll);

            notificationsDismissed = false;
            closeModal('modal-generate-payroll');
            populatePayrollMonthOptions();
            renderPayrollTable();
            updateDashboardMetrics();
            renderOverviewAnalytics();
            renderEmployeePortal();
            renderNotifications();
            showToast(`Payroll statement generated for ${emp.name} (${monthYear})!`, 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origBtnHtml;
            }
        }
    }

    // =========================================================================
    // 6. FEEDBACK MANAGEMENT MODULE
    // =========================================================================
    function renderFeedbackList() {
        const container = document.getElementById('feedbackCardsContainer');
        if (!container) return;

        const feedbackList = HRMSStorage.getFeedback();
        const catFilter = document.getElementById('feedbackCategoryFilter')?.value || 'all';

        const filtered = feedbackList.filter(f => catFilter === 'all' || f.category === catFilter);

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="col-12 text-center py-4 text-muted">
                    <i class="fas fa-comment-slash fs-2 mb-2"></i>
                    <p>No feedback entries submitted yet.</p>
                </div>
            `;
            return;
        }

        const currentUser = typeof HRMSAuth !== 'undefined' ? HRMSAuth.getCurrentUser() : null;
        const canUpdateStatus = currentUser && (currentUser.role === 'admin' || currentUser.role === 'hr');

        container.innerHTML = filtered.map(f => {
            const stars = '⭐'.repeat(Math.max(1, Math.min(5, f.rating || 5)));
            let badgeClass = 'bg-primary-subtle text-primary';
            if (f.status === 'Reviewed') badgeClass = 'bg-info-subtle text-info';
            if (f.status === 'Actioned') badgeClass = 'bg-success-subtle text-success';
            const currentStatus = f.status || 'New';

            return `
                <div class="col-md-6 mb-3">
                    <div class="card-item p-3 h-100 d-flex flex-column justify-content-between">
                        <div>
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <span class="badge ${badgeClass}">${escapeHtml(f.category)}</span>
                                <span style="font-size:12px;">${stars} ${f.rating}/5</span>
                            </div>
                            <p class="text-dark mb-2" style="font-size:13.5px; line-height:1.5;">${escapeHtml(f.message)}</p>
                        </div>
                        <div class="d-flex justify-content-between align-items-center border-top pt-2 mt-2 text-muted gap-2" style="font-size:11.5px;">
                            <span>${escapeHtml(f.employeeName || 'Anonymous')} • ${escapeHtml(f.date)}</span>
                            ${canUpdateStatus ? `
                                <select class="form-select form-select-sm feedback-status-select" data-id="${escapeHtml(f.id)}" style="width:auto; min-width:115px; font-size:11px; padding:2px 8px;" aria-label="Feedback Status">
                                    <option value="New" ${currentStatus === 'New' ? 'selected' : ''}>Status: New</option>
                                    <option value="Reviewed" ${currentStatus === 'Reviewed' ? 'selected' : ''}>Reviewed</option>
                                    <option value="Actioned" ${currentStatus === 'Actioned' ? 'selected' : ''}>Actioned</option>
                                </select>
                            ` : `
                                <span class="badge bg-light text-secondary border">Status: ${escapeHtml(currentStatus)}</span>
                            `}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        if (canUpdateStatus) {
            container.querySelectorAll('.feedback-status-select').forEach(sel => {
                sel.addEventListener('change', () => {
                    updateFeedbackStatus(sel.dataset.id, sel.value);
                });
            });
        }
    }

    async function updateFeedbackStatus(feedbackId, newStatus) {
        const feedbackList = HRMSStorage.getFeedback();
        const fb = feedbackList.find(item => item.id === feedbackId);
        if (!fb) return;

        if (await isServerOnline() && typeof HRMSApi.updateFeedback === 'function') {
            try {
                await HRMSApi.updateFeedback(feedbackId, { status: newStatus });
            } catch (err) {
                showToast(err.message || 'Unable to update feedback status on server.', 'error');
                renderFeedbackList();
                return;
            }
        }

        fb.status = newStatus;
        HRMSStorage.saveFeedback(feedbackList);
        renderFeedbackList();
        renderEmployeePortal();
        showToast(`Feedback ${feedbackId} marked as ${newStatus}.`, 'success');
    }

    async function handleSubmitFeedback(e) {
        if (e) e.preventDefault();
        clearInlineError('feedbackErrorBox');

        const categoryEl = document.getElementById('feedbackCategorySelect') || document.getElementById('feedbackCatSelect');
        const category = categoryEl?.value;
        const rating = parseInt(document.getElementById('feedbackRatingSelect')?.value || '5', 10);
        const message = (document.getElementById('feedbackMessageText')?.value || '').trim();

        if (!category || !message) {
            const msg = 'Please select category and enter feedback message.';
            setInlineError('feedbackErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const currentUser = HRMSAuth.getCurrentUser();
        const feedbackList = HRMSStorage.getFeedback();

        let newFeedback = {
            id: HRMSStorage.generateId('FB'),
            employeeId: currentUser ? currentUser.id : 'EMP120124',
            employeeName: currentUser ? currentUser.name : 'Anonymous',
            category,
            rating,
            message,
            date: HRMSStorage.getTodayString(),
            status: 'New'
        };

        const btn = document.getElementById('btnSubmitFeedback');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Submitting...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    const serverCreated = await HRMSApi.submitFeedback(newFeedback);
                    if (serverCreated && serverCreated.id) newFeedback = serverCreated;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to submit feedback to server.';
                    setInlineError('feedbackErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            feedbackList.unshift(newFeedback);
            HRMSStorage.saveFeedback(feedbackList);

            closeModal('modal-feedback');
            document.getElementById('feedbackForm')?.reset();
            renderFeedbackList();
            renderEmployeePortal();
            showToast('Thank you! Your feedback has been submitted.', 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    // =========================================================================
    // 7. COMPLAINT & GRIEVANCE MANAGEMENT MODULE
    // =========================================================================
    function renderComplaintsTable() {
        const tbody = document.getElementById('complaintsTableBody');
        if (!tbody) return;

        const complaints = HRMSStorage.getComplaints();
        const statusFilter = document.getElementById('complaintStatusFilter')?.value || 'all';
        const searchInput = (document.getElementById('complaintSearchInput')?.value || '').toLowerCase().trim();

        const filtered = complaints.filter(c => {
            const matchesStatus = statusFilter === 'all' || c.status.toLowerCase() === statusFilter.toLowerCase();
            const matchesSearch = !searchInput ||
                (c.id && c.id.toLowerCase().includes(searchInput)) ||
                (c.subject && c.subject.toLowerCase().includes(searchInput)) ||
                (c.category && c.category.toLowerCase().includes(searchInput)) ||
                (c.employeeName && c.employeeName.toLowerCase().includes(searchInput)) ||
                (c.employeeId && c.employeeId.toLowerCase().includes(searchInput));
            return matchesStatus && matchesSearch;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center py-4 text-muted">
                        <i class="fas fa-shield-alt d-block fs-3 mb-2 text-secondary"></i>
                        No complaints logged.
                    </td>
                </tr>
            `;
            return;
        }

        const currentUser = HRMSAuth.getCurrentUser();
        const isAdminOrHr = currentUser && (currentUser.role === 'admin' || currentUser.role === 'hr');

        tbody.innerHTML = filtered.map(c => {
            let statusBadge = 'status-freelance'; // Pending
            if (c.status === 'In Progress') statusBadge = 'bg-primary-subtle text-primary border-primary';
            if (c.status === 'Resolved') statusBadge = 'status-full-time';

            return `
                <tr>
                    <td><strong>${escapeHtml(c.id)}</strong></td>
                    <td>
                        <span class="badge bg-light text-dark border">${escapeHtml(c.category)}</span>
                        ${c.priority ? `<div class="text-muted mt-1" style="font-size:10.5px;">Priority: <strong>${escapeHtml(c.priority)}</strong></div>` : ''}
                    </td>
                    <td>
                        <strong>${escapeHtml(c.subject)}</strong>
                        <div class="text-muted" style="font-size:11.5px;">${escapeHtml((c.description || '').substring(0, 60))}${(c.description || '').length > 60 ? '...' : ''}</div>
                    </td>
                    <td>${escapeHtml(c.date)}</td>
                    <td><span class="status-badge ${statusBadge}">● ${escapeHtml(c.status)}</span></td>
                    <td>
                        ${isAdminOrHr ? `
                            <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2 update-complaint-btn" data-id="${escapeHtml(c.id)}">
                                Update
                            </button>
                        ` : `
                            <span class="text-muted" style="font-size:11.5px;">${escapeHtml(c.resolutionNote || 'Under review')}</span>
                        `}
                    </td>
                </tr>
            `;
        }).join('');

        if (isAdminOrHr) {
            tbody.querySelectorAll('.update-complaint-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    openUpdateComplaintModal(btn.dataset.id);
                });
            });
        }
    }

    let activeComplaintId = null;
    function openUpdateComplaintModal(complaintId) {
        activeComplaintId = complaintId;
        const c = HRMSStorage.getComplaints().find(item => item.id === complaintId);
        if (!c) return;

        document.getElementById('complaintModalId').textContent = c.id;
        document.getElementById('complaintModalSubject').textContent = c.subject;
        document.getElementById('complaintStatusSelect').value = c.status;
        document.getElementById('complaintResolutionText').value = c.resolutionNote || '';

        openModal('modal-update-complaint');
    }

    async function handleSaveComplaintStatus() {
        if (!activeComplaintId) return;

        const newStatus = document.getElementById('complaintStatusSelect')?.value;
        const resolution = (document.getElementById('complaintResolutionText')?.value || '').trim();

        const complaints = HRMSStorage.getComplaints();
        const c = complaints.find(item => item.id === activeComplaintId);
        if (!c) return;

        const btn = document.getElementById('btnSaveComplaintStatus');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    await HRMSApi.updateComplaint(c.id, { status: newStatus, resolutionNote: resolution });
                } catch (err) {
                    showToast(err.message || 'Unable to update complaint status on server.', 'error');
                    return;
                }
            }

            c.status = newStatus;
            c.resolutionNote = resolution;
            HRMSStorage.saveComplaints(complaints);

            closeModal('modal-update-complaint');
            activeComplaintId = null;
            renderComplaintsTable();
            renderOverviewAnalytics();
            renderEmployeePortal();
            renderNotifications();
            showToast(`Complaint ticket ${c.id} status updated to ${newStatus}.`, 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    async function handleSubmitComplaint(e) {
        if (e) e.preventDefault();
        clearInlineError('complaintErrorBox');

        const category = document.getElementById('complaintCategorySelect')?.value;
        const priority = document.getElementById('complaintPrioritySelect')?.value || 'Medium';
        const subject = (document.getElementById('complaintSubjectInput')?.value || '').trim();
        const description = (document.getElementById('complaintDescText')?.value || '').trim();

        if (!category || !subject || !description) {
            const msg = 'Please fill in category, subject, and detailed description.';
            setInlineError('complaintErrorBox', msg);
            showToast(msg, 'error');
            return;
        }

        const currentUser = HRMSAuth.getCurrentUser();
        const complaints = HRMSStorage.getComplaints();

        let newTicket = {
            id: HRMSStorage.generateId('CMP'),
            employeeId: currentUser ? currentUser.id : 'EMP120124',
            employeeName: currentUser ? currentUser.name : 'Hazel Nutt',
            category,
            priority,
            subject,
            description,
            date: HRMSStorage.getTodayString(),
            status: 'Pending',
            resolutionNote: ''
        };

        const btn = document.getElementById('btnSubmitComplaint');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Submitting...';
        }

        try {
            if (await isServerOnline()) {
                try {
                    const serverCreated = await HRMSApi.submitComplaint(newTicket);
                    if (serverCreated && serverCreated.id) newTicket = serverCreated;
                } catch (err) {
                    const errMsg = err && err.message ? err.message : 'Unable to file grievance ticket on server.';
                    setInlineError('complaintErrorBox', errMsg);
                    showToast(errMsg, 'error');
                    return;
                }
            }

            complaints.unshift(newTicket);
            HRMSStorage.saveComplaints(complaints);

            notificationsDismissed = false;
            closeModal('modal-complaint');
            document.getElementById('complaintForm')?.reset();
            renderComplaintsTable();
            renderOverviewAnalytics();
            renderEmployeePortal();
            renderNotifications();
            showToast(`Grievance ticket ${newTicket.id} registered successfully!`, 'success');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    // =========================================================================
    // 8. HELPERS & SELECTORS POPULATION
    // =========================================================================
    function populateEmployeeDropdowns() {
        const employees = HRMSStorage.getEmployees();
        const optionsHtml = employees.map(e => `<option value="${e.id}">${e.name} (${e.id}) - ${e.department}</option>`).join('');

        ['attEmpSelect', 'leaveEmpSelect', 'payrollEmpSelect'].forEach(selectId => {
            const selectEl = document.getElementById(selectId);
            if (selectEl) {
                selectEl.innerHTML = optionsHtml;
            }
        });
    }

    function populatePayrollMonthOptions() {
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const now = new Date();
        const monthSet = new Set();

        for (let offset = 1; offset >= -3; offset--) {
            const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
            monthSet.add(`${monthNames[d.getMonth()]} ${d.getFullYear()}`);
        }
        HRMSStorage.getPayroll().forEach(p => {
            if (p.monthYear) monthSet.add(p.monthYear);
        });

        const months = Array.from(monthSet);
        const currentMonthLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

        const filterEl = document.getElementById('payrollMonthFilter');
        if (filterEl) {
            const prev = filterEl.value;
            filterEl.innerHTML = `<option value="all">All Months</option>` + months.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
            if (prev && (prev === 'all' || monthSet.has(prev))) filterEl.value = prev;
        }

        const genEl = document.getElementById('payrollMonthInput');
        if (genEl) {
            const prev = genEl.value;
            genEl.innerHTML = months.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
            if (prev && monthSet.has(prev)) genEl.value = prev;
            else if (monthSet.has(currentMonthLabel)) genEl.value = currentMonthLabel;
        }

        const empEl = document.getElementById('empPayslipMonthSelect');
        if (empEl) {
            const prev = empEl.value;
            empEl.innerHTML = months.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
            if (prev && monthSet.has(prev)) {
                empEl.value = prev;
            } else {
                const currentUser = HRMSAuth.getCurrentUser();
                const empPayroll = currentUser ? HRMSStorage.getPayroll().filter(p => p.employeeId === currentUser.id) : [];
                if (empPayroll.length > 0 && empPayroll[0].monthYear && monthSet.has(empPayroll[0].monthYear)) {
                    empEl.value = empPayroll[0].monthYear;
                } else if (monthSet.has(currentMonthLabel)) {
                    empEl.value = currentMonthLabel;
                }
            }
        }
    }

    // =========================================================================
    // 8. EMPLOYEE SELF-SERVICE PORTAL RENDERING
    // =========================================================================
    function renderEmployeePortal() {
        const currentUser = HRMSAuth.getCurrentUser();
        if (!currentUser) return;

        const employees = HRMSStorage.getEmployees();
        let myEmp = employees.find(e => e.id === currentUser.id);
        if (!myEmp) {
            myEmp = employees[0] || {
                id: 'EMP120124',
                name: 'Hazel Nutt',
                email: 'hazelnut@mail.com',
                phone: '+1 (555) 020-1234',
                designation: 'Lead UIUX Designer',
                department: 'Team Projects',
                status: 'Full-time',
                basicSalary: 3480,
                joiningDate: '2023-01-12',
                leaveBalance: { annual: 14, sick: 8, casual: 5 }
            };
        }

        const initials = (myEmp.name || 'EM').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

        document.querySelectorAll('.emp-name-text').forEach(el => el.textContent = myEmp.name);
        document.querySelectorAll('.emp-id-text').forEach(el => el.textContent = myEmp.id);
        document.querySelectorAll('.emp-role-text').forEach(el => el.textContent = myEmp.designation);
        document.querySelectorAll('.emp-dept-text').forEach(el => el.textContent = myEmp.department);
        document.querySelectorAll('.emp-email-text').forEach(el => el.textContent = myEmp.email);
        document.querySelectorAll('.emp-phone-text').forEach(el => el.textContent = myEmp.phone || 'N/A');
        document.querySelectorAll('.emp-joindate-text').forEach(el => el.textContent = myEmp.joiningDate || myEmp.joinDate || '--');
        document.querySelectorAll('.emp-status-text').forEach(el => el.textContent = myEmp.status || 'Full-time');
        document.querySelectorAll('.emp-avatar-text').forEach(el => el.textContent = initials);

        const welcomeGreeting = document.getElementById('empWelcomeGreeting');
        if (welcomeGreeting) {
            const firstName = (myEmp.name || 'Team Member').split(' ')[0];
            welcomeGreeting.innerHTML = `Welcome back, ${escapeHtml(firstName)}! 👋`;
        }

        const bal = myEmp.leaveBalance || { annual: 14, sick: 8, casual: 5 };
        document.querySelectorAll('.emp-annual-leave-bal, #empAnnualLeaveBal, #empAnnualLeaveBal2, #empAnnualLeaveBalTab').forEach(el => {
            el.textContent = `${bal.annual ?? 0}`;
        });
        document.querySelectorAll('.emp-sick-leave-bal, #empSickLeaveBal, #empSickLeaveBal2').forEach(el => {
            el.textContent = `${bal.sick ?? 0}`;
        });
        document.querySelectorAll('.emp-casual-leave-bal, #empCasualLeaveBal').forEach(el => {
            el.textContent = `${bal.casual ?? 0}`;
        });

        // Update Employee Leave Modal option labels dynamically when employee-only view (no leaveEmpSelect)
        const leaveTypeSelect = document.getElementById('leaveTypeSelect');
        if (leaveTypeSelect && !document.getElementById('leaveEmpSelect')) {
            const optAnnual = leaveTypeSelect.querySelector('option[value="Annual Leave"]');
            const optSick = leaveTypeSelect.querySelector('option[value="Sick Leave"]');
            const optCasual = leaveTypeSelect.querySelector('option[value="Casual Leave"]');
            if (optAnnual) optAnnual.textContent = `Annual Paid Leave (${bal.annual ?? 0} days remaining)`;
            if (optSick) optSick.textContent = `Sick Leave (${bal.sick ?? 0} days remaining)`;
            if (optCasual) optCasual.textContent = `Casual Leave (${bal.casual ?? 0} days remaining)`;
        }

        const globalSearchEl = document.getElementById('globalHeaderSearch');
        const portalQuery = (globalSearchEl && currentUser.role === 'employee') ? globalSearchEl.value.toLowerCase().trim() : '';

        // Personal Attendance
        const attTbody = document.getElementById('empPersonalAttendanceBody');
        const allAtt = HRMSStorage.getAttendance();
        const myAtt = allAtt.filter(a => a.employeeId === myEmp.id);
        const workingStatuses = ['Present', 'Late', 'Half-day'];
        const presentCount = myAtt.filter(a => workingStatuses.includes(a.status)).length;
        const leaveCount = myAtt.filter(a => a.status === 'On Leave').length;
        const rate = myAtt.length > 0 ? Math.round((presentCount / myAtt.length) * 100) : 0;
        const totalHoursLogged = myAtt.reduce((sum, a) => sum + Number(a.hours || 0), 0);

        const checkInMinutes = myAtt
            .filter(a => workingStatuses.includes(a.status) && a.checkIn && /^\d{1,2}:\d{2}$/.test(a.checkIn))
            .map(a => {
                const [h, m] = a.checkIn.split(':').map(Number);
                return h * 60 + m;
            });
        let avgCheckInLabel = '--:--';
        if (checkInMinutes.length > 0) {
            const avgMins = Math.round(checkInMinutes.reduce((acc, m) => acc + m, 0) / checkInMinutes.length);
            const h24 = Math.floor(avgMins / 60);
            const m = avgMins % 60;
            const suffix = h24 >= 12 ? 'PM' : 'AM';
            const h12 = (h24 % 12) || 12;
            avgCheckInLabel = `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
        }

        document.querySelectorAll('.emp-att-rate-val, #empAttendanceRateVal, #empAttendanceRateVal2').forEach(el => {
            el.textContent = `${rate}%`;
        });
        document.querySelectorAll('.emp-days-present-val, #empDaysPresentVal, #empDaysPresentValTab').forEach(el => {
            el.textContent = `${presentCount} / ${myAtt.length} days`;
        });
        const elLeaveDays = document.getElementById('empDaysOnLeaveVal');
        if (elLeaveDays) elLeaveDays.textContent = leaveCount;
        const elTotalHours = document.getElementById('empTotalHoursVal');
        if (elTotalHours) elTotalHours.textContent = `${totalHoursLogged.toFixed(1)} hrs`;
        const elPunctualityNote = document.getElementById('empPunctualityNote');
        if (elPunctualityNote) elPunctualityNote.textContent = `Across ${myAtt.length} recorded shift(s)`;
        const elAvgCheckIn = document.getElementById('empAvgCheckInVal');
        if (elAvgCheckIn) elAvgCheckIn.textContent = avgCheckInLabel;

        if (attTbody) {
            if (myAtt.length === 0) {
                attTbody.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">No attendance records logged yet.</td></tr>`;
            } else {
                attTbody.innerHTML = myAtt.map(rec => {
                    const d = new Date(rec.date + 'T00:00:00');
                    const dayName = isNaN(d.getTime()) ? 'Weekday' : d.toLocaleDateString('en-US', { weekday: 'long' });
                    let statusBadge = 'status-full-time';
                    if (rec.status === 'Absent') statusBadge = 'status-absent';
                    else if (rec.status === 'On Leave') statusBadge = 'status-freelance';
                    else if (rec.status === 'Late') statusBadge = 'status-late';
                    else if (rec.status === 'Half-day') statusBadge = 'status-half-day';

                    return `
                        <tr>
                            <td><strong>${escapeHtml(rec.date)}</strong></td>
                            <td>${escapeHtml(dayName)}</td>
                            <td>${escapeHtml(rec.checkIn || '--:--')}</td>
                            <td>${escapeHtml(rec.checkOut || '--:--')}</td>
                            <td>${rec.hours ? `${rec.hours} hrs` : '--'}</td>
                            <td><span class="status-badge ${statusBadge}">● ${escapeHtml(rec.status)}</span></td>
                        </tr>
                    `;
                }).join('');
            }
        }

        // Personal Leaves
        const leaveTbody = document.getElementById('empPersonalLeavesBody');
        const allLeaves = HRMSStorage.getLeaves();
        const myLeavesAll = allLeaves.filter(l => l.employeeId === myEmp.id);
        const myLeaves = !portalQuery ? myLeavesAll : myLeavesAll.filter(l =>
            (l.id && l.id.toLowerCase().includes(portalQuery)) ||
            (l.leaveType && l.leaveType.toLowerCase().includes(portalQuery)) ||
            (l.reason && l.reason.toLowerCase().includes(portalQuery)) ||
            (l.status && l.status.toLowerCase().includes(portalQuery))
        );
        if (leaveTbody) {
            if (myLeaves.length === 0) {
                leaveTbody.innerHTML = `<tr><td colspan="7" class="text-center py-3 text-muted">No submitted leave requests found.</td></tr>`;
            } else {
                leaveTbody.innerHTML = myLeaves.map(l => {
                    let statusBadge = 'status-freelance';
                    if (l.status === 'Approved') statusBadge = 'status-full-time';
                    if (l.status === 'Rejected') statusBadge = 'status-absent';

                    let actionHtml = '';
                    if (l.status === 'Pending') {
                        actionHtml = `<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 cancel-emp-leave-btn" data-id="${escapeHtml(l.id)}">Cancel</button>`;
                    } else if (l.status === 'Rejected' && l.rejectionReason) {
                        actionHtml = `<span class="text-muted" style="font-size:11px;">Reason: ${escapeHtml(l.rejectionReason)}</span>`;
                    } else {
                        actionHtml = `<span class="text-muted" style="font-size:11px;">Processed</span>`;
                    }

                    return `
                        <tr>
                            <td><strong>${escapeHtml(l.id)}</strong></td>
                            <td>${escapeHtml(l.leaveType)}</td>
                            <td>${escapeHtml(l.startDate)} to ${escapeHtml(l.endDate)}</td>
                            <td>${l.days} days</td>
                            <td>${escapeHtml(l.reason || 'N/A')}</td>
                            <td><span class="status-badge ${statusBadge}">● ${escapeHtml(l.status)}</span></td>
                            <td>${actionHtml}</td>
                        </tr>
                    `;
                }).join('');

                leaveTbody.querySelectorAll('.cancel-emp-leave-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        cancelLeaveRequest(btn.dataset.id);
                    });
                });
            }
        }

        // Personal Payslip Sheet
        const payslipContainer = document.getElementById('empPayslipContainer');
        const allPayroll = HRMSStorage.getPayroll();
        const myPayroll = allPayroll.filter(p => p.employeeId === myEmp.id);
        const monthSelect = document.getElementById('empPayslipMonthSelect');
        const selectedMonth = monthSelect ? monthSelect.value : 'October 2026';

        const matchedPayroll = myPayroll.find(p => (p.monthYear || p.month) === selectedMonth);
        const calcPreview = calculateSalaryComponents(myEmp.basicSalary || 3480);
        const previewRecord = {
            id: 'PS-ESTIMATE',
            employeeId: myEmp.id,
            employeeName: myEmp.name,
            monthYear: selectedMonth,
            basicSalary: calcPreview.basicSalary,
            hra: calcPreview.hra,
            specialAllowance: calcPreview.specialAllowance,
            grossSalary: calcPreview.grossSalary,
            pfDeduction: calcPreview.pfDeduction,
            taxDeduction: calcPreview.taxDeduction,
            totalDeductions: calcPreview.totalDeductions,
            netSalary: calcPreview.netSalary,
            status: 'Projected (Not Generated)',
            disbursedDate: HRMSStorage.getTodayString()
        };
        const targetRecord = matchedPayroll || previewRecord;
        const snapshotRecord = myPayroll[0] || previewRecord;

        const empSnapshotEl = document.getElementById('empSummarySnapshot');
        if (empSnapshotEl) {
            const openTickets = HRMSStorage.getComplaints().filter(c => c.employeeId === myEmp.id && c.status !== 'Resolved').length;
            const pendingMyLeaves = myLeavesAll.filter(l => l.status === 'Pending').length;
            const annPct = Math.min(100, Math.round(((bal.annual || 0) / 18) * 100));
            const sickPct = Math.min(100, Math.round(((bal.sick || 0) / 10) * 100));
            empSnapshotEl.innerHTML = `
                <div class="performance-item">
                    <div class="performance-name"><span>Annual Leave Balance</span><span><strong>${bal.annual ?? 0}</strong> / 18 days</span></div>
                    <div class="performance-bar"><div class="performance-bar-segment bar-blue" style="width:${annPct}%;"></div></div>
                </div>
                <div class="performance-item">
                    <div class="performance-name"><span>Sick Leave Balance</span><span><strong>${bal.sick ?? 0}</strong> / 10 days</span></div>
                    <div class="performance-bar"><div class="performance-bar-segment bar-green" style="width:${sickPct}%;"></div></div>
                </div>
                <div class="d-flex justify-content-between pt-2 border-top" style="font-size:12.5px;">
                    <span class="text-muted">Latest Net Salary (${escapeHtml(snapshotRecord.monthYear || selectedMonth)}):</span>
                    <strong class="text-success">$${Number(snapshotRecord.netSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                </div>
                <div class="d-flex justify-content-between pt-2" style="font-size:12.5px;">
                    <span class="text-muted">Pending Leaves / Open Tickets:</span>
                    <strong>${pendingMyLeaves} / ${openTickets}</strong>
                </div>
            `;
        }

        if (payslipContainer) {
            const periodLabel = targetRecord.monthYear || targetRecord.month || selectedMonth;
            const tdsVal = targetRecord.taxDeduction !== undefined ? targetRecord.taxDeduction : (targetRecord.incomeTax || 0);
            const isDisbursed = String(targetRecord.status || '').toLowerCase() === 'disbursed';
            const statusBadgeClass = isDisbursed ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning-emphasis';
            const statusIcon = isDisbursed ? 'fa-check-circle' : 'fa-clock';

            payslipContainer.innerHTML = `
                <div class="payslip-sheet">
                    <div class="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                        <div>
                            <h5 class="fw-bold m-0 text-dark">EMPLOYEE &amp; HR MANAGEMENT DIVISION</h5>
                            <span class="text-muted" style="font-size:12px;">Payroll Department • Period: ${escapeHtml(periodLabel)}</span>
                        </div>
                        <div class="text-end">
                            <span class="badge ${statusBadgeClass} px-3 py-2 fw-bold">
                                <i class="fas ${statusIcon} me-1"></i> ${escapeHtml(targetRecord.status || 'DISBURSED')}
                            </span>
                        </div>
                    </div>

                    <div class="row mb-3 g-2 bg-light p-3 rounded" style="font-size:13px;">
                        <div class="col-md-6">
                            <div><strong>Employee Name:</strong> ${escapeHtml(myEmp.name)}</div>
                            <div><strong>Employee ID:</strong> ${escapeHtml(myEmp.id)}</div>
                        </div>
                        <div class="col-md-6">
                            <div><strong>Designation:</strong> ${escapeHtml(myEmp.designation)}</div>
                            <div><strong>Department:</strong> ${escapeHtml(myEmp.department)}</div>
                        </div>
                    </div>

                    <div class="row g-4 mb-3" style="font-size:13px;">
                        <div class="col-md-6">
                            <h6 class="fw-bold text-success border-bottom pb-1"><i class="fas fa-plus-circle me-1"></i> Earnings (Standard: 160% Basic)</h6>
                            <div class="d-flex justify-content-between py-1"><span>Basic Salary:</span><strong>$${Number(targetRecord.basicSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                            <div class="d-flex justify-content-between py-1"><span>House Rent Allowance (HRA 40%):</span><strong>$${Number(targetRecord.hra || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                            <div class="d-flex justify-content-between py-1"><span>Special Allowance (20%):</span><strong>$${Number(targetRecord.specialAllowance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                            <div class="d-flex justify-content-between pt-2 border-top fw-bold text-success"><span>Total Gross Salary:</span><strong>$${Number(targetRecord.grossSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                        </div>
                        <div class="col-md-6">
                            <h6 class="fw-bold text-danger border-bottom pb-1"><i class="fas fa-minus-circle me-1"></i> Deductions (Standard: 22% Basic)</h6>
                            <div class="d-flex justify-content-between py-1"><span>Provident Fund (PF 12%):</span><strong>$${Number(targetRecord.pfDeduction || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                            <div class="d-flex justify-content-between py-1"><span>Income Tax TDS (10%):</span><strong>$${Number(tdsVal).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                            <div class="d-flex justify-content-between pt-2 border-top fw-bold text-danger"><span>Total Deductions:</span><strong>$${Number(targetRecord.totalDeductions || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                        </div>
                    </div>

                    <div class="p-3 bg-primary-subtle text-primary rounded d-flex justify-content-between align-items-center mb-3">
                        <span class="fw-bold fs-6">Net Take-Home Pay (138% Basic):</span>
                        <span class="fs-4 fw-bold">$${Number(targetRecord.netSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div class="text-end">
                        <button type="button" class="btn btn-outline-secondary rounded-pill btn-sm px-3" onclick="window.print()">
                            <i class="fas fa-print me-1"></i> Print / Download Slip
                        </button>
                    </div>
                </div>
            `;
        }

        // Dynamic Recent Activity Timeline on Employee Dashboard Overview
        const recentActivityContainer = document.getElementById('empRecentActivityList');
        if (recentActivityContainer) {
            const activities = [];
            if (myLeavesAll.length > 0) {
                const l = myLeavesAll[0];
                activities.push({
                    color: '#ff9f43',
                    text: `Leave Request <strong>${escapeHtml(l.leaveType)}</strong> (${l.startDate} to ${l.endDate}) — <span class="fw-semibold">${escapeHtml(l.status)}</span>`,
                    time: l.appliedDate || 'Recent'
                });
            }
            if (myPayroll.length > 0) {
                const p = myPayroll[0];
                activities.push({
                    color: '#26de81',
                    text: `Payslip for <strong>${escapeHtml(p.monthYear || 'Latest')}</strong> processed — <strong>$${Number(p.netSalary || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>`,
                    time: 'Payroll'
                });
            }
            if (myAtt.length > 0) {
                const a = myAtt[0];
                activities.push({
                    color: '#00bcd4',
                    text: `Attendance logged (${a.date}): <strong>${escapeHtml(a.status)}</strong> (${a.checkIn || '--:--'} – ${a.checkOut || '--:--'})`,
                    time: a.date === HRMSStorage.getTodayString() ? 'Today' : a.date
                });
            }
            const myFeedbacks = HRMSStorage.getFeedback().filter(f => f.employeeId === myEmp.id);
            if (myFeedbacks.length > 0) {
                activities.push({
                    color: '#667eea',
                    text: `Submitted feedback on <strong>${escapeHtml(myFeedbacks[0].category)}</strong>`,
                    time: myFeedbacks[0].date || 'Recent'
                });
            }
            if (activities.length === 0) {
                activities.push({
                    color: '#667eea',
                    text: 'Welcome to the Employee Self-Service Portal. All records synchronized.',
                    time: 'Today'
                });
            }
            recentActivityContainer.innerHTML = activities.map(act => `
                <div class="audit-item">
                    <div class="audit-dot" style="background:${act.color};"></div>
                    <div class="audit-text">${act.text}</div>
                    <div class="audit-time">${escapeHtml(act.time)}</div>
                </div>
            `).join('');
        }

        // Personal Feedback List (scoped to logged-in employee)
        const feedbackContainer = document.getElementById('empPersonalFeedbackList');
        if (feedbackContainer) {
            const myFeedbacks = HRMSStorage.getFeedback().filter(f => f.employeeId === myEmp.id);
            if (myFeedbacks.length === 0) {
                feedbackContainer.innerHTML = `
                    <div class="card-item text-center py-4 text-muted">
                        <i class="fas fa-comment-dots fs-3 mb-2 text-secondary d-block"></i>
                        You have not submitted any feedback yet.
                    </div>
                `;
            } else {
                feedbackContainer.innerHTML = myFeedbacks.map(f => {
                    const stars = '⭐'.repeat(Math.max(1, Math.min(5, Number(f.rating || 5))));
                    return `
                        <div class="card-item mb-3">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <span class="badge bg-primary-subtle text-primary">${escapeHtml(f.category)}</span>
                                <span style="color:#ff9f43; font-size:12px;">${stars} ${f.rating}/5</span>
                            </div>
                            <p class="text-dark mb-2" style="font-size:13.5px;">"${escapeHtml(f.message)}"</p>
                            <div class="text-muted border-top pt-2 d-flex justify-content-between" style="font-size:11px;">
                                <span>${f.anonymous ? 'Anonymous Employee' : escapeHtml(f.employeeName)}</span>
                                <span>${escapeHtml(f.date)}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // Personal Complaints
        const complaintsTbody = document.getElementById('empPersonalComplaintsBody');
        if (complaintsTbody) {
            const allComplaints = HRMSStorage.getComplaints();
            const myComplaintsAll = allComplaints.filter(c => c.employeeId === myEmp.id);
            const myComplaints = !portalQuery ? myComplaintsAll : myComplaintsAll.filter(c =>
                (c.id && c.id.toLowerCase().includes(portalQuery)) ||
                (c.subject && c.subject.toLowerCase().includes(portalQuery)) ||
                (c.category && c.category.toLowerCase().includes(portalQuery)) ||
                (c.status && c.status.toLowerCase().includes(portalQuery))
            );

            if (myComplaints.length === 0) {
                complaintsTbody.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">No grievance tickets filed.</td></tr>`;
            } else {
                complaintsTbody.innerHTML = myComplaints.map(c => {
                    let statusBadge = 'status-freelance';
                    if (c.status === 'Resolved') statusBadge = 'status-full-time';
                    else if (c.status === 'In Progress') statusBadge = 'bg-primary-subtle text-primary border-primary';

                    return `
                        <tr>
                            <td><strong>${escapeHtml(c.id)}</strong></td>
                            <td>${escapeHtml(c.category)}</td>
                            <td><strong>${escapeHtml(c.subject)}</strong></td>
                            <td>${escapeHtml(c.date)}</td>
                            <td><span class="status-badge ${statusBadge}">● ${escapeHtml(c.status)}</span></td>
                            <td>
                                <span class="text-muted" style="font-size:12px;">${escapeHtml(c.resolutionNote || 'Under review by HR')}</span>
                            </td>
                        </tr>
                    `;
                }).join('');
            }
        }
    }

    function setupMobileDrawer() {
        const toggleBtn = document.getElementById('mobileSidebarToggle');
        const sidebar = document.querySelector('.sidebar');
        let backdrop = document.querySelector('.sidebar-backdrop');

        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.className = 'sidebar-backdrop';
            document.body.appendChild(backdrop);
        }

        if (toggleBtn && sidebar) {
            toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                sidebar.classList.toggle('open');
                backdrop.classList.toggle('active');
            });

            backdrop.addEventListener('click', () => {
                sidebar.classList.remove('open');
                backdrop.classList.remove('active');
            });

            // Auto-close mobile drawer when selecting a navigation item
            sidebar.querySelectorAll('.menu-item').forEach(item => {
                item.addEventListener('click', () => {
                    if (sidebar.classList.contains('open')) {
                        sidebar.classList.remove('open');
                        backdrop.classList.remove('active');
                    }
                });
            });
        }
    }

    function escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // =========================================================================
    // 8. NOTIFICATIONS & OPERATIONAL ALERTS
    // =========================================================================
    let notificationsDismissed = false;

    function getOperationalNotifications() {
        if (notificationsDismissed) return [];
        const currentUser = typeof HRMSAuth !== 'undefined' ? HRMSAuth.getCurrentUser() : null;
        const isEmployeeOnly = currentUser && currentUser.role === 'employee';
        const leaves = HRMSStorage.getLeaves();
        const complaints = HRMSStorage.getComplaints();
        const attendance = HRMSStorage.getAttendance();
        const today = HRMSStorage.getTodayString();

        const list = [];

        if (isEmployeeOnly) {
            const myLeaves = leaves.filter(l => l.employeeId === currentUser.id);
            myLeaves.slice(0, 3).forEach(l => {
                list.push({
                    id: `emp-leave-${l.id}`,
                    icon: 'fas fa-calendar-check',
                    iconColor: l.status === 'Approved' ? 'bg-success-subtle text-success' : (l.status === 'Rejected' ? 'bg-danger-subtle text-danger' : 'bg-warning-subtle text-warning'),
                    title: `Leave ${escapeHtml(l.status)}: ${escapeHtml(l.leaveType || l.type || 'Leave')}`,
                    desc: `${l.days} day(s) (${l.startDate} to ${l.endDate})`,
                    time: l.appliedDate || 'Recent',
                    tabId: 'radio-leave'
                });
            });

            const myComplaints = complaints.filter(c => c.employeeId === currentUser.id);
            myComplaints.slice(0, 2).forEach(c => {
                list.push({
                    id: `emp-comp-${c.id}`,
                    icon: 'fas fa-shield-alt',
                    iconColor: c.status === 'Resolved' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger',
                    title: `Ticket #${c.id}: ${escapeHtml(c.subject || 'Grievance')}`,
                    desc: `Current status: ${escapeHtml(c.status)}`,
                    time: c.date || 'Recent',
                    tabId: 'radio-complaints'
                });
            });

            list.push({
                id: 'emp-payslip-info',
                icon: 'fas fa-file-invoice-dollar',
                iconColor: 'bg-primary-subtle text-primary',
                title: 'Monthly Payslip Ready',
                desc: 'View your itemized earnings and statutory deductions in My Payslip.',
                time: 'Payroll',
                tabId: 'radio-payslip'
            });
            return list;
        }

        // Admin / HR notifications
        const pendingLeaves = leaves.filter(l => l.status === 'Pending');
        pendingLeaves.forEach(l => {
            list.push({
                id: `leave-${l.id}`,
                icon: 'fas fa-calendar-check',
                iconColor: 'bg-warning-subtle text-warning',
                title: `Pending Leave: ${escapeHtml(l.employeeName || l.employeeId)}`,
                desc: `${escapeHtml(l.leaveType || l.type || 'Leave')} requested for ${l.days} day(s) (${l.startDate} to ${l.endDate})`,
                time: l.appliedDate || l.appliedOn || 'Recent',
                tabId: 'radio-leave'
            });
        });

        const activeComplaints = complaints.filter(c => c.status !== 'Resolved');
        activeComplaints.forEach(c => {
            list.push({
                id: `comp-${c.id}`,
                icon: 'fas fa-exclamation-circle',
                iconColor: 'bg-danger-subtle text-danger',
                title: `Grievance #${c.id}: ${escapeHtml(c.subject || 'Complaint')}`,
                desc: `${escapeHtml(c.employeeName || 'Staff')} • Status: ${escapeHtml(c.status)}`,
                time: c.date || 'Recent',
                tabId: 'radio-complaints'
            });
        });

        const todayAtt = attendance.filter(a => a.date === today && ['Present', 'Late', 'Half-day'].includes(a.status));
        if (todayAtt.length > 0) {
            list.push({
                id: 'att-summary',
                icon: 'fas fa-clock',
                iconColor: 'bg-success-subtle text-success',
                title: 'Daily Attendance Active',
                desc: `${todayAtt.length} employee(s) clocked in for duty today (${today}).`,
                time: 'Today',
                tabId: 'radio-attendance'
            });
        }

        list.push({
            id: 'sys-online',
            icon: 'fas fa-shield-alt',
            iconColor: 'bg-primary-subtle text-primary',
            title: 'HRMS System Operational',
            desc: 'Multi-role authentication, storage persistence, and REST endpoints synchronized.',
            time: 'System',
            tabId: 'radio-dashboard'
        });

        return list;
    }

    function renderNotifications() {
        const notifications = getOperationalNotifications();
        const count = notifications.length;

        // Update all notification count badges on page (preserve flex centering)
        document.querySelectorAll('.header-icon-badge').forEach(badge => {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'flex' : 'none';
        });

        // Render in notification list container
        const container = document.getElementById('notificationsList');
        if (!container) return;

        if (notifications.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5 px-3">
                    <div class="rounded-circle bg-light d-inline-flex p-3 mb-3 text-muted">
                        <i class="fas fa-bell-slash fs-2"></i>
                    </div>
                    <h6 class="fw-bold mb-1">No Active Notifications</h6>
                    <p class="text-muted small mb-3">All pending approvals, grievances, and alerts are caught up!</p>
                    <button type="button" class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="HRMSApp.restoreNotifications()">Refresh Alerts</button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="notifications-list-container">
                ${notifications.map(n => `
                    <div class="notification-item">
                        <div class="notification-icon-wrap ${n.iconColor}">
                            <i class="${n.icon}"></i>
                        </div>
                        <div class="flex-grow-1">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <strong style="font-size:12.5px;">${n.title}</strong>
                                <span class="badge bg-light text-muted" style="font-size:10px;">${n.time}</span>
                            </div>
                            <p class="text-muted mb-2" style="font-size:11.5px; line-height:1.4;">${n.desc}</p>
                            ${n.tabId ? `
                                <button type="button" class="btn btn-xs btn-outline-primary rounded-pill" style="font-size:11px; padding:2px 10px;" onclick="const tab=document.getElementById('${n.tabId}'); if(tab){tab.checked=true;} HRMSApp.closeModal('modal-notifications');">
                                    View Action &rarr;
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    function clearNotifications() {
        notificationsDismissed = true;
        renderNotifications();
        showToast('All notifications marked as read.', 'info');
    }

    function restoreNotifications() {
        notificationsDismissed = false;
        renderNotifications();
    }

    // =========================================================================
    // QUICK TEAM DIRECTORY MODAL
    // =========================================================================
    function renderQuickTeam() {
        const tbody = document.getElementById('quickTeamTableBody');
        if (!tbody) return;

        const employees = HRMSStorage.getEmployees();
        if (employees.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">No employees registered.</td></tr>`;
            return;
        }

        tbody.innerHTML = employees.map(emp => {
            const initials = emp.name ? emp.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'EM';
            const isFullTime = (emp.status || '').toLowerCase() === 'full-time';
            return `
                <tr>
                    <td>
                        <div class="employee-name">
                            <div class="employee-avatar">${initials}</div>
                            <div>
                                <div class="fw-bold">${escapeHtml(emp.name)}</div>
                                <div class="text-muted" style="font-size:11px;">${escapeHtml(emp.email)}</div>
                            </div>
                        </div>
                    </td>
                    <td><strong class="text-primary">${escapeHtml(emp.id)}</strong></td>
                    <td><span class="badge bg-light text-dark border">${escapeHtml(emp.department)}</span></td>
                    <td><span class="status-badge ${isFullTime ? 'status-full-time' : 'status-freelance'}">● ${escapeHtml(emp.status || 'Active')}</span></td>
                    <td>
                        <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2" onclick="HRMSApp.closeModal('modal-quick-team'); HRMSApp.showEmployeeDetails('${emp.id}');" title="View Profile">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // =========================================================================
    // EXPORT DATA (CSV & JSON DOWNLOADS)
    // =========================================================================
    function exportData(dataType, format) {
        let filename = `hrms_${dataType}_${HRMSStorage.getTodayString()}.${format}`;
        let content = '';
        let mimeType = 'text/plain';

        if (format === 'json') {
            mimeType = 'application/json';
            if (dataType === 'all') {
                content = JSON.stringify({
                    exportedAt: new Date().toISOString(),
                    employees: HRMSStorage.getEmployees(),
                    attendance: HRMSStorage.getAttendance(),
                    leaves: HRMSStorage.getLeaves(),
                    payroll: HRMSStorage.getPayroll(),
                    feedback: HRMSStorage.getFeedback(),
                    complaints: HRMSStorage.getComplaints()
                }, null, 2);
            } else if (dataType === 'employees') {
                content = JSON.stringify(HRMSStorage.getEmployees(), null, 2);
            } else if (dataType === 'attendance') {
                content = JSON.stringify(HRMSStorage.getAttendance(), null, 2);
            } else if (dataType === 'leaves') {
                content = JSON.stringify(HRMSStorage.getLeaves(), null, 2);
            } else if (dataType === 'payroll') {
                content = JSON.stringify(HRMSStorage.getPayroll(), null, 2);
            }
        } else if (format === 'csv') {
            mimeType = 'text/csv';
            if (dataType === 'employees') {
                const emps = HRMSStorage.getEmployees();
                const headers = ['ID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'JoiningDate', 'BasicSalary', 'Status'];
                const rows = emps.map(e => [
                    e.id, `"${(e.name||'').replace(/"/g, '""')}"`, e.email, `"${e.phone||''}"`, `"${e.department||''}"`, `"${e.designation||''}"`, e.joiningDate, e.basicSalary, e.status
                ].join(','));
                content = [headers.join(','), ...rows].join('\r\n');
            } else if (dataType === 'attendance') {
                const att = HRMSStorage.getAttendance();
                const headers = ['ID', 'EmployeeID', 'EmployeeName', 'Date', 'CheckIn', 'CheckOut', 'TotalHours', 'Status'];
                const rows = att.map(a => [
                    a.id, a.employeeId, `"${(a.employeeName||'').replace(/"/g, '""')}"`, a.date, a.checkIn, a.checkOut, a.hours ?? a.totalHours ?? 0, a.status
                ].join(','));
                content = [headers.join(','), ...rows].join('\r\n');
            } else if (dataType === 'leaves') {
                const leaves = HRMSStorage.getLeaves();
                const headers = ['ID', 'EmployeeID', 'EmployeeName', 'Type', 'StartDate', 'EndDate', 'Days', 'Status', 'Reason'];
                const rows = leaves.map(l => [
                    l.id, l.employeeId, `"${(l.employeeName||'').replace(/"/g, '""')}"`, l.leaveType || l.type, l.startDate, l.endDate, l.days, l.status, `"${(l.reason||'').replace(/"/g, '""')}"`
                ].join(','));
                content = [headers.join(','), ...rows].join('\r\n');
            } else if (dataType === 'payroll') {
                const payroll = HRMSStorage.getPayroll();
                const headers = ['ID', 'EmployeeID', 'EmployeeName', 'MonthYear', 'BasicSalary', 'GrossSalary', 'TotalDeductions', 'NetSalary', 'Status'];
                const rows = payroll.map(p => [
                    p.id, p.employeeId, `"${(p.employeeName||'').replace(/"/g, '""')}"`, `"${p.monthYear}"`, p.basicSalary, p.grossSalary, p.totalDeductions, p.netSalary, p.status
                ].join(','));
                content = [headers.join(','), ...rows].join('\r\n');
            }
        }

        if (!content) {
            showToast('No records available to export.', 'warning');
            return;
        }

        try {
            const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast(`Exported ${dataType} data (${format.toUpperCase()}) successfully!`, 'success');
        } catch (err) {
            console.error('Export failed:', err);
            showToast('Unable to export file in current browser environment.', 'error');
        }
    }

    // =========================================================================
    // DYNAMIC DATE PICKERS & CALENDAR HELPERS
    // =========================================================================
    function renderCompanyCalendar() {
        const grid = document.getElementById('calendarGridDays');
        if (!grid) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const todayDate = now.getDate();

        const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const prevMonthLastDay = new Date(year, month, 0).getDate();

        const leaves = HRMSStorage.getLeaves().filter(l => l.status === 'Approved');
        const cells = [];

        // Leading days from previous month
        for (let i = firstDayOfMonth - 1; i >= 0; i--) {
            cells.push(`<div class="calendar-day-cell other-month"><span>${prevMonthLastDay - i}</span></div>`);
        }

        // Current month days
        for (let day = 1; day <= daysInMonth; day++) {
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayOfWeek = (firstDayOfMonth + day - 1) % 7;
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
            const isToday = day === todayDate;
            const hasLeave = leaves.some(l => l.startDate <= iso && l.endDate >= iso);
            const isPayday = day === 25;

            let classes = 'calendar-day-cell';
            if (isWeekend) classes += ' holiday';
            if (isToday) classes += ' today';

            let tagHtml = '';
            if (isToday) {
                tagHtml += `<span class="badge bg-primary" style="font-size:8px; padding:2px 4px;">Today</span>`;
            } else if (isPayday) {
                tagHtml += `<span class="badge bg-success" style="font-size:8px; padding:2px 4px;">Payroll</span>`;
            } else if (hasLeave) {
                tagHtml += `<span class="badge bg-warning text-dark" style="font-size:8px; padding:2px 4px;">Leave</span>`;
            } else if (dayOfWeek === 0) {
                tagHtml += `<span class="badge bg-danger" style="font-size:8px; padding:2px 4px;">Sun</span>`;
            }

            cells.push(`<div class="${classes}" title="${iso}"><span>${day}</span>${tagHtml}</div>`);
        }

        // Trailing days for complete 7-column row
        const totalCells = cells.length;
        const remainder = totalCells % 7;
        if (remainder !== 0) {
            for (let nextDay = 1; nextDay <= 7 - remainder; nextDay++) {
                cells.push(`<div class="calendar-day-cell other-month"><span>${nextDay}</span></div>`);
            }
        }

        grid.innerHTML = cells.join('');
    }

    function initDatePickers(forceDefaults = false) {
        const today = HRMSStorage.getTodayString();
        const now = new Date();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const currentMonthName = monthNames[now.getMonth()];
        const currentYear = now.getFullYear();

        // 1. Dynamic Date Range Header Display
        const dateRangeEl = document.getElementById('header-date-range-text');
        if (dateRangeEl) {
            const currentUser = typeof HRMSAuth !== 'undefined' ? HRMSAuth.getCurrentUser() : null;
            if (currentUser && currentUser.role === 'employee') {
                dateRangeEl.textContent = `Today: ${now.getDate()} ${currentMonthName.substring(0, 3)} ${currentYear}`;
            } else {
                const lastDay = new Date(currentYear, now.getMonth() + 1, 0).getDate();
                dateRangeEl.textContent = `01 ${currentMonthName.substring(0, 3)} – ${lastDay} ${currentMonthName.substring(0, 3)} ${currentYear}`;
            }
        }

        // 2. Dynamic Calendar Modal Month Title & Grid
        const calTitle = document.getElementById('calendarMonthTitle');
        if (calTitle) {
            calTitle.textContent = `${currentMonthName} ${currentYear}`;
        }
        renderCompanyCalendar();

        // 3. Set default dates on date inputs if not filled (or forced reset)
        ['attDate', 'addEmpJoinDate', 'leaveStartDate', 'leaveEndDate'].forEach(inputId => {
            const el = document.getElementById(inputId);
            if (el && (forceDefaults || !el.value)) {
                el.value = today;
            }
        });

        // 4. Click helper on input[type="date"] to open native calendar picker on full input click
        document.querySelectorAll('input[type="date"]').forEach(input => {
            if (!input.dataset.pickerBound) {
                input.dataset.pickerBound = '1';
                input.addEventListener('click', () => {
                    if (typeof input.showPicker === 'function') {
                        try { input.showPicker(); } catch (e) {}
                    }
                });
            }
        });
    }

    // =========================================================================
    // 9. APP INITIALIZATION
    // =========================================================================
    function init() {
        if (typeof HRMSAuth !== 'undefined' && typeof HRMSAuth.isAuthenticated === 'function' && !HRMSAuth.isAuthenticated()) {
            return;
        }

        HRMSAuth.renderUserInfo();
        setupMobileDrawer();
        populateEmployeeDropdowns();
        populatePayrollMonthOptions();
        updateDashboardMetrics();
        renderOverviewAnalytics();
        renderNotifications();
        initDatePickers(false);

        // Render sections if corresponding elements exist on current page
        renderEmployeesTable();
        renderAttendanceTable();
        renderLeavesTable();
        renderPayrollTable();
        renderFeedbackList();
        renderComplaintsTable();
        renderEmployeePortal();

        const empPayslipMonth = document.getElementById('empPayslipMonthSelect');
        if (empPayslipMonth) empPayslipMonth.addEventListener('change', renderEmployeePortal);

        // Wire Global Top Header Search
        const globalSearch = document.getElementById('globalHeaderSearch');
        if (globalSearch) {
            globalSearch.addEventListener('input', () => {
                const q = globalSearch.value;
                const empSearchInput = document.getElementById('employeeSearchInput');
                const dashEmpSearch = document.getElementById('dashboardEmpSearch');
                if (empSearchInput) {
                    empSearchInput.value = q;
                    renderEmployeesTable();
                }
                if (dashEmpSearch) dashEmpSearch.value = q;
                const currentUser = typeof HRMSAuth !== 'undefined' ? HRMSAuth.getCurrentUser() : null;
                if (currentUser && currentUser.role === 'employee') {
                    renderEmployeePortal();
                }
            });
            globalSearch.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const empTab = document.getElementById('radio-employees') || document.getElementById('radio-leave');
                    if (empTab) empTab.checked = true;
                }
            });
        }

        // Bind Search & Filters
        const empSearch = document.getElementById('employeeSearchInput');
        if (empSearch) empSearch.addEventListener('input', renderEmployeesTable);
        const empDept = document.getElementById('employeeDeptFilter');
        if (empDept) empDept.addEventListener('change', renderEmployeesTable);
        const empStatus = document.getElementById('employeeStatusFilter');
        if (empStatus) empStatus.addEventListener('change', renderEmployeesTable);
        const resetEmpFiltersBtn = document.getElementById('resetEmployeeFiltersBtn');
        if (resetEmpFiltersBtn) {
            resetEmpFiltersBtn.addEventListener('click', () => {
                if (empSearch) empSearch.value = '';
                if (empDept) empDept.value = 'all';
                if (empStatus) empStatus.value = 'all';
                const dashEmpSearch = document.getElementById('dashboardEmpSearch');
                if (dashEmpSearch) dashEmpSearch.value = '';
                if (globalSearch) globalSearch.value = '';
                renderEmployeesTable();
            });
        }

        const attDate = document.getElementById('attendanceDateFilter');
        if (attDate) attDate.addEventListener('change', renderAttendanceTable);
        const attStatus = document.getElementById('attendanceStatusFilter');
        if (attStatus) attStatus.addEventListener('change', renderAttendanceTable);
        const attSearch = document.getElementById('attendanceSearchInput');
        if (attSearch) attSearch.addEventListener('input', renderAttendanceTable);
        const resetAttFiltersBtn = document.getElementById('resetAttendanceFiltersBtn');
        if (resetAttFiltersBtn) {
            resetAttFiltersBtn.addEventListener('click', () => {
                if (attSearch) attSearch.value = '';
                if (attDate) attDate.value = '';
                if (attStatus) attStatus.value = 'all';
                renderAttendanceTable();
            });
        }

        const leaveStatus = document.getElementById('leaveStatusFilter');
        if (leaveStatus) leaveStatus.addEventListener('change', renderLeavesTable);
        const leaveSearch = document.getElementById('leaveSearchInput');
        if (leaveSearch) leaveSearch.addEventListener('input', renderLeavesTable);
        const resetLeaveFiltersBtn = document.getElementById('resetLeaveFiltersBtn');
        if (resetLeaveFiltersBtn) {
            resetLeaveFiltersBtn.addEventListener('click', () => {
                if (leaveSearch) leaveSearch.value = '';
                if (leaveStatus) leaveStatus.value = 'all';
                renderLeavesTable();
            });
        }

        const payrollSearch = document.getElementById('payrollSearchInput');
        if (payrollSearch) payrollSearch.addEventListener('input', renderPayrollTable);
        const payrollMonth = document.getElementById('payrollMonthFilter');
        if (payrollMonth) payrollMonth.addEventListener('change', renderPayrollTable);
        const resetPayrollFiltersBtn = document.getElementById('resetPayrollFiltersBtn');
        if (resetPayrollFiltersBtn) {
            resetPayrollFiltersBtn.addEventListener('click', () => {
                if (payrollSearch) payrollSearch.value = '';
                if (payrollMonth) payrollMonth.value = 'all';
                renderPayrollTable();
            });
        }

        const feedbackCat = document.getElementById('feedbackCategoryFilter');
        if (feedbackCat) feedbackCat.addEventListener('change', renderFeedbackList);
        const resetFeedbackFilterBtn = document.getElementById('resetFeedbackFilterBtn');
        if (resetFeedbackFilterBtn) {
            resetFeedbackFilterBtn.addEventListener('click', () => {
                if (feedbackCat) feedbackCat.value = 'all';
                renderFeedbackList();
            });
        }

        const complaintSearch = document.getElementById('complaintSearchInput');
        if (complaintSearch) complaintSearch.addEventListener('input', renderComplaintsTable);
        const complaintStatus = document.getElementById('complaintStatusFilter');
        if (complaintStatus) complaintStatus.addEventListener('change', renderComplaintsTable);
        const resetComplaintFiltersBtn = document.getElementById('resetComplaintFiltersBtn');
        if (resetComplaintFiltersBtn) {
            resetComplaintFiltersBtn.addEventListener('click', () => {
                if (complaintSearch) complaintSearch.value = '';
                if (complaintStatus) complaintStatus.value = 'all';
                renderComplaintsTable();
            });
        }

        // Bind Forms (Submit listeners only - avoids double execution)
        const addEmpForm = document.getElementById('addEmployeeForm');
        if (addEmpForm) addEmpForm.addEventListener('submit', handleSaveNewEmployee);

        const editEmpForm = document.getElementById('editEmployeeForm');
        if (editEmpForm) editEmpForm.addEventListener('submit', handleUpdateEmployee);

        const markAttForm = document.getElementById('markAttendanceForm');
        if (markAttForm) markAttForm.addEventListener('submit', handleMarkAttendance);

        const applyLeaveForm = document.getElementById('applyLeaveForm');
        if (applyLeaveForm) applyLeaveForm.addEventListener('submit', handleApplyLeave);

        const btnConfirmRejectLeave = document.getElementById('btnConfirmRejectLeave');
        if (btnConfirmRejectLeave) btnConfirmRejectLeave.addEventListener('click', handleConfirmRejectLeave);

        const genPayrollForm = document.getElementById('generatePayrollForm');
        if (genPayrollForm) genPayrollForm.addEventListener('submit', handleGeneratePayroll);

        const feedbackForm = document.getElementById('feedbackForm');
        if (feedbackForm) feedbackForm.addEventListener('submit', handleSubmitFeedback);

        const complaintForm = document.getElementById('complaintForm');
        if (complaintForm) complaintForm.addEventListener('submit', handleSubmitComplaint);

        const btnSaveCmpStatus = document.getElementById('btnSaveComplaintStatus');
        if (btnSaveCmpStatus) btnSaveCmpStatus.addEventListener('click', handleSaveComplaintStatus);

        // Close modal buttons
        document.querySelectorAll('[data-bs-dismiss="modal"], .modal-close-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const modal = btn.closest('.modal-overlay, .modal');
                if (modal) {
                    closeModal(modal.id);
                }
            });
        });

        // Click on background backdrop to close modal
        document.addEventListener('click', (e) => {
            if (e.target && e.target.classList && e.target.classList.contains('modal-overlay')) {
                closeModal(e.target.id);
            }
        });

        // Escape key closes open modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const openModalEl = document.querySelector('.modal-overlay.show');
                if (openModalEl) closeModal(openModalEl.id);
            }
        });

        // Check REST API JSON Server connectivity & full collection sync
        if (typeof HRMSApi !== 'undefined' && typeof HRMSApi.checkStatus === 'function') {
            HRMSApi.checkStatus().then(online => {
                if (online) {
                    Promise.allSettled([
                        HRMSApi.getEmployees(),
                        HRMSApi.getAttendance(),
                        HRMSApi.getLeaves(),
                        HRMSApi.getPayroll(),
                        HRMSApi.getFeedback(),
                        HRMSApi.getComplaints()
                    ]).then(() => {
                        populateEmployeeDropdowns();
                        populatePayrollMonthOptions();
                        renderEmployeesTable();
                        renderAttendanceTable();
                        renderLeavesTable();
                        renderPayrollTable();
                        renderFeedbackList();
                        renderComplaintsTable();
                        renderEmployeePortal();
                        updateDashboardMetrics();
                        renderOverviewAnalytics();
                        renderNotifications();
                        renderCompanyCalendar();
                    }).catch(() => {});
                }
            }).catch(() => {});
        }
    }

    return {
        init,
        showToast,
        openModal,
        closeModal,
        openAddEmployeeModal: () => openModal('modal-add-employee'),
        openMarkAttendanceModal,
        openEditAttendanceModal,
        updateDashboardMetrics,
        renderOverviewAnalytics,
        renderEmployeesTable,
        renderAttendanceTable,
        renderLeavesTable,
        renderPayrollTable,
        renderFeedbackList,
        updateFeedbackStatus,
        renderComplaintsTable,
        renderEmployeePortal,
        calculateSalaryComponents,
        openEditEmployeeModal,
        showEmployeeDetails,
        viewEmployeeLatestPayslip,
        openDeleteConfirmModal,
        handleConfirmDeleteEmployee,
        handleSaveNewEmployee,
        handleUpdateEmployee,
        renderNotifications,
        clearNotifications,
        restoreNotifications,
        getOperationalNotifications,
        renderQuickTeam,
        exportData,
        initDatePickers,
        renderCompanyCalendar
    };
})();

// Auto-run on DOM ready
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        HRMSApp.init();
    });
}

if (typeof window !== 'undefined') {
    window.HRMSApp = HRMSApp;
}
