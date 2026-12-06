
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { calculateQuizScore } = require('./scoring');
const { createHash, randomBytes, timingSafeEqual } = require('crypto');

const app = express();
const PORT = process.env.PORT || 7000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin';
const ADMIN_SESSION_COOKIE = 'admin_session';
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const adminSessions = new Map();
const failedAdminLogins = new Map();

function getAdminSession(req) {
    const cookieHeader = req.headers.cookie || '';
    const match = cookieHeader.match(/(?:^|;\s*)admin_session=([a-f0-9]+)/);
    if (!match) return null;

    const session = adminSessions.get(match[1]);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
        adminSessions.delete(match[1]);
        return null;
    }
    return match[1];
}

function isAdminAuthenticated(req) {
    return Boolean(getAdminSession(req));
}

function requireAdmin(req, res, next) {
    if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ error: 'Admin sign-in required' });
    }
    next();
}

function passwordMatches(suppliedPassword, configuredPassword) {
    const suppliedDigest = createHash('sha256').update(suppliedPassword).digest();
    const configuredDigest = createHash('sha256').update(configuredPassword).digest();
    return timingSafeEqual(suppliedDigest, configuredDigest);
}

function createAdminSession(req, res) {
    const sessionToken = randomBytes(32).toString('hex');
    adminSessions.set(sessionToken, { expiresAt: Date.now() + ADMIN_SESSION_TTL_MS });

    const cookieParts = [
        `${ADMIN_SESSION_COOKIE}=${sessionToken}`,
        'HttpOnly',
        'SameSite=Strict',
        'Path=/',
        `Max-Age=${Math.floor(ADMIN_SESSION_TTL_MS / 1000)}`
    ];
    if (process.env.NODE_ENV === 'production' || req.secure) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));
}

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

app.use((req, res, next) => {
    let requestPath = req.path;
    try {
        requestPath = decodeURIComponent(requestPath);
    } catch {
        return res.status(400).send('Invalid path');
    }

    if (/^\/admin(?:\.html| copy(?: [23])?\.html)$/i.test(requestPath) && !isAdminAuthenticated(req)) {
        return res.redirect('/admin');
    }
    next();
});

app.use((req, res, next) => {
    const requestPath = req.path;
    const protectedPrefixes = [
        '/api/subjects',
        '/api/subject',
        '/api/submissions',
        '/api/users',
        '/api/exam-names',
        '/api/modules'
    ];
    const protectedAdminData = protectedPrefixes.some(prefix =>
        requestPath === prefix || requestPath.startsWith(`${prefix}/`)
    );
    const isNoticeMutation = (requestPath === '/api/notices' || requestPath.startsWith('/api/notices/'))
        && !['GET', 'HEAD', 'OPTIONS'].includes(req.method);

    if (protectedAdminData || isNoticeMutation) {
        return requireAdmin(req, res, next);
    }
    next();
});

app.use(express.static('public'));

app.get('/api/admin/session', (req, res) => {
    res.json({ authenticated: isAdminAuthenticated(req), configured: true });
});

app.post('/api/admin/login', (req, res) => {
    const clientAddress = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const previousAttempts = failedAdminLogins.get(clientAddress);
    if (previousAttempts && previousAttempts.lockedUntil > now) {
        const retrySeconds = Math.ceil((previousAttempts.lockedUntil - now) / 1000);
        res.setHeader('Retry-After', retrySeconds);
        return res.status(429).json({ error: 'Too many failed attempts. Try again later.' });
    }
    if (previousAttempts && previousAttempts.lockedUntil <= now) {
        failedAdminLogins.delete(clientAddress);
    }

    const suppliedPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!passwordMatches(suppliedPassword, ADMIN_PASSWORD)) {
        const attempts = (failedAdminLogins.get(clientAddress)?.attempts || 0) + 1;
        failedAdminLogins.set(clientAddress, {
            attempts,
            lockedUntil: attempts >= 5 ? now + 15 * 60 * 1000 : 0
        });
        return res.status(401).json({ error: 'Incorrect admin password.' });
    }

    failedAdminLogins.delete(clientAddress);
    createAdminSession(req, res);
    res.json({ success: true });
});

app.post('/api/admin/logout', (req, res) => {
    const sessionToken = getAdminSession(req);
    if (sessionToken) adminSessions.delete(sessionToken);

    const cookieParts = [`${ADMIN_SESSION_COOKIE}=`, 'HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=0'];
    if (process.env.NODE_ENV === 'production' || req.secure) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    res.json({ success: true });
});

// Data storage
const SUBJECTS_DIR = 'subjects';
const SUBMISSIONS_FILE = 'submissions.json';
const NOTICES_FILE = 'notices.json';
const USERS_FILE = 'users.json';

// Initialize data files if they don't exist
async function initializeData() {
    try {
        // Create subjects directory if it doesn't exist
        try {
            await fs.access(SUBJECTS_DIR);
        } catch {
            await fs.mkdir(SUBJECTS_DIR);
        }

        // Create default subjects if they don't exist
  
        // Check if submissions file exists
        try {
            await fs.access(SUBMISSIONS_FILE);
        } catch {
            // Create empty submissions file
            await fs.writeFile(SUBMISSIONS_FILE, JSON.stringify([], null, 2));
        }

        // Check if notices file exists
        try {
            await fs.access(NOTICES_FILE);
        } catch {
            // Create default notices file
            const defaultNotices = [
                {
                    "id": "1",
                    "title": "SSC CGL 2025 Tier 1 Exam Date Announced",
                    "content": "Check your admit card for the upcoming SSC CGL 2025 Tier 1 examination.",
                    "link": "https://ssc.nic.in",
                    "date": "2025-01-15",
                    "priority": "high",
                    "active": true
                },
                {
                    "id": "2", 
                    "title": "New batch for Banking PO starts from 15th August 2025",
                    "content": "Enroll now for our comprehensive Banking PO preparation course.",
                    "link": "https://ibps.in",
                    "date": "2025-01-10",
                    "priority": "medium",
                    "active": true
                }
            ];
            await fs.writeFile(NOTICES_FILE, JSON.stringify(defaultNotices, null, 2));
        }
    } catch (error) {
        console.error('Error initializing data:', error);
    }
}

// Admin Panel Routes
app.get('/admin', (req, res) => {
    const page = isAdminAuthenticated(req) ? 'admin.html' : 'admin-login.html';
    res.sendFile(path.join(__dirname, 'public', page));
});

// Get all available subjects
app.get('/api/subjects', async (req, res) => {
    try {
        const subjects = [];
        
        // Function to recursively scan directories
        async function scanDirectory(dirPath, relativePath = '') {
            const items = await fs.readdir(dirPath);
            
            for (const item of items) {
                const fullPath = path.join(dirPath, item);
                const relativeItemPath = relativePath ? path.join(relativePath, item) : item;
                const stats = await fs.stat(fullPath);
                
                if (stats.isDirectory()) {
                    // Recursively scan subdirectories
                    await scanDirectory(fullPath, relativeItemPath);
                } else if (item.endsWith('.json')) {
                    // Read subject file
                    const data = await fs.readFile(fullPath, 'utf8');
                    const subject = JSON.parse(data);
                    subjects.push({
                        filename: relativeItemPath,
                        name: subject.name,
                        examName: subject.examName || '',
                        module: subject.module || '',
                        numberOfQuestions: subject.numberOfQuestions,
                        timeLimit: subject.timeLimit,
                        correctAnswerPoints: subject.correctAnswerPoints || 1,
                        wrongAnswerPoints: subject.wrongAnswerPoints || 0,
                        wrongAnswerThreshold: subject.wrongAnswerThreshold || 1
                    });
                }
            }
        }
        
        await scanDirectory(SUBJECTS_DIR);
        res.json(subjects);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load subjects' });
    }
});

// Get specific subject configuration
app.get('/api/subject/:filename', async (req, res) => {
    try {
        const { filename } = req.params;
        // Decode the filename to handle URL-encoded characters
        const decodedFilename = decodeURIComponent(filename);
        const filepath = path.join(SUBJECTS_DIR, decodedFilename);
        const data = await fs.readFile(filepath, 'utf8');
        const subject = JSON.parse(data);
        res.json(subject);
    } catch (error) {
        console.error('Error reading subject file:', error);
        res.status(500).json({ error: 'Failed to load subject configuration' });
    }
});

// Update subject configuration
app.post('/api/subject/:filename', async (req, res) => {
    try {
        const { filename } = req.params;
        // Decode the filename to handle URL-encoded characters
        const decodedFilename = decodeURIComponent(filename);
        const { examName, module, numberOfQuestions, timeLimit, correctAnswerPoints, wrongAnswerPoints, wrongAnswerThreshold, questions } = req.body;
        const filepath = path.join(SUBJECTS_DIR, decodedFilename);
        
        // Read existing data to preserve subject name
        const existingData = await fs.readFile(filepath, 'utf8');
        const existingSubject = JSON.parse(existingData);
        
        // Check if exam name has changed and we need to move the file
        const newExamName = examName || existingSubject.examName || '';
        const oldExamName = existingSubject.examName || '';
        
        let newFilepath = filepath;
        let newFilename = decodedFilename;
        
        if (newExamName !== oldExamName && newExamName.trim()) {
            // Exam name has changed, need to move the file
            const newTargetDir = path.join(SUBJECTS_DIR, newExamName.trim());
            const newFilenameOnly = path.basename(decodedFilename);
            
            // Create new directory if it doesn't exist
            try {
                await fs.access(newTargetDir);
            } catch {
                await fs.mkdir(newTargetDir, { recursive: true });
            }
            
            newFilepath = path.join(newTargetDir, newFilenameOnly);
            newFilename = path.join(newExamName.trim(), newFilenameOnly);
        }
        
        const subject = {
            name: existingSubject.name,
            examName: newExamName,
            module: module || existingSubject.module || '',
            numberOfQuestions: parseInt(numberOfQuestions),
            timeLimit: parseInt(timeLimit),
            correctAnswerPoints: parseInt(correctAnswerPoints, 10) || existingSubject.correctAnswerPoints || 1,
            wrongAnswerPoints: Number.isFinite(Number(wrongAnswerPoints))
                ? Math.max(0, Number(wrongAnswerPoints))
                : existingSubject.wrongAnswerPoints || 0,
            wrongAnswerThreshold: Math.max(1, parseInt(wrongAnswerThreshold, 10) || existingSubject.wrongAnswerThreshold || 1),
            questions: questions
        };
        
        // Write to new location if moved
        await fs.writeFile(newFilepath, JSON.stringify(subject, null, 2));
        
        // Delete old file if moved
        if (newFilepath !== filepath) {
            await fs.unlink(filepath);
        }
        
        res.json({ success: true, message: 'Subject configuration updated successfully', filename: newFilename });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update subject configuration' });
    }
});

// Create new subject
app.post('/api/subject', async (req, res) => {
    try {
        const { name, examName, module, numberOfQuestions, timeLimit, correctAnswerPoints, wrongAnswerPoints, wrongAnswerThreshold, questions } = req.body;

        // Ensure examName is provided before proceeding
        if (!examName || !examName.trim()) {
            return res.status(400).json({ error: 'Exam name is required' });
        }

        const filename = `${name.toLowerCase().replace(/\s+/g, '_')}.json`;
        
        // Create exam folder inside SUBJECTS_DIR if it doesn't exist
        const targetDir = path.join(SUBJECTS_DIR, examName.trim());

        // Check if exam folder exists, create it if it doesn't
        try {
            await fs.access(targetDir);
        } catch {
            await fs.mkdir(targetDir, { recursive: true });
        }

        // Determine the file path inside the exam folder
        const filepath = path.join(targetDir, filename);

        // Check if the file already exists in the exam folder
        try {
            await fs.access(filepath);
            return res.status(400).json({ error: 'Subject file already exists for this exam' });
        } catch (err) {
            // File doesn't exist, proceed with creating it
        }

        // Create the subject object
        const subject = {
            name: name,
            examName: examName,
            module: module || '',
            numberOfQuestions: parseInt(numberOfQuestions),
            timeLimit: parseInt(timeLimit),
            correctAnswerPoints: parseInt(correctAnswerPoints) || 1,
            wrongAnswerPoints: Number.isFinite(Number(wrongAnswerPoints))
                ? Math.max(0, Number(wrongAnswerPoints))
                : 0,
            wrongAnswerThreshold: Math.max(1, parseInt(wrongAnswerThreshold, 10) || 1),
            questions: questions
        };

        // Write the subject data to the file
        await fs.writeFile(filepath, JSON.stringify(subject, null, 2));

        res.json({
            success: true,
            message: 'Subject created successfully',
            filename: path.join(examName.trim(), filename) // Return the relative path inside the exam folder
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create subject' });
    }
});


// Delete subject
app.delete('/api/subject/:filename', async (req, res) => {
    try {
        const { filename } = req.params;
        // Decode the filename to handle URL-encoded characters
        const decodedFilename = decodeURIComponent(filename);
        const filepath = path.join(SUBJECTS_DIR, decodedFilename);
        console.log(filepath)
        await fs.unlink(filepath);
        
        // Check if the directory is now empty and remove it if so
        const dirPath = path.dirname(filepath);
        try {
            const remainingFiles = await fs.readdir(dirPath);
            if (remainingFiles.length === 0 && dirPath !== SUBJECTS_DIR) {
                await fs.rmdir(dirPath);
            }
        } catch (error) {
            // Directory doesn't exist or other error, ignore
        }
        
        res.json({ success: true, message: 'Subject deleted successfully' });
    } catch (error) {
        console.error('Error deleting subject file:', error);
        res.status(500).json({ error: 'Failed to delete subject' });
    }
});

app.get('/api/submissions', async (req, res) => {
    try {
        const submissionsData = await fs.readFile(SUBMISSIONS_FILE, 'utf8');
        const submissions = JSON.parse(submissionsData);
        res.json(submissions);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load submissions' });
    }
});

// Subject selection page
app.get('/subject', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'subject.html'));
});

// Test page
app.get('/test', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'test_subject_flow.html'));
});

// Notice Board API Routes
app.get('/api/notices', async (req, res) => {
    try {
        const noticesData = await fs.readFile(NOTICES_FILE, 'utf8');
        const notices = JSON.parse(noticesData);
        res.json(notices);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load notices' });
    }
});

app.post('/api/notices', async (req, res) => {
    try {
        const { title, content, priority, date, active } = req.body;
        
        // Read existing notices
        const noticesData = await fs.readFile(NOTICES_FILE, 'utf8');
        const notices = JSON.parse(noticesData);
        
        // Generate new ID
        const newId = (notices.length + 1).toString();
        
        // Create new notice
        const newNotice = {
            id: newId,
            title,
            content,
            link: link || '',
            priority,
            date,
            active: active || false
        };
        
        // Add to notices
        notices.push(newNotice);
        
        // Save updated notices
        await fs.writeFile(NOTICES_FILE, JSON.stringify(notices, null, 2));
        
        res.json({ success: true, message: 'Notice added successfully', notice: newNotice });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add notice' });
    }
});

app.put('/api/notices/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, content, link, priority, date, active } = req.body;
        
        // Read existing notices
        const noticesData = await fs.readFile(NOTICES_FILE, 'utf8');
        let notices = JSON.parse(noticesData);
        
        // Find and update the notice
        const noticeIndex = notices.findIndex(notice => notice.id === id);
        
        if (noticeIndex === -1) {
            return res.status(404).json({ error: 'Notice not found' });
        }
        
        // Update the notice
        notices[noticeIndex] = {
            ...notices[noticeIndex],
            title,
            content,
            link: link || '',
            priority,
            date,
            active: active || false
        };
        
        // Save updated notices
        await fs.writeFile(NOTICES_FILE, JSON.stringify(notices, null, 2));
        
        res.json({ success: true, message: 'Notice updated successfully', notice: notices[noticeIndex] });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update notice' });
    }
});

app.delete('/api/notices/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Read existing notices
        const noticesData = await fs.readFile(NOTICES_FILE, 'utf8');
        let notices = JSON.parse(noticesData);
        
        // Remove notice with matching ID
        notices = notices.filter(notice => notice.id !== id);
        
        // Save updated notices
        await fs.writeFile(NOTICES_FILE, JSON.stringify(notices, null, 2));
        
        res.json({ success: true, message: 'Notice deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete notice' });
    }
});

// Exam Names API Routes
const EXAM_NAMES_FILE = 'exam-names.json';

// Get all exam names
app.get('/api/exam-names', async (req, res) => {
    try {
        try {
            const examNamesData = await fs.readFile(EXAM_NAMES_FILE, 'utf8');
            const examNames = JSON.parse(examNamesData);
            res.json(examNames);
        } catch {
            // If file doesn't exist, create with default exam names
            const defaultExamNames = [
                { id: '1', title: 'SSC CGL Tier 1', description: 'Staff Selection Commission Combined Graduate Level Tier 1' },
                { id: '2', title: 'SSC CGL Tier 2', description: 'Staff Selection Commission Combined Graduate Level Tier 2' },
                { id: '3', title: 'Banking PO', description: 'Banking Probationary Officer' },
                { id: '4', title: 'Railway NTPC', description: 'Railway Non-Technical Popular Categories' }
            ];
            await fs.writeFile(EXAM_NAMES_FILE, JSON.stringify(defaultExamNames, null, 2));
            res.json(defaultExamNames);
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to load exam names' });
    }
});

// Create new exam name
app.post('/api/exam-names', async (req, res) => {
    try {
        const { title, description } = req.body;
        
        // Read existing exam names
        let examNames = [];
        try {
            const examNamesData = await fs.readFile(EXAM_NAMES_FILE, 'utf8');
            examNames = JSON.parse(examNamesData);
        } catch {
            // File doesn't exist, start with empty array
        }
        
        // Generate new ID
        const newId = (examNames.length + 1).toString();
        
        // Create new exam name
        const newExamName = {
            id: newId,
            title,
            description: description || ''
        };
        
        // Add to exam names
        examNames.push(newExamName);
        
        // Save updated exam names
        await fs.writeFile(EXAM_NAMES_FILE, JSON.stringify(examNames, null, 2));
        
        res.json({ success: true, message: 'Exam name added successfully', examName: newExamName });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add exam name' });
    }
});

// Update exam name
app.put('/api/exam-names/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description } = req.body;
        
        // Read existing exam names
        const examNamesData = await fs.readFile(EXAM_NAMES_FILE, 'utf8');
        let examNames = JSON.parse(examNamesData);
        
        // Find and update the exam name
        const examNameIndex = examNames.findIndex(examName => examName.id === id);
        
        if (examNameIndex === -1) {
            return res.status(404).json({ error: 'Exam name not found' });
        }
        
        // Update the exam name
        examNames[examNameIndex] = {
            ...examNames[examNameIndex],
            title,
            description: description || ''
        };
        
        // Save updated exam names
        await fs.writeFile(EXAM_NAMES_FILE, JSON.stringify(examNames, null, 2));
        
        res.json({ success: true, message: 'Exam name updated successfully', examName: examNames[examNameIndex] });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update exam name' });
    }
});

// Delete exam name
app.delete('/api/exam-names/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Read existing exam names
        const examNamesData = await fs.readFile(EXAM_NAMES_FILE, 'utf8');
        let examNames = JSON.parse(examNamesData);
        
        // Remove exam name with matching ID
        examNames = examNames.filter(examName => examName.id !== id);
        
        // Save updated exam names
        await fs.writeFile(EXAM_NAMES_FILE, JSON.stringify(examNames, null, 2));
        
        res.json({ success: true, message: 'Exam name deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete exam name' });
    }
});

// Modules API Routes
const MODULES_FILE = 'modules.json';

// Get all modules
app.get('/api/modules', async (req, res) => {
    try {
        try {
            const modulesData = await fs.readFile(MODULES_FILE, 'utf8');
            const modules = JSON.parse(modulesData);
            res.json(modules);
        } catch {
            // If file doesn't exist, create with default modules
            const defaultModules = [
                { id: '1', title: 'Algebra', description: 'Mathematical operations and equations' },
                { id: '2', title: 'Geometry', description: 'Shapes, sizes, and spatial relationships' },
                { id: '3', title: 'Trigonometry', description: 'Study of triangles and angles' },
                { id: '4', title: 'Calculus', description: 'Study of continuous change' },
                { id: '5', title: 'Cell Biology', description: 'Study of cells and their functions' },
                { id: '6', title: 'Genetics', description: 'Study of heredity and variation' },
                { id: '7', title: 'Organic Chemistry', description: 'Study of carbon compounds' },
                { id: '8', title: 'Inorganic Chemistry', description: 'Study of non-carbon compounds' },
                { id: '9', title: 'Mechanics', description: 'Study of motion and forces' },
                { id: '10', title: 'Thermodynamics', description: 'Study of heat and energy' }
            ];
            await fs.writeFile(MODULES_FILE, JSON.stringify(defaultModules, null, 2));
            res.json(defaultModules);
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to load modules' });
    }
});

// Create new module
app.post('/api/modules', async (req, res) => {
    try {
        const { title, description } = req.body;
        
        // Read existing modules
        let modules = [];
        try {
            const modulesData = await fs.readFile(MODULES_FILE, 'utf8');
            modules = JSON.parse(modulesData);
        } catch {
            // File doesn't exist, start with empty array
        }
        
        // Generate new ID
        const newId = (modules.length + 1).toString();
        
        // Create new module
        const newModule = {
            id: newId,
            title,
            description: description || ''
        };
        
        // Add to modules
        modules.push(newModule);
        
        // Save updated modules
        await fs.writeFile(MODULES_FILE, JSON.stringify(modules, null, 2));
        
        res.json({ success: true, message: 'Module added successfully', module: newModule });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add module' });
    }
});

// Update module
app.put('/api/modules/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description } = req.body;
        
        // Read existing modules
        const modulesData = await fs.readFile(MODULES_FILE, 'utf8');
        let modules = JSON.parse(modulesData);
        
        // Find and update the module
        const moduleIndex = modules.findIndex(module => module.id === id);
        
        if (moduleIndex === -1) {
            return res.status(404).json({ error: 'Module not found' });
        }
        
        // Update the module
        modules[moduleIndex] = {
            ...modules[moduleIndex],
            title,
            description: description || ''
        };
        
        // Save updated modules
        await fs.writeFile(MODULES_FILE, JSON.stringify(modules, null, 2));
        
        res.json({ success: true, message: 'Module updated successfully', module: modules[moduleIndex] });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update module' });
    }
});

// Delete module
app.delete('/api/modules/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Read existing modules
        const modulesData = await fs.readFile(MODULES_FILE, 'utf8');
        let modules = JSON.parse(modulesData);
        
        // Remove module with matching ID
        modules = modules.filter(module => module.id !== id);
        
        // Save updated modules
        await fs.writeFile(MODULES_FILE, JSON.stringify(modules, null, 2));
        
        res.json({ success: true, message: 'Module deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete module' });
    }
});

// Student Quiz Routes
app.get('/quiz', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'quiz.html'));
});

// Direct subject quiz route
app.get('/quiz/:subjectFilename', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'quiz.html'));
});

// Get available exam folders for student selection
app.get('/api/quiz-subjects', async (req, res) => {
    try {
        const items = await fs.readdir(SUBJECTS_DIR);
        const examFolders = [];
        
        for (const item of items) {
            const itemPath = path.join(SUBJECTS_DIR, item);
            const stats = await fs.stat(itemPath);
            
            if (stats.isDirectory()) {
                // Count subjects in this exam folder
                const examFiles = await fs.readdir(itemPath);
                const subjectCount = examFiles.filter(file => file.endsWith('.json')).length;
                
                examFolders.push({
                    examName: item,
                    subjectCount: subjectCount
                });
            }
        }
        
        res.json(examFolders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load exam folders' });
    }
});

// Get subjects within a specific exam folder
app.get('/api/exam-subjects/:examName', async (req, res) => {
    try {
        const { examName } = req.params;
        // Decode the examName to handle URL-encoded characters
        const decodedExamName = decodeURIComponent(examName);
        const examDir = path.join(SUBJECTS_DIR, decodedExamName);
        
        // Check if exam directory exists
        try {
            await fs.access(examDir);
        } catch {
            return res.status(404).json({ error: 'Exam folder not found' });
        }
        
        const files = await fs.readdir(examDir);
        const subjects = [];
        
        for (const file of files) {
            if (file.endsWith('.json')) {
                const filepath = path.join(examDir, file);
                const data = await fs.readFile(filepath, 'utf8');
                const subject = JSON.parse(data);
                subjects.push({
                    filename: path.join(decodedExamName, file),
                    name: subject.name,
                    module: subject.module || '',
                    numberOfQuestions: subject.numberOfQuestions,
                    timeLimit: subject.timeLimit,
                    correctAnswerPoints: subject.correctAnswerPoints || 1,
                    wrongAnswerPoints: subject.wrongAnswerPoints || 0,
                    wrongAnswerThreshold: subject.wrongAnswerThreshold || 1
                });
            }
        }
        
        res.json(subjects);
    } catch (error) {
        console.error('Error loading subjects for exam:', error);
        res.status(500).json({ error: 'Failed to load subjects for exam' });
    }
});

app.get('/api/quiz-config/:filename', async (req, res) => {
    try {
        const { filename } = req.params;
        // Decode the filename to handle URL-encoded characters
        const decodedFilename = decodeURIComponent(filename);
        const filepath = path.join(SUBJECTS_DIR, decodedFilename);
        const data = await fs.readFile(filepath, 'utf8');
        const subject = JSON.parse(data);
        
        // Keep each shuffled question paired with its source index for scoring.
        const selectedQuestions = subject.questions
            .map((question, index) => ({ question, index }))
            .sort(() => Math.random() - 0.5)
            .slice(0, subject.numberOfQuestions);
        
        res.json({
            subjectName: subject.name,
            numberOfQuestions: subject.numberOfQuestions,
            timeLimit: subject.timeLimit,
            correctAnswerPoints: subject.correctAnswerPoints || 1,
            wrongAnswerPoints: subject.wrongAnswerPoints || 0,
            wrongAnswerThreshold: subject.wrongAnswerThreshold || 1,
            questions: selectedQuestions.map(({ question }) => question),
            questionIndices: selectedQuestions.map(({ index }) => index)
        });
    } catch (error) {
        console.error('Error reading subject file:', error);
        res.status(500).json({ error: 'Failed to load quiz configuration' });
    }
});

// Register user endpoint
app.post('/api/register-user', async (req, res) => {
    try {
        const userData = req.body;
        
        // Load existing users
        let users = [];
        try {
            const usersData = await fs.readFile(USERS_FILE, 'utf8');
            users = JSON.parse(usersData);
        } catch (error) {
            // File doesn't exist, start with empty array
        }
        
        // Check if user already exists (by phone number)
        const existingUserIndex = users.findIndex(user => user.phone === userData.phone);
        
        if (existingUserIndex !== -1) {
            // Update existing user
            users[existingUserIndex] = {
                ...users[existingUserIndex],
                name: userData.name,
                lastLogin: new Date().toISOString()
            };
        } else {
            // Add new user
            users.push({
                ...userData,
                lastLogin: new Date().toISOString()
            });
        }
        
        // Save users
        await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
        
        res.json({ success: true, message: 'User registered successfully' });
    } catch (error) {
        console.error('Error registering user:', error);
        res.status(500).json({ success: false, message: 'Failed to register user' });
    }
});

// Get all users endpoint
app.get('/api/users', async (req, res) => {
    try {
        let users = [];
        try {
            const usersData = await fs.readFile(USERS_FILE, 'utf8');
            users = JSON.parse(usersData);
        } catch (error) {
            // File doesn't exist, return empty array
        }
        
        res.json(users);
    } catch (error) {
        console.error('Error loading users:', error);
        res.status(500).json({ success: false, message: 'Failed to load users' });
    }
});

app.post('/api/submit-quiz', async (req, res) => {
    try {
        const { studentName, answers, timeTaken, subjectFilename, questionIndices } = req.body;
        
        // Read existing submissions
        const submissionsData = await fs.readFile(SUBMISSIONS_FILE, 'utf8');
        const submissions = JSON.parse(submissionsData);
        
        // Generate student number (next available number)
        const studentNumber = submissions.length + 1;
        
        // Get subject data
        let subjectName = 'Unknown';
        let score = calculateQuizScore([], [], {});
        try {
            // Decode the subjectFilename to handle URL-encoded characters
            const decodedSubjectFilename = decodeURIComponent(subjectFilename);
            const filepath = path.join(SUBJECTS_DIR, decodedSubjectFilename);
            const data = await fs.readFile(filepath, 'utf8');
            const subject = JSON.parse(data);
            subjectName = subject.name;
            const validQuestionIndices = Array.isArray(questionIndices)
                && Array.isArray(answers)
                && questionIndices.length === answers.length
                && questionIndices.every((index, position) =>
                    Number.isInteger(index)
                    && index >= 0
                    && index < subject.questions.length
                    && questionIndices.indexOf(index) === position
                );
            const questionsForScoring = validQuestionIndices
                ? questionIndices.map(index => subject.questions[index])
                : subject.questions;
            score = calculateQuizScore(questionsForScoring, answers, subject);
        } catch (error) {
            console.error('Error reading subject file:', error);
        }
        
        // Create submission object
        const submission = {
            studentNumber,
            studentName,
            subjectName,
            subjectFilename,
            answers,
            questionIndices,
            timeTaken,
            attemptedCount: score.attemptedCount,
            correctCount: score.correctCount,
            wrongCount: score.wrongCount,
            penaltyCount: score.penaltyCount,
            penaltyPointsDeducted: score.penaltyPointsDeducted,
            totalScore: score.totalScore,
            maxPossibleScore: score.maxPossibleScore,
            submittedAt: new Date().toISOString()
        };
        
        // Add to submissions
        submissions.push(submission);
        
        // Save updated submissions
        await fs.writeFile(SUBMISSIONS_FILE, JSON.stringify(submissions, null, 2));
        
        res.json({ 
            success: true, 
            studentNumber,
            attemptedCount: score.attemptedCount,
            correctCount: score.correctCount,
            wrongCount: score.wrongCount,
            penaltyCount: score.penaltyCount,
            penaltyPointsDeducted: score.penaltyPointsDeducted,
            totalScore: score.totalScore,
            maxPossibleScore: score.maxPossibleScore,
            message: `Quiz submitted successfully! Your student number is: ${studentNumber}` 
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to submit quiz' });
    }
});

// Start server
app.listen(PORT, async () => {
    await initializeData();
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Admin panel: http://localhost:${PORT}/admin`);
    console.log(`Subject selection: http://localhost:${PORT}/subject`);
    console.log(`Student quiz: http://localhost:${PORT}/quiz`);
}); 