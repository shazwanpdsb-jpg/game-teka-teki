const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// 1. BANK SOALAN YANG DAH DITAMBAH (Boleh tambah lagi kalau nak)
const bankSoalanAsal = [
    { soalan: "Banyak-banyak mi, mi apa yang paling manis di dunia?", pilihan: ["Mi Goreng", "Mi Bandung", "Minyak Sapi", "Minyak-sir (Mencintaimu)"], betul: 3 },
    { soalan: "Gajah lalu jambatan runtuh, lembu lalu apa yang putus?", pilihan: ["Jambatan putus", "Tali lembu putus", "Nafas gajah putus", "Putus asa"], betul: 1 },
    { soalan: "Kenapa pemandu bas selalu bawa stering masa memandu?", pilihan: ["Sebab berat", "Sebab kalau bawa tilam nanti tertidur", "Peraturan JPJ", "Saja tunjuk lagak"], betul: 1 },
    { soalan: "Binatang apa yang paling kaya dalam dunia?", pilihan: ["Beruang (Banyak WANG)", "Singa", "Anjing Gold", "Kucing kayangan"], betul: 0 },
    { soalan: "Daun apa yang kalau kita cabut, boleh kecoh satu kampung?", pilihan: ["Daun ketum", "Daun kari", "Daun pintu", "Daun kelapa"], betul: 2 },
    { soalan: "Dalam banyak-banyak kuih, kuih apa yang orang makan luarnya dibuang?", pilihan: ["Karipap", "Kuih Koci", "Tepung Pelita", "Kuih Lapang (Dibalut daun)"], betul: 3 },
    { soalan: "Kenapa pokok kelapa kat tepi pantai selalu condong?", pilihan: ["Ditiup angin pantai", "Nak mengorat pokok sebelah", "Saja acah model", "Sebab nak tengok orang mandi"], betul: 0 },
    { soalan: "Burung apa yang boleh berdiri, boleh baring, tapi tak boleh terbang?", pilihan: ["Burung unta", "Burung penguin", "Burung hantu", "Burung kakak tua"], betul: 1 },
    { soalan: "Banyak-banyak bas, bas apa yang boleh keluar air dan mandi?", pilihan: ["Bas sekolah", "Bas persiaran", "Bas-uh kain / Bas-uh kereta", "Bas ekspres"], betul: 2 },
    { soalan: "Negara apa yang kalau disebut bunyi macam nama makanan?", pilihan: ["Malaysia", "Turkiye", "Japan", "Kuwait (Kueh teow)"], betul: 3 },
    { soalan: "Banyak-banyak kereta, kereta apa yang tak pernah ada tayar?", pilihan: ["Kereta Lamborghini", "Kereta api", "Kereta sorong", "Kereta kabel"], betul: 3 },
    { soalan: "Binatang apa yang ada kepala, ada kaki, tapi tak ada badan?", pilihan: ["Katak", "Kutu", "Ular", "Sotong"], betul: 1 },
    { soalan: "Cili apa yang kalau kita panggil, dia takkan menyahut?", pilihan: ["Cili padi", "Cili sos", "Cili giling", "Cili-f (Silly/Bodoh)"], betul: 3 },
    { soalan: "Ada sebuah lori bawa ayam, sekor ayam terjatuh. Apa yang tinggal?", pilihan: ["Ayam mati", "Bulu ayam", "Lori", "Pemandu lori"], betul: 1 },
    { soalan: "Benda apa yang kita beli warna hitam, masa guna warna merah, bila buang warna kelabu?", pilihan: ["Arang", "Tayar", "Kasut", "Baju hujan"], betul: 0 }
];

let players = []; 
let currentQuestionIndex = 0;
let gameStarted = false;
let bankSoalanRawak = []; // Tempat simpan soalan yang dah di-shuffel

io.on('connection', (socket) => {
    console.log('Seorang pemain bersambung:', socket.id);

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

    // 2. PROSES ACAK/RANDOM SOALAN MULA DI SINI
    socket.on('startGame', () => {
        if (players.length >= 2) {
            gameStarted = true;
            currentQuestionIndex = 0;

            // Salin soalan asal dan susun secara rawak (Shuffle)
            bankSoalanRawak = [...bankSoalanAsal].sort(() => 0.5 - Math.random());
            
            sendQuestion();
        }
    });

    socket.on('submitAnswer', (data) => {
        let player = players.find(p => p.id === socket.id);
        let question = bankSoalanRawak[currentQuestionIndex]; // Ambil dari bank yang dah dirawakkan

        if (player && question) {
            let isCorrect = data.answerIndex === question.betul;
            if (isCorrect) {
                player.score += 10;
            }
            
            socket.emit('answerResult', { correct: isCorrect, correctAns: question.pilihan[question.betul] });
            io.emit('updatePlayers', players);

            setTimeout(() => {
                currentQuestionIndex++;
                // Game tamat selepas 5 soalan (anda boleh tukar nombor 5 ini ikut kesukaan)
                if (currentQuestionIndex < 5 && currentQuestionIndex < bankSoalanRawak.length) {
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
        question: bankSoalanRawak[currentQuestionIndex].soalan,
        options: bankSoalanRawak[currentQuestionIndex].pilihan,
        index: currentQuestionIndex + 1
    });
}

function resetGame() {
    gameStarted = false;
    players.forEach(p => p.score = 0);
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));