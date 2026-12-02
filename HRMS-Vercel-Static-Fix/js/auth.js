/**
 * HRMS Authentication & Session Guard Module
 * Manages role-based session demonstration, credentials checking,
 * route guards, and user profile DOM binding.
 */

const HRMSAuth = (() => {
    const SESSION_KEY = 'hrms_currentUser';

    /**
     * Get current authenticated user session
     */
    function getCurrentUser() {
        try {
            const data = localStorage.getItem(SESSION_KEY);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('Failed to parse current user session:', e);
            return null;
        }
    }

    /**
     * Set authenticated session
     */
    function setCurrentUser(user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    }

    /**
     * Clear session
     */
    function clearSession() {
        localStorage.removeItem(SESSION_KEY);
    }

    /**
     * Authenticate credentials against role
     * Returns result synchronously and syncs with live REST API in the background when available.
     * @param {string} usernameOrId 
     * @param {string} password 
     * @param {string} role ('admin' | 'hr' | 'employee')
     */
    function login(usernameOrId, password, role) {
        const cleanUser = (usernameOrId || '').trim();
        const cleanPass = (password || '').trim();
        const cleanRole = (role || '').trim().toLowerCase();

        if (!cleanUser || !cleanPass) {
            return { success: false, message: 'Please enter both username/ID and password.' };
        }

        let localResult = null;

        // 1. Administrator
        if (cleanRole === 'admin') {
            if (cleanUser.toLowerCase() === 'admin' && cleanPass === 'admin123') {
                const user = {
                    id: 'ADM-001',
                    name: 'System Administrator',
                    email: 'admin@hrms-corp.com',
                    role: 'admin',
                    department: 'Operations',
                    designation: 'Super Administrator',
                    avatar: 'AD'
                };
                setCurrentUser(user);
                localResult = { success: true, user, redirectUrl: 'admin-dashboard.html' };
            } else {
                localResult = { success: false, message: 'Invalid Admin credentials. Use admin / admin123.' };
            }
        }
        // 2. HR Specialist / Manager
        else if (cleanRole === 'hr') {
            if (cleanUser.toLowerCase() === 'hr' && cleanPass === 'hr123') {
                const user = {
                    id: 'EMP120129',
                    name: 'Elena Rostova',
                    email: 'elenar@mail.com',
                    role: 'hr',
                    department: 'HR & Ops',
                    designation: 'HR Specialist',
                    avatar: 'ER'
                };
                setCurrentUser(user);
                localResult = { success: true, user, redirectUrl: 'hr-dashboard.html' };
            } else {
                localResult = { success: false, message: 'Invalid HR credentials. Use hr / hr123.' };
            }
        }
        // 3. Employee Self-Service
        else if (cleanRole === 'employee') {
            // Check default generic demo employee
            if (cleanUser.toLowerCase() === 'employee' && (cleanPass === 'emp123' || cleanPass === 'password123')) {
                const user = {
                    id: 'EMP120124',
                    name: 'Hazel Nutt',
                    email: 'hazelnut@mail.com',
                    role: 'employee',
                    department: 'Team Projects',
                    designation: 'Lead UIUX Designer',
                    avatar: 'HN'
                };
                setCurrentUser(user);
                localResult = { success: true, user, redirectUrl: 'employee-dashboard.html' };
            } else {
                // Check against stored employee roster
                const employees = HRMSStorage.getEmployees();
                const matchedEmp = employees.find(e => 
                    (e.id && e.id.toLowerCase() === cleanUser.toLowerCase()) ||
                    (e.email && e.email.toLowerCase() === cleanUser.toLowerCase()) ||
                    (e.name && e.name.toLowerCase() === cleanUser.toLowerCase())
                );

                if (matchedEmp) {
                    const expectedPass = matchedEmp.password || 'emp123';
                    if (cleanPass === expectedPass) {
                        const initials = (matchedEmp.name || 'EM')
                            .split(' ')
                            .map(n => n[0])
                            .join('')
                            .substring(0, 2)
                            .toUpperCase();

                        const user = {
                            id: matchedEmp.id,
                            name: matchedEmp.name,
                            email: matchedEmp.email,
                            role: 'employee',
                            department: matchedEmp.department,
                            designation: matchedEmp.designation,
                            avatar: initials
                        };
                        setCurrentUser(user);
                        localResult = { success: true, user, redirectUrl: 'employee-dashboard.html' };
                    } else {
                        localResult = { success: false, message: 'Invalid password for employee ' + matchedEmp.id + '.' };
                    }
                } else {
                    localResult = { success: false, message: 'Employee ID or email not found.' };
                }
            }
        } else {
            localResult = { success: false, message: 'Please select a valid role.' };
        }

        return localResult;
    }

    /**
     * Async login endpoint communicating directly with JSON Server REST API
     */
    async function loginAsync(usernameOrId, password, role) {
        const cleanUser = (usernameOrId || '').trim();
        const cleanPass = (password || '').trim();
        const cleanRole = (role || '').trim().toLowerCase();

        if (!cleanUser || !cleanPass) {
            return { success: false, message: 'Please enter both username/ID and password.' };
        }

        if (typeof HRMSApi !== 'undefined' && typeof HRMSApi.login === 'function') {
            try {
                const apiRes = await HRMSApi.login(cleanUser, cleanPass, cleanRole);
                if (apiRes !== null) {
                    if (apiRes.success && apiRes.user) {
                        setCurrentUser(apiRes.user);
                    }
                    return apiRes;
                }
            } catch (e) {
                console.warn('API loginAsync error, falling back to offline auth:', e.message);
            }
        }
        return login(cleanUser, cleanPass, cleanRole);
    }

    /**
     * Terminate session and redirect to login
     */
    function logout() {
        clearSession();
        window.location.href = 'login.html';
    }

    /**
     * Route guard: Ensure authenticated user has one of allowedRoles
     * Strictly redirects unauthenticated users to login.html and mismatched roles to their dashboard.
     * @param {Array<string>} allowedRoles 
     */
    function requireAuth(allowedRoles = []) {
        const user = getCurrentUser();
        if (!user || !user.role) {
            window.location.replace('login.html');
            return null;
        }

        if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
            if (user.role === 'admin') {
                window.location.replace('admin-dashboard.html');
            } else if (user.role === 'hr') {
                window.location.replace('hr-dashboard.html');
            } else {
                window.location.replace('employee-dashboard.html');
            }
            return null;
        }

        return user;
    }

    /**
     * Populate user details in DOM (sidebar and header)
     */
    function renderUserInfo() {
        const user = getCurrentUser();
        if (!user) return;

        // User avatar elements
        document.querySelectorAll('.sidebar-user-avatar, .user-avatar').forEach(el => {
            el.textContent = user.avatar || 'U';
        });

        // User name elements
        document.querySelectorAll('.sidebar-user-name, .user-name-display').forEach(el => {
            el.textContent = user.name;
        });

        // Role & department badges
        document.querySelectorAll('.sidebar-user-role-text').forEach(el => {
            el.textContent = `${user.designation} • ${user.department}`;
        });

        // Wire logout handlers
        document.querySelectorAll('.logout-btn, a[href="login.html"], [data-action="logout"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                logout();
            });
        });
    }

    return {
        getCurrentUser,
        setCurrentUser,
        clearSession,
        isAuthenticated: () => !!getCurrentUser(),
        login,
        loginAsync,
        logout,
        requireAuth,
        renderUserInfo
    };
})();

if (typeof window !== 'undefined') {
    window.HRMSAuth = HRMSAuth;
}
