//   CONFIGURAÇÕES BÁSICAS  
let GAME_WIDTH = 500; // Largura do tabuleiro do jogo (em pixels)
let GAME_HEIGHT = 750; // Altura do tabuleiro do jogo (em pixels)
const PLAYER_SIZE = 30; // Tamanho do jogador
const PLAYER_SPEED = 6; // Velocidade de movimentação
const MAX_LIVES = 3; // Número máximo de vidas do jogador
const LEADERBOARD_KEY = 'pollutionGameLeaderboard'; // Chave para guardar classificação no localStorage
const MAX_LEADERBOARD_ENTRIES = 10; // Quantidade máxima de jogadores no ranking

//   FUNÇÃO DE AJUSTE DE DIMENSÃO  
/*
 * Atualiza variáveis de dimensão do jogo conforme a largura/altura real do elemento
 * Responsivo para diferentes tamanhos de tela e dispositivo
 */
function adjustGameDimensions() {
    const gameBoardEl = document.querySelector('.game-board');
    if (gameBoardEl) {
        GAME_WIDTH = gameBoardEl.offsetWidth;
        GAME_HEIGHT = gameBoardEl.offsetHeight;
    }
}

// Reajusta posição do jogador caso a tela mude (ex.: resize browser/mobile)
window.addEventListener('resize', () => {
    if (gameState === 'playing' || gameState === 'paused') {
        adjustGameDimensions();
        playerPos.x = Math.max(0, Math.min(playerPos.x, GAME_WIDTH - PLAYER_SIZE));
        playerPos.y = Math.max(0, Math.min(playerPos.y, GAME_HEIGHT - PLAYER_SIZE));
        playerEl.style.left = playerPos.x + 'px';
        playerEl.style.top = playerPos.y + 'px';
    }
});

//   ESTADO CENTRAL DO JOGO  
let gameState = 'menu'; // Estado atual
let score = 0; // Pontuação
let time = 0; // Tempo sobrevivido
let lives = MAX_LIVES; // Vidas restantes
let playerPos = { x: 235, y: 700 }; // Posição inicial do jogador
let obstacles = []; // Lista de obstáculos
let powerups = []; // Lista de power-ups
let activePowerups = {}; // Power-ups ativos no momento
let keysPressed = {}; // Teclas pressionadas pelo jogador
let spawnCounter = 0; // Controla spawn de obstáculos
let powerupSpawnCounter = 0; // Controla spawn de power-ups
let gameLoopId = null; // Intervalo do loop principal do jogo
let timerLoopId = null; // Intervalo do timer de sobrevivência
let lastTrailTime = 0; // Controla efeito de trilha do jogador

//   ESTATÍSTICAS DO JOGADOR  
let stats = { dodged: 0, powerupsCollected: 0, highScore: 0 }; // Obstáculos evitados, power-ups coletados, recorde

//   DEFINIÇÕES DE CONQUISTAS  
/*
 * Cada conquista possui:
 *  - nome
 *  - descrição
 *  - estado (desbloqueada ou não)
 *  - ícone
 *  - progresso/acúmulo, se aplicável
 */
const achievements = {
    collector: { name: 'Colecionador', desc: 'Colete 10 power-ups', unlocked: false, icon: '⭐', progress: 0, goal: 10 },
    reflexes: { name: 'Reflexos Rápidos', desc: 'Esquive 100 obstáculos', unlocked: false, icon: '⚡', progress: 0, goal: 100 },
    survivor: { name: 'Sobrevivente Nato', desc: 'Sobreviva por 60 segundos', unlocked: false, icon: '🎖️' },
    ecoWarrior: { name: 'Guerreiro Eco', desc: 'Pontue 500 pontos', unlocked: false, icon: '🌿' }
};

// Lista de dicas de sustentabilidade para exibir no fim do jogo
const sustainabilityTips = [
    "Use canudos e copos reutilizáveis.",
    "Leve sua própria sacola ao fazer compras.",
    "Prefira produtos com embalagens recicláveis.",
    "Separe seu lixo para reciclagem.",
    "Desligue aparelhos da tomada quando não estiver usando.",
    "Opte por transporte público ou bicicleta.",
    "Evite desperdício de alimentos.",
    "Doe itens que não usa mais.",
    "Use produtos de limpeza ecológicos.",
    "Descarte pilhas e baterias em locais apropriados."
];

//   LINKS PARA ELEMENTOS DA INTERFACE (DOM)  
const playerEl = document.getElementById('player');
const obstaclesEl = document.getElementById('obstacles');
const powerupsEl = document.getElementById('powerups');
const trailsEl = document.getElementById('trails');
const bgEffectsEl = document.getElementById('bgEffects');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const livesContainerEl = document.getElementById('livesContainer');
const activePowerupsEl = document.getElementById('activePowerups');
const dodgedCountEl = document.getElementById('dodgedCount');
const powerupCountEl = document.getElementById('powerupCount');
const highScoreEl = document.getElementById('highScore');
const mainMenuEl = document.getElementById('mainMenu');
const tutorialScreenEl = document.getElementById('tutorialScreen');
const achievementsScreenEl = document.getElementById('achievementsScreen');
const leaderboardScreenEl = document.getElementById('leaderboardScreen');
const pauseScreenEl = document.getElementById('pauseScreen');
const gameOverScreenEl = document.getElementById('gameOverScreen');
const gameContainerEl = document.getElementById('gameContainer');

//   EVENTOS DOS BOTÕES DE TELAS  
document.getElementById('playBtn').addEventListener('click', startGame);
document.getElementById('tutorialBtn').addEventListener('click', showTutorial);
document.getElementById('achievementsBtn').addEventListener('click', showAchievements);
document.getElementById('leaderboardBtn').addEventListener('click', showLeaderboard);
document.getElementById('closeTutorialBtn').addEventListener('click', hideTutorial);
document.getElementById('closeAchievementsBtn').addEventListener('click', hideAchievements);
document.getElementById('closeLeaderboardBtn').addEventListener('click', hideLeaderboard);
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.getElementById('mainMenuBtn').addEventListener('click', returnToMenu);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('menuBtn').addEventListener('click', returnToMenu);

//   EVENTOS DE TECLADO PARA CONTROLE  
/*
 * Registra teclas pressionadas para movimentação.
 * Pausa o jogo se 'ESC' for pressionado.
 */
window.addEventListener('keydown', (e) => {
    keysPressed[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === 'escape' && gameState === 'playing') pauseGame();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(e.key.toLowerCase()))
        e.preventDefault();
});
window.addEventListener('keyup', (e) => {
    keysPressed[e.key.toLowerCase()] = false;
});

//   FUNÇÕES DE EFEITO VISUAL  
/*
 * Insere bolhas/fluidos no fundo do tabuleiro (elemento decorativo)
 */
function createBackgroundEffects() {
    bgEffectsEl.innerHTML = '';
    for (let i = 0; i < 8; i++) {
        const p = document.createElement('div');
        p.className = 'absolute rounded-full bg-white/5 blur-xl';
        const s = Math.random() * 60 + 20;
        p.style.width = s + 'px';
        p.style.height = s + 'px';
        p.style.left = Math.random() * GAME_WIDTH + 'px';
        p.style.top = Math.random() * GAME_HEIGHT + 'px';
        p.style.animation = `float ${Math.random() * 3 + 2}s ease-in-out infinite`;
        p.style.animationDelay = Math.random() * 2 + 's';
        bgEffectsEl.appendChild(p);
    }
}

/*
 * Cria trilha luminosa atrás do jogador ao se mover
 */
function createTrail() {
    const n = Date.now();
    if (n - lastTrailTime < 50) return;
    lastTrailTime = n;
    const t = document.createElement('div');
    t.className = 'trail';
    t.style.width = PLAYER_SIZE + 'px';
    t.style.height = PLAYER_SIZE + 'px';
    t.style.left = playerPos.x + 'px';
    t.style.top = playerPos.y + 'px';
    t.style.background = 'linear-gradient(135deg, rgba(251, 191, 36, 0.4), rgba(245, 158, 11, 0.4))';
    trailsEl.appendChild(t);
    setTimeout(() => t.remove(), 500);
}

/*
 * Cria partículas explosivas para colisão ou coleta de power-ups
 */
function createParticles(x, y, c) {
    for (let i = 0; i < 8; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        p.style.width = '8px';
        p.style.height = '8px';
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.background = c;
        const a = (Math.PI * 2 * i) / 8;
        const v = 50;
        const vx = Math.cos(a) * v;
        const vy = Math.sin(a) * v;
        p.style.transform = `translate(${vx}px, ${vy}px)`;
        trailsEl.appendChild(p);
        setTimeout(() => p.remove(), 1000);
    }
}

//   MOVIMENTAÇÃO DO JOGADOR  
function updatePlayer() {
    let nX = playerPos.x, nY = playerPos.y;
    // Se 'slowmo' está ativo, diminui a velocidade
    const s = activePowerups.slowmo ? PLAYER_SPEED * 0.5 : PLAYER_SPEED;
    if (keysPressed['arrowleft'] || keysPressed['a']) nX -= s;
    if (keysPressed['arrowright'] || keysPressed['d']) nX += s;
    if (keysPressed['arrowup'] || keysPressed['w']) nY -= s;
    if (keysPressed['arrowdown'] || keysPressed['s']) nY += s;
    playerPos.x = Math.max(0, Math.min(nX, GAME_WIDTH - PLAYER_SIZE));
    playerPos.y = Math.max(0, Math.min(nY, GAME_HEIGHT - PLAYER_SIZE));
    playerEl.style.left = playerPos.x + 'px';
    playerEl.style.top = playerPos.y + 'px';
    createTrail();
}

//   FUNÇÕES DE OBSTÁCULOS E POWER-UPS  
/*
 * Gera obstáculo em posição aleatória no topo do tabuleiro
 */
function spawnObstacle() {
    const types = [
        { emoji: '🛍️', color: 'from-red-500 to-red-600', speed: 3.5, size: 30 },
        { emoji: '💨', color: 'from-gray-600 to-gray-700', speed: 4, size: 35 },
        { emoji: '🛢️', color: 'from-yellow-800 to-yellow-900', speed: 3, size: 30 },
        { emoji: '📱', color: 'from-blue-700 to-blue-800', speed: 2.5, size: 40 },
        { emoji: '🗑️', color: 'from-green-800 to-green-900', speed: 3.8, size: 30 }
    ];
    const obstacleType = types[Math.floor(Math.random() * types.length)];
    const baseSpeed = obstacleType.speed + (time / 20);
    obstacles.push({ x: Math.random() * (GAME_WIDTH - obstacleType.size), y: -obstacleType.size, ...obstacleType, speed: baseSpeed });
}

/*
 * Gera power-up especial
 */
function spawnPowerup() {
    const types = [
        { type: 'shield', emoji: '🛡️', color: 'from-blue-400 to-blue-600', duration: 3000 },
        { type: 'slowmo', emoji: '⏰', color: 'from-purple-400 to-purple-600', duration: 5000 },
        { type: 'recycle', emoji: '♻️', color: 'from-green-400 to-green-600', points: 10 }
    ];
    const powerupType = types[Math.floor(Math.random() * types.length)];
    powerups.push({ x: Math.random() * (GAME_WIDTH - 30), y: -30, size: 30, speed: 2.5, ...powerupType });
}

/*
 * Atualiza posição e verifica colisão dos obstáculos
 */
function updateObstacles() {
    spawnCounter++;
    // Diminui intervalo de geração conforme tempo
    const sR = Math.max(15, 30 - (time / 5));
    if (spawnCounter > sR) {
        spawnObstacle();
        spawnCounter = 0;
    }
    // Obstáculos andam mais devagar com power-up slowmo ativo
    const oS = activePowerups.slowmo ? 0.5 : 1;
    obstacles = obstacles.map(o => ({ ...o, y: o.y + o.speed * oS }));
    obstacles = obstacles.filter(o => {
        // Proteção ativa: obstáculos não colidem
        if (activePowerups.shield) return o.y <= GAME_HEIGHT;
        // Calcula colisão
        const dX = playerPos.x + PLAYER_SIZE / 2 - (o.x + o.size / 2);
        const dY = playerPos.y + PLAYER_SIZE / 2 - (o.y + o.size / 2);
        if (Math.sqrt(dX * dX + dY * dY) < PLAYER_SIZE / 2 + o.size / 2) {
            handleCollision();
            return false;
        }
        // Se saiu do tabuleiro, soma estatística de esquiva
        if (o.y > GAME_HEIGHT) {
            stats.dodged++;
            dodgedCountEl.textContent = stats.dodged;
            score += 1;
            scoreEl.textContent = score;
            checkAchievements();
            return false;
        }
        return true;
    });
    renderObstacles();
}

/*
 * Atualiza posição e coleta dos power-ups no tabuleiro
 */
function updatePowerups() {
    powerupSpawnCounter++;
    if (powerupSpawnCounter > 200) {
        spawnPowerup();
        powerupSpawnCounter = 0;
    }
    powerups = powerups.map(p => ({ ...p, y: p.y + p.speed }));
    powerups = powerups.filter(p => {
        // Calcula colisão com jogador para coletar
        const dX = playerPos.x + PLAYER_SIZE / 2 - (p.x + p.size / 2);
        const dY = playerPos.y + PLAYER_SIZE / 2 - (p.y + p.size / 2);
        if (Math.sqrt(dX * dX + dY * dY) < PLAYER_SIZE / 2 + p.size / 2) {
            collectPowerup(p);
            return false;
        }
        return p.y <= GAME_HEIGHT;
    });
    renderPowerups();
}

//   RENDERIZAÇÃO VISUAL DOS ELEMENTOS  
/*
 * Desenha obstáculos na tela conforme atualização dos dados
 */
function renderObstacles() {
    obstaclesEl.innerHTML = '';
    obstacles.forEach(obs => {
        const div = document.createElement('div');
        div.className = `absolute rounded-full bg-gradient-to-br ${obs.color} flex items-center justify-center text-lg rotate`;
        div.style.width = obs.size + 'px';
        div.style.height = obs.size + 'px';
        div.style.left = obs.x + 'px';
        div.style.top = obs.y + 'px';
        div.style.boxShadow = '0 4px 15px rgba(0,0,0,0.3)';
        div.style.border = '2px solid rgba(255, 255, 255, 0.3)';
        div.textContent = obs.emoji;
        obstaclesEl.appendChild(div);
    });
}

/*
 * Desenha power-ups na tela com animação luminosa
 */
function renderPowerups() {
    powerupsEl.innerHTML = '';
    powerups.forEach(pw => {
        const div = document.createElement('div');
        div.className = `absolute rounded-full bg-gradient-to-br ${pw.color} flex items-center justify-center text-lg pulse`;
        div.style.width = pw.size + 'px';
        div.style.height = pw.size + 'px';
        div.style.left = pw.x + 'px';
        div.style.top = pw.y + 'px';
        div.style.boxShadow = '0 0 20px rgba(255, 255, 255, 0.7)';
        div.style.border = '2px solid rgba(255, 255, 255, 0.5)';
        div.textContent = pw.emoji;
        powerupsEl.appendChild(div);
    });
}

//   LÓGICA DE COLETA DE POWER-UP  
function collectPowerup(p) {
    stats.powerupsCollected++;
    powerupCountEl.textContent = stats.powerupsCollected;
    createParticles(p.x + p.size / 2, p.y + p.size / 2, '#10b981');
    // Pontuação extra: reciclagem
    if (p.points) {
        score += p.points;
        scoreEl.textContent = score;
    }
    // Aplica efeito temporário de power-up
    if (p.duration) {
        activePowerups[p.type] = true;
        updateActivePowerups();
        setTimeout(() => {
            delete activePowerups[p.type];
            updateActivePowerups();
        }, p.duration);
    }
    checkAchievements();
}

/*
 * Atualiza exibição dos power-ups ativos no painel lateral
 */
function updateActivePowerups() {
    activePowerupsEl.innerHTML = '';
    const aK = Object.keys(activePowerups);
    if (aK.length === 0) {
        activePowerupsEl.innerHTML = '<span class="text-gray-400 text-xs">Nenhum</span>';
        return;
    }
    aK.forEach(t => {
        const i = { shield: '🛡️', slowmo: '⏰', recycle: '♻️' };
        const d = document.createElement('div');
        d.className = 'text-xl md:text-2xl pulse';
        d.textContent = i[t] || '⭐';
        activePowerupsEl.appendChild(d);
    });
}

//   GERENCIA COLISÕES E VIDAS  
function handleCollision() {
    // Power-up de escudo protege contra dano
    if (activePowerups.shield) return;
    lives--;
    updateLives();
    createParticles(playerPos.x + PLAYER_SIZE / 2, playerPos.y + PLAYER_SIZE / 2, '#ef4444');
    playerEl.classList.add('shake');
    setTimeout(() => playerEl.classList.remove('shake'), 300);
    // Fim de jogo se vidas esgotarem
    if (lives <= 0) endGame();
}

/*
 * Atualiza painel gráfico de vidas
 */
function updateLives() {
    livesContainerEl.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
        const h = document.createElement('span');
        h.className = 'text-xl md:text-2xl';
        h.textContent = i < lives ? '❤️' : '🖤';
        livesContainerEl.appendChild(h);
    }
}

//   LOOP PRINCIPAL DO JOGO  
function gameLoop() {
    if (gameState !== 'playing') return;
    updatePlayer();
    updateObstacles();
    updatePowerups();
}

/*
 * Inicia cronômetro de tempo sobrevivido
 */
function startTimer() {
    timerLoopId = setInterval(() => {
        time++;
        timeEl.textContent = time;
        checkAchievements();
    }, 1000);
}

/*
 * Pausa o jogo e exibe modal apropriado
 */
function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    clearInterval(gameLoopId);
    clearInterval(timerLoopId);
    pauseScreenEl.classList.remove('hidden-screen');
}

/*
 * Continua o jogo após pausa
 */
function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    pauseScreenEl.classList.add('hidden-screen');
    gameLoopId = setInterval(gameLoop, 30);
    startTimer();
}

//   GERENCIAMENTO DE RANKING  
function getLeaderboard() {
    return JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || '[]');
}

/*
 * Salva pontuação do jogador no ranking local (localStorage)
 */
function saveToLeaderboard(score, name) {
    const b = getLeaderboard();
    b.push({ name, score });
    b.sort((a, b) => b.score - a.score);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(b.slice(0, MAX_LEADERBOARD_ENTRIES)));
}

/*
 * Verifica se atingiu pontuação para entrar no ranking
 */
function checkLeaderboard(score) {
    const b = getLeaderboard();
    return b.length < MAX_LEADERBOARD_ENTRIES || score > (b[b.length - 1]?.score || 0);
}

/*
 * Exibe modal da tabela de classificação
 */
function showLeaderboard() {
    const b = getLeaderboard();
    const c = document.getElementById('leaderboardContainer');
    c.innerHTML = b.length === 0
        ? `<p class="text-white/70">A tabela está vazia. Jogue para marcar seu nome!</p>`
        : `<table class="leaderboard-table"><thead><tr><th>#</th><th>Nome</th><th class="text-right">Pontos</th></tr></thead><tbody>${b.map((e, i) => `<tr><td class="rank">${i + 1}</td><td>${e.name}</td><td class="score">${e.score}</td></tr>`).join('')}</tbody></table>`;
    leaderboardScreenEl.classList.remove('hidden-screen');
}
function hideLeaderboard() { leaderboardScreenEl.classList.add('hidden-screen'); }

//   CICLO DE VIDA PRINCIPAL DO JOGO  
/*
 * Inicia o jogo: reseta estado e exibe tela do tabuleiro
 */
function startGame() {
    gameState = 'playing';
    score = 0;
    time = 0;
    lives = MAX_LIVES;
    obstacles = [];
    powerups = [];
    activePowerups = {};
    spawnCounter = 0;
    powerupSpawnCounter = 0;
    keysPressed = {};
    stats.dodged = 0;
    stats.powerupsCollected = 0;

    // Alterna telas de interface
    mainMenuEl.classList.add('hidden-screen');
    gameOverScreenEl.classList.add('hidden-screen');
    pauseScreenEl.classList.add('hidden-screen');
    gameContainerEl.classList.remove('hidden-screen');

    adjustGameDimensions();
    playerPos = { x: GAME_WIDTH / 2 - PLAYER_SIZE / 2, y: GAME_HEIGHT - PLAYER_SIZE - 20 };

    // Atualiza painel
    scoreEl.textContent = score;
    timeEl.textContent = time;
    dodgedCountEl.textContent = stats.dodged;
    powerupCountEl.textContent = stats.powerupsCollected;
    updateLives();
    updateActivePowerups();
    playerEl.style.left = playerPos.x + 'px';
    playerEl.style.top = playerPos.y + 'px';

    createBackgroundEffects();

    if (gameLoopId) clearInterval(gameLoopId);
    if (timerLoopId) clearInterval(timerLoopId);

    gameLoopId = setInterval(gameLoop, 30);
    startTimer();
}

/*
 * Finaliza o jogo quando vidas se esgotam
 * Atualiza ranking e exibe tela de resultado
 */
function endGame() {
    gameState = 'gameOver';
    clearInterval(gameLoopId);
    clearInterval(timerLoopId);
    gameContainerEl.classList.add('hidden-screen');

    // Recorde de pontuação
    const currentHighScore = getLeaderboard()[0]?.score || 0;
    stats.highScore = Math.max(currentHighScore, score);
    highScoreEl.textContent = stats.highScore;

    // Exibe prompt para inserir iniciais se pontuação entrar na tabela
    if (checkLeaderboard(score)) {
        let name = prompt("Você entrou na Tabela de Classificação!\nDigite suas iniciais (3 letras):");
        if (name) {
            name = name.trim().substring(0, 3).toUpperCase() || "JOG";
            saveToLeaderboard(score, name);
        }
    }

    // Atualiza estatísticas finais e dica de sustentabilidade
    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalDodged').textContent = stats.dodged;
    document.getElementById('finalPowerups').textContent = stats.powerupsCollected;
    document.getElementById('finalTime').textContent = time;
    document.getElementById('tipText').textContent = sustainabilityTips[Math.floor(Math.random() * sustainabilityTips.length)];
    gameOverScreenEl.classList.remove('hidden-screen');

    checkAchievements();
}

//   GERENCIAMENTO DE TELAS/MODAIS  
function returnToMenu() {
    gameState = 'menu';
    clearInterval(gameLoopId);
    clearInterval(timerLoopId);
    [gameContainerEl, gameOverScreenEl, pauseScreenEl, leaderboardScreenEl, achievementsScreenEl, tutorialScreenEl].forEach(el => el.classList.add('hidden-screen'));
    mainMenuEl.classList.remove('hidden-screen');
}
function showTutorial() { tutorialScreenEl.classList.remove('hidden-screen'); }
function hideTutorial() { tutorialScreenEl.classList.add('hidden-screen'); }

//   TELA DE CONQUISTAS  
function showAchievements() {
    const listEl = document.getElementById('achievementsList');
    listEl.innerHTML = '';
    Object.entries(achievements).forEach(([key, ach]) => {
        const div = document.createElement('div');
        div.className = `glass-effect p-4 ${ach.unlocked ? 'bg-green-500/20' : 'bg-white/5'}`;
        let progressText = ach.progress !== undefined ? ` (${ach.progress}/${ach.goal})` : '';
        div.innerHTML = `<div class="flex items-center gap-3">
                            <div class="text-3xl">${ach.icon}</div>
                            <div class="flex-1 text-left">
                                <p class="font-bold ${ach.unlocked ? 'text-yellow-400' : 'text-white/70'}">${ach.name}${progressText}</p>
                                <p class="text-sm text-white/60">${ach.desc}</p>
                            </div>
                            ${ach.unlocked ? '✅' : '🔒'}
                        </div>`;
        listEl.appendChild(div);
    });
    achievementsScreenEl.classList.remove('hidden-screen');
}
function hideAchievements() { achievementsScreenEl.classList.add('hidden-screen'); }

//   LÓGICA DE PROGRESSÃO E DESTRAVO DE CONQUISTAS  
function checkAchievements() {
    // Progresso acumulativo nas conquistas
    if (!achievements.collector.unlocked) {
        achievements.collector.progress = stats.powerupsCollected;
        if (stats.powerupsCollected >= 10) unlockAchievement('collector');
    }
    if (!achievements.reflexes.unlocked) {
        achievements.reflexes.progress = stats.dodged;
        if (stats.dodged >= 100) unlockAchievement('reflexes');
    }
    if (!achievements.survivor.unlocked && time >= 60) unlockAchievement('survivor');
    if (!achievements.ecoWarrior.unlocked && score >= 500) unlockAchievement('ecoWarrior');
}

// Desbloqueia conquista e exibe popup
function unlockAchievement(key) {
    if (achievements[key]?.unlocked) return;
    achievements[key].unlocked = true;
    showAchievementPopup(achievements[key]);
}
function showAchievementPopup(ach) {
    const p = document.createElement('div');
    p.className = 'achievement-popup';
    p.innerHTML = `<div class="flex items-center gap-3">
        <div class="text-3xl">${ach.icon}</div>
        <div>
            <p class="font-bold text-white">Conquista Desbloqueada!</p>
            <p class="text-sm text-white/90">${ach.name}</p>
        </div>
    </div>`;
    document.body.appendChild(p);
    setTimeout(() => {
        p.style.animation = 'slideIn 0.5s ease-out reverse';
        setTimeout(() => p.remove(), 500);
    }, 3000);
}

//   INICIALIZAÇÃO DO JOGO  
stats.highScore = getLeaderboard()[0]?.score || 0;
highScoreEl.textContent = stats.highScore;
adjustGameDimensions();
createBackgroundEffects();