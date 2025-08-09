const fs = require('fs').promises;
const path = require('path');

async function testNegativeMarking() {
    console.log('🧪 Testing Negative Marking Functionality...\n');
    
    try {
        // Test 1: Check if test_negative.json exists and has correct structure
        console.log('1. Checking test subject file...');
        const testSubjectPath = path.join('subjects', 'test_negative.json');
        const testSubjectData = await fs.readFile(testSubjectPath, 'utf8');
        const testSubject = JSON.parse(testSubjectData);
        
        console.log('✅ Test subject found:', testSubject.name);
        console.log('   - Correct points:', testSubject.correctAnswerPoints);
        console.log('   - Wrong points:', testSubject.wrongAnswerPoints);
        console.log('   - Questions:', testSubject.questions.length);
        
        // Test 2: Simulate a quiz submission with mixed answers
        console.log('\n2. Simulating quiz submission...');
        const answers = [1, 1, 0]; // Correct, Wrong, Wrong
        const correctPoints = testSubject.correctAnswerPoints;
        const wrongPoints = testSubject.wrongAnswerPoints;
        
        let totalScore = 0;
        let correctCount = 0;
        let attemptedCount = 0;
        
        testSubject.questions.forEach((question, index) => {
            if (answers[index] !== null && answers[index] !== undefined) {
                attemptedCount++;
                if (question.correctAnswer === answers[index]) {
                    correctCount++;
                    totalScore += correctPoints;
                    console.log(`   ✅ Q${index + 1}: Correct (+${correctPoints} points)`);
                } else {
                    totalScore -= wrongPoints;
                    console.log(`   ❌ Q${index + 1}: Wrong (-${wrongPoints} points)`);
                }
            }
        });
        
        const maxPossibleScore = testSubject.questions.length * correctPoints;
        const scorePercentage = Math.round((totalScore / maxPossibleScore) * 100);
        
        console.log('\n📊 Results:');
        console.log(`   - Attempted: ${attemptedCount}/${testSubject.questions.length}`);
        console.log(`   - Correct: ${correctCount}`);
        console.log(`   - Total Score: ${totalScore}/${maxPossibleScore} (${scorePercentage}%)`);
        
        // Test 3: Check all subject files have scoring fields
        console.log('\n3. Checking all subject files...');
        const subjectsDir = 'subjects';
        const files = await fs.readdir(subjectsDir);
        
        for (const file of files) {
            if (file.endsWith('.json')) {
                const filepath = path.join(subjectsDir, file);
                const data = await fs.readFile(filepath, 'utf8');
                const subject = JSON.parse(data);
                
                const hasCorrectPoints = 'correctAnswerPoints' in subject;
                const hasWrongPoints = 'wrongAnswerPoints' in subject;
                
                console.log(`   ${file}: ${hasCorrectPoints && hasWrongPoints ? '✅' : '❌'} Scoring fields`);
                if (hasCorrectPoints && hasWrongPoints) {
                    console.log(`      +${subject.correctAnswerPoints} / -${subject.wrongAnswerPoints} points`);
                }
            }
        }
        
        console.log('\n🎉 All tests completed!');
        console.log('\n📝 To test the full functionality:');
        console.log('1. Go to http://localhost:3000/admin');
        console.log('2. Check if scoring information is displayed in subjects list');
        console.log('3. Edit a subject and verify scoring fields are saved');
        console.log('4. Go to http://localhost:3000/quiz');
        console.log('5. Take the "Test Negative Marking" quiz');
        console.log('6. Verify scoring display and final score calculation');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

testNegativeMarking(); 