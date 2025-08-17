# 📚 Question Serving Tool

A Node.js application for serving quizzes to students with an admin panel for configuration and monitoring.

## 🚀 Features

- **Admin Panel**: Configure quiz settings, number of questions, time limits, and custom questions
- **Image Support**: Upload and display images for questions and answer options
- **Explanation Support**: Add detailed explanations for each question that students can view after submission
- **Student Quiz Interface**: Modern, responsive quiz interface with timer and progress tracking
- **Jump Questions**: Quick navigation between questions with visual status indicators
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
   
   **Note**: The application now requires the `multer` package for image uploads, which will be installed automatically.

3. **Start the server**:
   ```bash
   npm start
   ```

   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

## 🌐 Usage

### Admin Panel
- **URL**: `http://localhost:3000/admin`
- **Features**:
  - Configure number of questions
  - Set time limit (in minutes)
  - Add/edit/remove custom questions with optional images and explanations
  - Upload images for questions and answer options
  - Add detailed explanations for each question
  - View all student submissions
  - Monitor submission statistics

### Student Quiz
- **URL**: `http://localhost:3000/quiz`
- **Features**:
  - Enter student name
  - Answer questions within time limit
  - View question images and option images
  - Navigate between questions using Previous/Next buttons
  - Jump to any question instantly using the Jump Questions feature
  - Automatic submission when time expires
  - Receive unique student number upon completion
  - Review answers with detailed explanations after submission
  - Jump to specific questions in the review section for detailed analysis

## 📁 File Structure

```
question-serving-tool/
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── public/                # Static files
│   ├── admin.html         # Admin panel interface
│   └── quiz.html          # Student quiz interface
├── uploads/               # Image uploads directory
│   └── images/            # Question and option images
├── config.json            # Quiz configuration (auto-generated)
├── submissions.json       # Student submissions (auto-generated)
└── README.md              # This file
```

## 🖼️ Image Support

The application now supports images for questions and answer options:

### Image Upload Features
- **Question Images**: Upload images to accompany question text
- **Option Images**: Upload images for individual answer options
- **File Types**: Supports common image formats (JPEG, PNG, GIF, etc.)
- **File Size**: Maximum 5MB per image
- **Storage**: Images are stored in the `uploads/images/` directory

### How to Use Images
1. **In Admin Panel**: When creating/editing questions, use the image upload fields
2. **Question Images**: Upload an image that will be displayed below the question text
3. **Option Images**: Upload images for each answer option to make them more visual
4. **Image Management**: Remove images using the remove buttons next to each image preview

### Image Display
- **Quiz Interface**: Images are displayed alongside questions and options during the quiz
- **Review Screen**: Images are also shown in the final review screen
- **Responsive Design**: Images automatically scale to fit the screen size

## 💡 Explanation Support

### Features
- **Question Explanations**: Add detailed explanations for each question in the admin panel
- **Student Review**: Students can see explanations after submitting the exam
- **Enhanced Learning**: Helps students understand why their answers were correct or incorrect

### How to Use Explanations
1. **In Admin Panel**: 
   - Add explanations in the textarea below each question
   - Explanations are optional and can be multi-line
   - Save explanations along with questions

2. **For Students**:
   - Explanations appear in the quiz review section after submission
   - Displayed below each question with a blue border and background
   - Helps students learn from their mistakes

## 🔍 Jump Questions Feature

### Features
- **Quick Navigation**: Jump to any question instantly during the quiz
- **Visual Status**: See which questions have been attempted and which haven't
- **Current Question Highlight**: Clearly identify the current question being viewed
- **Responsive Grid**: Easy-to-use grid layout for question selection
- **Post-Submission Review**: Jump to specific questions in the review section after submitting the quiz

### How to Use Jump Questions
1. **During Quiz**: Click the "🔍 Jump Questions" button in the quiz navigation
2. **After Submission**: Click the "🔍 Jump to Question" button in the review section header
3. **Question Grid**: View all questions in a grid format with numbers
4. **Status Indicators**:
   - **During Quiz**:
     - **Blue (Current)**: Currently viewing this question
     - **Green (Attempted)**: Question has been answered
     - **White (Unattempted)**: Question not yet answered
   - **After Submission (Review Mode)**:
     - **Blue (Current)**: Currently viewing this question
     - **Green (Correct)**: Question answered correctly (with ✓ mark)
     - **Red (Incorrect)**: Question answered incorrectly
     - **White (Unattempted)**: Question not yet answered
5. **Navigation**: 
   - **During Quiz**: Click any question number to jump directly to that question
   - **In Review**: Click any question number to scroll to that question with highlight effect
6. **Close**: Click outside the modal, press Escape, or use the × button

### Technical Details
- Modal popup with responsive design
- Real-time status updates as students answer questions
- Dynamic modal titles for quiz vs review mode
- Dynamic legends and color coding:
  - **Quiz Mode**: Only shows attempted/unattempted status (no spoilers)
  - **Review Mode**: Shows correct/incorrect answers for detailed analysis
- Color-coded question status:
  - Blue: Current question
  - Green: Attempted questions (quiz) or correct answers (review)
  - Red: Incorrect answers (review mode only)
  - White: Unattempted questions
- Smooth scrolling and highlighting in review mode
- Keyboard support (Escape to close)
- Click outside to close functionality
- Smooth animations and hover effects

## 🔧 Configuration

The application automatically creates several JSON files:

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

- This is a basic implementation for educational purposes
- For production use, consider adding:
  - User authentication
  - Input validation
  - Rate limiting
  - HTTPS encryption
  - Database storage instead of JSON files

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