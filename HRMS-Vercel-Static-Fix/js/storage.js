/**
 * HRMS LocalStorage Data Layer & Repository
 * Handles model serialization, default demo data initialization,
 * unique ID generation, and data resetting.
 */

const HRMSStorage = (() => {
    const KEYS = {
        EMPLOYEES: 'hrms_employees',
        ATTENDANCE: 'hrms_attendance',
        LEAVES: 'hrms_leaves',
        PAYROLL: 'hrms_payroll',
        FEEDBACK: 'hrms_feedback',
        COMPLAINTS: 'hrms_complaints',
        CURRENT_USER: 'hrms_currentUser'
    };

    /**
     * Today's ISO date string YYYY-MM-DD
     */
    function getTodayString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * Default demonstration dataset
     */
    function getDefaultData() {
        const today = getTodayString();
        return {
            employees: [
                {
                    id: 'EMP120124',
                    name: 'Hazel Nutt',
                    email: 'hazelnut@mail.com',
                    phone: '+1 (555) 234-5678',
                    department: 'Team Projects',
                    designation: 'Lead UIUX Designer',
                    joiningDate: '2023-01-12',
                    basicSalary: 3480,
                    status: 'Full-time',
                    leaveBalance: { annual: 14, sick: 8, casual: 5 }
                },
                {
                    id: 'EMP120125',
                    name: 'Simon Cyrene',
                    email: 'simoncyr@mail.com',
                    phone: '+1 (555) 345-6789',
                    department: 'Team Projects',
                    designation: 'Sr UIUX Designer',
                    joiningDate: '2023-03-15',
                    basicSalary: 3120,
                    status: 'Full-time',
                    leaveBalance: { annual: 16, sick: 9, casual: 6 }
                },
                {
                    id: 'EMP120126',
                    name: 'Aida Bugg',
                    email: 'aidabugg@mail.com',
                    phone: '+1 (555) 456-7890',
                    department: 'Team Marketing',
                    designation: 'Jr Graphics Designer',
                    joiningDate: '2023-06-01',
                    basicSalary: 2800,
                    status: 'Freelance',
                    leaveBalance: { annual: 12, sick: 10, casual: 4 }
                },
                {
                    id: 'EMP120127',
                    name: 'Jordan Miller',
                    email: 'jordanm@mail.com',
                    phone: '+1 (555) 567-8901',
                    department: 'Engineering',
                    designation: 'Full Stack Developer',
                    joiningDate: '2022-11-20',
                    basicSalary: 3900,
                    status: 'Full-time',
                    leaveBalance: { annual: 15, sick: 7, casual: 5 }
                },
                {
                    id: 'EMP120128',
                    name: 'Marcus Vance',
                    email: 'marcusv@mail.com',
                    phone: '+1 (555) 678-9012',
                    department: 'Engineering',
                    designation: 'DevOps Engineer',
                    joiningDate: '2023-02-10',
                    basicSalary: 3650,
                    status: 'Full-time',
                    leaveBalance: { annual: 13, sick: 8, casual: 5 }
                },
                {
                    id: 'EMP120129',
                    name: 'Elena Rostova',
                    email: 'elenar@mail.com',
                    phone: '+1 (555) 789-0123',
                    department: 'HR & Ops',
                    designation: 'HR Specialist',
                    joiningDate: '2022-08-14',
                    basicSalary: 3200,
                    status: 'Full-time',
                    leaveBalance: { annual: 17, sick: 10, casual: 6 }
                }
            ],
            attendance: [
                {
                    id: 'ATT-1001',
                    employeeId: 'EMP120124',
                    employeeName: 'Hazel Nutt',
                    date: today,
                    status: 'Present',
                    checkIn: '09:02',
                    checkOut: '17:30',
                    hours: 8.5
                },
                {
                    id: 'ATT-1002',
                    employeeId: 'EMP120125',
                    employeeName: 'Simon Cyrene',
                    date: today,
                    status: 'Present',
                    checkIn: '09:14',
                    checkOut: '18:00',
                    hours: 8.75
                },
                {
                    id: 'ATT-1003',
                    employeeId: 'EMP120126',
                    employeeName: 'Aida Bugg',
                    date: today,
                    status: 'Present',
                    checkIn: '09:45',
                    checkOut: '17:15',
                    hours: 7.5
                },
                {
                    id: 'ATT-1004',
                    employeeId: 'EMP120127',
                    employeeName: 'Jordan Miller',
                    date: today,
                    status: 'Present',
                    checkIn: '08:55',
                    checkOut: '17:45',
                    hours: 8.8
                },
                {
                    id: 'ATT-1005',
                    employeeId: 'EMP120128',
                    employeeName: 'Marcus Vance',
                    date: today,
                    status: 'Absent',
                    checkIn: '--:--',
                    checkOut: '--:--',
                    hours: 0
                },
                {
                    id: 'ATT-1006',
                    employeeId: 'EMP120129',
                    employeeName: 'Elena Rostova',
                    date: today,
                    status: 'Present',
                    checkIn: '09:00',
                    checkOut: '17:30',
                    hours: 8.5
                }
            ],
            leaves: [
                {
                    id: 'LV-8821',
                    employeeId: 'EMP120124',
                    employeeName: 'Hazel Nutt',
                    leaveType: 'Annual Leave',
                    startDate: '2026-11-05',
                    endDate: '2026-11-08',
                    days: 4,
                    reason: 'Annual family vacation trip',
                    status: 'Pending',
                    rejectionReason: '',
                    appliedDate: '2026-10-28'
                },
                {
                    id: 'LV-8822',
                    employeeId: 'EMP120126',
                    employeeName: 'Aida Bugg',
                    leaveType: 'Sick Leave',
                    startDate: '2026-10-25',
                    endDate: '2026-10-25',
                    days: 1,
                    reason: 'Doctor checkup & dental treatment',
                    status: 'Approved',
                    rejectionReason: '',
                    appliedDate: '2026-10-24'
                },
                {
                    id: 'LV-8823',
                    employeeId: 'EMP120128',
                    employeeName: 'Marcus Vance',
                    leaveType: 'Casual Leave',
                    startDate: '2026-10-20',
                    endDate: '2026-10-21',
                    days: 2,
                    reason: 'Personal home relocation work',
                    status: 'Rejected',
                    rejectionReason: 'Critical cloud infrastructure release scheduled during this sprint',
                    appliedDate: '2026-10-18'
                }
            ],
            payroll: [
                {
                    id: 'PAY-202610-EMP120124',
                    employeeId: 'EMP120124',
                    employeeName: 'Hazel Nutt',
                    designation: 'Lead UIUX Designer',
                    department: 'Team Projects',
                    monthYear: 'October 2026',
                    basicSalary: 3480,
                    hra: 1392,
                    specialAllowance: 696,
                    grossSalary: 5568,
                    pfDeduction: 417.6,
                    taxDeduction: 348,
                    totalDeductions: 765.6,
                    netSalary: 4802.4,
                    status: 'Disbursed'
                },
                {
                    id: 'PAY-202610-EMP120125',
                    employeeId: 'EMP120125',
                    employeeName: 'Simon Cyrene',
                    designation: 'Sr UIUX Designer',
                    department: 'Team Projects',
                    monthYear: 'October 2026',
                    basicSalary: 3120,
                    hra: 1248,
                    specialAllowance: 624,
                    grossSalary: 4992,
                    pfDeduction: 374.4,
                    taxDeduction: 312,
                    totalDeductions: 686.4,
                    netSalary: 4305.6,
                    status: 'Disbursed'
                },
                {
                    id: 'PAY-202610-EMP120126',
                    employeeId: 'EMP120126',
                    employeeName: 'Aida Bugg',
                    designation: 'Jr Graphics Designer',
                    department: 'Team Marketing',
                    monthYear: 'October 2026',
                    basicSalary: 2800,
                    hra: 1120,
                    specialAllowance: 560,
                    grossSalary: 4480,
                    pfDeduction: 336,
                    taxDeduction: 280,
                    totalDeductions: 616,
                    netSalary: 3864,
                    status: 'Disbursed'
                }
            ],
            feedback: [
                {
                    id: 'FB-101',
                    employeeId: 'EMP120124',
                    employeeName: 'Hazel Nutt',
                    category: 'Workplace Culture',
                    rating: 5,
                    message: 'Collaborative and supportive team environment. Cross-functional sprints run very smoothly.',
                    date: '2026-10-27',
                    status: 'Reviewed'
                },
                {
                    id: 'FB-102',
                    employeeId: 'EMP120127',
                    employeeName: 'Jordan Miller',
                    category: 'Facilities & Tools',
                    rating: 4,
                    message: 'Requesting additional dual 4K monitor arms for dev workstations in Room 3B.',
                    date: '2026-10-25',
                    status: 'Actioned'
                },
                {
                    id: 'FB-103',
                    employeeId: 'EMP120126',
                    employeeName: 'Aida Bugg',
                    category: 'Learning & Growth',
                    rating: 5,
                    message: 'The recent design systems workshop was immensely useful for our marketing materials.',
                    date: '2026-10-22',
                    status: 'New'
                }
            ],
            complaints: [
                {
                    id: 'CMP-1001',
                    employeeId: 'EMP120127',
                    employeeName: 'Jordan Miller',
                    category: 'IT & Access',
                    subject: 'VPN gateway disconnect during remote shifts',
                    description: 'Encountered frequent timeout drops when synchronizing code with the internal Git server.',
                    date: '2026-10-26',
                    status: 'In Progress',
                    resolutionNote: 'Network team is updating server SSL certificates and load balancing.'
                },
                {
                    id: 'CMP-1002',
                    employeeId: 'EMP120126',
                    employeeName: 'Aida Bugg',
                    category: 'Payroll & Allowance',
                    subject: 'Weekend sprint overtime allowance verification',
                    description: 'Weekend launch hours for the Q3 campaign were missing in the preliminary payslip.',
                    date: '2026-10-20',
                    status: 'Resolved',
                    resolutionNote: 'Timesheet reconciled with manager; overtime adjustment disbursed in October payroll.'
                }
            ]
        };
    }

    /**
     * Initialize seed data in localStorage if not already present
     */
    function init() {
        const defaults = getDefaultData();
        if (!localStorage.getItem(KEYS.EMPLOYEES)) {
            localStorage.setItem(KEYS.EMPLOYEES, JSON.stringify(defaults.employees));
        }
        if (!localStorage.getItem(KEYS.ATTENDANCE)) {
            localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(defaults.attendance));
        }
        if (!localStorage.getItem(KEYS.LEAVES)) {
            localStorage.setItem(KEYS.LEAVES, JSON.stringify(defaults.leaves));
        }
        if (!localStorage.getItem(KEYS.PAYROLL)) {
            localStorage.setItem(KEYS.PAYROLL, JSON.stringify(defaults.payroll));
        }
        if (!localStorage.getItem(KEYS.FEEDBACK)) {
            localStorage.setItem(KEYS.FEEDBACK, JSON.stringify(defaults.feedback));
        }
        if (!localStorage.getItem(KEYS.COMPLAINTS)) {
            localStorage.setItem(KEYS.COMPLAINTS, JSON.stringify(defaults.complaints));
        }
    }

    /**
     * Safe JSON parser wrapper
     */
    function getList(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error(`Error reading ${key} from localStorage:`, e);
            return [];
        }
    }

    function saveList(key, list) {
        try {
            localStorage.setItem(key, JSON.stringify(list));
            return true;
        } catch (e) {
            console.error(`Error saving ${key} to localStorage:`, e);
            return false;
        }
    }

    /**
     * Unique ID generation helpers
     */
    function generateEmployeeId() {
        const employees = getList(KEYS.EMPLOYEES);
        let maxNum = 120124;
        employees.forEach(e => {
            const match = (e.id || '').match(/EMP(\d+)/i);
            if (match) {
                const num = parseInt(match[1], 10);
                if (num > maxNum) maxNum = num;
            }
        });
        return `EMP${maxNum + 1}`;
    }

    function generateId(prefix) {
        return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    /**
     * Reset all demo data to default initial state
     */
    function resetDemoData() {
        const defaults = getDefaultData();
        localStorage.setItem(KEYS.EMPLOYEES, JSON.stringify(defaults.employees));
        localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(defaults.attendance));
        localStorage.setItem(KEYS.LEAVES, JSON.stringify(defaults.leaves));
        localStorage.setItem(KEYS.PAYROLL, JSON.stringify(defaults.payroll));
        localStorage.setItem(KEYS.FEEDBACK, JSON.stringify(defaults.feedback));
        localStorage.setItem(KEYS.COMPLAINTS, JSON.stringify(defaults.complaints));
    }

    // Auto-init on load
    init();

    return {
        KEYS,
        getTodayString,
        getList,
        saveList,
        generateEmployeeId,
        generateId,
        resetDemoData,

        // Specific Entity Helpers
        getEmployees: () => getList(KEYS.EMPLOYEES),
        saveEmployees: (list) => saveList(KEYS.EMPLOYEES, list),

        getAttendance: () => getList(KEYS.ATTENDANCE),
        saveAttendance: (list) => saveList(KEYS.ATTENDANCE, list),

        getLeaves: () => getList(KEYS.LEAVES),
        saveLeaves: (list) => saveList(KEYS.LEAVES, list),

        getPayroll: () => getList(KEYS.PAYROLL),
        savePayroll: (list) => saveList(KEYS.PAYROLL, list),

        getFeedback: () => getList(KEYS.FEEDBACK),
        saveFeedback: (list) => saveList(KEYS.FEEDBACK, list),

        getComplaints: () => getList(KEYS.COMPLAINTS),
        saveComplaints: (list) => saveList(KEYS.COMPLAINTS, list)
    };
})();

/* =============================================================================
   ES6 CLASSES & DOMAIN ENTITIES (OOP IN JAVASCRIPT)
   ============================================================================= */

/**
 * Class representing an Employee
 * Demonstrates: ES6 Classes, getters, methods, default parameters, destructuring,
 * operators (arithmetic, ternary, nullish coalescing, optional chaining).
 */
class Employee {
    constructor({
        id,
        name,
        email,
        phone = '+1 (555) 000-0000',
        department = 'Team Projects',
        designation = 'Staff Member',
        joiningDate = '',
        basicSalary = 3000,
        status = 'Full-time',
        password = 'emp123',
        leaveBalance = { annual: 18, sick: 10, casual: 6 }
    } = {}) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.phone = phone ?? '+1 (555) 000-0000';
        this.department = department;
        this.designation = designation;
        this.joiningDate = joiningDate || HRMSStorage.getTodayString();
        this.basicSalary = Number(basicSalary) || 0;
        this.status = status;
        this.password = password;
        this.leaveBalance = { ...leaveBalance };
    }

    // ES6 Getter: Initials (e.g. "Hazel Nutt" -> "HN")
    get initials() {
        if (!this.name) return 'EM';
        const parts = this.name.trim().split(/\s+/);
        return parts.length > 1
            ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
            : parts[0].slice(0, 2).toUpperCase();
    }

    // ES6 Getter: Formatted Salary string
    get formattedSalary() {
        return `$${this.basicSalary.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    // ES6 Getter: Status indicator boolean
    get isFullTime() {
        return this.status === 'Full-time';
    }

    // Method: Check leave balance availability
    hasSufficientLeave(type, days) {
        const available = this.leaveBalance?.[type] ?? 0;
        return available >= days;
    }

    // Method: Deduct leave balance
    deductLeave(type, days) {
        if (this.hasSufficientLeave(type, days)) {
            this.leaveBalance[type] -= days;
            return true;
        }
        return false;
    }

    // Serialize to standard plain JSON object for localStorage
    toRawObject() {
        return {
            id: this.id,
            name: this.name,
            email: this.email,
            phone: this.phone,
            department: this.department,
            designation: this.designation,
            joiningDate: this.joiningDate,
            basicSalary: this.basicSalary,
            status: this.status,
            password: this.password,
            leaveBalance: { ...this.leaveBalance }
        };
    }

    // Static Factory Method
    static fromJSON(raw) {
        return new Employee(raw);
    }
}

/**
 * Class representing an Attendance Punch
 * Demonstrates: ES6 Class, duration calculation, array destructuring, arithmetic operators.
 */
class AttendanceRecord {
    constructor({
        id,
        employeeId,
        employeeName,
        date,
        checkIn = '--:--',
        checkOut = '--:--',
        status = 'Present',
        hours = 0
    } = {}) {
        this.id = id;
        this.employeeId = employeeId;
        this.employeeName = employeeName;
        this.date = date;
        this.checkIn = checkIn;
        this.checkOut = checkOut;
        this.status = status;
        this.hours = hours || AttendanceRecord.computeHours(checkIn, checkOut);
    }

    static computeHours(inTime, outTime) {
        if (!inTime || !outTime || inTime === '--:--' || outTime === '--:--') return 0;
        const [inH, inM] = inTime.split(':').map(Number);
        const [outH, outM] = outTime.split(':').map(Number);
        const diffMinutes = (outH * 60 + outM) - (inH * 60 + inM);
        return diffMinutes > 0 ? parseFloat((diffMinutes / 60).toFixed(1)) : 0;
    }
}

/**
 * Class for Mathematical Payroll Calculations
 * Demonstrates: Pure static methods, arithmetic operators (+, -, *, /), object spread.
 */
class PayrollCalculator {
    static calculate(basicSalary) {
        const basic = parseFloat(basicSalary) || 0;
        const hra = parseFloat((basic * 0.40).toFixed(2));
        const allowances = parseFloat((basic * 0.20).toFixed(2));
        const gross = parseFloat((basic + hra + allowances).toFixed(2));
        const pf = parseFloat((basic * 0.12).toFixed(2));
        const tax = parseFloat((basic * 0.10).toFixed(2));
        const deductions = parseFloat((pf + tax).toFixed(2));
        const netSalary = parseFloat((gross - deductions).toFixed(2));

        return {
            basic,
            basicSalary: basic,
            hra,
            allowances,
            specialAllowance: allowances,
            gross,
            grossSalary: gross,
            pf,
            pfDeduction: pf,
            tax,
            taxDeduction: tax,
            incomeTax: tax,
            deductions,
            totalDeductions: deductions,
            netSalary
        };
    }
}

/**
 * Class for Data Validation Constraints
 * Demonstrates: Regular expressions, Set collection, logical & comparison operators.
 */
class HRMSValidator {
    static validateEmployee(data, existingEmployees = [], options = {}) {
        const { name, id, password, email, phone, basicSalary, designation, joiningDate } = data;
        const { isEdit = false, currentId = null } = options;

        // 1. Name constraint (2-50 chars, letters & spaces only)
        const nameRegex = /^[A-Za-z\s.'-]{2,50}$/;
        if (!name || !nameRegex.test(name.trim())) {
            return { isValid: false, field: 'name', error: 'Full Name must be 2-50 characters (letters, spaces, dots, apostrophes or hyphens only).' };
        }

        // 2. ID constraint
        const idRegex = /^EMP[0-9]{3,8}$/i;
        if (!isEdit && id && !idRegex.test(id.trim())) {
            return { isValid: false, field: 'id', error: 'Employee ID must start with "EMP" followed by 3-8 digits (e.g. EMP120130).' };
        }

        // Check ID uniqueness (Create only)
        if (!isEdit && id && existingEmployees.some(e => e.id.toUpperCase() === id.trim().toUpperCase())) {
            return { isValid: false, field: 'id', error: `Employee ID "${id}" is already taken. Please choose a unique ID.` };
        }

        // 3. Password constraint (min 6 chars when provided; required on create)
        if ((!isEdit && (!password || password.trim().length < 6)) || (isEdit && password && password.trim().length < 6)) {
            return { isValid: false, field: 'password', error: 'Login Password must be at least 6 characters long.' };
        }

        // 4. Email format & uniqueness
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!email || !emailRegex.test(email.trim())) {
            return { isValid: false, field: 'email', error: 'Please enter a valid email address (e.g. name@company.com).' };
        }
        if (existingEmployees.some(e => (!currentId || e.id !== currentId) && e.email && e.email.toLowerCase() === email.trim().toLowerCase())) {
            return { isValid: false, field: 'email', error: `Email address "${email}" is already registered to another employee.` };
        }

        // 5. Phone constraint (required, 10-15 digits)
        const phoneDigits = (phone || '').replace(/\D/g, '');
        if (!phone || phoneDigits.length < 10 || phoneDigits.length > 15) {
            return { isValid: false, field: 'phone', error: 'Phone number is required and must contain 10 to 15 digits.' };
        }

        // 6. Designation constraint
        if (!designation || designation.trim().length < 2) {
            return { isValid: false, field: 'designation', error: 'Designation / Role is required (at least 2 characters).' };
        }

        // 7. Salary constraint ($500 - $1,000,000)
        const salaryNum = parseFloat(basicSalary);
        if (isNaN(salaryNum) || salaryNum < 500 || salaryNum > 1000000) {
            return { isValid: false, field: 'salary', error: 'Monthly Basic Salary must be between $500.00 and $1,000,000.00.' };
        }

        // 8. Joining date constraint
        if (!joiningDate) {
            return { isValid: false, field: 'joiningDate', error: 'Please select a valid joining date.' };
        }

        return { isValid: true };
    }
}

/**
 * Class for Asynchronous Operations & Simulated Latency
 * Demonstrates: Asynchronous Programming (Promises, async/await, setTimeout).
 */
class AsyncHRMSService {
    /**
     * Creates an asynchronous delay Promise
     * @param {number} ms 
     * @returns {Promise<void>}
     */
    static delay(ms = 250) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /**
     * Asynchronously saves an employee with simulated network/persistence latency
     * @param {Object} employeeData 
     * @returns {Promise<Employee>}
     */
    static async saveEmployeeAsync(employeeData) {
        // Simulate network / database write latency
        await AsyncHRMSService.delay(200);
        return new Employee(employeeData);
    }

    /**
     * Asynchronously generates payroll report with simulated calculation latency
     * @param {Object} employee 
     * @param {string} monthYear 
     * @returns {Promise<Object>}
     */
    static async generatePayrollAsync(employee, monthYear) {
        await AsyncHRMSService.delay(150);
        const calc = PayrollCalculator.calculate(employee.basicSalary);
        return {
            id: `PAY-${monthYear.replace(/\s+/g, '')}-${employee.id}`,
            employeeId: employee.id,
            employeeName: employee.name,
            designation: employee.designation,
            department: employee.department,
            monthYear,
            ...calc,
            status: 'Disbursed'
        };
    }
}

// Attach to window and HRMSStorage for global access
if (typeof window !== 'undefined') {
    window.Employee = Employee;
    window.AttendanceRecord = AttendanceRecord;
    window.PayrollCalculator = PayrollCalculator;
    window.HRMSValidator = HRMSValidator;
    window.AsyncHRMSService = AsyncHRMSService;
    window.HRMSStorage = HRMSStorage;
}
HRMSStorage.Employee = Employee;
HRMSStorage.AttendanceRecord = AttendanceRecord;
HRMSStorage.PayrollCalculator = PayrollCalculator;
HRMSStorage.HRMSValidator = HRMSValidator;
HRMSStorage.AsyncHRMSService = AsyncHRMSService;
