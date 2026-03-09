const FACES = [
  { value: 1, icon: '🐟', name: '摸鱼' },
  { value: 2, icon: '🧋', name: '奶茶' },
  { value: 3, icon: '💬', name: '嘴硬' },
  { value: 4, icon: '🧠', name: '脑补' },
  { value: 5, icon: '💸', name: '转账' },
  { value: 6, icon: '🔥', name: '上头' }
];

const NPCS = [
  { name: '阿强', mood: '😎' },
  { name: '小周', mood: '🤨' },
  { name: '老苟', mood: '🫠' }
];

const bragLines = [
  '拍着桌子说：这把稳得像背过答案。',
  '眯着眼冷笑：你不敢开我，对吧？',
  '敲着桌角放话：这点数量也叫吹牛？',
  '一脸淡定：你现在开，只会显得你菜。',
  '把杯子一放：不服你就当场验牌。'
];

const logPool = {
  win: [
    '你一把掀桌，发现对面果然在<strong>硬吹</strong>。',
    '你精准开牌，桌上瞬间安静，只剩对面嘴硬。',
    '你赌对了，对家表情从嚣张变成了心虚。'
  ],
  lose: [
    '你刚喊开牌，结果全桌真有这么多 —— 你当场裂开。',
    '你以为对面在演，没想到人家真有货。',
    '这一手开早了，翻车值+1，桌边已经有人偷笑。'
  ],
  raise: [
    '你顺手再抬一口，气氛瞬间更呛。',
    '你没开，反而把局势又往上顶了一格。',
    '你继续加码，桌边三个人都开始互看脸色。'
  ]
};

const state = {
  streak: 0,
  best: Number(localStorage.getItem('open-call-best') || 0),
  round: 0,
  panic: 0,
  seconds: 45,
  timer: null,
  over: false,
  currentClaim: null,
  diceSets: [],
  feed: []
};

const els = {
  bestStreak: document.getElementById('bestStreak'),
  timeLeft: document.getElementById('timeLeft'),
  timerFill: document.getElementById('timerFill'),
  streakValue: document.getElementById('streakValue'),
  roundValue: document.getElementById('roundValue'),
  panicValue: document.getElementById('panicValue'),
  playersRow: document.getElementById('playersRow'),
  claimCount: document.getElementById('claimCount'),
  claimFace: document.getElementById('claimFace'),
  claimSpeaker: document.getElementById('claimSpeaker'),
  playerDice: document.getElementById('playerDice'),
  raiseBtn: document.getElementById('raiseBtn'),
  callBtn: document.getElementById('callBtn'),
  hintBox: document.getElementById('hintBox'),
  feed: document.getElementById('feed'),
  resultOverlay: document.getElementById('resultOverlay'),
  resultEyebrow: document.getElementById('resultEyebrow'),
  resultTitle: document.getElementById('resultTitle'),
  resultDesc: document.getElementById('resultDesc'),
  resultStreak: document.getElementById('resultStreak'),
  resultRound: document.getElementById('resultRound'),
  resultRank: document.getElementById('resultRank'),
  restartBtn: document.getElementById('restartBtn'),
  shareBtn: document.getElementById('shareBtn'),
  copyBtn: document.getElementById('copyBtn'),
  helpBtn: document.getElementById('helpBtn'),
  helpOverlay: document.getElementById('helpOverlay'),
  closeHelpBtn: document.getElementById('closeHelpBtn')
};

function rollDie() {
  return 1 + Math.floor(Math.random() * 6);
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function updateHud() {
  els.bestStreak.textContent = state.best;
  els.timeLeft.textContent = state.seconds;
  els.timerFill.style.width = `${(state.seconds / 45) * 100}%`;
  els.streakValue.textContent = state.streak;
  els.roundValue.textContent = state.round;
  els.panicValue.textContent = `${state.panic} / 3`;
}

function renderPlayers(activeIndex = null) {
  const cards = [{ name: '你', mood: '😏', isYou: true }, ...NPCS].map((player, idx) => {
    const total = state.diceSets[idx]?.length || 0;
    const active = idx === activeIndex ? '这轮正在放话' : player.isYou ? '你只能看见自己' : '骰盅扣着，看不清';
    return `
      <article class="player-card ${player.isYou ? 'you' : ''}">
        <div class="player-header">
          <div>
            <div class="player-name">${player.name}</div>
            <div class="player-meta">${active}</div>
          </div>
          <div class="player-emotion">${player.mood}</div>
        </div>
        <div class="player-meta">持有骰子：${total} 颗</div>
      </article>
    `;
  }).join('');
  els.playersRow.innerHTML = cards;
}

function renderPlayerDice() {
  els.playerDice.innerHTML = state.diceSets[0]
    .map((value) => `<div class="die" title="${FACES[value - 1].name}">${FACES[value - 1].icon}</div>`)
    .join('');
}

function pushFeed(text) {
  state.feed.unshift({ text, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
  state.feed = state.feed.slice(0, 7);
  els.feed.innerHTML = state.feed
    .map((item) => `<div class="feed-item"><small>${item.time}</small><div>${item.text}</div></div>`)
    .join('');
}

function totalCount(faceValue) {
  return state.diceSets.flat().filter((value) => value === faceValue).length;
}

function nextClaimFrom(current) {
  const maxTotal = state.diceSets.flat().length;
  const sameFaceHigherCount = current.count < maxTotal ? { count: current.count + 1, face: current.face } : null;
  const higherFace = current.face < 6 ? { count: current.count, face: current.face + 1 } : null;
  const options = [sameFaceHigherCount, higherFace].filter(Boolean);
  return randomFrom(options);
}

function makeFreshRound() {
  state.round += 1;
  state.diceSets = Array.from({ length: 4 }, () => Array.from({ length: 5 }, rollDie));
  const starter = 1 + Math.floor(Math.random() * 3);
  const allDice = state.diceSets.flat().length;
  const startFace = 1 + Math.floor(Math.random() * 6);
  const startCount = Math.max(2, Math.min(allDice - 2, 2 + Math.floor(Math.random() * 4)));
  state.currentClaim = { count: startCount, face: startFace, speaker: starter };
  renderClaim();
  renderPlayers(starter);
  renderPlayerDice();
  updateHud();
  els.raiseBtn.disabled = false;
  els.callBtn.disabled = false;
  els.hintBox.textContent = `你手里有 ${state.diceSets[0].filter((v) => v === startFace).length} 个${FACES[startFace - 1].icon}，要不要赌他在吹？`;
}

function renderClaim() {
  const { count, face, speaker } = state.currentClaim;
  els.claimCount.textContent = count;
  els.claimFace.textContent = FACES[face - 1].icon;
  const speakerName = speaker === 0 ? '你' : NPCS[speaker - 1].name;
  els.claimSpeaker.textContent = `${speakerName}${randomFrom(bragLines)}`;
}

function updateBest() {
  if (state.streak > state.best) {
    state.best = state.streak;
    localStorage.setItem('open-call-best', String(state.best));
  }
}

function applyRaise() {
  if (state.over) return;
  const upgraded = nextClaimFrom(state.currentClaim);
  if (!upgraded) {
    applyCall(true);
    return;
  }
  state.currentClaim = { ...upgraded, speaker: 0 };
  renderClaim();
  renderPlayers(0);
  pushFeed(`${randomFrom(logPool.raise)} 你把话顶到 <strong>${upgraded.count} 个 ${FACES[upgraded.face - 1].icon}</strong>。`);

  const npcWillCall = Math.random() < 0.42;
  if (npcWillCall) {
    window.setTimeout(() => applyCall(false), 420);
    els.hintBox.textContent = '你刚加完码，对面已经把骰盅按住了……';
  } else {
    window.setTimeout(() => {
      const upgradedAgain = nextClaimFrom(state.currentClaim);
      if (!upgradedAgain) {
        applyCall(false);
        return;
      }
      const speaker = 1 + Math.floor(Math.random() * 3);
      state.currentClaim = { ...upgradedAgain, speaker };
      renderClaim();
      renderPlayers(speaker);
      els.hintBox.textContent = `${NPCS[speaker - 1].name} 又往上抬了，你现在还敢不开吗？`;
    }, 420);
  }
}

function applyCall(byPlayer = true) {
  if (state.over) return;
  els.raiseBtn.disabled = true;
  els.callBtn.disabled = true;
  const { count, face } = state.currentClaim;
  const actual = totalCount(face);
  const targetName = FACES[face - 1].name;
  const success = actual < count ? byPlayer : !byPlayer;

  const reveal = `全桌摊牌：实际只有 <strong>${actual}</strong> 个 ${FACES[face - 1].icon}${targetName}。`;

  if (success) {
    state.streak += 1;
    updateBest();
    pushFeed(`${randomFrom(logPool.win)} ${reveal} 这口 <strong>${count}</strong> 被你拆穿。`);
    els.hintBox.textContent = `漂亮，这口真是吹的。你的连胜来到 ${state.streak}。`;
  } else {
    state.panic += 1;
    state.streak = 0;
    pushFeed(`${randomFrom(logPool.lose)} ${reveal} 当前吹牛是 <strong>至少 ${count}</strong> 个。`);
    els.hintBox.textContent = `坏了，这波没开准。翻车值来到 ${state.panic}/3。`;
  }

  updateHud();
  renderPlayers(null);

  if (state.panic >= 3) {
    endGame('翻车值爆表，对面已经把你做成表情包了。');
    return;
  }

  window.setTimeout(makeFreshRound, 900);
}

function rankForScore(streak, round) {
  const score = streak * 3 + round;
  if (score >= 22) return '桌面读心怪';
  if (score >= 16) return '群聊拆穿王';
  if (score >= 10) return '半步老千克星';
  if (score >= 6) return '青铜开牌侠';
  return '嘴硬受害者';
}

function shareText() {
  const rank = rankForScore(state.streak, state.round);
  return `我在《开你个头》里打出 ${state.round} 回合、最高连胜 ${state.best}，称号【${rank}】。你敢不敢来开我？\n试玩：${location.href}`;
}

async function copyShareText() {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
    els.hintBox.textContent = '战绩文案已复制，发群里嘲讽朋友刚刚好。';
  } catch {
    window.prompt('复制这段去群里：', text);
  }
}

function endGame(reason) {
  state.over = true;
  clearInterval(state.timer);
  const rank = rankForScore(state.best, state.round);
  els.resultEyebrow.textContent = state.seconds <= 0 ? '时间到' : '本局结束';
  els.resultTitle.textContent = state.panic >= 3 ? '你被牌桌教育了' : '这局先到这';
  els.resultDesc.textContent = reason;
  els.resultStreak.textContent = state.best;
  els.resultRound.textContent = state.round;
  els.resultRank.textContent = rank;
  els.resultOverlay.classList.remove('hidden');
}

function tick() {
  state.seconds -= 1;
  if (state.seconds <= 0) {
    state.seconds = 0;
    updateHud();
    endGame('45 秒结束，你已经把这桌人的嘴脸看明白了。');
    return;
  }
  updateHud();
}

function startGame() {
  clearInterval(state.timer);
  state.streak = 0;
  state.round = 0;
  state.panic = 0;
  state.seconds = 45;
  state.over = false;
  state.feed = [];
  els.feed.innerHTML = '';
  els.resultOverlay.classList.add('hidden');
  updateHud();
  pushFeed('新的一桌开始了。别急着开，先看看谁像在演。');
  makeFreshRound();
  state.timer = setInterval(tick, 1000);
}

els.raiseBtn.addEventListener('click', applyRaise);
els.callBtn.addEventListener('click', () => applyCall(true));
els.restartBtn.addEventListener('click', startGame);
els.shareBtn.addEventListener('click', copyShareText);
els.copyBtn.addEventListener('click', copyShareText);
els.helpBtn.addEventListener('click', () => els.helpOverlay.classList.remove('hidden'));
els.closeHelpBtn.addEventListener('click', () => els.helpOverlay.classList.add('hidden'));
els.helpOverlay.addEventListener('click', (event) => {
  if (event.target === els.helpOverlay) els.helpOverlay.classList.add('hidden');
});

updateHud();
startGame();
