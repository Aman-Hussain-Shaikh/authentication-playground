const express = require('express');
const auth = require('basic-auth');

const app = express();
const PORT = 3000;

// ============================================
// HARDCODED USERS (NO DATABASE - LOCAL TESTING)
// ============================================
const users = {
    'admin': { 
        password: 'admin123', 
        role: 'admin',
        name: 'Administrator'
    },
    'aman': { 
        password: 'aman123', 
        role: 'user',
        name: 'Aman Hussain'
    },
    'john': { 
        password: 'doe123', 
        role: 'editor',
        name: 'John Doe'
    },
    'guest': { 
        password: 'guest123', 
        role: 'viewer',
        name: 'Guest User'
    }
};

// ============================================
// BASIC AUTHENTICATION MIDDLEWARE
// ============================================
const basicAuth = (req, res, next) => {
    // Get credentials from Authorization header
    const credentials = auth(req);
    
    // If no credentials or invalid
    if (!credentials || 
        !users[credentials.name] || 
        users[credentials.name].password !== credentials.pass) {
        
        // Send 401 with WWW-Authenticate header - THIS TRIGGERS BROWSER POPUP
        res.status(401).setHeader('WWW-Authenticate', 'Basic realm="Local Test Server"');
        return res.end('❌ Access Denied - Valid credentials required');
    }
    
    // Attach user to request (remove password)
    req.user = {
        username: credentials.name,
        role: users[credentials.name].role,
        name: users[credentials.name].name
    };
    
    console.log(`✅ Authenticated: ${req.user.username} (${req.user.role})`);
    next();
};

// ============================================
// ROLE-BASED AUTHORIZATION MIDDLEWARE
// ============================================
const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Not authenticated' });
        }
        
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'Access Denied - Insufficient permissions',
                yourRole: req.user.role,
                requiredRoles: allowedRoles
            });
        }
        
        next();
    };
};

// ============================================
// PUBLIC ROUTE - NO AUTH REQUIRED
// ============================================
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Basic Auth + RBAC Demo</title>
            <style>
                body { font-family: Arial; max-width: 900px; margin: 40px auto; padding: 20px; }
                .card { border: 1px solid #ddd; border-radius: 8px; padding: 20px; margin: 20px 0; }
                .admin { border-left: 4px solid #dc3545; }
                .editor { border-left: 4px solid #28a745; }
                .user { border-left: 4px solid #007bff; }
                table { border-collapse: collapse; width: 100%; }
                th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
                th { background-color: #f2f2f2; }
                .btn { display: inline-block; padding: 10px 20px; margin: 5px; text-decoration: none; 
                       border-radius: 4px; color: white; }
                .btn-primary { background: #007bff; }
                .btn-danger { background: #dc3545; }
                .btn-success { background: #28a745; }
                .btn-warning { background: #ffc107; color: black; }
            </style>
        </head>
        <body>
            <h1>🔐 HTTP Basic Authentication + Role-Based Access Control</h1>
            
            <div class="card">
                <h2>📋 Test Credentials (Copy & Use)</h2>
                <table>
                    <tr><th>Username</th><th>Password</th><th>Role</th><th>Access Level</th></tr>
                    <tr><td>admin</td><td>admin123</td><td>👑 Admin</td><td>Full access (Create, Read, Update, Delete)</td></tr>
                    <tr><td>john</td><td>doe123</td><td>✏️ Editor</td><td>Edit content, but cannot delete</td></tr>
                    <tr><td>aman</td><td>aman123</td><td>👤 User</td><td>View only</td></tr>
                    <tr><td>guest</td><td>guest123</td><td>👁️ Viewer</td><td>Limited view access</td></tr>
                </table>
            </div>

            <div class="card">
                <h2>🧪 Test Protected Routes</h2>
                <p><strong>Note:</strong> Browser will show login popup when you click these links</p>
                
                <h3>🔓 Public Routes (No Login):</h3>
                <a href="/public" class="btn btn-success">Public Info</a>
                
                <h3>🔒 Protected Routes (Login Required):</h3>
                <a href="/profile" class="btn btn-primary">View Profile (Any User)</a>
                <a href="/dashboard" class="btn btn-primary">Dashboard (Any User)</a>
                
                <h3>👑 Role-Specific Routes:</h3>
                <a href="/admin" class="btn btn-danger">Admin Panel (Admin Only)</a>
                <a href="/editor" class="btn btn-warning">Editor Area (Editor+Admin)</a>
                <a href="/users" class="btn btn-primary">User List (Admin Only)</a>
            </div>
        </body>
        </html>
    `);
});

// ============================================
// PUBLIC ROUTES - NO AUTH
// ============================================
app.get('/public', (req, res) => {
    res.json({
        message: 'This is public information - no login required',
        timestamp: new Date()
    });
});

// ============================================
// PROTECTED ROUTES - AUTHENTICATION REQUIRED
// ============================================

// 1. ANY AUTHENTICATED USER (No role restriction)
app.get('/profile', basicAuth, (req, res) => {
    res.json({
        success: true,
        message: 'Your Profile',
        user: req.user,
        authMethod: 'HTTP Basic Authentication',
        permissions: getPermissions(req.user.role)
    });
});

app.get('/dashboard', basicAuth, (req, res) => {
    res.json({
        success: true,
        message: `${req.user.role} Dashboard`,
        user: req.user,
        stats: {
            visits: 42,
            lastLogin: new Date().toISOString()
        }
    });
});

// 2. ADMIN ONLY ROUTE
app.get('/admin', basicAuth, authorize('admin'), (req, res) => {
    res.json({
        success: true,
        message: '👑 Admin Control Panel',
        user: req.user,
        permissions: ['create', 'read', 'update', 'delete', 'manage_users'],
        systemInfo: {
            server: 'Local Test Server',
            port: PORT,
            nodeVersion: process.version
        }
    });
});

// 3. EDITOR + ADMIN ROUTE
app.get('/editor', basicAuth, authorize('admin', 'editor'), (req, res) => {
    res.json({
        success: true,
        message: '✏️ Content Management',
        user: req.user,
        permissions: req.user.role === 'admin' ? 'Full access' : 'Edit only',
        pendingArticles: [
            { id: 1, title: 'HTTP Basic Auth Guide', status: 'draft' },
            { id: 2, title: 'RBAC Implementation', status: 'review' }
        ]
    });
});

// 4. VIEW USER LIST (Admin only)
app.get('/users', basicAuth, authorize('admin'), (req, res) => {
    // Return user list WITHOUT passwords
    const userList = Object.entries(users).map(([username, data]) => ({
        username,
        role: data.role,
        name: data.name
    }));
    
    res.json({
        success: true,
        users: userList,
        total: userList.length
    });
});

// 5. DEMO ROUTE - Shows role-based access in action
app.get('/demo-access', basicAuth, (req, res) => {
    const accessMatrix = {
        '/public': ['✅ Everyone'],
        '/profile': ['✅ All authenticated users'],
        '/dashboard': ['✅ All authenticated users'],
        '/editor': ['✅ Admin', '✅ Editor', '❌ User', '❌ Viewer'],
        '/admin': ['✅ Admin', '❌ Editor', '❌ User', '❌ Viewer'],
        '/users': ['✅ Admin', '❌ Editor', '❌ User', '❌ Viewer']
    };
    
    res.json({
        yourRole: req.user.role,
        accessMatrix: accessMatrix,
        yourAccess: {
            '/editor': ['admin', 'editor'].includes(req.user.role),
            '/admin': req.user.role === 'admin',
            '/users': req.user.role === 'admin'
        }
    });
});

// Helper function to get permissions based on role
function getPermissions(role) {
    const permissions = {
        'admin': ['create', 'read', 'update', 'delete', 'manage_users', 'configure_system'],
        'editor': ['create', 'read', 'update'],
        'user': ['read'],
        'viewer': ['read_limited']
    };
    return permissions[role] || [];
}

// ============================================
// ERROR HANDLING
// ============================================
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something broke!' });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, () => {
    console.clear();
    console.log(`
    ╔══════════════════════════════════════════════════════════╗
    ║                                                          ║
    ║   🔐 HTTP BASIC AUTH + ROLE-BASED ACCESS CONTROL        ║
    ║                                                          ║
    ║   📍 Server: http://localhost:${PORT}                       ║
    ║                                                          ║
    ║   👥 TEST CREDENTIALS:                                  ║
    ║   ──────────────────────────────────────────────────   ║
    ║   admin : admin123  (👑 Administrator)                  ║
    ║   john  : doe123    (✏️ Editor)                         ║
    ║   aman  : aman123   (👤 User)                           ║
    ║   guest : guest123  (👁️ Viewer)                         ║
    ║                                                          ║
    ║   📋 TEST ROUTES:                                       ║
    ║   ──────────────────────────────────────────────────   ║
    ║   🔓 /public     - No login required                   ║
    ║   🔒 /profile    - Any authenticated user              ║
    ║   🔒 /dashboard  - Any authenticated user              ║
    ║   🔒 /editor     - Admin + Editor only                 ║
    ║   🔒 /admin      - Admin only                          ║
    ║   🔒 /users      - Admin only                          ║
    ║   🔒 /demo-access- See your permissions                ║
    ║                                                          ║
    ╚══════════════════════════════════════════════════════════╝
    `);
});