const root = document.documentElement;
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js');
  });
}

let savedTheme;
try {
  savedTheme = localStorage.getItem('portfolio-theme');
} catch {
  savedTheme = null;
}
if (savedTheme) root.dataset.theme = savedTheme;

const initSnowfall = () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compactViewport = window.matchMedia('(max-width: 640px)');
  const tabletViewport = window.matchMedia('(max-width: 1024px)');
  const stage = document.createElement('canvas');
  stage.className = 'snowfall-stage';
  stage.setAttribute('aria-hidden', 'true');
  document.body.prepend(stage);

  const context = stage.getContext('2d', { alpha: true });
  if (!context) throw new Error('Unable to initialize the snowfall canvas.');

  const icon = new Image();
  const tintedIcon = document.createElement('canvas');
  const iconContext = tintedIcon.getContext('2d');
  if (!iconContext) throw new Error('Unable to initialize the snowflake icon canvas.');

  const snowflakeCount = compactViewport.matches ? 30 : tabletViewport.matches ? 88 : 112;
  const flakes = Array.from({ length: snowflakeCount }, (_, index) => {
    return {
      size: 5 + index / (snowflakeCount - 1) * 23,
      opacity: .4 + Math.random() * .48,
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      speed: 12 + Math.random() * 20,
      drift: (Math.random() - .5) * 5,
      windFactor: .65 + Math.random() * .7,
      sway: 3 + Math.random() * 6,
      swayOffset: 0,
      swayPeriod: 3800 + Math.random() * 3200,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * 360,
      spin: (Math.random() - .5) * 12
    };
  });

  let width = window.innerWidth;
  let height = window.innerHeight;
  let flakeColor;
  let wind = (Math.random() - .5) * 4;
  let targetWind = wind;
  let nextWindChange = 0;
  let previousTime;
  let lastFrameTime = 0;
  let animationFrame;
  const frameInterval = compactViewport.matches ? 1000 / 24 : 1000 / 30;

  const render = () => {
    if (!flakeColor) return;
    context.clearRect(0, 0, width, height);
    flakes.forEach(flake => {
      context.save();
      context.globalAlpha = flake.opacity;
      context.translate(flake.x + flake.swayOffset, flake.y);
      context.rotate(flake.rotation * Math.PI / 180);
      context.drawImage(tintedIcon, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
      context.restore();
    });
  };

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    stage.width = Math.round(width * pixelRatio);
    stage.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    render();
  };

  const updateFlakeColor = () => {
    if (!icon.complete || !icon.naturalWidth) return;
    const isLightTheme = root.dataset.theme === 'light';
    const nextColor = isLightTheme
      ? getComputedStyle(root).getPropertyValue('--primary').trim()
      : '#ffffff';
    if (nextColor === flakeColor) return;
    tintedIcon.width = icon.naturalWidth;
    tintedIcon.height = icon.naturalHeight;
    iconContext.clearRect(0, 0, tintedIcon.width, tintedIcon.height);
    iconContext.globalCompositeOperation = 'source-over';
    iconContext.drawImage(icon, 0, 0);
    iconContext.globalCompositeOperation = 'source-in';
    iconContext.fillStyle = nextColor;
    iconContext.fillRect(0, 0, tintedIcon.width, tintedIcon.height);
    iconContext.globalCompositeOperation = 'source-over';
    flakeColor = nextColor;
    render();
  };

  const animate = time => {
    animationFrame = undefined;
    if (document.hidden || reducedMotion.matches || !flakeColor) return;
    if (time - lastFrameTime < frameInterval) {
      animationFrame = window.requestAnimationFrame(animate);
      return;
    }
    lastFrameTime = time;
    if (!previousTime) previousTime = time;
    const delta = Math.min((time - previousTime) / 1000, .04);
    previousTime = time;
    if (time >= nextWindChange) {
      targetWind = (Math.random() - .5) * 12;
      nextWindChange = time + 5000 + Math.random() * 6000;
    }
    wind += (targetWind - wind) * Math.min(delta * .22, 1);

    flakes.forEach(flake => {
      const phase = time / flake.swayPeriod * Math.PI * 2 + flake.phase;
      flake.swayOffset = Math.sin(phase) * flake.sway + Math.sin(phase * .47 + flake.phase * 1.7) * flake.sway * .18;
      flake.x += (wind * flake.windFactor + flake.drift) * delta;
      flake.y += (flake.speed + Math.cos(phase) * 2) * delta;
      flake.rotation += flake.spin * delta;
      if (flake.y > height + flake.size) {
        flake.y = -flake.size;
        flake.x = Math.random() * width;
      }
      const drawX = flake.x + flake.swayOffset;
      if (drawX < -flake.size) {
        flake.x = width + flake.size - flake.swayOffset;
      } else if (drawX > width + flake.size) {
        flake.x = -flake.size - flake.swayOffset;
      }
    });

    render();
    animationFrame = window.requestAnimationFrame(animate);
  };

  const startAnimation = () => {
    if (!reducedMotion.matches && !document.hidden && !animationFrame && flakeColor) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  };
  const stopAnimation = () => {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = undefined;
    previousTime = undefined;
    lastFrameTime = 0;
  };

  const themeObserver = new MutationObserver(updateFlakeColor);
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  icon.addEventListener('load', () => {
    resize();
    updateFlakeColor();
    startAnimation();
  }, { once: true });
  icon.addEventListener('error', () => {
    throw new Error(`Unable to load the snowflake icon: ${icon.src}`);
  }, { once: true });
  icon.src = new URL('assets/snowflake.png', document.baseURI).href;
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimation();
    else startAnimation();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stopAnimation();
    else startAnimation();
  });
  startAnimation();
};

const initCursorCat = () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cat = document.createElement('div');
  cat.className = 'cursor-cat';
  cat.setAttribute('aria-hidden', 'true');
  cat.innerHTML = '<span class="cat-sprite"></span>';
  document.body.appendChild(cat);
  const sprite = cat.querySelector('.cat-sprite');
  const movementFrames = {
    right: [[3, 0], [3, 1]], downright: [[5, 1], [5, 2]], down: [[6, 3], [7, 2]], downleft: [[5, 3], [6, 1]],
    left: [[4, 2], [4, 3]], upleft: [[1, 0], [1, 1]], up: [[1, 2], [1, 3]], upright: [[0, 2], [0, 3]]
  };
  const idleFrames = {
    rest: [[7, 3], [7, 3], [5, 0], [6, 0]],
    scratch: [[5, 0], [6, 0]],
    yawn: [[3, 2], [3, 3]]
  };

  const state = { x: window.innerWidth * .5, y: window.innerHeight * .52, vx: 0, vy: 0, targetX: window.innerWidth * .5, targetY: window.innerHeight * .52, pointerX: 0, pointerY: 0, active: false, lastPointerTime: 0, idleTimer: 0, actionTimer: 0, playUntil: 0, spriteDirection: 'down', frameIndex: 0, frameTime: 0, actionFrames: null, actionUntil: 0, lastRestAnimation: 'scratch' };
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  let animationFrame;
  let idleFrameTimer;
  const startAnimation = () => {
    window.clearTimeout(idleFrameTimer);
    idleFrameTimer = undefined;
    if (!document.hidden && !animationFrame) animationFrame = window.requestAnimationFrame(animate);
  };
  const clearIdleAction = () => {
    window.clearTimeout(state.idleTimer);
    window.clearTimeout(state.actionTimer);
    state.actionFrames = null;
    state.actionUntil = 0;
    cat.classList.remove('is-curious');
  };
  const setIdleBehavior = () => {
    window.clearTimeout(state.idleTimer);
    state.idleTimer = window.setTimeout(() => {
      const remainingDistance = Math.hypot(state.targetX - state.x, state.targetY - state.y);
      if (remainingDistance > 42 || Math.hypot(state.vx, state.vy) > 12) {
        setIdleBehavior();
        return;
      }
      state.targetX = state.x;
      state.targetY = state.y;
      state.vx = 0;
      state.vy = 0;
      state.lastRestAnimation = state.lastRestAnimation === 'yawn' ? 'scratch' : 'yawn';
      state.actionFrames = idleFrames[state.lastRestAnimation];
      const actionDuration = 4200 + Math.random() * 800;
      state.actionUntil = performance.now() + actionDuration;
      state.frameIndex = 0;
      state.frameTime = performance.now();
      cat.classList.add('is-curious');
      startAnimation();
      state.actionTimer = window.setTimeout(() => {
        state.actionFrames = null;
        state.actionUntil = 0;
        cat.classList.remove('is-curious');
        if (state.active && performance.now() - state.lastPointerTime > 500) setIdleBehavior();
      }, actionDuration);
    }, 620 + Math.random() * 480);
  };

  if (isTouchDevice) {
    state.pointerX = state.x + 32;
    state.pointerY = state.y + 32;
    state.active = true;
    state.lastPointerTime = performance.now();
    cat.classList.add('is-visible');
    setIdleBehavior();
  }

  window.addEventListener('pointermove', event => {
    const now = performance.now();
    if (state.actionFrames && now < state.actionUntil) {
      clearIdleAction();
    }
    if (!state.active) {
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      state.lastPointerTime = now;
      state.targetX = event.clientX - 32;
      state.targetY = event.clientY - 32;
      state.active = true;
      cat.classList.add('is-visible');
      setIdleBehavior();
      startAnimation();
      return;
    }
    clearIdleAction();
    const elapsed = Math.max(now - state.lastPointerTime, 16);
    const movementX = event.clientX - state.pointerX;
    const movementY = event.clientY - state.pointerY;
    const pointerVelocityX = movementX / elapsed * 16;
    const pointerVelocityY = movementY / elapsed * 16;
    const pointerSpeed = Math.hypot(pointerVelocityX, pointerVelocityY);
    const followDistance = Math.min(18, 4 + pointerSpeed * .25);
    const directionX = pointerSpeed ? pointerVelocityX / pointerSpeed : 0;
    const directionY = pointerSpeed ? pointerVelocityY / pointerSpeed : 0;
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;
    state.lastPointerTime = now;
    state.actionFrames = null;
    state.actionUntil = 0;
    state.targetX = event.clientX - 32 - directionX * followDistance;
    state.targetY = event.clientY - 32 - directionY * followDistance;
    if (Math.hypot(event.clientX - state.x, event.clientY - state.y) < 105) state.playUntil = now + 720;
    state.active = true;
    cat.classList.add('is-visible');
    setIdleBehavior();
    startAnimation();
  }, { passive: true });

  let previousTime;
  const animate = time => {
    animationFrame = undefined;
    if (document.hidden) return;
    if (!previousTime) previousTime = time;
    const delta = Math.min((time - previousTime) / 1000, .033);
    previousTime = time;
    let moving = false;
    let acting = false;
    if (state.active) {
      const pointerDistance = Math.hypot(state.pointerX - state.x, state.pointerY - state.y) || 1;
      if (time < state.playUntil) {
        const awayX = (state.x - state.pointerX) / pointerDistance;
        const awayY = (state.y - state.pointerY) / pointerDistance;
        state.targetX = state.pointerX - 32 + awayX * 76;
        state.targetY = state.pointerY - 32 + awayY * 76;
        cat.classList.add('is-playing');
      } else {
        cat.classList.remove('is-playing');
      }
      const distance = Math.hypot(state.targetX - state.x, state.targetY - state.y);
      const stiffness = distance > 180 ? 60 : 66;
      const damping = 16;
      let accelerationX = (state.targetX - state.x) * stiffness;
      let accelerationY = (state.targetY - state.y) * stiffness;
      const acceleration = Math.hypot(accelerationX, accelerationY);
      const maximumAcceleration = 2050;
      if (acceleration > maximumAcceleration) {
        accelerationX = accelerationX / acceleration * maximumAcceleration;
        accelerationY = accelerationY / acceleration * maximumAcceleration;
      }
      state.vx += accelerationX * delta;
      state.vy += accelerationY * delta;
      state.vx *= Math.exp(-damping * delta);
      state.vy *= Math.exp(-damping * delta);
      const maximumSpeed = state.playUntil > time ? 195 : 240;
      const velocity = Math.hypot(state.vx, state.vy);
      if (velocity > maximumSpeed) {
        state.vx = state.vx / velocity * maximumSpeed;
        state.vy = state.vy / velocity * maximumSpeed;
      }
      state.x += state.vx * delta;
      state.y += state.vy * delta;
      const travelAngle = Math.atan2(state.vy, state.vx) * 180 / Math.PI;
      const lean = Math.max(-9, Math.min(9, state.vx * .08));
      const lookX = Math.max(-3, Math.min(3, (state.pointerX - state.x) * .025));
      const speed = Math.hypot(state.vx, state.vy);
      const directionNames = ['right', 'downright', 'down', 'downleft', 'left', 'upleft', 'up', 'upright'];
      const directionIndex = Math.round((travelAngle + 360) % 360 / 45) % 8;
      if (speed > 3) state.spriteDirection = directionNames[directionIndex];
      const isActing = state.actionFrames && time < state.actionUntil;
      const isIdle = performance.now() - state.lastPointerTime > 500;
      moving = speed > 3;
      acting = Boolean(isActing);
      const movementSequence = movementFrames[state.spriteDirection] || movementFrames.down;
      const frames = isActing ? state.actionFrames : speed > 3 ? movementSequence : isIdle ? idleFrames.rest : [[7, 3]];
      state.frameIndex %= frames.length;
      if (speed > 3 || state.actionFrames || isIdle) {
        if (time - state.frameTime > (state.actionFrames ? 190 : Math.max(115, 230 - speed * 4))) {
          state.frameIndex = (state.frameIndex + 1) % frames.length;
          state.frameTime = time;
        }
      } else {
        state.frameIndex = 0;
      }
      const [spriteColumn, spriteRow] = frames[state.frameIndex];
      sprite.style.backgroundPosition = `${-spriteColumn * 64}px ${-spriteRow * 64}px`;
      cat.style.transform = `translate3d(${state.x}px, ${state.y}px, 0) rotate(${lean}deg)`;
      cat.style.setProperty('--look-x', `${lookX}px`);
      cat.style.setProperty('--travel-angle', `${travelAngle}deg`);
      cat.style.setProperty('--bounce', `${Math.min(3, speed * .018)}px`);
      cat.style.setProperty('--walk-speed', `${Math.max(.16, Math.min(.34, .34 - speed * .004))}s`);
      
      cat.classList.toggle('is-walking', speed > 12);
    }
    if (moving || acting || performance.now() - state.lastPointerTime <= 500) {
      animationFrame = window.requestAnimationFrame(animate);
    } else {
      idleFrameTimer = window.setTimeout(startAnimation, 1000 / 12);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      previousTime = undefined;
      state.frameTime = performance.now();
      state.vx = 0;
      state.vy = 0;
      if (state.active) startAnimation();
    } else {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = undefined;
      window.clearTimeout(idleFrameTimer);
      idleFrameTimer = undefined;
    }
  });
  if (isTouchDevice) startAnimation();
};

const initEasterEgg = () => {
  const terminal = document.createElement('div');
  terminal.className = 'easter-terminal';
  terminal.setAttribute('role', 'dialog');
  terminal.setAttribute('aria-modal', 'true');
  terminal.setAttribute('aria-label', 'Vansh hidden terminal');
  terminal.innerHTML = `
    <div class="easter-window">
      <div class="easter-bar">
        <button class="easter-control easter-control--close" type="button" aria-label="Close terminal"></button>
        <button class="easter-control easter-control--minimize" type="button" aria-label="Minimize terminal"></button>
        <button class="easter-control easter-control--fullscreen" type="button" aria-label="Enter full screen"></button>
        <span class="easter-title">zsh — vansh@MacBook-Pro</span>
      </div>
      <div class="easter-output" aria-live="polite"></div>
      <form class="easter-prompt">
        <div class="easter-input-row">
          <label for="easter-command">vansh@MacBook-Pro <span>~</span> %</label>
          <input id="easter-command" name="command" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal command" placeholder="try help, fastfetch, or snake">
        </div>
        <span class="easter-hint">zsh 5.9 · Enter to run · ↑ ↓ history</span>
      </form>
    </div>
    <button class="easter-restore" type="button" aria-label="Restore terminal">
      <img class="easter-restore-icon" src="assets/terminal.webp" alt="">
    </button>`;
  document.body.appendChild(terminal);

  const toast = document.createElement('div');
  toast.className = 'easter-toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let toastTimer;

  const showToast = message => {
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
  };

  const closeTerminal = () => {
    terminal.classList.remove('open');
    terminal.classList.remove('minimized');
    terminal.classList.remove('minimizing', 'restoring');
    window.clearInterval(snakeGame.timer);
    snakeGame.active = false;
    snakeGame.canvas = undefined;
    snakeGame.context = undefined;
    snakeGame.status = undefined;
    windowPanel.classList.remove('genie-minimizing', 'genie-restoring');
    windowPanel.classList.remove('fullscreen');
    terminal.querySelector('.easter-control--fullscreen').setAttribute('aria-label', 'Enter full screen');
    document.body.classList.remove('vansh-mode');
  };

  const output = terminal.querySelector('.easter-output');
  const prompt = terminal.querySelector('.easter-prompt');
  const commandInput = terminal.querySelector('#easter-command');
  const promptPath = terminal.querySelector('.easter-input-row label span');
  const commandHistory = [];
  const homeDirectory = '/Users/vansh';
  let currentDirectory = homeDirectory;
  let historyIndex = 0;
  let numberToGuess;
  const snakeGame = {
    active: false,
    paused: false,
    started: false,
    timer: undefined,
    canvas: undefined,
    context: undefined,
    status: undefined,
    segments: [],
    direction: { x: 1, y: 0 },
    nextDirection: { x: 1, y: 0 },
    apple: undefined,
    score: 0,
    columns: 18,
    rows: 14,
    cellSize: 20
  };
  const writeLine = (text, className = '') => {
    const line = document.createElement('div');
    if (className) line.className = className;
    line.textContent = text;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  };
  const shellPath = () => currentDirectory === homeDirectory
    ? '~'
    : `~/${currentDirectory.slice(homeDirectory.length + 1)}`;
  const updatePromptPath = () => { promptPath.textContent = shellPath(); };
  const updateSnakeStatus = message => {
    if (snakeGame.status) snakeGame.status.textContent = message;
  };
  const drawSnake = () => {
    const { context, columns, rows, cellSize, segments, apple } = snakeGame;
    if (!context) return;
    context.clearRect(0, 0, columns * cellSize, rows * cellSize);
    context.fillStyle = '#111a17';
    context.fillRect(0, 0, columns * cellSize, rows * cellSize);
    context.strokeStyle = 'rgba(255,255,255,.045)';
    context.lineWidth = 1;
    for (let x = 1; x < columns; x += 1) {
      context.beginPath();
      context.moveTo(x * cellSize, 0);
      context.lineTo(x * cellSize, rows * cellSize);
      context.stroke();
    }
    for (let y = 1; y < rows; y += 1) {
      context.beginPath();
      context.moveTo(0, y * cellSize);
      context.lineTo(columns * cellSize, y * cellSize);
      context.stroke();
    }
    segments.forEach((segment, index) => {
      context.fillStyle = index === 0 ? '#b8f28b' : '#74c96b';
      context.fillRect(segment.x * cellSize + 2, segment.y * cellSize + 2, cellSize - 4, cellSize - 4);
    });
    if (apple) {
      context.fillStyle = '#ff6b5f';
      context.beginPath();
      context.arc((apple.x + .5) * cellSize, (apple.y + .54) * cellSize, cellSize * .34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#b8f28b';
      context.fillRect((apple.x + .52) * cellSize, (apple.y + .08) * cellSize, 5, 4);
    }
  };
  const placeSnakeApple = () => {
    const emptyCells = [];
    for (let y = 0; y < snakeGame.rows; y += 1) {
      for (let x = 0; x < snakeGame.columns; x += 1) {
        if (!snakeGame.segments.some(segment => segment.x === x && segment.y === y)) emptyCells.push({ x, y });
      }
    }
    return emptyCells.length
      ? emptyCells[Math.floor(Math.random() * emptyCells.length)]
      : undefined;
  };
  const resetSnakeGame = () => {
    window.clearInterval(snakeGame.timer);
    snakeGame.segments = [
      { x: 8, y: 7 },
      { x: 7, y: 7 },
      { x: 6, y: 7 }
    ];
    snakeGame.direction = { x: 1, y: 0 };
    snakeGame.nextDirection = { x: 1, y: 0 };
    snakeGame.score = 0;
    snakeGame.apple = placeSnakeApple();
    snakeGame.active = true;
    snakeGame.paused = false;
    snakeGame.started = false;
    updateSnakeStatus('Press an arrow or WASD to start · P pause · R restart');
    drawSnake();
    snakeGame.timer = window.setInterval(() => {
      if (document.hidden || !terminal.classList.contains('open') || terminal.classList.contains('minimized') || snakeGame.paused || !snakeGame.started) return;
      snakeGame.direction = snakeGame.nextDirection;
      const head = snakeGame.segments[0];
      const nextHead = { x: head.x + snakeGame.direction.x, y: head.y + snakeGame.direction.y };
      const ateApple = nextHead.x === snakeGame.apple?.x && nextHead.y === snakeGame.apple?.y;
      const collisionBody = ateApple ? snakeGame.segments : snakeGame.segments.slice(0, -1);
      const hitWall = nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= snakeGame.columns || nextHead.y >= snakeGame.rows;
      const hitSnake = collisionBody.some(segment => segment.x === nextHead.x && segment.y === nextHead.y);
      if (hitWall || hitSnake) {
        snakeGame.active = false;
        window.clearInterval(snakeGame.timer);
        updateSnakeStatus(`Game over · Score ${snakeGame.score} · Press R to play again`);
        return;
      }
      snakeGame.segments.unshift(nextHead);
      if (ateApple) {
        snakeGame.score += 1;
        snakeGame.apple = placeSnakeApple();
        if (!snakeGame.apple) {
          snakeGame.active = false;
          window.clearInterval(snakeGame.timer);
          updateSnakeStatus(`You filled the board! Final score: ${snakeGame.score}`);
        } else {
          updateSnakeStatus(`Score ${snakeGame.score} · Arrows / WASD move · P pause · R restart`);
        }
      } else {
        snakeGame.segments.pop();
      }
      drawSnake();
    }, 125);
  };
  const startSnakeGame = () => {
    if (snakeGame.status?.parentElement) snakeGame.status.parentElement.remove();
    const card = document.createElement('div');
    card.className = 'snake-card';
    const canvas = document.createElement('canvas');
    canvas.className = 'snake-board';
    canvas.width = snakeGame.columns * snakeGame.cellSize;
    canvas.height = snakeGame.rows * snakeGame.cellSize;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Snake game board');
    const status = document.createElement('div');
    status.className = 'snake-status';
    status.setAttribute('aria-live', 'polite');
    card.append(canvas, status);
    output.appendChild(card);
    snakeGame.canvas = canvas;
    snakeGame.context = canvas.getContext('2d');
    snakeGame.status = status;
    resetSnakeGame();
    output.scrollTop = output.scrollHeight;
  };
  const renderFastfetch = () => {
    const card = document.createElement('div');
    card.className = 'fastfetch-card';

    const artwork = document.createElement('div');
    artwork.className = 'fastfetch-artwork';
    const cat = document.createElement('img');
    cat.src = new URL('assets/cat.gif?v=20261208-3', document.baseURI).href;
    cat.alt = 'Pixel-art cat mascot';
    cat.width = 120;
    cat.height = 120;
    artwork.appendChild(cat);

    const details = document.createElement('div');
    details.className = 'fastfetch-details';
    const heading = document.createElement('div');
    heading.className = 'fastfetch-heading';
    heading.textContent = '  vansh@MacBook-Pro';
    details.appendChild(heading);

    const rows = [
      ['OS', 'macOS Sequoia 15.0 (simulated)'],
      ['Host', 'MacBook Pro · portfolio'],
      ['Shell', 'zsh 5.9'],
      ['Theme', 'Material You · macOS window'],
      ['Focus', 'C · Linux · Android'],
      ['Uptime', 'since you found this easter egg']
    ];
    rows.forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'fastfetch-row';
      const key = document.createElement('span');
      key.className = 'fastfetch-key';
      key.textContent = label;
      const text = document.createElement('span');
      text.className = 'fastfetch-value';
      text.textContent = value;
      row.append(key, text);
      details.appendChild(row);
    });

    card.append(artwork, details);
    output.appendChild(card);
    output.scrollTop = output.scrollHeight;
  };
  const commands = {
    help: () => [
      'Available commands:',
      '  help       show this list',
      '  about      meet the human behind the keyboard',
      '  projects   print the current build queue',
      '  skills     display the skill tree',
      '  whoami     identify the logged-in builder',
      '  date       check the local clock',
      '  cal        show this month’s calendar',
      '  uname      inspect the simulated system',
      '  uptime     see how long this shell has been open',
      '  tree       explore the pretend home directory',
      '  cat FILE   read a tiny file from the home folder',
      '  cd DIR     move around the pretend filesystem',
      '  history    revisit recent commands',
      '  joke       request a low-level laugh',
      '  coffee     brew a virtual coffee',
      '  fortune    receive a tiny piece of wisdom',
      '  cowsay     let a terminal cow do the talking',
      '  coinflip   flip a virtual coin',
      '  8ball      ask the magic 8-ball',
      '  matrix     enter the portfolio mainframe',
      '  fastfetch  show the macOS system card',
      '  guess      start a number guessing game',
      '  rps CHOICE play rock-paper-scissors',
      '  snake      play Snake · eat apples, avoid walls',
      '  ls / pwd   explore this pretend filesystem',
      '  echo TEXT  repeat a message',
      '  clear      clear the terminal'
    ],
    about: () => ['Vansh — CSE student, systems enthusiast, builder of things.', 'Currently exploring C, Linux kernel internals, and Android platforms.'],
    projects: () => ['BUILD QUEUE', '  [in progress] Linux kernel internals & C', '  [in progress] AOSP & device trees', '  [next up] Something cool you have not seen yet.'],
    skills: () => ['SKILL TREE', '  C               ████████░░  learning by building', '  Linux           ███████░░░  getting closer to the kernel', '  Android / AOSP  ███████░░░  shipping device-side magic'],
    whoami: () => ['vansh', 'A curious human with a terminal and too many tabs open.'],
    date: () => [new Date().toString()],
    joke: () => [
      'There are 10 kinds of people: those who understand binary and those who do not.',
      'I would tell you a UDP joke, but you might not get it.'
    ],
    coffee: () => ['  ( (', '   ) )', '........', 'One fresh cup of caffeine. Handle with care.'],
    fortune: () => {
      const fortunes = [
        'The best bug is the one you turned into a feature.',
        'A clean build is just a compiler saying “nice work.”',
        'The next great idea is probably one terminal command away.',
        'Keep calm and check the return value.'
      ];
      return [`Fortune: ${fortunes[Math.floor(Math.random() * fortunes.length)]}`];
    },
    ls: () => currentDirectory.endsWith('/projects')
      ? ['kernel-notes/   android-device-tree/   next-big-thing/']
      : ['about.txt   projects/   skills.json   good-vibes.log'],
    pwd: () => [currentDirectory],
    clear: () => {
      output.replaceChildren();
      window.clearInterval(snakeGame.timer);
      snakeGame.active = false;
      snakeGame.canvas = undefined;
      snakeGame.context = undefined;
      snakeGame.status = undefined;
      return [];
    }
  };

  const runCommand = rawCommand => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;
    writeLine(`vansh@MacBook-Pro ${shellPath()} % ${trimmed}`, 'easter-command-line');
    commandHistory.push(trimmed);
    historyIndex = commandHistory.length;
    const tokens = (trimmed.match(/"[^"]*"|'[^']*'|\S+/g) || [])
      .map(token => token.replace(/^(["'])(.*)\1$/, '$2'));
    const [name, ...args] = tokens;
    const command = name.toLowerCase();
    if (command === 'fastfetch' || command === 'neofetch') {
      renderFastfetch();
    } else if (command === 'echo') {
      writeLine(args.join(' '));
    } else if (command === 'say') {
      writeLine(args.join(' ') || 'Hello from the simulated shell.');
    } else if (command === 'snake') {
      writeLine('Snake unlocked · eat the apples, avoid the walls. Good luck!', 'accent');
      startSnakeGame();
    } else if (command === 'uname') {
      writeLine(args.includes('-a')
        ? 'Darwin MacBook-Pro.local 24.0.0 Darwin Kernel Version 24.0.0 arm64'
        : 'Darwin');
    } else if (command === 'uptime') {
      writeLine('This zsh session has been up since you opened the terminal. 100% vibes.');
    } else if (command === 'cal') {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const month = now.toLocaleString(undefined, { month: 'long', year: 'numeric' });
      const calendar = [`     ${month}`, 'Su Mo Tu We Th Fr Sa'];
      let week = '   '.repeat(firstDay.getDay());
      for (let day = 1; day <= daysInMonth; day += 1) {
        week += `${String(day).padStart(2, ' ')} `;
        if ((firstDay.getDay() + day) % 7 === 0 || day === daysInMonth) {
          calendar.push(week.trimEnd());
          week = '';
        }
      }
      calendar.forEach(line => writeLine(line));
    } else if (command === 'cd') {
      const target = args[0] || '~';
      if (target === '~' || target === homeDirectory) {
        currentDirectory = homeDirectory;
      } else if (target === '..' || target === '../') {
        currentDirectory = homeDirectory;
      } else if (target === 'projects' || target === '~/projects' || target === `${homeDirectory}/projects`) {
        currentDirectory = `${homeDirectory}/projects`;
      } else {
        writeLine(`cd: no such directory: ${target}`, 'easter-error');
      }
      updatePromptPath();
    } else if (command === 'cat') {
      const filename = (args[0] || '').split('/').pop();
      const files = {
        'about.txt': ['Vansh · CSE student · systems enthusiast', 'Building things with C, Linux, and Android.'],
        'skills.json': ['{', '  "learning": ["C", "Linux", "Android"],', '  "status": "always curious"', '}'],
        'good-vibes.log': ['[ok] curiosity', '[ok] coffee', '[ok] keep shipping']
      };
      if (files[filename]) files[filename].forEach(line => writeLine(line));
      else writeLine(`cat: ${args[0] || 'missing file'}: No such file`, 'easter-error');
    } else if (command === 'tree') {
      [
        '/Users/vansh',
        '├── about.txt',
        '├── good-vibes.log',
        '├── projects',
        '│   ├── android-device-tree',
        '│   ├── kernel-notes',
        '│   └── next-big-thing',
        '└── skills.json'
      ].forEach(line => writeLine(line));
    } else if (command === 'history') {
      commandHistory.forEach((entry, index) => writeLine(`${String(index + 1).padStart(3, ' ')}  ${entry}`));
    } else if (command === 'cowsay') {
      const message = (args.join(' ') || 'Moo, ship something awesome!').slice(0, 42);
      const border = '-'.repeat(message.length + 2);
      [` ${border}`, `< ${message} >`, ` ${border}`, '        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||'].forEach(line => writeLine(line));
    } else if (command === 'coinflip') {
      writeLine(Math.random() < .5 ? '🪙 Heads!' : '🪙 Tails!', 'accent');
    } else if (command === '8ball') {
      const answers = ['Absolutely.', 'The terminal says yes.', 'Ask again after coffee.', 'Outlook: delightfully uncertain.', 'Signs point to ship it.'];
      writeLine(answers[Math.floor(Math.random() * answers.length)], 'accent');
    } else if (command === 'matrix') {
      ['01001000 01001001 00100000 01010110 01000001 01001110 01010011 01001000', 'Wake up, Vansh...', 'The portfolio has you. Follow the white rabbit.'].forEach(line => writeLine(line, 'accent'));
    } else if (command === 'banner') {
      ['██╗   ██╗ █████╗ ███╗   ██╗███████╗██╗  ██╗', '╚██╗ ██╔╝██╔══██╗████╗  ██║██╔════╝██║  ██║', ' ╚████╔╝ ███████║██╔██╗ ██║███████╗███████║', '  ╚██╔╝  ██╔══██║██║╚██╗██║╚════██║██╔══██║', '   ██║   ██║  ██║██║ ╚████║███████║██║  ██║'].forEach(line => writeLine(line, 'accent'));
    } else if (command === 'open') {
      const destination = (args[0] || 'home').toLowerCase();
      const destinations = { home: 'index.html', about: 'about.html', projects: 'projects.html', blogs: 'blogs.html', contact: 'contact.html' };
      if (destinations[destination]) writeLine(`Opening ${destinations[destination]} in this portfolio...`);
      else writeLine(`open: no such destination: ${destination}`, 'easter-error');
    } else if (command === 'guess') {
      if (!numberToGuess) {
        numberToGuess = Math.floor(Math.random() * 10) + 1;
        writeLine('I picked a number from 1 to 10. Try: guess 7', 'accent');
      } else if (!/^\d+$/.test(args[0] || '') || Number(args[0]) < 1 || Number(args[0]) > 10) {
        writeLine('Pick a whole number from 1 to 10. Example: guess 7', 'easter-error');
      } else {
        const guess = Number(args[0]);
        if (guess === numberToGuess) {
          writeLine(`You got it! ${guess} was the number. Run "guess" to play again.`, 'accent');
          numberToGuess = undefined;
        } else {
          writeLine(`${guess < numberToGuess ? 'Too low' : 'Too high'} — try again with: guess NUMBER`);
        }
      }
    } else if (command === 'rps') {
      const choices = ['rock', 'paper', 'scissors'];
      const choice = (args[0] || '').toLowerCase();
      if (!choices.includes(choice)) {
        writeLine('Choose one: rps rock, rps paper, or rps scissors');
      } else {
        const computer = choices[Math.floor(Math.random() * choices.length)];
        const result = choice === computer ? 'It’s a tie!' :
          (choices.indexOf(choice) - choices.indexOf(computer) + 3) % 3 === 1 ? 'You win!' : 'Computer wins!';
        writeLine(`You: ${choice} · Mac: ${computer} · ${result}`, 'accent');
      }
    } else if (command === 'man') {
      const target = args[0];
      const manuals = {
        snake: ['SNAKE(1) · Eat apples to grow. Avoid walls and yourself.', 'Move with arrows or WASD. P pauses; R restarts.'],
        zsh: ['zsh(1) · A simulated zsh prompt for this portfolio.', 'Try help for the built-in command list.'],
        sudo: ['sudo(8) · Administrative access is not available in this friendly sandbox.']
      };
      if (manuals[target]) manuals[target].forEach(line => writeLine(line));
      else writeLine(`No manual entry for ${target || 'that command'}. Try: man snake`);
    } else if (command === 'sudo') {
      writeLine('vansh is not in the sudoers file. This incident will be reported to the cat.', 'easter-error');
    } else if (Object.prototype.hasOwnProperty.call(commands, command)) {
      commands[command]().forEach((line, index) => {
        const className = index === 0 && command !== 'clear' ? 'accent' : '';
        writeLine(line, className);
      });
    } else {
      writeLine(`zsh: command not found: ${name}`, 'easter-error');
      writeLine('zsh: command not found. Try "help" to see what this little shell can do.');
    }
  };

  prompt.addEventListener('submit', event => {
    event.preventDefault();
    runCommand(commandInput.value);
    commandInput.value = '';
  });
  commandInput.addEventListener('keydown', event => {
    if (snakeGame.active && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (historyIndex > 0) commandInput.value = commandHistory[--historyIndex];
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex < commandHistory.length - 1) commandInput.value = commandHistory[++historyIndex];
      else {
        historyIndex = commandHistory.length;
        commandInput.value = '';
      }
    }
  });

  const openTerminal = () => {
    if (terminal.classList.contains('open')) return;
    output.textContent = '';
    terminal.classList.add('open');
    document.body.classList.add('vansh-mode');
    writeLine('Last login: today on ttys001', 'easter-muted');
    writeLine('Welcome to Vansh’s simulated macOS Sequoia terminal · zsh 5.9.', 'accent');
    writeLine('A playful shell only — commands never run on your device. Type "help" to explore.');
    renderFastfetch();
    commandInput.focus();
    showToast('secret terminal unlocked');
  };

  const windowPanel = terminal.querySelector('.easter-window');
  const restoreButton = terminal.querySelector('.easter-restore');
  const setGenieTarget = () => {
    const originalTransition = windowPanel.style.transition;
    windowPanel.style.transition = 'none';
    terminal.classList.add('minimized');
    const dockBounds = restoreButton.getBoundingClientRect();
    terminal.classList.remove('minimized');
    const panelBounds = windowPanel.getBoundingClientRect();
    windowPanel.style.transition = originalTransition;
    const dockCenterY = dockBounds.top + dockBounds.height / 2;
    const scaledHalfHeight = panelBounds.height * .045;
    const deltaY = dockCenterY + scaledHalfHeight - panelBounds.bottom;
    windowPanel.style.setProperty('--genie-delta-y', `${deltaY}px`);
    windowPanel.style.setProperty('--genie-mid-y', `${deltaY * .66}px`);
  };
  terminal.querySelector('.easter-control--close').addEventListener('click', closeTerminal);
  terminal.querySelector('.easter-control--minimize').addEventListener('click', () => {
    if (terminal.classList.contains('minimized') || terminal.classList.contains('minimizing')) return;
    if (snakeGame.active) {
      snakeGame.paused = true;
      updateSnakeStatus(`Paused · Score ${snakeGame.score} · Press P to resume`);
    }
    setGenieTarget();
    terminal.classList.add('minimizing');
    windowPanel.classList.add('genie-minimizing');
  });
  terminal.querySelector('.easter-control--fullscreen').addEventListener('click', event => {
    const fullscreen = windowPanel.classList.toggle('fullscreen');
    event.currentTarget.setAttribute('aria-label', fullscreen ? 'Exit full screen' : 'Enter full screen');
  });
  restoreButton.addEventListener('click', () => {
    terminal.classList.remove('minimized');
    setGenieTarget();
    terminal.classList.add('restoring');
    windowPanel.classList.add('genie-restoring');
  });
  windowPanel.addEventListener('animationend', event => {
    if (event.target !== windowPanel) return;
    if (event.animationName === 'easter-genie-minimize') {
      windowPanel.classList.remove('genie-minimizing');
      terminal.classList.remove('minimizing');
      terminal.classList.add('minimized');
      restoreButton.focus();
    } else if (event.animationName === 'easter-genie-restore') {
      windowPanel.classList.remove('genie-restoring');
      terminal.classList.remove('restoring');
      commandInput.focus();
    }
  });
  terminal.addEventListener('click', event => {
    if (event.target === terminal) closeTerminal();
  });

  const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konamiIndex = 0;
  let logoClicks = 0;
  let logoClickTimer;
  let typedSecret = '';

  window.unlockZeus = openTerminal;
  window.unlockVansh = openTerminal;
  document.querySelectorAll('.logo').forEach(logo => {
    logo.addEventListener('click', event => {
      logoClicks += 1;
      window.clearTimeout(logoClickTimer);
      logoClickTimer = window.setTimeout(() => { logoClicks = 0; }, 2200);
      if (logoClicks === 5) {
        event.preventDefault();
        logoClicks = 0;
        openTerminal();
      }
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && terminal.classList.contains('open')) {
      closeTerminal();
      return;
    }
    if (terminal.classList.contains('open') && !terminal.classList.contains('minimized') && snakeGame.canvas) {
      const key = event.key.toLowerCase();
      const directions = {
        ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }
      };
      if (snakeGame.active && (directions[event.key] || directions[key])) {
        const direction = directions[event.key] || directions[key];
        const isReverse = direction.x === -snakeGame.direction.x && direction.y === -snakeGame.direction.y;
        if (!isReverse) {
          snakeGame.nextDirection = direction;
          snakeGame.started = true;
          updateSnakeStatus(`Score ${snakeGame.score} · Arrows / WASD move · P pause · R restart`);
        }
        event.preventDefault();
        return;
      }
      if (key === 'p' && snakeGame.active) {
        snakeGame.paused = !snakeGame.paused;
        updateSnakeStatus(snakeGame.paused
          ? `Paused · Score ${snakeGame.score} · Press P to resume`
          : `Score ${snakeGame.score} · Arrows / WASD move · P pause · R restart`);
        event.preventDefault();
        return;
      }
      if (key === 'r' && snakeGame.canvas) {
        resetSnakeGame();
        event.preventDefault();
        return;
      }
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (event.key.length === 1) {
      const target = event.target;
      if (!(target instanceof Element) || !target.matches('input, textarea, [contenteditable="true"]')) {
        typedSecret = (typedSecret + key).slice(-5);
        if (typedSecret === 'vansh') {
          typedSecret = '';
          openTerminal();
        }
      }
    }
    if (key === konami[konamiIndex]) {
      konamiIndex += 1;
      if (konamiIndex === konami.length) {
        konamiIndex = 0;
        openTerminal();
      }
    } else {
      konamiIndex = key === konami[0] ? 1 : 0;
    }
  });

  if (['#vansh', '#zeus'].includes(location.hash.toLowerCase())) openTerminal();
  window.addEventListener('hashchange', () => {
    if (['#vansh', '#zeus'].includes(location.hash.toLowerCase())) openTerminal();
  });

  console.log('%cHIDDEN ROUTES FOUND', 'color:#8bd5ca;font-weight:bold', '\nType "vansh", click the logo 5 times, use ↑ ↑ ↓ ↓ ← → ← → B A, or run unlockVansh()');
};

const initTypewriter = () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const typeSpeed = 68;
  document.querySelectorAll('[data-typewriter]').forEach(host => {
    let segments;
    try {
      segments = JSON.parse(host.dataset.typewriter);
    } catch (error) {
      console.error('Unable to parse typewriter text.', error);
      return;
    }
    if (!Array.isArray(segments) || !segments.every(segment =>
      segment && typeof segment.text === 'string' &&
      (segment.highlight === undefined || typeof segment.highlight === 'boolean')
    )) {
      console.error('Typewriter text has an invalid segment format.', host);
      return;
    }

    const fullText = segments.map(segment => segment.text).join('');
    host.setAttribute('aria-label', fullText);

    const text = document.createElement('span');
    text.className = 'typewriter-text';
    text.setAttribute('aria-hidden', 'true');
    const cursor = document.createElement('span');
    cursor.className = 'typewriter-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    host.replaceChildren(text, cursor);

    let position = 0;
    const render = () => {
      const fragment = document.createDocumentFragment();
      let remaining = position;
      for (const segment of segments) {
        const visible = segment.text.slice(0, Math.max(0, Math.min(segment.text.length, remaining)));
        if (visible) {
          if (segment.highlight) {
            const highlight = document.createElement('span');
            highlight.className = 'tw-highlight';
            highlight.textContent = visible;
            fragment.appendChild(highlight);
          } else {
            fragment.appendChild(document.createTextNode(visible));
          }
        }
        remaining -= segment.text.length;
        if (remaining <= 0) break;
      }
      text.replaceChildren(fragment);
    };

    const tick = () => {
      position += 1;
      render();
      if (position >= fullText.length) {
        cursor.remove();
        return;
      }
      window.setTimeout(tick, typeSpeed);
    };

    window.setTimeout(tick, 900);
  });
};

const initSkillConnectors = () => {
  const chart = document.querySelector('.skill-chart');
  if (!chart) return;

  const connector = chart.querySelector('.skill-connector');
  const line = connector?.querySelector('.skill-connector-line');
  const ringEndpoint = connector?.querySelector('.skill-connector-ring-endpoint');
  const endpoint = connector?.querySelector('.skill-connector-endpoint');
  if (!connector || !line || !ringEndpoint || !endpoint) return;

  const skillLinks = [
    ['c', '.skill-ring-c', '.skill-legend-c'],
    ['shell', '.skill-ring-shell', '.skill-legend-shell'],
    ['linux', '.skill-ring-linux', '.skill-legend-linux'],
    ['aosp', '.skill-ring-aosp', '.skill-legend-aosp']
  ].map(([name, ringSelector, legendSelector]) => ({
    name,
    ring: chart.querySelector(ringSelector),
    legend: chart.querySelector(legendSelector)
  })).filter(({ ring, legend }) => ring && legend);
  let activeSkill;
  let clearTimer;
  let connectorFrame;

  const updateConnector = () => {
    if (!activeSkill) return;
    const connectorRect = connector.getBoundingClientRect();
    const targetRect = activeSkill.legend.querySelector('.skill-legend-swatch').getBoundingClientRect();
    const ringMatrix = activeSkill.ring.getScreenCTM();
    if (!ringMatrix) return;

    const cx = activeSkill.ring.cx.baseVal.value;
    const cy = activeSkill.ring.cy.baseVal.value;
    const radius = activeSkill.ring.r.baseVal.value;
    const toScreenPoint = (x, y) => ({
      x: ringMatrix.a * x + ringMatrix.c * y + ringMatrix.e,
      y: ringMatrix.b * x + ringMatrix.d * y + ringMatrix.f
    });
    const center = toScreenPoint(cx, cy);
    const targetX = targetRect.left + targetRect.width / 2;
    const targetY = targetRect.top + targetRect.height / 2;
    const progressValue = Number.parseFloat(activeSkill.ring.style.getPropertyValue('--skill-progress'));
    const finalProgress = Math.max(0, Math.min(100, Number.isFinite(progressValue) ? progressValue : 0));
    const dashOffset = Number.parseFloat(getComputedStyle(activeSkill.ring).strokeDashoffset);
    const progress = Math.max(0, Math.min(finalProgress, finalProgress - (Number.isFinite(dashOffset) ? dashOffset : 0))) / 100;
    const startPoint = toScreenPoint(cx + radius, cy);
    const endAngle = Math.PI * 2 * progress;
    const endPoint = toScreenPoint(cx + Math.cos(endAngle) * radius, cy + Math.sin(endAngle) * radius);
    const startAngle = Math.atan2(startPoint.y - center.y, startPoint.x - center.x);
    const targetAngle = Math.atan2(targetY - center.y, targetX - center.x);
    const angleFromStart = (targetAngle - startAngle + Math.PI * 2) % (Math.PI * 2);
    let ringPointLocal;

    if (angleFromStart <= endAngle) {
      ringPointLocal = {
        x: cx + Math.cos(angleFromStart) * radius,
        y: cy + Math.sin(angleFromStart) * radius
      };
    } else {
      const startDistance = Math.hypot(targetX - startPoint.x, targetY - startPoint.y);
      const endDistance = Math.hypot(targetX - endPoint.x, targetY - endPoint.y);
      ringPointLocal = startDistance <= endDistance
        ? { x: cx + radius, y: cy }
        : { x: cx + Math.cos(endAngle) * radius, y: cy + Math.sin(endAngle) * radius };
    }

    const ringPoint = toScreenPoint(ringPointLocal.x, ringPointLocal.y);
    const x1 = ringPoint.x - connectorRect.left;
    const y1 = ringPoint.y - connectorRect.top;
    const x2 = targetX - connectorRect.left;
    const y2 = targetY - connectorRect.top;

    connector.setAttribute('viewBox', `0 0 ${connectorRect.width} ${connectorRect.height}`);
    const ringsRect = chart.querySelector('.skill-rings').getBoundingClientRect();
    const legendIsBelowRing = targetRect.top >= ringsRect.bottom;
    const horizontalDirection = Math.sign(x2 - x1);
    const bendDirection = Math.sign(y2 - y1);
    const elbowX = x1 + (x2 - x1) * .68;
    let path;

    if (legendIsBelowRing) {
      const centerX = center.x - connectorRect.left;
      const centerY = center.y - connectorRect.top;
      const outerRadius = Math.hypot(x1 - centerX, y1 - centerY);
      const startAngle = Math.atan2(y1 - centerY, x1 - centerX);
      const bottomAngle = Math.PI / 2;
      const clockwiseSweep = (bottomAngle - startAngle + Math.PI * 2) % (Math.PI * 2);
      const sweepDirection = clockwiseSweep <= Math.PI ? 1 : 0;
      const bottomX = centerX;
      const bottomY = centerY + outerRadius;
      const railX = Math.max(2, x2 - 14);
      const railY = ringsRect.bottom - connectorRect.top + 9;
      const cornerRadius = Math.min(5, Math.max(0, railY - bottomY) / 2, (bottomX - railX) / 2, (y2 - railY) / 2);

      path = cornerRadius >= 1 && y2 > railY && bottomX > railX
        ? `M ${x1} ${y1} A ${outerRadius} ${outerRadius} 0 0 ${sweepDirection} ${bottomX} ${bottomY} V ${railY - cornerRadius} Q ${bottomX} ${railY} ${bottomX - cornerRadius} ${railY} H ${railX + cornerRadius} Q ${railX} ${railY} ${railX} ${railY + cornerRadius} V ${y2 - cornerRadius} Q ${railX} ${y2} ${railX + cornerRadius} ${y2} H ${x2}`
        : `M ${x1} ${y1} V ${y2}`;
    } else {
      const cornerRadius = Math.min(8, Math.abs(x2 - elbowX) / 2, Math.abs(y2 - y1) / 2);
      path = !horizontalDirection || !bendDirection || cornerRadius < 1
        ? `M ${x1} ${y1} L ${x2} ${y2}`
        : `M ${x1} ${y1} H ${elbowX - horizontalDirection * cornerRadius} Q ${elbowX} ${y1} ${elbowX} ${y1 + bendDirection * cornerRadius} V ${y2 - bendDirection * cornerRadius} Q ${elbowX} ${y2} ${elbowX + horizontalDirection * cornerRadius} ${y2} H ${x2}`;
    }

    line.setAttribute('d', path);
    ringEndpoint.setAttribute('cx', String(x1));
    ringEndpoint.setAttribute('cy', String(y1));
    endpoint.setAttribute('cx', String(x2));
    endpoint.setAttribute('cy', String(y2));

    const ringIsAnimating = activeSkill.ring.getAnimations().some(animation => animation.playState === 'running');
    if (ringIsAnimating && connectorFrame === undefined) {
      connectorFrame = window.requestAnimationFrame(() => {
        connectorFrame = undefined;
        updateConnector();
      });
    } else if (!ringIsAnimating && connectorFrame !== undefined) {
      window.cancelAnimationFrame(connectorFrame);
      connectorFrame = undefined;
    }
  };

  const activate = skill => {
    window.clearTimeout(clearTimer);
    activeSkill = skill;
    chart.dataset.activeSkill = skill.name;
    chart.classList.add('has-active-skill');
    updateConnector();
  };

  const deactivate = () => {
    activeSkill = undefined;
    if (connectorFrame !== undefined) {
      window.cancelAnimationFrame(connectorFrame);
      connectorFrame = undefined;
    }
    delete chart.dataset.activeSkill;
    chart.classList.remove('has-active-skill');
  };

  const clearIfInactive = () => {
    clearTimer = window.setTimeout(() => {
      const pointerInsideSkill = skillLinks.some(({ ring, legend }) => ring.matches(':hover') || legend.matches(':hover'));
      const focusInsideSkill = skillLinks.some(({ ring, legend }) => ring === document.activeElement || legend === document.activeElement);
      if (pointerInsideSkill || focusInsideSkill) return;
      deactivate();
    }, 80);
  };

  skillLinks.forEach(skill => {
    [skill.ring, skill.legend].forEach(element => {
      element.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') activate(skill);
      });
      element.addEventListener('pointerleave', event => {
        if (event.pointerType !== 'touch') clearIfInactive();
      });
      element.addEventListener('focus', () => activate(skill));
      element.addEventListener('blur', clearIfInactive);
      element.addEventListener('click', event => {
        if (event.detail > 0) activate(skill);
      });
    });
  });
  chart.addEventListener('click', event => {
    const target = event.target;
    if (window.matchMedia('(pointer: coarse)').matches &&
        (!(target instanceof Element) || !target.closest('.skill-ring-progress, .skill-legend-item'))) {
      window.clearTimeout(clearTimer);
      deactivate();
    }
  });
  window.addEventListener('resize', updateConnector, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(updateConnector).observe(chart);
};

document.addEventListener('DOMContentLoaded', () => {
  initSnowfall();
  initCursorCat();
  initTypewriter();
  initEasterEgg();
  initSkillConnectors();
  const preloader = document.querySelector('.preloader');
  window.setTimeout(() => preloader?.classList.add('done'), 450);

  const menu = document.querySelector('.menu-btn');
  const nav = document.querySelector('.nav-links');
  menu?.addEventListener('click', () => {
    if (!nav) return;
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.textContent = open ? '×' : '☰';
  });

  document.querySelector('.theme-toggle')?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try {
      localStorage.setItem('portfolio-theme', next);
    } catch {
    }
  });

  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(link => {
    if (link.getAttribute('href') === currentPage) link.classList.add('active');
  });

  const revealElements = document.querySelectorAll('.reveal');
  revealElements.forEach((element, index) => {
    element.style.setProperty('--reveal-delay', `${index * 120}ms`);
  });
  const showReveal = element => {
    element.classList.add('visible');
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio >= .12) {
          showReveal(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: [0, .12] });
    revealElements.forEach(el => observer.observe(el));
  } else {
    revealElements.forEach(showReveal);
  }

  document.querySelectorAll('.btn').forEach(button => button.addEventListener('click', event => {
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const size = Math.max(button.clientWidth, button.clientHeight);
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${event.offsetX - size / 2}px`;
    ripple.style.top = `${event.offsetY - size / 2}px`;
    button.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }));

  document.querySelectorAll('.filter').forEach(filter => filter.addEventListener('click', () => {
    document.querySelectorAll('.filter').forEach(item => {
      item.classList.remove('active');
      item.setAttribute('aria-pressed', 'false');
    });
    filter.classList.add('active');
    filter.setAttribute('aria-pressed', 'true');
    const value = filter.dataset.filter;
    document.querySelectorAll('.project-card').forEach(card => {
      const tags = card.dataset.tags?.split(/\s+/) || [];
      const show = value === 'all' || tags.includes(value);
      card.hidden = !show;
      if (show) card.classList.add('visible');
    });
  }));

  const lightbox = document.querySelector('.lightbox');
  document.querySelectorAll('.gallery-item').forEach(item => item.addEventListener('click', () => {
    if (!lightbox) return;
    lightbox.querySelector('.gallery-art').className = `gallery-art ${item.dataset.art}`;
    lightbox.querySelector('h2').textContent = item.dataset.title;
    lightbox.classList.add('open');
    lightbox.querySelector('.lightbox-close').focus();
  }));
  document.querySelector('.lightbox-close')?.addEventListener('click', () => lightbox.classList.remove('open'));
  lightbox?.addEventListener('click', event => { if (event.target === lightbox) lightbox.classList.remove('open'); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      lightbox?.classList.remove('open');
      nav?.classList.remove('open');
      menu?.setAttribute('aria-expanded', 'false');
      menu?.setAttribute('aria-label', 'Open menu');
      if (menu) menu.textContent = '☰';
    }
  });

  document.querySelector('.contact-form')?.addEventListener('submit', event => {
    const form = event.currentTarget;
    const message = form.querySelector('.form-message');
    const issueField = form.querySelector('#message');
    if (!form.checkValidity()) {
      event.preventDefault();
      message.textContent = 'Please complete each field before sending.';
      message.className = 'form-message error';
      form.reportValidity();
      return;
    }
    if (!issueField.value.trim()) {
      event.preventDefault();
      message.textContent = 'Please describe the issue before sending.';
      message.className = 'form-message error';
      issueField.focus();
      return;
    }
    event.preventDefault();
    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim();
    const issue = String(formData.get('message') || '').trim();
    const subject = `Inquiry from ${name}`;
    const body = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${issue}`;
    window.location.href = `mailto:iamdrzeus14@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    message.textContent = 'Your email app is opening with the message ready to send.';
    message.className = 'form-message success';
  });

  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
});

console.log('%cHello, fellow builder. %cTry the theme toggle, then inspect the source.', 'color:#e77d5a;font-weight:bold', 'color:#a8b4ac');
