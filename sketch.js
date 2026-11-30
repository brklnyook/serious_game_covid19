const W = 640, H = 480;
const COLS = 8, ROWS = 6;
const BRICK_W = 72, BRICK_H = 20, BRICK_GAP = 4;
const BRICK_TOP = 60;
const ROW_COLORS = ['#e0b3ff', '#cf8fff', '#bb6cf5', '#9f4de0', '#8333c4', '#65229e'];

let paddle, ball, bricks;
const BOOST_EVERY = 100; // 이 점수를 얻을 때마다 속도 x1.2
const BOOST = 1.2;
const MAX_SPEED = 16;
let nextBoost;
let sparks = [];
let score, lives, level, state; // state: ready, play, over, win

function setup() {
  createCanvas(W, H);
  textFont('sans-serif');
  newGame();
}

function newGame() {
  sparks = [];
  score = 0;
  nextBoost = BOOST_EVERY;
  lives = 3;
  level = 1;
  buildBricks();
  resetBall();
}

function buildBricks() {
  bricks = [];
  const totalW = COLS * BRICK_W + (COLS - 1) * BRICK_GAP;
  const left = (W - totalW) / 2;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      bricks.push({
        x: left + c * (BRICK_W + BRICK_GAP),
        y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
        color: ROW_COLORS[r],
        points: (ROWS - r) * 10,
      });
    }
  }
}

function resetBall() {
  paddle = { w: 90, h: 12, x: W / 2 - 45, y: H - 30 };
  ball = { x: W / 2, y: paddle.y - 8, r: 7, vx: 0, vy: 0 };
  state = 'ready';
}

function launch() {
  const speed = 4.5 + (level - 1) * 0.7;
  const angle = random(-PI / 4, PI / 4);
  ball.vx = speed * sin(angle);
  ball.vy = -speed * cos(angle);
  state = 'play';
}

function pressAction() {
  if (state === 'ready') launch();
  else if (state === 'over' || state === 'win') {
    if (state === 'win') {
      level++;
      buildBricks();
      resetBall();
    } else {
      newGame();
    }
  }
}

function keyPressed() {
  if (key === ' ' || keyCode === ENTER) pressAction();
}

function mousePressed() {
  pressAction();
}

function update() {
  // 패들: 마우스 또는 방향키
  if (keyIsDown(LEFT_ARROW)) paddle.x -= 8;
  if (keyIsDown(RIGHT_ARROW)) paddle.x += 8;
  if (movedX !== 0 || (mouseX > 0 && mouseX < W && mouseY > 0 && mouseY < H && pmouseX !== mouseX)) {
    paddle.x = mouseX - paddle.w / 2;
  }
  paddle.x = constrain(paddle.x, 0, W - paddle.w);

  if (state === 'ready') {
    ball.x = paddle.x + paddle.w / 2;
    ball.y = paddle.y - ball.r - 1;
    return;
  }
  if (state !== 'play') return;

  ball.x += ball.vx;
  ball.y += ball.vy;

  // 벽
  if (ball.x < ball.r) { ball.x = ball.r; ball.vx *= -1; }
  if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx *= -1; }
  if (ball.y < ball.r) { ball.y = ball.r; ball.vy *= -1; }

  // 패들
  if (ball.vy > 0 &&
      ball.y + ball.r >= paddle.y && ball.y + ball.r <= paddle.y + paddle.h + 6 &&
      ball.x >= paddle.x - ball.r && ball.x <= paddle.x + paddle.w + ball.r) {
    const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2); // -1..1
    const speed = min(sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * 1.01, MAX_SPEED);
    const angle = hit * (PI / 3);
    ball.vx = speed * sin(angle);
    ball.vy = -speed * cos(angle);
    ball.y = paddle.y - ball.r;
  }

  // 벽돌
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i];
    if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + BRICK_W &&
        ball.y + ball.r > b.y && ball.y - ball.r < b.y + BRICK_H) {
      const overlapX = min(ball.x + ball.r - b.x, b.x + BRICK_W - (ball.x - ball.r));
      const overlapY = min(ball.y + ball.r - b.y, b.y + BRICK_H - (ball.y - ball.r));
      if (overlapX < overlapY) ball.vx *= -1;
      else ball.vy *= -1;
      score += b.points;
      while (score >= nextBoost) {
        nextBoost += BOOST_EVERY;
        const sp = sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        const k = min(BOOST, MAX_SPEED / sp);
        ball.vx *= k;
        ball.vy *= k;
      }
      spawnSparks(b);
      bricks.splice(i, 1);
      break;
    }
  }

  if (bricks.length === 0) state = 'win';

  // 바닥
  if (ball.y - ball.r > H) {
    lives--;
    if (lives <= 0) state = 'over';
    else resetBall();
  }
}

function draw() {
  update();
  background(20, 22, 35);
  drawSparks();

  // 벽돌
  noStroke();
  for (const b of bricks) {
    fill(b.color);
    rect(b.x, b.y, BRICK_W, BRICK_H, 3);
  }

  // 패들, 공
  fill(240);
  rect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
  circle(ball.x, ball.y, ball.r * 2);

  // 점수판
  fill(255);
  textSize(16);
  textAlign(LEFT, TOP);
  text('점수 ' + score, 12, 12);
  textAlign(CENTER, TOP);
  text('레벨 ' + level, W / 2, 12);
  textAlign(RIGHT, TOP);
  text('목숨 ' + '♥'.repeat(max(lives, 0)), W - 12, 12);

  // 안내 메시지
  textAlign(CENTER, CENTER);
  if (state === 'ready') {
    textSize(18);
    text('클릭 또는 스페이스로 발사\n마우스 / ← → 로 패들 이동', W / 2, H / 2 + 60);
  } else if (state === 'over') {
    overlay('게임 오버', '최종 점수 ' + score + '\n클릭 또는 스페이스로 다시 시작');
  } else if (state === 'win') {
    overlay('클리어!', '점수 ' + score + '\n클릭 또는 스페이스로 다음 레벨');
  }
}

function overlay(title, sub) {
  fill(0, 0, 0, 170);
  rect(0, 0, W, H);
  fill(255);
  textSize(40);
  text(title, W / 2, H / 2 - 30);
  textSize(18);
  text(sub, W / 2, H / 2 + 25);
}

// 벽돌이 깨질 때 튀는 스파크
function spawnSparks(b) {
  const cx = b.x + BRICK_W / 2, cy = b.y + BRICK_H / 2;
  for (let i = 0; i < 26; i++) {
    const a = random(TWO_PI);
    const sp = random(1.5, 6.5);
    sparks.push({
      x: random(b.x, b.x + BRICK_W),
      y: random(b.y, b.y + BRICK_H),
      vx: cos(a) * sp + (cx - ball.x) * 0.01,
      vy: sin(a) * sp - 1,
      life: random(20, 40),
      max: 40,
      hot: random() < 0.5, // 절반은 흰빛 불꽃, 절반은 벽돌 색
      color: b.color,
    });
  }
}

function drawSparks() {
  strokeCap(ROUND);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.15;
    p.vx *= 0.97;
    p.vy *= 0.97;
    p.life--;
    if (p.life <= 0) { sparks.splice(i, 1); continue; }
    const t = p.life / p.max;
    const c = color(p.hot ? '#fff6c8' : p.color);
    c.setAlpha(255 * min(1, t * 1.5));
    stroke(c);
    strokeWeight(1 + 2 * t);
    line(p.x, p.y, p.x - p.vx * 2, p.y - p.vy * 2);
  }
  noStroke();
}
