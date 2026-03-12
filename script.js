// Game Constants
const GRAVITY = 0.25;
const JUMP_STRENGTH = -5; // Negative to go up
const PIPE_SPEED = 2;
const PIPE_SPAWN_RATE = 120; // Frames between pipes
const PIPE_WIDTH = 52;
const PIPE_GAP = 150;

// Assets
const ASSETS = {
    background: 'b1.jpg',
    player: '1.png'
};

// Game State
let canvas, ctx;
let frames = 0;
let score = 0;
let highScore = localStorage.getItem('flappy_highscore') || 0;
let gameState = 'START'; // START, PLAYING, GAMEOVER
let images = {};

// Game Objects
const player = {
    x: 50,
    y: 150,
    width: 68, // 2x larger (was 34)
    height: 48, // 2x larger (was 24)
    velocity: 0,
    rotation: 0,
    
    draw: function() {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        // Rotate based on velocity
        this.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (this.velocity * 0.1)));
        ctx.rotate(this.rotation);
        
        if (images.player) {
            ctx.drawImage(images.player, -this.width/2, -this.height/2, this.width, this.height);
        } else {
            // Fallback
            ctx.fillStyle = 'yellow';
            ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
        }
        ctx.restore();
    },
    
    update: function() {
        this.velocity += GRAVITY;
        this.y += this.velocity;
        
        // Floor collision
        if (this.y + this.height >= canvas.height) {
            this.y = canvas.height - this.height;
            gameOver();
        }
        
        // Ceiling collision (optional, but good for gameplay)
        if (this.y < 0) {
            this.y = 0;
            this.velocity = 0;
        }
    },
    
    jump: function() {
        this.velocity = JUMP_STRENGTH;
        playSound('jump');
    },
    
    reset: function() {
        this.y = 150;
        this.velocity = 0;
        this.rotation = 0;
    }
};

const background = {
    x: 0,
    draw: function() {
        if (images.background) {
            // Parallax effect or just tiling
            // For now, simple stretch or tile
            // Let's assume the background image is large enough or we tile it
            // Drawing it to cover the canvas
            ctx.drawImage(images.background, this.x, 0, canvas.width, canvas.height);
            ctx.drawImage(images.background, this.x + canvas.width, 0, canvas.width, canvas.height);
        } else {
            ctx.fillStyle = '#70c5ce'; // Default sky blue
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    },
    update: function() {
        this.x = (this.x - 0.5) % canvas.width;
    }
};

const pipes = {
    items: [],
    
    draw: function() {
        for (let i = 0; i < this.items.length; i++) {
            let p = this.items[i];
            
            ctx.fillStyle = '#73bf2e'; // Pipe Green
            ctx.strokeStyle = '#558c22';
            ctx.lineWidth = 2;
            
            // Top Pipe
            ctx.fillRect(p.x, 0, PIPE_WIDTH, p.top);
            ctx.strokeRect(p.x, 0, PIPE_WIDTH, p.top);
            
            // Pipe Cap (Top)
            ctx.fillRect(p.x - 2, p.top - 20, PIPE_WIDTH + 4, 20);
            ctx.strokeRect(p.x - 2, p.top - 20, PIPE_WIDTH + 4, 20);
            
            // Bottom Pipe
            ctx.fillRect(p.x, canvas.height - p.bottom, PIPE_WIDTH, p.bottom);
            ctx.strokeRect(p.x, canvas.height - p.bottom, PIPE_WIDTH, p.bottom);
            
            // Pipe Cap (Bottom)
            ctx.fillRect(p.x - 2, canvas.height - p.bottom, PIPE_WIDTH + 4, 20);
            ctx.strokeRect(p.x - 2, canvas.height - p.bottom, PIPE_WIDTH + 4, 20);
        }
    },
    
    update: function() {
        if (frames % PIPE_SPAWN_RATE === 0) {
            // Calculate random positions
            // Available height for gap
            // Minimum pipe height
            const minPipeHeight = 50;
            // Adjust gap based on screen height if needed
            const currentGap = Math.min(PIPE_GAP, canvas.height - minPipeHeight * 2 - 50);
            
            const maxTop = canvas.height - minPipeHeight - currentGap;
            const topHeight = Math.floor(Math.random() * (maxTop - minPipeHeight + 1) + minPipeHeight);
            
            this.items.push({
                x: canvas.width,
                top: topHeight,
                bottom: canvas.height - topHeight - currentGap,
                passed: false
            });
        }
        
        for (let i = 0; i < this.items.length; i++) {
            let p = this.items[i];
            p.x -= PIPE_SPEED;
            
            // Collision Detection
            if (
                player.x + player.width > p.x && 
                player.x < p.x + PIPE_WIDTH && 
                (player.y < p.top || player.y + player.height > canvas.height - p.bottom)
            ) {
                gameOver();
            }
            
            // Score update
            if (p.x + PIPE_WIDTH < player.x && !p.passed) {
                score++;
                p.passed = true;
                document.getElementById('score-display').innerText = score;
                playSound('score');
            }
            
            // Remove off-screen pipes
            if (p.x + PIPE_WIDTH < 0) {
                this.items.shift();
                i--;
            }
        }
    },
    
    reset: function() {
        this.items = [];
    }
};

// Audio System (Web Audio API)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'jump') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'score') {
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(600, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'hit') {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.2);
    }
}

// Initialization
window.onload = function() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    loadImages();
    setupInputs();
    
    // Start loop
    loop();
};

function resizeCanvas() {
    // Fit to container
    const container = document.getElementById('game-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
}

function loadImages() {
    const bgImg = new Image();
    bgImg.src = ASSETS.background;
    bgImg.onload = () => images.background = bgImg;
    
    const playerImg = new Image();
    playerImg.src = ASSETS.player;
    playerImg.onload = () => images.player = playerImg;
}

function setupInputs() {
    // Mouse/Touch
    canvas.addEventListener('mousedown', handleInput);
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault(); // Prevent scrolling
        handleInput();
    }, { passive: false });
    
    // Keyboard
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            handleInput();
        }
    });
    
    // UI Buttons
    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('restart-btn').addEventListener('click', resetGame);
}

function handleInput() {
    if (gameState === 'PLAYING') {
        player.jump();
    }
}

function startGame() {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    gameState = 'PLAYING';
    document.getElementById('start-screen').classList.remove('active');
    score = 0;
    document.getElementById('score-display').innerText = score;
    player.reset();
    pipes.reset();
    frames = 0;
}

function resetGame() {
    document.getElementById('game-over-screen').classList.remove('active');
    startGame();
}

function gameOver() {
    gameState = 'GAMEOVER';
    playSound('hit');
    
    // Update high score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('flappy_highscore', highScore);
    }
    
    // Update UI
    document.getElementById('current-score').innerText = score;
    document.getElementById('best-score').innerText = highScore;
    document.getElementById('game-over-screen').classList.add('active');
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

function update() {
    if (gameState === 'PLAYING') {
        player.update();
        background.update();
        pipes.update();
        frames++;
    }
}

function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw Background
    background.draw();
    
    // Draw Pipes
    pipes.draw();
    
    // Draw Player
    player.draw();
}
