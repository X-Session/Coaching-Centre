const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');

function findAvailablePort() {
    return new Promise((resolve, reject) => {
        const probe = net.createServer();
        probe.once('error', reject);
        probe.listen(0, '127.0.0.1', () => {
            const { port } = probe.address();
            probe.close(error => error ? reject(error) : resolve(port));
        });
    });
}

function waitForServer(child) {
    return new Promise((resolve, reject) => {
        let output = '';
        const timeout = setTimeout(() => reject(new Error(`Server did not start: ${output}`)), 10000);
        child.stdout.on('data', chunk => {
            output += chunk.toString();
            if (output.includes('Server running on')) {
                clearTimeout(timeout);
                resolve();
            }
        });
        child.stderr.on('data', chunk => { output += chunk.toString(); });
        child.once('error', error => {
            clearTimeout(timeout);
            reject(error);
        });
        child.once('exit', code => {
            clearTimeout(timeout);
            reject(new Error(`Server exited before starting (${code}): ${output}`));
        });
    });
}

async function run() {
    const port = await findAvailablePort();
    const password = 'BrightMindsAdmin!2026';
    const serverEnvironment = { ...process.env, PORT: String(port) };
    delete serverEnvironment.ADMIN_PASSWORD;
    const child = spawn(process.execPath, ['server.js'], {
        cwd: __dirname,
        env: serverEnvironment,
        stdio: ['ignore', 'pipe', 'pipe']
    });
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        await waitForServer(child);

        const loginPage = await fetch(`${baseUrl}/admin`);
        assert.equal(loginPage.status, 200);
        assert.match(await loginPage.text(), /Admin sign in/);

        const initialSession = await (await fetch(`${baseUrl}/api/admin/session`)).json();
        assert.equal(initialSession.configured, true);

        const directAdminPage = await fetch(`${baseUrl}/admin.html`, { redirect: 'manual' });
        assert.equal(directAdminPage.status, 302);
        assert.equal(directAdminPage.headers.get('location'), '/admin');

        const protectedResponse = await fetch(`${baseUrl}/api/subjects`);
        assert.equal(protectedResponse.status, 401);

        const publicQuizResponse = await fetch(`${baseUrl}/api/quiz-subjects`);
        assert.equal(publicQuizResponse.status, 200);

        const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: 'incorrect' })
        });
        assert.equal(badLogin.status, 401);

        const goodLogin = await fetch(`${baseUrl}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
        });
        assert.equal(goodLogin.status, 200);
        const sessionCookie = goodLogin.headers.get('set-cookie').split(';')[0];

        const authenticatedResponse = await fetch(`${baseUrl}/api/subjects`, {
            headers: { Cookie: sessionCookie }
        });
        assert.equal(authenticatedResponse.status, 200);

        const logoutResponse = await fetch(`${baseUrl}/api/admin/logout`, {
            method: 'POST',
            headers: { Cookie: sessionCookie }
        });
        assert.equal(logoutResponse.status, 200);

        const loggedOutResponse = await fetch(`${baseUrl}/api/subjects`, {
            headers: { Cookie: sessionCookie }
        });
        assert.equal(loggedOutResponse.status, 401);

        console.log('Admin authentication integration tests passed.');
    } finally {
        if (child.exitCode === null) {
            child.kill('SIGTERM');
            await new Promise(resolve => child.once('exit', resolve));
        }
    }
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});