import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import {
  clampQuestionCount,
  generateQuestions,
  isKanaLevel,
  isValidArenaLevel,
  isValidKanaSoundFilter,
} from './src/shared/gameRules.ts';
import type {
  ArenaLevel,
  JlptLevel,
  KanaSoundFilter,
  MatchQuestionLog,
  PixelAvatarConfig,
  QuestionFocus,
  SkillUpgrades,
  UserProfile,
  UserRole,
} from './src/shared/types.ts';
import { duelRoomManager } from './src/server/roomManager.ts';
import { GRAND_MASTER_EMAIL, arenaStore } from './src/server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE = 'matsui_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] ?? null;
}

interface AuthedRequest extends Request {
  user?: UserProfile;
  sessionToken?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  const user = arenaStore.getUserByToken(token);
  if (!user || !token) {
    res.status(401).json({ error: 'Silakan masuk dengan akun Google terlebih dahulu.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function requireTeacher(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || (req.user.role !== 'teacher' && !req.user.isGrandMaster)) {
    res.status(403).json({ error: 'Akses khusus Game Master.' });
    return;
  }
  next();
}

function requireGrandMaster(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || !req.user.isGrandMaster) {
    res.status(403).json({ error: 'Akses khusus Grand Game Master.' });
    return;
  }
  next();
}

async function sendGameMasterVerificationEmail(params: {
  applicantEmail: string;
  applicantName: string;
  code: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'MATSUI Kanji Battle <onboarding@resend.dev>',
        to: [GRAND_MASTER_EMAIL],
        subject: `Permintaan Verifikasi Game Master: ${params.applicantEmail}`,
        text: [
          'Halo Grand Game Master,',
          '',
          `Calon Game Master dengan email ${params.applicantEmail}${params.applicantName ? ` (${params.applicantName})` : ''} mengajukan akses Game Master di MATSUI Kanji Battle.`,
          '',
          `Kode Verifikasi: ${params.code}`,
          '',
          'Kamu juga dapat langsung menyetujui (ACC) atau menolak permintaan ini dari Panel Game Master -> Kelola Game Master.',
        ].join('\n'),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Basic origin check for cookie-authenticated state-changing requests
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.headers.authorization) {
      const origin = req.headers.origin;
      const expectedHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
      if (origin && expectedHost) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== expectedHost) {
            res.status(403).json({ error: 'Origin tidak diizinkan.' });
            return;
          }
        } catch {
          res.status(403).json({ error: 'Origin tidak valid.' });
          return;
        }
      }
    }
    next();
  });

  // ==================== AUTH ROUTES ====================
  app.post('/api/auth/request-game-master', async (req: Request, res: Response) => {
    const body = req.body as { email?: string; name?: string };
    if (!body?.email || !body.email.includes('@')) {
      res.status(400).json({ error: 'Masukkan alamat email Google yang valid terlebih dahulu.' });
      return;
    }

    const result = arenaStore.requestGameMasterAccess({
      email: body.email,
      name: body.name,
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }

    if (result.alreadyApproved) {
      res.json({
        alreadyApproved: true,
        emailSent: false,
        message: 'Email ini sudah terdaftar sebagai Game Master aktif. Langsung klik Masuk.',
      });
      return;
    }

    const emailSent = await sendGameMasterVerificationEmail({
      applicantEmail: result.request.email,
      applicantName: result.request.name,
      code: result.request.code,
    });
    if (emailSent) {
      arenaStore.markGameMasterRequestEmailSent(result.request.id);
    }

    res.json({
      alreadyApproved: false,
      emailSent,
      grandMasterEmail: GRAND_MASTER_EMAIL,
      message: emailSent
        ? `Kode verifikasi telah dikirim ke email Grand Game Master (${GRAND_MASTER_EMAIL}). Masukkan kode atau tunggu ACC langsung.`
        : `Permintaan & kode verifikasi telah masuk ke Panel Grand Game Master (${GRAND_MASTER_EMAIL}). Minta Grand Game Master untuk ACC atau bagikan kodenya kepadamu.`,
    });
  });

  app.post('/api/auth/google-login', (req: Request, res: Response) => {
    const body = req.body as {
      email?: string;
      name?: string;
      roleRequest?: UserRole;
      teacherCode?: string;
    };

    if (!body?.email || !body.email.includes('@')) {
      res.status(400).json({ error: 'Alamat email Google wajib diisi dengan format valid.' });
      return;
    }

    const authResult = arenaStore.loginOrCreateUser({
      email: body.email,
      name: body.name,
      roleRequest: body.roleRequest,
      teacherCode: body.teacherCode,
    });

    if ('error' in authResult) {
      res.status(403).json({ error: authResult.error });
      return;
    }

    const { token, user } = authResult;
    const isHttps = isHttpsRequest(req);

    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
      ...(isHttps ? { partitioned: true } : {}),
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ token, user });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractToken(req);
    const user = arenaStore.getUserByToken(token);
    if (!user) {
      res.status(200).json({ user: null });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req);
    arenaStore.logout(token);
    const isHttps = isHttpsRequest(req);
    res.clearCookie(SESSION_COOKIE, {
      path: '/',
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
    });
    res.json({ ok: true });
  });

  // ==================== PUBLIC / AUTHED GAME ROUTES ====================
  app.get('/api/leaderboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const rawLevel = String(req.query.level || req.user?.jlptLevel || 'N5');
    const level: JlptLevel = ['N5', 'N4', 'N3', 'N2', 'N1'].includes(rawLevel)
      ? (rawLevel as JlptLevel)
      : 'N5';
    res.json({ entries: arenaStore.getLeaderboard(level) });
  });

  app.get('/api/lobby', requireAuth, (_req: AuthedRequest, res: Response) => {
    res.json({
      rooms: duelRoomManager.getPublicLobbyRooms(),
      ...duelRoomManager.getOnlinePresence(),
    });
  });

  app.get('/api/presence', requireAuth, (_req: AuthedRequest, res: Response) => {
    res.json(duelRoomManager.getOnlinePresence());
  });

  app.get('/api/students/me/history', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const data = arenaStore.getStudentPersonalHistory(req.user.id);
    res.json(data);
  });

  app.post('/api/profile/onboarding', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const name = String(req.body?.name || '');
    const jlptLevel = req.body?.jlptLevel as JlptLevel;
    const avatarConfig = req.body?.avatarConfig as PixelAvatarConfig | undefined;
    if (!avatarConfig) {
      res.status(400).json({ error: 'Konfigurasi karakter tidak valid.' });
      return;
    }
    const result = arenaStore.completeOnboarding(req.user.id, {
      name,
      jlptLevel,
      avatarConfig,
    });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  app.post('/api/profile/jlpt-level', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const jlptLevel = req.body?.jlptLevel as JlptLevel;
    const updated = arenaStore.updateJlptLevel(req.user.id, jlptLevel);
    if (!updated) {
      res.status(400).json({ error: 'Level JLPT tidak valid.' });
      return;
    }
    res.json({ user: updated });
  });

  app.post('/api/profile/avatar', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const avatarConfig = req.body?.avatarConfig as PixelAvatarConfig | undefined;
    if (!avatarConfig) {
      res.status(400).json({ error: 'Konfigurasi karakter tidak valid.' });
      return;
    }
    const updated = arenaStore.updateAvatar(req.user.id, avatarConfig);
    res.json({ user: updated });
  });

  app.post('/api/profile/upgrade', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const attribute = req.body?.attribute as keyof SkillUpgrades | undefined;
    if (!attribute || !['focus', 'reflex', 'memory'].includes(attribute)) {
      res.status(400).json({ error: 'Atribut tidak valid.' });
      return;
    }
    const result = arenaStore.upgradeAttribute(req.user.id, attribute);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  app.post('/api/quiz/generate', requireAuth, (req: AuthedRequest, res: Response) => {
    const rawLevel = String(req.body?.level || 'N5');
    const level: ArenaLevel | 'ALL' =
      rawLevel === 'ALL' || isValidArenaLevel(rawLevel) ? rawLevel : 'N5';
    const count = clampQuestionCount(Number(req.body?.count), 5);
    const focus = (req.body?.focus as QuestionFocus) || 'mixed';
    const kanaSoundFilter: KanaSoundFilter | undefined =
      isKanaLevel(level) && isValidKanaSoundFilter(req.body?.kanaSoundFilter)
        ? req.body.kanaSoundFilter
        : undefined;
    const questions = generateQuestions({
      level,
      count,
      focus,
      kanaSoundFilter,
      seed: Date.now(),
    });
    res.json({ questions });
  });

  app.post('/api/quiz/submit', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const rawLevel = String(req.body?.jlptLevel || 'N5');
    const jlptLevel: ArenaLevel | 'ALL' =
      rawLevel === 'ALL' || isValidArenaLevel(rawLevel) ? rawLevel : 'N5';
    const kanaSoundFilter: KanaSoundFilter | undefined =
      isKanaLevel(jlptLevel) && isValidKanaSoundFilter(req.body?.kanaSoundFilter)
        ? req.body.kanaSoundFilter
        : undefined;
    const logs = (req.body?.logs as MatchQuestionLog[]) || [];
    const totalScore = Number(req.body?.totalScore) || 0;

    if (!Array.isArray(logs) || logs.length === 0) {
      res.status(400).json({ error: 'Riwayat jawaban kuis tidak boleh kosong.' });
      return;
    }

    const result = arenaStore.recordQuizResult({
      userId: req.user.id,
      jlptLevel,
      kanaSoundFilter,
      logs,
      totalScore,
    });
    if (!result) {
      res.status(404).json({ error: 'User tidak ditemukan.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/kotoba/master', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const kanjiId = String(req.body?.kanjiId || '');
    const mastered = Boolean(req.body?.mastered);
    const updated = arenaStore.setKotobaMastered(req.user.id, kanjiId, mastered);
    if (!updated) {
      res.status(404).json({ error: 'Kotoba tidak ditemukan di riwayat kamu.' });
      return;
    }
    res.json({ kotoba: updated });
  });

  // ==================== GUILD ROUTES ====================
  app.get('/api/guilds', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const guilds = arenaStore.getGuildsForUser(req.user, duelRoomManager.getOnlineUserIdSet());
    res.json({ guilds });
  });

  app.post('/api/guilds', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const name = String(req.body?.name || '');
    const description = String(req.body?.description || '');
    const result = arenaStore.createGuild(
      req.user,
      { name, description },
      duelRoomManager.getOnlineUserIdSet()
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/guilds/join', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.user) return;
    const code = String(req.body?.code || '');
    if (!code.trim()) {
      res.status(400).json({ error: 'Kode guild wajib diisi.' });
      return;
    }
    const result = arenaStore.joinGuildByCode(
      req.user,
      code,
      duelRoomManager.getOnlineUserIdSet()
    );
    if ('error' in result) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post(
    '/api/guilds/:guildId/members',
    requireAuth,
    requireTeacher,
    (req: AuthedRequest, res: Response) => {
      if (!req.user) return;
      const email = String(req.body?.email || '');
      const result = arenaStore.addMemberToGuildByEmail(
        req.user,
        String(req.params.guildId),
        email,
        duelRoomManager.getOnlineUserIdSet()
      );
      if ('error' in result) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  app.delete(
    '/api/guilds/:guildId/members/:memberId',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      if (!req.user) return;
      const result = arenaStore.removeMemberFromGuild(
        req.user,
        String(req.params.guildId),
        String(req.params.memberId),
        duelRoomManager.getOnlineUserIdSet()
      );
      if ('error' in result) {
        res.status(403).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  app.delete(
    '/api/guilds/:guildId',
    requireAuth,
    requireTeacher,
    (req: AuthedRequest, res: Response) => {
      if (!req.user) return;
      const result = arenaStore.deleteGuild(req.user, String(req.params.guildId));
      if ('error' in result) {
        res.status(403).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  // ==================== GRAND GAME MASTER ROUTES ====================
  app.get(
    '/api/grand-master/panel',
    requireAuth,
    requireGrandMaster,
    (_req: AuthedRequest, res: Response) => {
      res.json(arenaStore.getGrandMasterPanelData(duelRoomManager.getOnlineUserIdSet()));
    }
  );

  app.post(
    '/api/grand-master/requests/:requestId/approve',
    requireAuth,
    requireGrandMaster,
    (req: AuthedRequest, res: Response) => {
      const result = arenaStore.approveGameMasterRequest(String(req.params.requestId));
      if ('error' in result) {
        res.status(404).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  app.post(
    '/api/grand-master/requests/:requestId/reject',
    requireAuth,
    requireGrandMaster,
    (req: AuthedRequest, res: Response) => {
      const result = arenaStore.rejectGameMasterRequest(String(req.params.requestId));
      if ('error' in result) {
        res.status(404).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  app.post(
    '/api/grand-master/game-masters/:userId/remove',
    requireAuth,
    requireGrandMaster,
    (req: AuthedRequest, res: Response) => {
      const result = arenaStore.removeGameMaster(String(req.params.userId));
      if ('error' in result) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json(result);
    }
  );

  // ==================== TEACHER (GAME MASTER) RBAC ROUTES ====================
  app.get(
    '/api/teacher/overview',
    requireAuth,
    requireTeacher,
    (req: AuthedRequest, res: Response) => {
      if (!req.user) return;
      const guildId = req.query.guildId ? String(req.query.guildId) : undefined;
      res.json({
        ...arenaStore.getTeacherOverview(
          req.user,
          duelRoomManager.getOnlineUserIdSet(),
          guildId
        ),
        ...duelRoomManager.getOnlinePresence(),
      });
    }
  );

  app.get(
    '/api/teacher/students/:studentId',
    requireAuth,
    requireTeacher,
    (req: AuthedRequest, res: Response) => {
      if (!req.user) return;
      const detail = arenaStore.getTeacherStudentDetail(req.user, String(req.params.studentId));
      if (!detail) {
        res.status(403).json({
          error: 'Player tidak ditemukan atau bukan merupakan member dari guild kamu.',
        });
        return;
      }
      res.json(detail);
    }
  );

  // ==================== HTTP + WEBSOCKET + VITE ====================
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const queryToken = reqUrl.searchParams.get('token');
    const cookies = parseCookies(req.headers.cookie);
    const token = queryToken || cookies[SESSION_COOKIE];
    const user = arenaStore.getUserByToken(token);

    if (!user) {
      ws.send(JSON.stringify({ type: 'auth:error', message: 'Sesi tidak valid.' }));
      ws.close();
      return;
    }

    duelRoomManager.registerClient(ws, user);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          jlptLevel?: ArenaLevel;
          kanaSoundFilter?: KanaSoundFilter;
          questionCount?: number;
          questionFocus?: QuestionFocus;
          isPrivate?: boolean;
          code?: string;
          withBotSparring?: boolean;
          questionIndex?: number;
          answer?: string;
        };

        const latestUser = arenaStore.getUserById(user.id) ?? user;

        switch (msg.type) {
          case 'room:create': {
            const roomLevel = isValidArenaLevel(msg.jlptLevel) ? msg.jlptLevel : 'N5';
            duelRoomManager.createRoom(ws, latestUser, {
              jlptLevel: roomLevel,
              kanaSoundFilter:
                isKanaLevel(roomLevel) && isValidKanaSoundFilter(msg.kanaSoundFilter)
                  ? msg.kanaSoundFilter
                  : undefined,
              questionCount: msg.questionCount || 5,
              questionFocus: msg.questionFocus || 'mixed',
              isPrivate: Boolean(msg.isPrivate),
            });
            break;
          }
          case 'room:join':
            if (msg.code) {
              duelRoomManager.joinRoom(ws, latestUser, msg.code);
            }
            break;
          case 'room:leave':
            duelRoomManager.leaveRoom(ws);
            break;
          case 'room:start':
            duelRoomManager.startDuel(ws, latestUser, Boolean(msg.withBotSparring));
            break;
          case 'duel:answer':
            if (typeof msg.questionIndex === 'number' && typeof msg.answer === 'string') {
              duelRoomManager.submitAnswer(ws, latestUser, {
                questionIndex: msg.questionIndex,
                answer: msg.answer,
              });
            }
            break;
          case 'lobby:refresh':
            ws.send(
              JSON.stringify({
                type: 'lobby:list',
                rooms: duelRoomManager.getPublicLobbyRooms(),
              })
            );
            break;
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      duelRoomManager.unregisterClient(ws);
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) {
          next();
          return;
        }
        const safeCode = transformed.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          [
            'const __noopTransport = normalizeModuleRunnerTransport({ async connect() {}, async send() {} });',
            'transport.connect = __noopTransport.connect;',
            'transport.send = __noopTransport.send;',
            'transport.disconnect = async () => {};',
            'transport.connect(createHMRHandler(handleMessage));',
          ].join('\n')
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(safeCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MATSUI Kanji Battle server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
