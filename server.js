const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Bank Soalan Teka-Teki
const bankSoalan = [
    { soalan: "Banyak-banyak mi, mi apa yang paling manis di dunia?", pilihan: ["Mi Goreng", "Mi Bandung", "Minyak Sapi", "Minyak-sir (Mencintaimu)"], betul: 3 },
    { soalan: "Gajah lalu jambatan runtuh, lembu lalu apa yang putus?", pilihan: ["Jambatan putus", "Tali lembu putus", "Nafas gajah putus", "Putus asa"], betul: 1 },
    { soalan: "Kenapa pemandu bas selalu bawa stering masa memandu?", pilihan: ["Sebab berat", "Sebab kalau bawa tilam nanti tertidur", "Peraturan JPJ", "Saja tunjuk lagak"], betul: 1 },
    { soalan: "Binatang apa yang paling kaya dalam dunia?", pilihan: ["Beruang (Banyak WANG)", "Singa", "Anjing Gold", "Kucing kayangan"], betul: 0 },
    { soalan: "Daun apa yang kalau kita cabut, boleh kecoh satu kampung?", pilihan: ["Daun ketum", "Daun kari", "Daun pintu", "Daun kelapa"], betul: 2 }
];

let players = []; 
let currentQuestionIndex = 0;
let gameStarted = false;

io.on('connection', (socket) => {
    console.log('Seorang pemain bersambung:', socket.id);

    // Pemain masuk ke game
    socket.on('joinGame', (username) => {
        if (gameStarted) {
            socket.emit('errorMsg', 'Game sudah bermula. Sila tunggu pusingan seterusnya.');
            return;
        }
        if (players.length >= 4) {
            socket.emit('errorMsg', 'Bilik sudah penuh! Maksimum 4 orang sahaja.');
            return;
        }

        players.push({ id: socket.id, name: username, score: 0 });
        io.emit('updatePlayers', players);
    });

    // Tuan bilik (pemain pertama) tekan mula game
    socket.on('startGame', () => {
        if (players.length >= 2) {
            gameStarted = true;
            currentQuestionIndex = 0;
            sendQuestion();
        }
    });

    // Terima jawapan daripada pemain
    socket.on('submitAnswer', (data) => {
        let player = players.find(p => p.id === socket.id);
        let question = bankSoalan[currentQuestionIndex];

        if (player && question) {
            let isCorrect = data.answerIndex === question.betul;
            if (isCorrect) {
                player.score += 10;
            }
            
            socket.emit('answerResult', { correct: isCorrect, correctAns: question.pilihan[question.betul] });
            io.emit('updatePlayers', players);

            // Selepas semua atau seorang jawab, gerak ke soalan seterusnya (versi mudah: selepas 2 saat)
            setTimeout(() => {
                currentQuestionIndex++;
                if (currentQuestionIndex < bankSoalan.length) {
                    sendQuestion();
                } else {
                    io.emit('gameOver', players.sort((a,b) => b.score - a.score));
                    resetGame();
                }
            }, 2000);
        }
    });

    socket.on('disconnect', () => {
        players = players.filter(p => p.id !== socket.id);
        io.emit('updatePlayers', players);
        if (players.length === 0) resetGame();
    });
});

function sendQuestion() {
    io.emit('nextQuestion', {
        question: bankSoalan[currentQuestionIndex].soalan,
        options: bankSoalan[currentQuestionIndex].pilihan,
        index: currentQuestionIndex + 1
    });
}

function resetGame() {
    gameStarted = false;
    players.forEach(p => p.score = 0);
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));