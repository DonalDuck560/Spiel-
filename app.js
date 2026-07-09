if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(err => console.log(err));
}

// --- SOUND ENGINE ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
    if (audioCtx.state === 'suspended') { audioCtx.resume(); }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'explosion') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(10, now + 0.5);
        gain.gain.setValueAtTime(0.4, now); gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
        osc.start(); osc.stop(now + 0.5);
    } else if (type === 'mg') {
        osc.type = 'square'; osc.frequency.setValueAtTime(300, now);
        gain.gain.setValueAtTime(0.15, now); gain.gain.linearRampToValueAtTime(0.01, now + 0.08);
        osc.start(); osc.stop(now + 0.08);
    }
}

function speak(text) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    window.speechSynthesis.speak(utterance);
}

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// --- GAME STATE ---
let hp = 100;
let currentStage = "boot"; 
let screenShake = 0;
let particles = [];
let bullets = [];

const player = { x: 40, y: 200, radius: 12, speed: 2.5, angle: 0 };
const squad = [
    { x: 30, y: 160, alive: true, name: "Miller" },
    { x: 25, y: 240, alive: true, name: "Jones" }
];

// --- EFFEKTE ---
function createExplosion(x, y) {
    playSound('explosion');
    screenShake = 15; 
    for (let i = 0; i < 20; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            radius: Math.random() * 4 + 2,
            color: Math.random() > 0.5 ? "#ff4500" : "#555555",
            alpha: 1
        });
    }
}

const keys = {};
window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; });
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

// --- GAME UPDATE ---
function update() {
    if (screenShake > 0) screenShake -= 0.5;

    particles.forEach((p, index) => {
        p.x += p.vx; p.y += p.vy; p.alpha -= 0.02;
        if (p.alpha <= 0) particles.splice(index, 1);
    });

    if (currentStage === "strand" && Math.random() < 0.15) {
        playSound('mg');
        bullets.push({ x: canvas.width, y: Math.random() * canvas.height, speed: 8 });
    }

    bullets.forEach((b, index) => {
        b.x -= b.speed;
        let dist = Math.hypot(player.x - b.x, player.y - b.y);
        if (dist < player.radius) {
            hp -= 5;
            bullets.splice(index, 1);
            document.getElementById("hp-display").innerText = hp;
        }
        if (b.x < 0) bullets.splice(index, 1);
    });

    if (Math.random() < 0.02) {
        let expX = Math.random() * canvas.width;
        let expY = Math.random() * canvas.height;
        if (currentStage === "boot" && expX < 150) expX = 200; 
        createExplosion(expX, expY);
    }

    let dx = 0, dy = 0, moved = false;
    if (keys["w"] || keys["arrowup"]) { dy = -player.speed; moved = true; }
    if (keys["s"] || keys["arrowdown"]) { dy = player.speed; moved = true; }
    if (keys["a"] || keys["arrowleft"]) { dx = -player.speed; moved = true; }
    if (keys["d"] || keys["arrowright"]) { dx = player.speed; moved = true; }

    player.x += dx; player.y += dy;
    if (moved) player.angle = Math.atan2(dy, dx);

    if (currentStage === "boot") {
        if (player.x < 15) player.x = 15;
        if (player.x > 120) {
            currentStage = "strand";
            document.getElementById("location-display").innerText = "Omaha Beach";
            speak("Die Rampe ist unten! Raus, raus, raus! Sucht Deckung am Strand!");
        }
        if (player.y < 130) player.y = 130;
        if (player.y > 270) player.y = 270;
    }

    squad.forEach((m, i) => {
        if (!m.alive) return;
        let targetX = player.x - 25;
        let targetY = player.y + (i === 0 ? -30 : 30);
        m.x += (targetX - m.x) * 0.05;
        m.y += (targetY - m.y) * 0.05;

        if (currentStage === "strand" && m.x > 200 && Math.random() < 0.002) {
            m.alive = false;
            speak(`${m.name} wurde getroffen! Sanitäter!`);
        }
    });

    if (hp <= 0) {
        alert("Du bist am Strand gefallen. Das Spiel startet neu.");
        hp = 100; currentStage = "boot"; player.x = 40; player.y = 200;
        squad.forEach(m => m.alive = true);
        document.getElementById("hp-display").innerText = hp;
        document.getElementById("location-display").innerText = "Im Landungsboot";
    }
}

// --- RENDER ---
function draw() {
    ctx.save();
    if (screenShake > 0) {
        let dx = (Math.random() - 0.5) * screenShake;
        let dy = (Math.random() - 0.5) * screenShake;
        ctx.translate(dx, dy);
    }

    ctx.fillStyle = currentStage === "boot" ? "#1d2a3a" : "#c2b280";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentStage === "boot" || player.x < 250) {
        ctx.fillStyle = "#5a6366"; 
        ctx.fillRect(0, 120, 130, 160);
        ctx.fillStyle = "#333b3d";
        ctx.fillRect(125, 130, 8, 140);
    }

    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    ctx.fillStyle = "#ffffff";
    bullets.forEach(b => ctx.fillRect(b.x, b.y, 6, 2));

    squad.forEach(m => {
        if (!m.alive) {
            ctx.fillStyle = "#3a3a3a";
            ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, Math.PI*2); ctx.fill();
            return;
        }
        ctx.fillStyle = "#556b2f";
        ctx.beginPath(); ctx.arc(m.x, m.y, 11, 0, Math.PI*2); ctx.fill();
    });

    ctx.fillStyle = "#84cc16";
    ctx.beginPath(); ctx.arc(player.x, player.y, 12, 0, Math.PI*2); ctx.fill();

    ctx.restore();
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

document.getElementById("location-display").innerText = "Im Landungsboot";
speak("Kopf runter! Wir erreichen gleich den Strand. Macht euch bereit.");
loop();
