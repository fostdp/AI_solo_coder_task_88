const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'scores.json');

function readScores() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
        return [];
    } catch (error) {
        console.error('读取分数文件失败:', error);
        return [];
    }
}

function writeScores(scores) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(scores, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('写入分数文件失败:', error);
        return false;
    }
}

app.post('/api/scores', (req, res) => {
    const { player_name, score, correct_count, wrong_count } = req.body;
    
    if (!player_name || score === undefined) {
        return res.status(400).json({ error: '请提供玩家名字和分数' });
    }

    const scores = readScores();
    
    const newScore = {
        id: scores.length + 1,
        player_name: player_name,
        score: score,
        correct_count: correct_count || 0,
        wrong_count: wrong_count || 0,
        created_at: new Date().toISOString()
    };
    
    scores.push(newScore);
    
    if (writeScores(scores)) {
        res.json({ 
            success: true, 
            id: newScore.id,
            message: '分数保存成功'
        });
    } else {
        res.status(500).json({ error: '保存分数失败' });
    }
});

app.get('/api/scores', (req, res) => {
    const scores = readScores();
    scores.sort((a, b) => b.score - a.score);
    const top10 = scores.slice(0, 10);
    res.json(top10);
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`游戏服务器运行在 http://localhost:${PORT}`);
});
