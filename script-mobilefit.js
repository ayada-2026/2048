const SIZE = 4;
const STORAGE_KEY = "codex-2048-best-score";

const boardElement = document.getElementById("gameBoard");
const scoreText = document.getElementById("scoreText");
const bestScoreText = document.getElementById("bestScoreText");
const statusText = document.getElementById("statusText");
const resetButton = document.getElementById("resetButton");
const overlayResetButton = document.getElementById("overlayResetButton");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const arrowButtons = Array.from(document.querySelectorAll("[data-direction]"));

let board = [];
let score = 0;
let bestScore = loadBestScore();
let won = false;
let gameOver = false;
let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;
let audioContext = null;

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(sourceBoard) {
  return sourceBoard.map((row) => [...row]);
}

function getEmptyCells(sourceBoard) {
  const cells = [];

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (sourceBoard[row][col] === 0) {
        cells.push([row, col]);
      }
    }
  }

  return cells;
}

function addRandomTile(sourceBoard) {
  const emptyCells = getEmptyCells(sourceBoard);

  if (emptyCells.length === 0) {
    return cloneBoard(sourceBoard);
  }

  const [row, col] = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  const nextBoard = cloneBoard(sourceBoard);
  nextBoard[row][col] = Math.random() < 0.9 ? 2 : 4;
  return nextBoard;
}

function createInitialBoard() {
  let nextBoard = createEmptyBoard();
  nextBoard = addRandomTile(nextBoard);
  nextBoard = addRandomTile(nextBoard);
  return nextBoard;
}

function rotateBoardClockwise(sourceBoard) {
  const nextBoard = createEmptyBoard();

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      nextBoard[col][SIZE - 1 - row] = sourceBoard[row][col];
    }
  }

  return nextBoard;
}

function rotateBoardTimes(sourceBoard, times) {
  let nextBoard = cloneBoard(sourceBoard);

  for (let index = 0; index < times; index += 1) {
    nextBoard = rotateBoardClockwise(nextBoard);
  }

  return nextBoard;
}

function slideRowLeft(row) {
  const filtered = row.filter((value) => value !== 0);
  const merged = [];
  let scoreGained = 0;

  for (let index = 0; index < filtered.length; index += 1) {
    if (filtered[index] === filtered[index + 1]) {
      const mergedValue = filtered[index] * 2;
      merged.push(mergedValue);
      scoreGained += mergedValue;
      index += 1;
    } else {
      merged.push(filtered[index]);
    }
  }

  while (merged.length < SIZE) {
    merged.push(0);
  }

  const changed = merged.some((value, index) => value !== row[index]);

  return {
    row: merged,
    changed,
    scoreGained
  };
}

function moveLeft(sourceBoard) {
  let changed = false;
  let scoreGained = 0;

  const nextBoard = sourceBoard.map((row) => {
    const result = slideRowLeft(row);

    if (result.changed) {
      changed = true;
    }

    scoreGained += result.scoreGained;
    return result.row;
  });

  return {
    board: nextBoard,
    changed,
    scoreGained
  };
}

function moveBoard(sourceBoard, direction) {
  const rotations = {
    left: 0,
    up: 3,
    right: 2,
    down: 1
  };

  const rotationCount = rotations[direction];
  const rotatedBoard = rotateBoardTimes(sourceBoard, rotationCount);
  const moved = moveLeft(rotatedBoard);
  const restoredBoard = rotateBoardTimes(moved.board, (4 - rotationCount) % 4);

  return {
    board: restoredBoard,
    changed: moved.changed,
    scoreGained: moved.scoreGained
  };
}

function hasWon(sourceBoard) {
  return sourceBoard.some((row) => row.some((cell) => cell >= 2048));
}

function canMove(sourceBoard) {
  if (getEmptyCells(sourceBoard).length > 0) {
    return true;
  }

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const current = sourceBoard[row][col];

      if (row + 1 < SIZE && sourceBoard[row + 1][col] === current) {
        return true;
      }

      if (col + 1 < SIZE && sourceBoard[row][col + 1] === current) {
        return true;
      }
    }
  }

  return false;
}

function loadBestScore() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? Number(saved) : 0;
  } catch (error) {
    return 0;
  }
}

function saveBestScore(nextBestScore) {
  localStorage.setItem(STORAGE_KEY, String(nextBestScore));
}

function getStatusText() {
  if (gameOver) {
    return "게임 오버. 새 게임으로 다시 도전해 보세요.";
  }

  if (won) {
    return "2048 달성. 계속 이어서 더 큰 숫자도 노려볼 수 있어요.";
  }

  return "같은 숫자를 합쳐 2048을 만들어 보세요.";
}

function getTileClass(value) {
  if (value === 0) {
    return "tile-empty";
  }

  if (value > 2048) {
    return "tile-super";
  }

  return `tile-${value}`;
}

function vibrate(pattern) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }

  navigator.vibrate(pattern);
}

function getAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }

  return audioContext;
}

function playGameOverSound() {
  const context = getAudioContext();

  if (!context) {
    return;
  }

  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(440, now);
  oscillator.frequency.exponentialRampToValueAtTime(220, now + 0.26);

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.3);
}

function updateOverlay() {
  const isVisible = gameOver;

  gameOverOverlay.classList.toggle("is-visible", isVisible);
  gameOverOverlay.setAttribute("aria-hidden", isVisible ? "false" : "true");
}

function renderBoard() {
  boardElement.innerHTML = "";

  board.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      const cell = document.createElement("div");
      const tile = document.createElement("div");

      cell.className = "cell";
      tile.className = `tile ${getTileClass(value)}`;
      tile.textContent = value === 0 ? "" : String(value);
      tile.setAttribute("aria-label", value === 0 ? "빈 칸" : `${value} 타일`);
      tile.dataset.row = String(rowIndex);
      tile.dataset.col = String(colIndex);

      if (value !== 0) {
        tile.classList.add("tile-pop");
      }

      cell.appendChild(tile);
      boardElement.appendChild(cell);
    });
  });

  scoreText.textContent = String(score);
  bestScoreText.textContent = String(bestScore);
  statusText.textContent = getStatusText();
  updateOverlay();
}

function startNewGame() {
  board = createInitialBoard();
  score = 0;
  won = false;
  gameOver = false;
  renderBoard();
}

function handleMove(direction) {
  if (gameOver) {
    return;
  }

  const result = moveBoard(board, direction);

  if (!result.changed) {
    return;
  }

  board = addRandomTile(result.board);
  score += result.scoreGained;

  if (result.scoreGained > 0) {
    vibrate(18);
  }

  if (score > bestScore) {
    bestScore = score;
    saveBestScore(bestScore);
  }

  if (!won && hasWon(board)) {
    won = true;
  }

  if (!canMove(board)) {
    gameOver = true;
    vibrate([80, 40, 120]);
    playGameOverSound();
  }

  renderBoard();
}

function handleKeyDown(event) {
  const directions = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right"
  };

  const direction = directions[event.key];

  if (!direction) {
    return;
  }

  event.preventDefault();
  handleMove(direction);
}

function handleTouchStart(event) {
  const firstTouch = event.touches[0];

  if (!firstTouch) {
    return;
  }

  touchStartX = firstTouch.clientX;
  touchStartY = firstTouch.clientY;
  touchActive = true;
}

function handleTouchEnd(event) {
  if (!touchActive) {
    return;
  }

  const endTouch = event.changedTouches[0];

  if (!endTouch) {
    touchActive = false;
    return;
  }

  const deltaX = endTouch.clientX - touchStartX;
  const deltaY = endTouch.clientY - touchStartY;
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  const minSwipeDistance = 24;

  touchActive = false;

  if (absX < minSwipeDistance && absY < minSwipeDistance) {
    return;
  }

  if (absX > absY) {
    handleMove(deltaX > 0 ? "right" : "left");
    return;
  }

  handleMove(deltaY > 0 ? "down" : "up");
}

resetButton.addEventListener("click", startNewGame);
overlayResetButton.addEventListener("click", startNewGame);
arrowButtons.forEach((button) => {
  button.addEventListener("click", () => {
    handleMove(button.dataset.direction);
  });
});
window.addEventListener("keydown", handleKeyDown);
boardElement.addEventListener("touchstart", handleTouchStart, { passive: true });
boardElement.addEventListener("touchend", handleTouchEnd, { passive: true });

renderBoard();
startNewGame();
