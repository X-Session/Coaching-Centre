const assert = require('node:assert/strict');
const { calculateQuizScore } = require('./scoring');

const questions = Array.from({ length: 7 }, () => ({ correctAnswer: 0 }));

const twoWrong = calculateQuizScore(questions, [1, 1], {
    correctAnswerPoints: 1,
    wrongAnswerPoints: 1,
    wrongAnswerThreshold: 3
});
assert.equal(twoWrong.totalScore, 0);
assert.equal(twoWrong.penaltyCount, 0);

const threeWrong = calculateQuizScore(questions, [1, 1, 1], {
    correctAnswerPoints: 1,
    wrongAnswerPoints: 1,
    wrongAnswerThreshold: 3
});
assert.equal(threeWrong.totalScore, -1);
assert.equal(threeWrong.penaltyCount, 1);

const sixWrong = calculateQuizScore(questions, [1, 1, 1, 1, 1, 1], {
    correctAnswerPoints: 1,
    wrongAnswerPoints: 1,
    wrongAnswerThreshold: 3
});
assert.equal(sixWrong.totalScore, -2);
assert.equal(sixWrong.penaltyCount, 2);

const halfPointPenalty = calculateQuizScore(questions, [1, 1, 1], {
    correctAnswerPoints: 1,
    wrongAnswerPoints: 0.5,
    wrongAnswerThreshold: 3
});
assert.equal(halfPointPenalty.penaltyPointsDeducted, 0.5);
assert.equal(halfPointPenalty.totalScore, -0.5);

const mixedAnswers = calculateQuizScore(questions, [0, 1, 1, null], {
    correctAnswerPoints: 2,
    wrongAnswerPoints: 1,
    wrongAnswerThreshold: 3
});
assert.equal(mixedAnswers.correctCount, 1);
assert.equal(mixedAnswers.wrongCount, 2);
assert.equal(mixedAnswers.attemptedCount, 3);
assert.equal(mixedAnswers.totalScore, 2);

const legacySettings = calculateQuizScore(questions, [1, 1], {
    correctAnswerPoints: 1,
    wrongAnswerPoints: 1
});
assert.equal(legacySettings.wrongAnswerThreshold, 1);
assert.equal(legacySettings.totalScore, -2);

console.log('Negative marking threshold tests passed.');