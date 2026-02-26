"use strict";

let player;
let bullets = [];
let crosshair;
let grassArray = [];
let zeds = [];
let obstacles = [];

let moveFor = false;
let moveBck = false;
let angle;
let movementSpeed = 4;

let bulletAngle;
let bulletSpeed = 20;
let bulletActive = false;
let canShoot = true;

let imagesScale = 0.4;
let playerSprite = "../Assets/idle/survivor-idle_shotgun_0.png";
let zombieSprite = "../Assets/Movement/skeleton-move_4.png";
let grassSprite = "../Assets/grass.png";

let canvasWidth = 2100;
let canvasHeight = 1180;

let gameOver = false;
let score = 0;
let highSccore = 0;
let playerHearts = 5;

let spawnZedInterval;
let zedWaitTime = [];
let zedAnim = [];

function startGame() {
    GameArea.start();
    player = new Component(313 * imagesScale, 207 * imagesScale, playerSprite, canvasWidth/2 - (313*imagesScale)/2, canvasHeight/2 - (202*imagesScale)/2, "player");

    // Grass
    grassArray = [];
    for (let gx=-canvasWidth; gx<=canvasWidth; gx+=canvasWidth){
        for (let gy=-canvasHeight; gy<=canvasHeight; gy+=canvasHeight){
            grassArray.push(new Component(canvasWidth, canvasHeight, grassSprite, gx, gy, "grass"));
        }
    }

    // Bullets
    for(let i=0; i<3; i++) {
        let b = new Component(10, 2, "../Assets/bullet.png", -10, -2, "image");
        b.startX = 0;
        b.startY = 0;
        b.maxDist = 1000;
        bullets.push(b);
    }

    crosshair = new Component(40, 40, "../Assets/image0002.png", canvasWidth/2, canvasHeight/2, "image");

    // Obstacles (randomized)
    generateObstacles();

    window.addEventListener("keydown", handleMovementPress);
    window.addEventListener("keyup", handleMovementRelease);
    window.addEventListener("mousedown", Shoot);
    window.addEventListener("keydown", function(e){ if(gameOver && e.key.toLowerCase() === "q") restartGame(); });

    spawnZedInterval = setInterval(spawnZed, getRandomInterval());
    score = 0;
    playerHearts = 5;
}

let GameArea = {
    canvas: document.createElement("canvas"),
    start: function(){
        this.canvas.width = canvasWidth;
        this.canvas.height = canvasHeight;
        this.context = this.canvas.getContext("2d");
        clearInterval(this.interval);
        this.interval = setInterval(updateGameArea, 20);
        this.canvas.id = "Game-Window";
        document.body.appendChild(this.canvas);
    },
    clear: function(){ this.context.clearRect(0, 0, this.canvas.width, this.canvas.height); }
};

function Component(width, height, source, x, y, type, angle=0){
    this.type = type;
    this.angle = angle;
    this.width = width;
    this.height = height;
    this.x = x;
    this.y = y;
    if(type === "image" || type === "grass" || type === "player"){
        this.image = new Image();
        this.image.src = (type === "player") ? playerSprite : source;
    }
    this.update = function(){
        let ctx = GameArea.context;
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        ctx.rotate(this.angle);
        if(type === "image" || type === "grass" || type === "player") ctx.drawImage(this.image, -this.width/2, -this.height/2, this.width, this.height);
        else if(type === "black" || type === "gray"){
            ctx.fillStyle = type === "black" ? "black" : "gray";
            ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
        }
        ctx.restore();
    }
}

// --- COLLISION HELPER ---
function checkCollision(obj1, obj2){
    return obj1.x + obj1.width > obj2.x &&
           obj1.x < obj2.x + obj2.width &&
           obj1.y + obj1.height > obj2.y &&
           obj1.y < obj2.y + obj2.height;
}

// --- RANDOM OBSTACLES ---
function generateObstacles(){
    obstacles = [];
    for(let i=0; i<10; i++){
        let w = 50 + Math.random()*100;
        let h = 20 + Math.random()*100;
        let type = Math.random() < 0.5 ? "black" : "gray";
        let x = Math.random()*(canvasWidth-200) + 100;
        let y = Math.random()*(canvasHeight-200) + 100;
        obstacles.push(new Component(w, h, null, x, y, type));
    }
}

// --- SLIDING COLLISION HELPER ---
function resolveCollision(obj, dx, dy){
    let newX = obj.x + dx;
    let newY = obj.y + dy;
    let finalDX = dx;
    let finalDY = dy;

    for(let obs of obstacles){
        if(obs.type === "black" || obs.type === "gray"){
            if(checkCollision({x:newX, y:obj.y, width:obj.width, height:obj.height}, obs)) finalDX = 0;
            if(checkCollision({x:obj.x, y:newY, width:obj.width, height:obj.height}, obs)) finalDY = 0;
        }
    }

    if(finalDX === 0 && finalDY !== 0) newX = obj.x;
    if(finalDY === 0 && finalDX !== 0) newY = obj.y;

    return {dx: finalDX, dy: finalDY};
}

// --- ZOMBIE ATTACK LINE-OF-SIGHT CHECK ---
function canZombieAttack(z){
    let x1 = z.x + z.width/2;
    let y1 = z.y + z.height/2;
    let x2 = canvasWidth/2;
    let y2 = canvasHeight/2;
    for(let obs of obstacles){
        if(obs.type === "black"){
            if(lineIntersectsRect(x1, y1, x2, y2, obs)) return false;
        }
    }
    return true;
}

function lineIntersectsRect(x1, y1, x2, y2, rect){
    let left = rect.x;
    let right = rect.x + rect.width;
    let top = rect.y;
    let bottom = rect.y + rect.height;

    if(lineIntersectsLine(x1,y1,x2,y2,left,top,right,top)) return true;
    if(lineIntersectsLine(x1,y1,x2,y2,left,bottom,right,bottom)) return true;
    if(lineIntersectsLine(x1,y1,x2,y2,left,top,left,bottom)) return true;
    if(lineIntersectsLine(x1,y1,x2,y2,right,top,right,bottom)) return true;

    return false;
}

function lineIntersectsLine(x1,y1,x2,y2,x3,y3,x4,y4){
    let denom = (y4 - y3)*(x2 - x1) - (x4 - x3)*(y2 - y1);
    if(denom === 0) return false;
    let ua = ((x4 - x3)*(y1 - y3) - (y4 - y3)*(x1 - x3)) / denom;
    let ub = ((x2 - x1)*(y1 - y3) - (y2 - y1)*(x1 - x3)) / denom;
    return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
}

// --- GAME LOOP ---
function updateGameArea(){
    GameArea.clear();
    let ctx = GameArea.context;

    onmousemove = function(e){
        let rect = GameArea.canvas.getBoundingClientRect();
        angle = Math.atan2(e.clientY - rect.top - player.y - player.height/2, e.clientX - rect.left - player.x - player.width/2);
        player.angle = angle;
        crosshair.x = e.clientX - rect.left - 24;
        crosshair.y = e.clientY - rect.top - 17;
    }

    if(gameOver){
        ctx.fillStyle = "red";
        ctx.fillRect(0,0,canvasWidth,canvasHeight);
        ctx.font = "80px Comic Sans MS";
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.fillText("YOU DIED", canvasWidth/2, canvasHeight/2 - 100);
        ctx.font = "50px Comic Sans MS";
        ctx.fillText("PRESS Q TO RESTART", canvasWidth/2, canvasHeight/2);
        ctx.fillText("HIGHSCORE: " + highSccore, canvasWidth/2, canvasHeight/2 + 100);
        return;
    }

    // --- Player movement ---
    let dx = 0, dy = 0;
    if(moveFor){ dx += movementSpeed * Math.cos(player.angle); dy += movementSpeed * Math.sin(player.angle); }
    if(moveBck){ dx -= movementSpeed * Math.cos(player.angle); dy -= movementSpeed * Math.sin(player.angle); }

    let result = resolveCollision(player, dx, dy);
    dx = result.dx;
    dy = result.dy;

    // Move world opposite player
    for(let grass of grassArray) grass.x -= dx, grass.y -= dy, grass.update();
    for(let z of zeds) z.x -= dx, z.y -= dy; 
    for(let obs of obstacles) obs.x -= dx, obs.y -= dy, obs.update();

    player.update();
    crosshair.update();
    InfiniteGrass();

    // Player hitbox
    let playerHitbox = { x: canvasWidth/2 - player.width/2, y: canvasHeight/2 - player.height/2, width: player.width, height: player.height };

    // --- Zombie logic ---
    for (let i = 0; i < zeds.length; i++) {
        let z = zeds[i];
        let ang = Math.atan2(player.y - z.y, player.x - z.x);
        let zx = Math.cos(ang) * movementSpeed;
        let zy = Math.sin(ang) * movementSpeed;
        let zResult = resolveCollision(z, zx, zy);
        z.x += zResult.dx;
        z.y += zResult.dy;
        z.angle = ang;

        if(canZombieAttack(z) && checkCollision(z, playerHitbox)){
            if(z.damageCounter === undefined) z.damageCounter = 0;
            if(z.hitCooldown === undefined) z.hitCooldown = 0;
            if(z.hitCooldown <= 0){
                z.damageCounter++;
                playerHearts = Math.max(0, 5 - z.damageCounter);
                z.hitCooldown = 20;
            } else { z.hitCooldown--; }
            if(z.damageCounter >= 5){ endGame(); return; }
        } else if(z.hitCooldown > 0) z.hitCooldown--;
        z.update();
    }

    // --- Bullet logic ---
    if(bulletActive){
        let allOffscreen = true;
        let turns = [((Math.random()*3)*Math.PI/180), 0, (((Math.random()-1)*3)*Math.PI/180)];
        for(let j=0; j<bullets.length; j++){
            bullets[j].x += bulletSpeed*Math.cos(bulletAngle + turns[j]);
            bullets[j].y += bulletSpeed*Math.sin(bulletAngle + turns[j]);

            let dxB = bullets[j].x - bullets[j].startX;
            let dyB = bullets[j].y - bullets[j].startY;
            if(Math.sqrt(dxB*dxB + dyB*dyB) > bullets[j].maxDist){
                bullets[j].x = -10;
                bullets[j].y = -2;
            }

            for(let obs of obstacles){
                if(obs.type === "black" && checkCollision(bullets[j], obs)){
                    bullets[j].x = -10;
                    bullets[j].y = -2;
                }
            }

            for(let i=0; i<zeds.length; i++){
                if(checkCollision(bullets[j], zeds[i])){
                    zeds.splice(i,1);
                    zedWaitTime.splice(i,1);
                    zedAnim.splice(i,1);
                    score++;
                    bullets[j].x = -10; bullets[j].y = -2;
                }
            }

            bullets[j].update();
            if(bullets[j].x > 0 && bullets[j].x < canvasWidth && bullets[j].y > 0 && bullets[j].y < canvasHeight){
                allOffscreen = false; 
            }
        }
        if(allOffscreen) canShoot = true;
    }

    // --- Score & hearts ---
    ctx.font = "50px Comic Sans MS";
    ctx.fillStyle = "red";
    ctx.textAlign = "center";
    ctx.fillText(score.toString(), canvasWidth/2, 60);

    for(let i=0;i<playerHearts;i++){
        ctx.fillStyle = "red";
        ctx.beginPath();
        ctx.arc(50 + i*40, 50, 15, 0, 2*Math.PI);
        ctx.fill();
    }
}

function handleMovementPress(e){
    if(e.key === "w") moveFor = true;
    if(e.key === "s") moveBck = true;
}
function handleMovementRelease(e){
    if(e.key === "w") moveFor = false;
    if(e.key === "s") moveBck = false;
}

function Shoot(event){
    if(event.button === 0 && canShoot && !gameOver){
        bulletActive = true;
        canShoot = false;
        bullets.forEach(b => { 
            b.x = canvasWidth/2; 
            b.y = canvasHeight/2; 
            b.angle = player.angle;
            b.startX = b.x;
            b.startY = b.y;
        });
        bulletAngle = player.angle;
    }
}

function spawnZed(){
    let newZed = new Component(288*imagesScale, 311*imagesScale, zombieSprite, canvasWidth/2 - (288*imagesScale)/2, canvasHeight/2 - (311*imagesScale)/2, "image");
    let side = Math.floor(Math.random()*4)+1;
    switch(side){
        case 1: newZed.x = -288*imagesScale; newZed.y = Math.random()*canvasHeight; break;
        case 2: newZed.x = canvasWidth; newZed.y = Math.random()*canvasHeight; break;
        case 3: newZed.x = Math.random()*canvasWidth; newZed.y = canvasHeight; break;
        case 4: newZed.x = Math.random()*canvasWidth; newZed.y = -311*imagesScale; break;
    }
    zeds.push(newZed);
    zedWaitTime.push(6);
    zedAnim.push(0);
}

let difficulty = 0.05;
let maxTime = 6000;
let minTime = 5600;
function getRandomInterval(){
    let interval = Math.floor(Math.random()*(maxTime - minTime +1) + minTime);
    maxTime -= maxTime*difficulty;
    minTime -= minTime*difficulty;
    return interval;
}

function InfiniteGrass(){
    for(let grass of grassArray){
        if(grass.x + canvasWidth < 0) grass.x += canvasWidth*3;
        if(grass.x > canvasWidth*2) grass.x -= canvasWidth*3;
        if(grass.y + canvasHeight < 0) grass.y += canvasHeight*3;
        if(grass.y > canvasHeight*2) grass.y -= canvasHeight*3;
    }
}

function endGame(){ 
    gameOver = true; 
    if(score > highSccore) highSccore = score; 
    clearInterval(spawnZedInterval); 
}

function restartGame(){
    gameOver = false;
    score = 0;
    playerHearts = 5;
    zeds = [];
    zedWaitTime = [];
    zedAnim = [];
    bulletActive = false;
    canShoot = true;
    bullets.forEach(b => { b.x = -10; b.y = -2; });

    let idx = 0;
    for(let gx=-canvasWidth; gx<=canvasWidth; gx+=canvasWidth){
        for(let gy=-canvasHeight; gy<=canvasHeight; gy+=canvasHeight){
            grassArray[idx].x = gx;
            grassArray[idx].y = gy;
            idx++;
        }
    }

    generateObstacles();
    spawnZedInterval = setInterval(spawnZed, getRandomInterval());
}

window.onload = startGame;