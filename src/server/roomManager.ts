import type { WebSocket } from 'ws';
import {
  CHARACTER_PRESETS,
  DUEL_TIME_LIMIT_MS,
  calculateQuestionScore,
  clampQuestionCount,
  generateQuestions,
  generateRoomCode,
  isKanaLevel,
  isValidArenaLevel,
  isValidKanaSoundFilter,
} from '../shared/gameRules.ts';
import type {
  ArenaLevel,
  DuelQuestion,
  DuelRoomState,
  DuelRoomSummary,
  KanaSoundFilter,
  MatchQuestionLog,
  QuestionFocus,
  RoomPlayerState,
  UserProfile,
} from '../shared/types.ts';
import { arenaStore } from './store.ts';

interface InternalRoom {
  code: string;
  hostUserId: string;
  hostName: string;
  jlptLevel: ArenaLevel;
  kanaSoundFilter?: KanaSoundFilter;
  questionCount: number;
  questionFocus: QuestionFocus;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: string;
  questions: DuelQuestion[];
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  players: Map<string, RoomPlayerState>;
  logsByUser: Map<string, MatchQuestionLog[]>;
  questionTimer: ReturnType<typeof setTimeout> | null;
  advanceTimer: ReturnType<typeof setTimeout> | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  lastReveal: DuelRoomState['lastReveal'];
  finalResult: DuelRoomState['finalResult'];
}

interface ClientConnection {
  ws: WebSocket;
  userId: string;
  roomCode: string | null;
}

export class DuelRoomManager {
  private rooms = new Map<string, InternalRoom>();
  private clients = new Map<WebSocket, ClientConnection>();

  public registerClient(ws: WebSocket, user: UserProfile): void {
    this.clients.set(ws, { ws, userId: user.id, roomCode: null });
    this.send(ws, { type: 'lobby:list', rooms: this.getPublicLobbyRooms() });
    this.broadcastPresence();
  }

  public unregisterClient(ws: WebSocket): void {
    const client = this.clients.get(ws);
    if (!client) return;
    if (client.roomCode) {
      this.leaveRoom(ws);
    }
    this.clients.delete(ws);
    this.broadcastPresence();
  }

  public getOnlineUserIdSet(): Set<string> {
    const ids = new Set<string>();
    for (const conn of this.clients.values()) {
      ids.add(conn.userId);
    }
    return ids;
  }

  public getOnlinePresence(): { onlineCount: number; onlineUserIds: string[] } {
    const onlineUserIds = Array.from(this.getOnlineUserIdSet());
    return {
      onlineCount: onlineUserIds.length,
      onlineUserIds,
    };
  }

  public getPublicLobbyRooms(): DuelRoomSummary[] {
    const list: DuelRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPrivate && room.status === 'waiting') {
        list.push(this.toSummary(room));
      }
    }
    return list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  private toSummary(room: InternalRoom): DuelRoomSummary {
    return {
      code: room.code,
      hostUserId: room.hostUserId,
      hostName: room.hostName,
      jlptLevel: room.jlptLevel,
      kanaSoundFilter: room.kanaSoundFilter,
      questionCount: room.questionCount,
      questionFocus: room.questionFocus,
      isPrivate: room.isPrivate,
      status: room.status,
      playerCount: room.players.size,
      maxPlayers: 4,
      createdAt: room.createdAt,
    };
  }

  private toRoomState(room: InternalRoom): DuelRoomState {
    const q =
      room.status === 'playing' && room.questions[room.currentQuestionIndex]
        ? room.questions[room.currentQuestionIndex]
        : null;

    const sanitizedQuestion = q
      ? {
          index: q.index,
          kanjiId: q.kanjiId,
          kanji: q.kanji,
          promptDisplay: q.promptDisplay,
          level: q.level,
          promptType: q.promptType,
          promptText: q.promptText,
          options: q.options,
          reading: q.reading,
          romaji: q.romaji,
          meaning: q.meaning,
          exampleWord: q.exampleWord,
          exampleReading: q.exampleReading,
          exampleMeaning: q.exampleMeaning,
        }
      : null;

    return {
      code: room.code,
      hostUserId: room.hostUserId,
      jlptLevel: room.jlptLevel,
      kanaSoundFilter: room.kanaSoundFilter,
      questionCount: room.questionCount,
      questionFocus: room.questionFocus,
      isPrivate: room.isPrivate,
      status: room.status,
      currentQuestionIndex: room.currentQuestionIndex,
      questionStartedAt: room.questionStartedAt,
      timeLimitMs: DUEL_TIME_LIMIT_MS,
      currentQuestion: sanitizedQuestion,
      players: Array.from(room.players.values()),
      lastReveal: room.lastReveal,
      finalResult: room.finalResult,
    };
  }

  public createRoom(
    ws: WebSocket,
    user: UserProfile,
    options: {
      jlptLevel: ArenaLevel;
      kanaSoundFilter?: KanaSoundFilter;
      questionCount: number;
      questionFocus: QuestionFocus;
      isPrivate: boolean;
    }
  ): void {
    this.leaveRoom(ws);
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const questionCount = clampQuestionCount(options.questionCount, 5);
    const roomLevel: ArenaLevel = isValidArenaLevel(options.jlptLevel) ? options.jlptLevel : 'N5';
    const kanaSoundFilter: KanaSoundFilter | undefined =
      isKanaLevel(roomLevel) && isValidKanaSoundFilter(options.kanaSoundFilter)
        ? options.kanaSoundFilter
        : undefined;

    const room: InternalRoom = {
      code,
      hostUserId: user.id,
      hostName: user.name,
      jlptLevel: roomLevel,
      kanaSoundFilter,
      questionCount,
      questionFocus: options.questionFocus || 'mixed',
      isPrivate: Boolean(options.isPrivate),
      status: 'waiting',
      createdAt: new Date().toISOString(),
      questions: [],
      currentQuestionIndex: 0,
      questionStartedAt: null,
      players: new Map(),
      logsByUser: new Map(),
      questionTimer: null,
      advanceTimer: null,
      botTimer: null,
      lastReveal: null,
      finalResult: null,
    };

    room.players.set(user.id, this.createPlayerState(user, false));
    room.logsByUser.set(user.id, []);
    this.rooms.set(code, room);

    const conn = this.clients.get(ws);
    if (conn) conn.roomCode = code;

    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  public joinRoom(ws: WebSocket, user: UserProfile, rawCode: string): void {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.send(ws, { type: 'room:error', message: `Room ${code} tidak ditemukan atau sudah berakhir.` });
      return;
    }
    if (room.status !== 'waiting' && !room.players.has(user.id)) {
      this.send(ws, { type: 'room:error', message: `Battle di room ${code} sedang berlangsung.` });
      return;
    }
    if (room.players.size >= 4 && !room.players.has(user.id)) {
      this.send(ws, { type: 'room:error', message: `Room ${code} sudah penuh (maksimal 4 pemain).` });
      return;
    }

    const conn = this.clients.get(ws);
    if (conn && conn.roomCode && conn.roomCode !== code) {
      this.leaveRoom(ws);
    }

    if (!room.players.has(user.id)) {
      room.players.set(user.id, this.createPlayerState(user, false));
      room.logsByUser.set(user.id, []);
    }

    if (conn) conn.roomCode = code;

    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  public leaveRoom(ws: WebSocket): void {
    const conn = this.clients.get(ws);
    if (!conn || !conn.roomCode) return;

    const room = this.rooms.get(conn.roomCode);
    conn.roomCode = null;
    if (!room) return;

    room.players.delete(conn.userId);
    const humanPlayers = Array.from(room.players.values()).filter((p) => !p.isBot);

    if (humanPlayers.length === 0) {
      this.clearTimers(room);
      this.rooms.delete(room.code);
    } else {
      if (room.hostUserId === conn.userId) {
        room.hostUserId = humanPlayers[0].userId;
        room.hostName = humanPlayers[0].name;
      }
      this.broadcastRoom(room);
    }

    this.send(ws, { type: 'room:left' });
    this.broadcastLobby();
  }

  public startDuel(ws: WebSocket, user: UserProfile, withBotSparring: boolean): void {
    const conn = this.clients.get(ws);
    if (!conn || !conn.roomCode) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;

    if (room.hostUserId !== user.id) {
      this.send(ws, { type: 'room:error', message: 'Hanya pembuat room yang dapat memulai battle.' });
      return;
    }

    if (room.players.size < 2) {
      if (!withBotSparring) {
        this.send(ws, {
          type: 'room:error',
          message: 'Menunggu minimal 2 pemain atau pilih Battle Lawan Bot Sparring.',
        });
        return;
      }
      const botId = `bot-${room.code}`;
      const botPreset = CHARACTER_PRESETS[Math.floor(Math.random() * CHARACTER_PRESETS.length)];
      room.players.set(botId, {
        userId: botId,
        name: `${botPreset.defaultAvatar.characterName} (Bot)`,
        avatarConfig: botPreset.defaultAvatar,
        jlptLevel: user.jlptLevel || 'N5',
        level: 3,
        rating: 1020,
        isBot: true,
        score: 0,
        hp: 100,
        maxHp: 100,
        correctCount: 0,
        answeredCount: 0,
        totalResponseMs: 0,
        lastAnswerCorrect: null,
        lastResponseMs: null,
        lastPointsEarned: 0,
        ready: true,
      });
      room.logsByUser.set(botId, []);
    }

    // Reset player match metrics
    for (const p of room.players.values()) {
      p.score = 0;
      p.hp = 100;
      p.maxHp = 100;
      p.correctCount = 0;
      p.answeredCount = 0;
      p.totalResponseMs = 0;
      p.lastAnswerCorrect = null;
      p.lastResponseMs = null;
      p.lastPointsEarned = 0;
      room.logsByUser.set(p.userId, []);
    }

    room.questions = generateQuestions({
      level: room.jlptLevel,
      count: room.questionCount,
      focus: room.questionFocus,
      kanaSoundFilter: room.kanaSoundFilter,
      seed: Date.now(),
    });
    room.status = 'playing';
    room.currentQuestionIndex = 0;
    room.lastReveal = null;
    room.finalResult = null;

    this.broadcastLobby();
    this.startCurrentQuestion(room);
  }

  public submitAnswer(
    ws: WebSocket,
    user: UserProfile,
    payload: { questionIndex: number; answer: string }
  ): void {
    const conn = this.clients.get(ws);
    if (!conn || !conn.roomCode) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.status !== 'playing') return;

    if (payload.questionIndex !== room.currentQuestionIndex) return;
    const player = room.players.get(user.id);
    if (!player) return;

    const logs = room.logsByUser.get(user.id) ?? [];
    if (logs.length > room.currentQuestionIndex) {
      return; // Already answered this question
    }

    const question = room.questions[room.currentQuestionIndex];
    const now = Date.now();
    const responseTimeMs = Math.max(
      120,
      Math.min(DUEL_TIME_LIMIT_MS, now - (room.questionStartedAt ?? now))
    );
    const isCorrect = payload.answer === question.correctAnswer;
    const pointsEarned = calculateQuestionScore({
      isCorrect,
      responseTimeMs,
      timeLimitMs: DUEL_TIME_LIMIT_MS,
    });

    this.applyAnswerToPlayer(room, player, question, isCorrect, responseTimeMs, pointsEarned);
    this.broadcastRoom(room);

    // Check if all players have answered
    const allAnswered = Array.from(room.players.values()).every(
      (p) => (room.logsByUser.get(p.userId)?.length ?? 0) > room.currentQuestionIndex
    );

    if (allAnswered) {
      this.finishCurrentQuestion(room);
    }
  }

  private applyAnswerToPlayer(
    room: InternalRoom,
    player: RoomPlayerState,
    question: DuelQuestion,
    isCorrect: boolean,
    responseTimeMs: number,
    pointsEarned: number
  ): void {
    player.score += pointsEarned;
    player.answeredCount += 1;
    player.totalResponseMs += responseTimeMs;
    player.lastAnswerCorrect = isCorrect;
    player.lastResponseMs = responseTimeMs;
    player.lastPointsEarned = pointsEarned;

    if (isCorrect) {
      player.correctCount += 1;
      // Deal visual RPG HP damage to other players
      for (const other of room.players.values()) {
        if (other.userId !== player.userId) {
          other.hp = Math.max(10, other.hp - Math.round(100 / Math.max(3, room.questionCount)));
        }
      }
    } else {
      player.hp = Math.max(10, player.hp - 12);
    }

    const logs = room.logsByUser.get(player.userId) ?? [];
    logs.push({
      kanjiId: question.kanjiId,
      kanji: question.kanji,
      reading: question.reading,
      meaning: question.meaning,
      level: question.level,
      isCorrect,
      responseTimeMs,
      pointsEarned,
    });
    room.logsByUser.set(player.userId, logs);
  }

  private startCurrentQuestion(room: InternalRoom): void {
    this.clearTimers(room);
    room.questionStartedAt = Date.now();
    room.lastReveal = null;

    for (const p of room.players.values()) {
      p.lastAnswerCorrect = null;
      p.lastResponseMs = null;
      p.lastPointsEarned = 0;
    }

    this.broadcastRoom(room);

    // Schedule bot answer if room has a bot player
    const bot = Array.from(room.players.values()).find((p) => p.isBot);
    if (bot) {
      const botDelay = 1600 + Math.floor(Math.random() * 2400);
      room.botTimer = setTimeout(() => {
        if (room.status !== 'playing') return;
        const question = room.questions[room.currentQuestionIndex];
        if (!question) return;
        const botLogs = room.logsByUser.get(bot.userId) ?? [];
        if (botLogs.length > room.currentQuestionIndex) return;

        const botCorrect = Math.random() < 0.72;
        const points = calculateQuestionScore({
          isCorrect: botCorrect,
          responseTimeMs: botDelay,
          timeLimitMs: DUEL_TIME_LIMIT_MS,
        });
        this.applyAnswerToPlayer(room, bot, question, botCorrect, botDelay, points);
        this.broadcastRoom(room);

        const allAnswered = Array.from(room.players.values()).every(
          (p) => (room.logsByUser.get(p.userId)?.length ?? 0) > room.currentQuestionIndex
        );
        if (allAnswered) {
          this.finishCurrentQuestion(room);
        }
      }, botDelay);
    }

    room.questionTimer = setTimeout(() => {
      this.finishCurrentQuestion(room);
    }, DUEL_TIME_LIMIT_MS);
  }

  private finishCurrentQuestion(room: InternalRoom): void {
    this.clearTimers(room);
    if (room.status !== 'playing') return;

    const question = room.questions[room.currentQuestionIndex];
    if (!question) return;

    // Fill timeout misses for players who did not answer
    for (const player of room.players.values()) {
      const logs = room.logsByUser.get(player.userId) ?? [];
      if (logs.length <= room.currentQuestionIndex) {
        this.applyAnswerToPlayer(room, player, question, false, DUEL_TIME_LIMIT_MS, 0);
      }
    }

    room.lastReveal = {
      questionIndex: room.currentQuestionIndex,
      kanji: question.kanji,
      correctAnswer: question.correctAnswer,
      reading: question.reading,
      meaning: question.meaning,
    };

    this.broadcastRoom(room);

    room.advanceTimer = setTimeout(() => {
      if (room.currentQuestionIndex + 1 < room.questions.length) {
        room.currentQuestionIndex += 1;
        this.startCurrentQuestion(room);
      } else {
        this.finishMatch(room);
      }
    }, 1100);
  }

  private finishMatch(room: InternalRoom): void {
    this.clearTimers(room);
    room.status = 'finished';

    const playerResults = Array.from(room.players.values()).map((p) => {
      const logs = room.logsByUser.get(p.userId) ?? [];
      const avgResponseMs =
        logs.length > 0
          ? Math.round(logs.reduce((acc, l) => acc + l.responseTimeMs, 0) / logs.length)
          : 0;
      return {
        userId: p.userId,
        name: p.name,
        avatarConfig: p.avatarConfig,
        isBot: p.isBot,
        score: p.score,
        correctCount: p.correctCount,
        totalQuestions: room.questions.length,
        avgResponseMs,
        logs,
      };
    });

    const record = arenaStore.recordDuelResult({
      roomCode: room.code,
      isPrivate: room.isPrivate,
      jlptLevel: room.jlptLevel,
      kanaSoundFilter: room.kanaSoundFilter,
      playerResults,
    });

    const winner = record.players.find((p) => p.isWinner);
    room.finalResult = {
      winnerUserId: winner?.userId ?? null,
      matchId: record.id,
      players: record.players,
      questionLogsByUser: record.questionLogsByUser,
    };

    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  private createPlayerState(user: UserProfile, isBot: boolean): RoomPlayerState {
    return {
      userId: user.id,
      name: user.name,
      avatarConfig: user.avatarConfig,
      jlptLevel: user.jlptLevel || 'N5',
      level: user.level,
      rating: user.rating,
      isBot,
      score: 0,
      hp: 100,
      maxHp: 100,
      correctCount: 0,
      answeredCount: 0,
      totalResponseMs: 0,
      lastAnswerCorrect: null,
      lastResponseMs: null,
      lastPointsEarned: 0,
      ready: true,
    };
  }

  private clearTimers(room: InternalRoom): void {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }
    if (room.advanceTimer) {
      clearTimeout(room.advanceTimer);
      room.advanceTimer = null;
    }
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
  }

  private send(ws: WebSocket, message: unknown): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(message));
    }
  }

  private broadcastRoom(room: InternalRoom): void {
    const payload = { type: 'room:state', room: this.toRoomState(room) };
    for (const conn of this.clients.values()) {
      if (conn.roomCode === room.code) {
        this.send(conn.ws, payload);
      }
    }
  }

  private broadcastLobby(): void {
    const payload = { type: 'lobby:list', rooms: this.getPublicLobbyRooms() };
    for (const conn of this.clients.values()) {
      if (!conn.roomCode) {
        this.send(conn.ws, payload);
      }
    }
  }

  private broadcastPresence(): void {
    const presence = this.getOnlinePresence();
    const payload = {
      type: 'presence:update',
      onlineCount: presence.onlineCount,
      onlineUserIds: presence.onlineUserIds,
    };
    for (const conn of this.clients.values()) {
      this.send(conn.ws, payload);
    }
  }
}

export const duelRoomManager = new DuelRoomManager();
