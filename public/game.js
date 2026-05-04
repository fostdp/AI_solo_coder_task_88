const COLORS = [
    { name: '红色', value: '#FF0000', bg: '#FF4444' },
    { name: '蓝色', value: '#0000FF', bg: '#4444FF' },
    { name: '绿色', value: '#00FF00', bg: '#44FF44' },
    { name: '黄色', value: '#FFFF00', bg: '#FFFF44' },
    { name: '紫色', value: '#800080', bg: '#AA44AA' },
    { name: '橙色', value: '#FFA500', bg: '#FFB844' },
    { name: '粉色', value: '#FF69B4', bg: '#FF99CC' },
    { name: '青色', value: '#00FFFF', bg: '#44FFFF' }
];

const TOTAL_QUESTIONS = 20;
const TIME_PER_QUESTION = 2;
const CORRECT_SCORE = 10;
const WRONG_SCORE = -5;

const GAME_MODES = {
    PRACTICE: 'practice',
    CHALLENGE: 'challenge',
    VOICE: 'voice'
};

let gameState = {
    currentQuestion: 0,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    timer: null,
    timeLeft: TIME_PER_QUESTION,
    isAnswered: false,
    playerName: '',
    currentWord: null,
    currentDisplayColor: null,
    options: [],
    isPaused: false,
    pauseTime: 0,
    lastTickTime: 0,
    gameMode: GAME_MODES.PRACTICE,
    questionStartTime: 0,
    stroopData: [],
    colorPairStats: {},
    colorStats: {}
};

function initColorStats() {
    gameState.colorPairStats = {};
    gameState.colorStats = {};
    
    COLORS.forEach(wordColor => {
        gameState.colorStats[wordColor.name] = {
            total: 0,
            correct: 0,
            totalTime: 0
        };
        
        COLORS.forEach(displayColor => {
            if (wordColor.name !== displayColor.name) {
                const key = `${wordColor.name}_${displayColor.name}`;
                gameState.colorPairStats[key] = {
                    total: 0,
                    correct: 0,
                    totalTime: 0
                };
            }
        });
    });
}

const elements = {
    startScreen: document.getElementById('start-screen'),
    gameScreen: document.getElementById('game-screen'),
    resultScreen: document.getElementById('result-screen'),
    leaderboardScreen: document.getElementById('leaderboard-screen'),
    playerName: document.getElementById('player-name'),
    startBtn: document.getElementById('start-btn'),
    leaderboardBtn: document.getElementById('leaderboard-btn'),
    currentScore: document.getElementById('current-score'),
    questionCount: document.getElementById('question-count'),
    timer: document.getElementById('timer'),
    timerBar: document.getElementById('timer-bar'),
    colorWord: document.getElementById('color-word'),
    options: document.getElementById('options'),
    feedback: document.getElementById('feedback'),
    finalScore: document.getElementById('final-score'),
    finalCorrect: document.getElementById('final-correct'),
    finalWrong: document.getElementById('final-wrong'),
    saveScoreBtn: document.getElementById('save-score-btn'),
    playAgainBtn: document.getElementById('play-again-btn'),
    backToStartBtn: document.getElementById('back-to-start-btn'),
    leaderboardList: document.getElementById('leaderboard-list'),
    backFromLeaderboardBtn: document.getElementById('back-from-leaderboard-btn'),
    voiceHint: document.getElementById('voice-hint'),
    modeCards: document.querySelectorAll('.mode-card'),
    avgReactionTime: document.getElementById('avg-reaction-time'),
    accuracyRate: document.getElementById('accuracy-rate'),
    fastestReaction: document.getElementById('fastest-reaction'),
    slowWord: document.getElementById('slow-word'),
    slowColor: document.getElementById('slow-color'),
    slowTime: document.getElementById('slow-time'),
    heatmap: document.getElementById('heatmap'),
    colorStatsList: document.getElementById('color-stats-list')
};

let speechSynthesis = window.speechSynthesis || null;

function showScreen(screenName) {
    Object.values(elements).forEach(el => {
        if (el && el.classList && el.classList.contains('screen')) {
            el.classList.remove('active');
        }
    });
    
    if (screenName === 'start') elements.startScreen.classList.add('active');
    else if (screenName === 'game') elements.gameScreen.classList.add('active');
    else if (screenName === 'result') elements.resultScreen.classList.add('active');
    else if (screenName === 'leaderboard') elements.leaderboardScreen.classList.add('active');
}

function getRandomColorIndex(excludeIndices = []) {
    let index;
    let attempts = 0;
    const maxAttempts = 100;
    do {
        index = Math.floor(Math.random() * COLORS.length);
        attempts++;
    } while (excludeIndices.includes(index) && attempts < maxAttempts);
    return index;
}

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function generateOptions(correctColorIndex) {
    const options = [COLORS[correctColorIndex]];
    const excludeIndices = [correctColorIndex];
    
    while (options.length < 4) {
        const randomIndex = getRandomColorIndex(excludeIndices);
        const randomColor = COLORS[randomIndex];
        
        if (!options.find(opt => opt.name === randomColor.name)) {
            options.push(randomColor);
            excludeIndices.push(randomIndex);
        }
    }
    
    return shuffleArray(options);
}

function updateTimerDisplay() {
    elements.timer.textContent = gameState.timeLeft.toFixed(1);
    
    const percentage = (gameState.timeLeft / TIME_PER_QUESTION) * 100;
    elements.timerBar.style.width = percentage + '%';
    
    if (gameState.timeLeft <= 0.5) {
        elements.timerBar.style.background = 'linear-gradient(90deg, #ff0000, #ff4444)';
    } else if (gameState.timeLeft <= 1) {
        elements.timerBar.style.background = 'linear-gradient(90deg, #ff8800, #ffaa00)';
    } else {
        elements.timerBar.style.background = 'linear-gradient(90deg, #ff6b6b, #ffa500)';
    }
}

function startTimer() {
    gameState.timeLeft = TIME_PER_QUESTION;
    gameState.lastTickTime = Date.now();
    gameState.isPaused = false;
    gameState.questionStartTime = Date.now();
    updateTimerDisplay();
    
    if (gameState.timer) {
        clearInterval(gameState.timer);
    }
    
    gameState.timer = setInterval(() => {
        if (gameState.isPaused) return;
        
        const now = Date.now();
        const elapsed = (now - gameState.lastTickTime) / 1000;
        gameState.lastTickTime = now;
        
        gameState.timeLeft -= elapsed;
        
        if (gameState.timeLeft <= 0) {
            gameState.timeLeft = 0;
            updateTimerDisplay();
            clearInterval(gameState.timer);
            if (!gameState.isAnswered) {
                handleTimeout();
            }
        } else {
            updateTimerDisplay();
        }
    }, 50);
}

function pauseGame() {
    if (gameState.isPaused || gameState.isAnswered) return;
    gameState.isPaused = true;
    gameState.pauseTime = Date.now();
}

function resumeGame() {
    if (!gameState.isPaused) return;
    gameState.isPaused = false;
    gameState.lastTickTime = Date.now();
}

function handleVisibilityChange() {
    if (document.hidden) {
        pauseGame();
    } else {
        resumeGame();
    }
}

document.addEventListener('visibilitychange', handleVisibilityChange);

function handleTimeout() {
    const reactionTime = TIME_PER_QUESTION * 1000;
    recordStroopData(false, reactionTime);
    
    gameState.isAnswered = true;
    gameState.wrongCount++;
    gameState.score += WRONG_SCORE;
    
    showFeedback('超时！⏱️', 'wrong');
    
    setTimeout(() => {
        if (gameState.gameMode === GAME_MODES.CHALLENGE) {
            endGame();
        } else {
            nextQuestion();
        }
    }, 800);
}

function recordStroopData(isCorrect, reactionTime) {
    if (!gameState.currentWord || !gameState.currentDisplayColor) return;
    
    const data = {
        question: gameState.currentQuestion + 1,
        word: gameState.currentWord.name,
        displayColor: gameState.currentDisplayColor.name,
        isCorrect: isCorrect,
        reactionTime: reactionTime
    };
    
    gameState.stroopData.push(data);
    
    const pairKey = `${gameState.currentWord.name}_${gameState.currentDisplayColor.name}`;
    if (gameState.colorPairStats[pairKey]) {
        gameState.colorPairStats[pairKey].total++;
        if (isCorrect) gameState.colorPairStats[pairKey].correct++;
        gameState.colorPairStats[pairKey].totalTime += reactionTime;
    }
    
    const colorKey = gameState.currentDisplayColor.name;
    if (gameState.colorStats[colorKey]) {
        gameState.colorStats[colorKey].total++;
        if (isCorrect) gameState.colorStats[colorKey].correct++;
        gameState.colorStats[colorKey].totalTime += reactionTime;
    }
}

function showFeedback(message, type) {
    elements.feedback.textContent = message;
    elements.feedback.className = 'feedback ' + type;
    
    setTimeout(() => {
        elements.feedback.className = 'feedback';
    }, 500);
}

function generateDistinctPair() {
    const wordIndex = getRandomColorIndex();
    let colorIndex;
    
    do {
        colorIndex = getRandomColorIndex();
    } while (colorIndex === wordIndex);
    
    return { wordIndex, colorIndex };
}

function speak(text) {
    if (!speechSynthesis) return;
    
    speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    
    speechSynthesis.speak(utterance);
}

function showQuestion() {
    gameState.isAnswered = false;
    gameState.isPaused = false;
    
    const { wordIndex, colorIndex } = generateDistinctPair();
    
    gameState.currentWord = COLORS[wordIndex];
    gameState.currentDisplayColor = COLORS[colorIndex];
    
    if (gameState.gameMode === GAME_MODES.VOICE) {
        elements.colorWord.style.display = 'none';
        elements.voiceHint.style.display = 'flex';
        
        setTimeout(() => {
            speak(gameState.currentDisplayColor.name);
        }, 100);
        
        setTimeout(() => {
            elements.voiceHint.style.display = 'none';
        }, 1500);
    } else {
        elements.colorWord.style.display = 'block';
        elements.voiceHint.style.display = 'none';
        elements.colorWord.textContent = gameState.currentWord.name;
        elements.colorWord.style.color = gameState.currentDisplayColor.value;
    }
    
    gameState.options = generateOptions(colorIndex);
    renderOptions();
    
    const totalQuestions = gameState.gameMode === GAME_MODES.CHALLENGE ? '∞' : TOTAL_QUESTIONS;
    elements.questionCount.textContent = `${gameState.currentQuestion + 1}/${totalQuestions}`;
    elements.currentScore.textContent = gameState.score;
    
    startTimer();
}

function getRandomButtonStyle() {
    const styles = [
        { bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', border: '#667eea' },
        { bg: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', border: '#f5576c' },
        { bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', border: '#4facfe' },
        { bg: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', border: '#43e97b' },
        { bg: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', border: '#fa709a' },
        { bg: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)', border: '#a8edea' },
        { bg: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)', border: '#fcb69f' },
        { bg: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)', border: '#ff9a9e' }
    ];
    return styles[Math.floor(Math.random() * styles.length)];
}

function renderOptions() {
    elements.options.innerHTML = '';
    
    const buttonStyles = shuffleArray([
        getRandomButtonStyle(),
        getRandomButtonStyle(),
        getRandomButtonStyle(),
        getRandomButtonStyle()
    ]);
    
    gameState.options.forEach((color, index) => {
        const button = document.createElement('button');
        button.className = 'option-btn';
        button.textContent = color.name;
        
        const style = buttonStyles[index];
        button.style.background = style.bg;
        button.style.border = `3px solid ${style.border}`;
        button.style.color = '#fff';
        button.style.textShadow = '2px 2px 4px rgba(0,0,0,0.3)';
        
        button.addEventListener('click', () => {
            if (!gameState.isAnswered) {
                handleAnswer(color);
            }
        });
        
        elements.options.appendChild(button);
    });
}

function handleAnswer(selectedColor) {
    if (gameState.isAnswered) return;
    
    gameState.isAnswered = true;
    clearInterval(gameState.timer);
    
    const reactionTime = Date.now() - gameState.questionStartTime;
    const isCorrect = selectedColor.name === gameState.currentDisplayColor.name;
    
    recordStroopData(isCorrect, reactionTime);
    
    if (isCorrect) {
        gameState.score += CORRECT_SCORE;
        gameState.correctCount++;
        showFeedback(`正确！✓ +${CORRECT_SCORE} (${reactionTime}ms)`, 'correct');
    } else {
        gameState.score += WRONG_SCORE;
        gameState.wrongCount++;
        showFeedback(`错误！✗ ${WRONG_SCORE} (${reactionTime}ms)`, 'wrong');
    }
    
    elements.currentScore.textContent = gameState.score;
    
    const buttons = elements.options.querySelectorAll('.option-btn');
    buttons.forEach(btn => {
        if (btn.textContent === gameState.currentDisplayColor.name) {
            btn.style.boxShadow = '0 0 20px #00ff88, 0 0 40px #00ff88';
            btn.style.transform = 'scale(1.05)';
        } else if (btn.textContent === selectedColor.name && !isCorrect) {
            btn.style.boxShadow = '0 0 20px #ff4444, 0 0 40px #ff4444';
        }
    });
    
    setTimeout(() => {
        if (gameState.gameMode === GAME_MODES.CHALLENGE && !isCorrect) {
            endGame();
        } else {
            nextQuestion();
        }
    }, 800);
}

function nextQuestion() {
    gameState.currentQuestion++;
    
    if (gameState.gameMode !== GAME_MODES.CHALLENGE && gameState.currentQuestion >= TOTAL_QUESTIONS) {
        endGame();
    } else {
        showQuestion();
    }
}

function calculateStroopAnalysis() {
    const correctData = gameState.stroopData.filter(d => d.isCorrect);
    
    if (correctData.length === 0) {
        return {
            avgReactionTime: 0,
            accuracyRate: 0,
            fastestReaction: Infinity,
            slowestCombo: null,
            heatmapData: []
        };
    }
    
    const avgReactionTime = Math.round(correctData.reduce((sum, d) => sum + d.reactionTime, 0) / correctData.length);
    const accuracyRate = Math.round((gameState.correctCount / gameState.stroopData.length) * 100);
    const fastestReaction = Math.min(...correctData.map(d => d.reactionTime));
    
    let slowestCombo = null;
    let maxTime = 0;
    
    Object.entries(gameState.colorPairStats).forEach(([key, stats]) => {
        if (stats.total > 0 && stats.correct > 0) {
            const avgTime = stats.totalTime / stats.correct;
            if (avgTime > maxTime) {
                maxTime = avgTime;
                const [word, color] = key.split('_');
                slowestCombo = { word, color, time: Math.round(avgTime) };
            }
        }
    });
    
    if (!slowestCombo && correctData.length > 0) {
        const slowest = correctData.reduce((max, d) => d.reactionTime > max.reactionTime ? d : max);
        slowestCombo = {
            word: slowest.word,
            color: slowest.displayColor,
            time: slowest.reactionTime
        };
    }
    
    return {
        avgReactionTime,
        accuracyRate,
        fastestReaction,
        slowestCombo
    };
}

function getHeatmapColor(accuracy) {
    if (accuracy >= 80) return 'rgba(0, 255, 136, 0.8)';
    if (accuracy >= 60) return 'rgba(255, 215, 0, 0.8)';
    if (accuracy >= 40) return 'rgba(255, 136, 0, 0.8)';
    return 'rgba(255, 68, 68, 0.8)';
}

function renderHeatmap() {
    let html = '<div class="heatmap-row heatmap-header">';
    html += '<div class="heatmap-cell"></div>';
    COLORS.forEach(color => {
        html += `<div class="heatmap-cell header-cell" style="color: ${color.value};">${color.name}</div>`;
    });
    html += '</div>';
    
    COLORS.forEach(wordColor => {
        html += '<div class="heatmap-row">';
        html += `<div class="heatmap-cell row-header" style="color: ${wordColor.value};">${wordColor.name}</div>`;
        
        COLORS.forEach(displayColor => {
            if (wordColor.name === displayColor.name) {
                html += '<div class="heatmap-cell empty-cell">-</div>';
            } else {
                const key = `${wordColor.name}_${displayColor.name}`;
                const stats = gameState.colorPairStats[key];
                
                if (stats && stats.total > 0) {
                    const accuracy = Math.round((stats.correct / stats.total) * 100);
                    const avgTime = stats.correct > 0 ? Math.round(stats.totalTime / stats.correct) : 0;
                    const bgColor = getHeatmapColor(accuracy);
                    
                    html += `<div class="heatmap-cell data-cell" style="background-color: ${bgColor};" title="正确率: ${accuracy}%, 平均反应: ${avgTime}ms, 样本: ${stats.total}">
                        <span class="cell-accuracy">${accuracy}%</span>
                        <span class="cell-time">${avgTime}ms</span>
                    </div>`;
                } else {
                    html += '<div class="heatmap-cell empty-cell">N/A</div>';
                }
            }
        });
        
        html += '</div>';
    });
    
    elements.heatmap.innerHTML = html;
}

function renderColorStats() {
    let html = '';
    
    const colorResults = Object.entries(gameState.colorStats)
        .filter(([_, stats]) => stats.total > 0)
        .map(([colorName, stats]) => {
            const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
            const avgTime = stats.correct > 0 ? Math.round(stats.totalTime / stats.correct) : 0;
            return { colorName, accuracy, avgTime, total: stats.total, correct: stats.correct };
        })
        .sort((a, b) => b.accuracy - a.accuracy);
    
    if (colorResults.length === 0) {
        elements.colorStatsList.innerHTML = '<div class="no-data">暂无数据</div>';
        return;
    }
    
    colorResults.forEach((result, index) => {
        const color = COLORS.find(c => c.name === result.colorName);
        const rankClass = index === 0 ? 'best' : index === colorResults.length - 1 ? 'worst' : '';
        
        html += `
            <div class="color-stat-item ${rankClass}">
                <span class="color-dot" style="background-color: ${color ? color.value : '#888'};"></span>
                <span class="color-name">${result.colorName}</span>
                <span class="color-accuracy">${result.accuracy}%</span>
                <span class="color-time">${result.avgTime}ms</span>
                <span class="color-count">(${result.correct}/${result.total})</span>
            </div>
        `;
    });
    
    elements.colorStatsList.innerHTML = html;
}

function endGame() {
    clearInterval(gameState.timer);
    if (speechSynthesis) speechSynthesis.cancel();
    
    elements.finalScore.textContent = gameState.score;
    elements.finalCorrect.textContent = gameState.correctCount;
    elements.finalWrong.textContent = gameState.wrongCount;
    
    const analysis = calculateStroopAnalysis();
    
    elements.avgReactionTime.textContent = `${analysis.avgReactionTime}ms`;
    elements.accuracyRate.textContent = `${analysis.accuracyRate}%`;
    elements.fastestReaction.textContent = analysis.fastestReaction === Infinity ? '-' : `${analysis.fastestReaction}ms`;
    
    if (analysis.slowestCombo) {
        elements.slowWord.textContent = analysis.slowestCombo.word;
        elements.slowColor.textContent = analysis.slowestCombo.color;
        elements.slowTime.textContent = analysis.slowestCombo.time;
    }
    
    renderHeatmap();
    renderColorStats();
    
    showScreen('result');
}

function startGame() {
    const name = elements.playerName.value.trim();
    if (!name) {
        alert('请输入你的名字！');
        elements.playerName.focus();
        return;
    }
    
    gameState = {
        currentQuestion: 0,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        timer: null,
        timeLeft: TIME_PER_QUESTION,
        isAnswered: false,
        playerName: name,
        currentWord: null,
        currentDisplayColor: null,
        options: [],
        isPaused: false,
        pauseTime: 0,
        lastTickTime: 0,
        gameMode: gameState.gameMode,
        questionStartTime: 0,
        stroopData: [],
        colorPairStats: {},
        colorStats: {}
    };
    
    initColorStats();
    
    showScreen('game');
    showQuestion();
}

async function saveScore() {
    try {
        const response = await fetch('/api/scores', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                player_name: gameState.playerName,
                score: gameState.score,
                correct_count: gameState.correctCount,
                wrong_count: gameState.wrongCount
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert('分数保存成功！');
            elements.saveScoreBtn.disabled = true;
            elements.saveScoreBtn.textContent = '✓ 已保存';
        } else {
            alert('保存失败：' + result.error);
        }
    } catch (error) {
        console.error('保存分数错误:', error);
        alert('保存失败，请确保服务器正在运行。');
    }
}

async function loadLeaderboard() {
    try {
        const response = await fetch('/api/scores');
        const scores = await response.json();
        
        if (scores.length === 0) {
            elements.leaderboardList.innerHTML = '<div class="leaderboard-empty">暂无记录，快来挑战吧！</div>';
            return;
        }
        
        let html = '';
        scores.forEach((score, index) => {
            const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
            const rankEmoji = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : (index + 1);
            
            const date = new Date(score.created_at);
            const formattedDate = date.toLocaleString('zh-CN');
            
            html += `
                <div class="leaderboard-item">
                    <span class="leaderboard-rank ${rankClass}">${rankEmoji}</span>
                    <span class="leaderboard-name">
                        ${score.player_name}
                        <span style="font-size: 0.8rem; color: #aaa; display: block;">
                            对${score.correct_count} 错${score.wrong_count}
                        </span>
                    </span>
                    <span class="leaderboard-score">${score.score}分</span>
                </div>
            `;
        });
        
        elements.leaderboardList.innerHTML = html;
    } catch (error) {
        console.error('加载排行榜错误:', error);
        elements.leaderboardList.innerHTML = '<div class="leaderboard-empty">加载失败，请稍后重试。</div>';
    }
}

function initModeSelector() {
    const modeCards = document.querySelectorAll('.mode-card');
    
    modeCards.forEach(card => {
        card.addEventListener('click', () => {
            modeCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            gameState.gameMode = card.dataset.mode;
        });
    });
}

elements.startBtn.addEventListener('click', startGame);

elements.leaderboardBtn.addEventListener('click', () => {
    loadLeaderboard();
    showScreen('leaderboard');
});

elements.saveScoreBtn.addEventListener('click', saveScore);

elements.playAgainBtn.addEventListener('click', () => {
    elements.saveScoreBtn.disabled = false;
    elements.saveScoreBtn.textContent = '💾 保存分数';
    startGame();
});

elements.backToStartBtn.addEventListener('click', () => {
    elements.saveScoreBtn.disabled = false;
    elements.saveScoreBtn.textContent = '💾 保存分数';
    showScreen('start');
});

elements.backFromLeaderboardBtn.addEventListener('click', () => {
    showScreen('start');
});

elements.playerName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        startGame();
    }
});

initModeSelector();
initColorStats();
showScreen('start');
