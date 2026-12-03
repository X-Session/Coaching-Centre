function calculateQuizScore(questions, answers, settings = {}) {
    const questionList = Array.isArray(questions) ? questions : [];
    const answerList = Array.isArray(answers) ? answers : [];
    const correctValue = Number(settings.correctAnswerPoints);
    const wrongValue = Number(settings.wrongAnswerPoints);
    const thresholdValue = Number(settings.wrongAnswerThreshold);
    const correctAnswerPoints = Math.max(0, Number.isFinite(correctValue) ? correctValue : 1);
    const wrongAnswerPoints = Math.max(0, Number.isFinite(wrongValue) ? wrongValue : 0);
    const wrongAnswerThreshold = Math.max(1, Math.floor(Number.isFinite(thresholdValue) ? thresholdValue : 1));

    let attemptedCount = 0;
    let correctCount = 0;
    let wrongCount = 0;
    const includedQuestions = questionList.slice(0, answerList.length);

    includedQuestions.forEach((question, index) => {
        if (answerList[index] === null || answerList[index] === undefined) return;

        attemptedCount++;
        if (question.correctAnswer === answerList[index]) {
            correctCount++;
        } else {
            wrongCount++;
        }
    });

    const penaltyCount = Math.floor(wrongCount / wrongAnswerThreshold);
    const penaltyPointsDeducted = penaltyCount * wrongAnswerPoints;

    return {
        attemptedCount,
        correctCount,
        wrongCount,
        penaltyCount,
        penaltyPointsDeducted,
        totalScore: correctCount * correctAnswerPoints - penaltyPointsDeducted,
        maxPossibleScore: includedQuestions.length * correctAnswerPoints,
        wrongAnswerThreshold,
        wrongAnswerPoints
    };
}

module.exports = { calculateQuizScore };