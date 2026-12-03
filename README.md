# 📚 Question Serving Tool

A Node.js application for serving quizzes to students with an admin panel for configuration and monitoring.

## 🚀 Features

- **Admin Panel**: Configure quiz settings, number of questions, time limits, and custom questions
- **Student Quiz Interface**: Modern, responsive quiz interface with timer and progress tracking
- **Automatic Student Numbering**: Each student gets a unique number upon submission
- **Real-time Monitoring**: View all student submissions in the admin panel
- **JSON Data Storage**: All data is stored in JSON files for easy backup and management
- **Timer Functionality**: Automatic quiz submission when time runs out
- **Progress Tracking**: Visual progress bar and navigation between questions

## 📋 Prerequisites

- Node.js (version 14 or higher)
- npm (comes with Node.js)

## 🛠️ Installation

1. **Clone or download the project files**

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the server**:
   ```bash
   npm start
   ```

   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

## 🌐 Usage

### Admin Sign In

For local development, sign in with the password configured in `server.js`: `BrightMindsAdmin!2026`.

For deployment, override the development password through the environment:

```bash
ADMIN_PASSWORD='use-a-long-unique-password' npm start
```

Open `http://localhost:3000/admin` and sign in. The session expires after eight hours. In production, set `ADMIN_PASSWORD`, set `NODE_ENV=production`, and serve the app over HTTPS so the session cookie is marked `Secure`. Never use the built-in development password in production.

### Admin Panel
- **URL**: `http://localhost:3000/admin`
- **Features**:
  - Configure number of questions
  - Set time limit (in minutes)
  - Add/edit/remove custom questions
  - View all student submissions
  - Monitor submission statistics

### Student Quiz
- **URL**: `http://localhost:3000/quiz`
- **Features**:
  - Enter student name
  - Answer questions within time limit
  - Navigate between questions
  - Automatic submission when time expires
  - Receive unique student number upon completion

## 📁 File Structure

```
question-serving-tool/
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── public/                # Static files
│   ├── admin.html         # Admin panel interface
│   └── quiz.html          # Student quiz interface
├── config.json            # Quiz configuration (auto-generated)
├── submissions.json       # Student submissions (auto-generated)
└── README.md              # This file
```

## 🔧 Configuration

The application automatically creates two JSON files:

### `config.json`
Contains quiz configuration:
```json
{
  "numberOfQuestions": 10,
  "timeLimit": 30,
  "questions": [
    "What is the capital of France?",
    "What is 2 + 2?",
    // ... more questions
  ]
}
```

### `submissions.json`
Contains student submissions:
```json
[
  {
    "studentNumber": 1,
    "studentName": "John Doe",
    "answers": ["Paris", "4", ...],
    "timeTaken": 25,
    "submittedAt": "2024-01-01T10:30:00.000Z"
  }
]
```

## 🎯 How It Works

1. **Admin Setup**:
   - Access admin panel at `/admin`
   - Configure quiz settings and questions
   - Save configuration

2. **Student Access**:
   - Students visit `/quiz`
   - Enter their name
   - Answer questions within time limit
   - Submit quiz to receive student number

3. **Monitoring**:
   - Admin can view all submissions in real-time
   - Track submission statistics
   - Monitor average completion times

## 🔒 Security Notes

- Admin pages and administrative APIs require the server password, which can be overridden with `ADMIN_PASSWORD`.
- Admin sessions use an HttpOnly, SameSite cookie and expire after eight hours; repeated failed logins are temporarily rate-limited.
- Keep `ADMIN_PASSWORD` private, set `NODE_ENV=production`, and use HTTPS for production deployments.
- Application data is stored in JSON files; back them up and restrict filesystem access.

## 🚀 Deployment

### Local Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### Environment Variables
- `PORT`: Set custom port (default: 3000)

## 📝 API Endpoints

### Admin Endpoints
- `GET /admin` - Admin panel interface
- `GET /api/config` - Get current configuration
- `POST /api/config` - Update configuration
- `GET /api/submissions` - Get all submissions

### Student Endpoints
- `GET /quiz` - Student quiz interface
- `GET /api/quiz-config` - Get quiz configuration for students
- `POST /api/submit-quiz` - Submit quiz answers

## 🐛 Troubleshooting

### Common Issues

1. **Port already in use**:
   - Change the port in `server.js` or set `PORT` environment variable

2. **Files not found**:
   - Ensure all files are in the correct directory structure
   - Check file permissions

3. **Dependencies not installed**:
   - Run `npm install` to install all required packages

### Logs
Check the console output for any error messages when starting the server.

## 📞 Support

If you encounter any issues or have questions, please check:
1. Node.js version compatibility
2. All dependencies are installed
3. File permissions and directory structure
4. Console error messages

## 📄 License

This project is open source and available under the MIT License. 