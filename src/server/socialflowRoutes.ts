import dns from 'node:dns/promises';
import type express from 'express';
import type Database from 'better-sqlite3';
import { GoogleGenAI } from '@google/genai';
import type { AuthedRequest } from '../../server/auth.ts';
import {
  buildFallbackRoarSocialContent,
  buildSocialFlowOverviewCharts,
  createInitialSocialFlowSeed,
  evaluateSocialFlowSafetyScore,
  isPrivateOrReservedIp,
  VALID_SOCIALFLOW_PLATFORMS,
  validatePublicHttpsUrlSyntax,
  type SocialFlowAiMode,
  type SocialFlowChannel,
  type SocialFlowInboxItem,
  type SocialFlowPlatform,
  type SocialFlowPost,
} from '../lib/socialflowShared.ts';

interface RegisterSocialFlowDeps {
  requirePermission: (...allowedPerms: string[]) => express.RequestHandler;
  logAudit: (
    actorUserId: number | null,
    actorEmail: string,
    action: string,
    entityType: string,
    entityId: string | number,
    details?: unknown
  ) => void;
  scheduleSnapshotSync: (db: Database.Database) => void;
}

const VALID_CHANNEL_STATUSES = new Set(['active', 'warmup', 'paused']);
const VALID_POST_STATUSES = new Set(['draft', 'pending_approval', 'scheduled', 'published']);
const VALID_INBOX_STATUSES = new Set(['unread', 'replied', 'converted', 'archived']);
const VALID_AI_MODES = new Set<SocialFlowAiMode>(['campaign', 'hooks', 'teleprompter']);

export async function validatePublicHttpsWebhookServer(
  rawUrl: string
): Promise<{ ok: true; normalizedUrl: string } | { ok: false; error: string }> {
  const syntaxCheck = validatePublicHttpsUrlSyntax(rawUrl);
  if (!syntaxCheck.ok) return syntaxCheck;

  let parsed: URL;
  try {
    parsed = new URL(syntaxCheck.normalizedUrl);
  } catch {
    return { ok: false, error: 'URL Webhook không hợp lệ.' };
  }

  try {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, error: 'Không thể phân giải tên miền Webhook.' };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, error: 'Tên miền Webhook trỏ tới địa chỉ IP nội bộ hoặc bị chặn bảo mật.' };
      }
    }
  } catch {
    return { ok: false, error: 'Không thể xác minh DNS cho tên miền Webhook.' };
  }

  return { ok: true, normalizedUrl: parsed.toString() };
}

async function dispatchSafeHttpsWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; statusCode?: number; message: string }> {
  const checked = await validatePublicHttpsWebhookServer(webhookUrl);
  if (!checked.ok) {
    return { ok: false, message: checked.error };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(checked.normalizedUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ROAR-SocialFlow-Webhook/1.1',
      },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (response.ok) {
      return { ok: true, statusCode: response.status, message: `HTTP ${response.status} OK` };
    }
    return { ok: false, statusCode: response.status, message: `Webhook trả về HTTP ${response.status}` };
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      return { ok: false, message: 'Quá thời gian phản hồi Webhook (7s).' };
    }
    return { ok: false, message: 'Không thể kết nối tới HTTPS Webhook đích.' };
  }
}

function initSocialFlowTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS socialflow_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      platform TEXT NOT NULL,
      handle TEXT DEFAULT '',
      followers INTEGER NOT NULL DEFAULT 0,
      daily_reach INTEGER NOT NULL DEFAULT 0,
      engagement_rate REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      cross_share INTEGER NOT NULL DEFAULT 1,
      auto_seeding INTEGER NOT NULL DEFAULT 0,
      webhook_url TEXT DEFAULT '',
      last_webhook_status TEXT DEFAULT 'Chưa cấu hình',
      last_webhook_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER DEFAULT NULL,
      platform TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      hashtags TEXT DEFAULT '',
      cta_text TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      scheduled_at TEXT DEFAULT NULL,
      published_at TEXT DEFAULT NULL,
      product_id INTEGER DEFAULT NULL,
      product_name TEXT DEFAULT '',
      promo_code TEXT DEFAULT '',
      article_slug TEXT DEFAULT '',
      safety_score INTEGER NOT NULL DEFAULT 95,
      safety_notes TEXT DEFAULT '',
      webhook_delivery_status TEXT DEFAULT 'pending',
      estimated_reach INTEGER NOT NULL DEFAULT 0,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER DEFAULT NULL,
      platform TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_handle TEXT DEFAULT '',
      sender_phone TEXT DEFAULT '',
      sender_email TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      message TEXT NOT NULL,
      intent_tag TEXT DEFAULT '',
      is_hot_lead INTEGER NOT NULL DEFAULT 0,
      lead_score INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'unread',
      reply_text TEXT DEFAULT '',
      replied_at TEXT DEFAULT NULL,
      converted_inquiry_id INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_automations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      trigger_type TEXT DEFAULT '',
      action_summary TEXT DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      run_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      season_label TEXT DEFAULT '',
      objective TEXT DEFAULT '',
      description TEXT DEFAULT '',
      recommended_platforms TEXT DEFAULT '',
      linked_promo_code TEXT DEFAULT '',
      linked_product_name TEXT DEFAULT '',
      suggested_copy TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ready',
      activations_count INTEGER NOT NULL DEFAULT 0,
      last_activated_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS socialflow_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      actor_email TEXT DEFAULT '',
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ok',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const seed = createInitialSocialFlowSeed();

  const chCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_channels').get() as { c: number }).c;
  if (chCount === 0) {
    const insertCh = db.prepare(`
      INSERT INTO socialflow_channels (
        name, platform, handle, followers, daily_reach, engagement_rate,
        status, cross_share, auto_seeding, webhook_url, last_webhook_status, last_webhook_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of seed.channels) {
      insertCh.run(
        c.name,
        c.platform,
        c.handle,
        c.followers,
        c.daily_reach,
        c.engagement_rate,
        c.status,
        c.cross_share,
        c.auto_seeding,
        c.webhook_url,
        c.last_webhook_status,
        c.last_webhook_at
      );
    }
  }

  const postCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_posts').get() as { c: number }).c;
  if (postCount === 0) {
    const insertPost = db.prepare(`
      INSERT INTO socialflow_posts (
        channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at, published_at,
        product_id, product_name, promo_code, article_slug, safety_score, safety_notes,
        webhook_delivery_status, estimated_reach, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of seed.posts) {
      insertPost.run(
        p.channel_id,
        p.platform,
        p.title,
        p.content,
        p.hashtags,
        p.cta_text,
        p.status,
        p.scheduled_at,
        p.published_at,
        p.product_id,
        p.product_name,
        p.promo_code,
        p.article_slug,
        p.safety_score,
        p.safety_notes,
        p.webhook_delivery_status,
        p.estimated_reach,
        p.created_by
      );
    }
  }

  const inboxCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_inbox').get() as { c: number }).c;
  if (inboxCount === 0) {
    const insertInbox = db.prepare(`
      INSERT INTO socialflow_inbox (
        channel_id, platform, sender_name, sender_handle, sender_phone, sender_email, company_name,
        message, intent_tag, is_hot_lead, lead_score, status, reply_text, replied_at, converted_inquiry_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of seed.inbox) {
      insertInbox.run(
        m.channel_id,
        m.platform,
        m.sender_name,
        m.sender_handle,
        m.sender_phone,
        m.sender_email,
        m.company_name,
        m.message,
        m.intent_tag,
        m.is_hot_lead,
        m.lead_score,
        m.status,
        m.reply_text,
        m.replied_at,
        m.converted_inquiry_id
      );
    }
  }

  const autoCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_automations').get() as { c: number }).c;
  if (autoCount === 0) {
    const insertAuto = db.prepare(`
      INSERT INTO socialflow_automations (
        rule_key, name, description, trigger_type, action_summary, enabled, run_count, last_run_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of seed.automations) {
      insertAuto.run(a.rule_key, a.name, a.description, a.trigger_type, a.action_summary, a.enabled, a.run_count, a.last_run_at);
    }
  }

  const campCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_campaigns').get() as { c: number }).c;
  if (campCount === 0) {
    const insertCamp = db.prepare(`
      INSERT INTO socialflow_campaigns (
        code, name, season_label, objective, description, recommended_platforms,
        linked_promo_code, linked_product_name, suggested_copy, status, activations_count, last_activated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const cp of seed.campaigns) {
      insertCamp.run(
        cp.code,
        cp.name,
        cp.season_label,
        cp.objective,
        cp.description,
        cp.recommended_platforms,
        cp.linked_promo_code,
        cp.linked_product_name,
        cp.suggested_copy,
        cp.status,
        cp.activations_count,
        cp.last_activated_at
      );
    }
  }

  const logCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_logs').get() as { c: number }).c;
  if (logCount === 0) {
    const insertLog = db.prepare(`
      INSERT INTO socialflow_logs (action, entity_type, entity_id, actor_email, summary, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const lg of seed.logs) {
      insertLog.run(lg.action, lg.entity_type, lg.entity_id, lg.actor_email, lg.summary, lg.status);
    }
  }
}

function appendSocialFlowLog(
  db: Database.Database,
  action: string,
  entityType: string,
  entityId: string | number,
  actorEmail: string,
  summary: string,
  status: 'ok' | 'warning' | 'error' = 'ok'
): void {
  db.prepare(`
    INSERT INTO socialflow_logs (action, entity_type, entity_id, actor_email, summary, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(action, entityType, String(entityId), actorEmail, summary, status);
}

async function generateWithGeminiOrFallback(input: {
  mode: SocialFlowAiMode;
  topic: string;
  objective: string;
  productName?: string;
  productPrice?: string;
  promoCode?: string;
  articleTitle?: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackRoarSocialContent(input);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const contextLines = [
      `Thương hiệu: ROAR COFFEE® ("Khơi bản lĩnh. Đậm chất riêng." — Cà phê rang mộc đặc sản Tây Nguyên & nguồn sỉ B2B/Quán).`,
      `Chủ đề: ${input.topic}`,
      `Mục tiêu: ${input.objective}`,
      input.productName ? `Sản phẩm liên kết: ${input.productName} ${input.productPrice || ''}` : '',
      input.promoCode ? `Mã khuyến mãi: ${input.promoCode}` : '',
      input.articleTitle ? `Bài viết ROAR Journal tham khảo: ${input.articleTitle}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    let prompt = '';
    if (input.mode === 'campaign') {
      prompt = `${contextLines}

Hãy viết bộ nội dung chiến dịch đa nền tảng bằng tiếng Việt tự nhiên, sang trọng, chuẩn gu ROAR COFFEE® cho 4 nền tảng: facebook_page, tiktok, instagram, zalo_oa.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "campaignPosts": [
    {
      "platform": "facebook_page" | "tiktok" | "instagram" | "zalo_oa",
      "platformLabel": "string",
      "title": "string",
      "content": "string",
      "hashtags": "string",
      "cta": "string",
      "bestTime": "string"
    }
  ]
}`;
    } else if (input.mode === 'hooks') {
      prompt = `${contextLines}

Hãy tạo 5 mẫu câu mở đầu (Hook) A/B bằng tiếng Việt ấn tượng, không giật tít phản cảm, chuẩn giọng ROAR COFFEE®.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "hooks": [
    {
      "id": "hook-1",
      "angle": "string",
      "hookText": "string",
      "score": 88,
      "estimatedCtr": "4.2%",
      "rationale": "string",
      "recommendedPlatform": "facebook_page" | "tiktok" | "instagram" | "zalo_oa" | "threads"
    }
  ]
}`;
    } else {
      prompt = `${contextLines}

Hãy viết kịch bản video ngắn 40 giây (TikTok / Reels) kèm máy nhắc chữ Teleprompter bằng tiếng Việt chuẩn gu ROAR COFFEE®.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "teleprompter": {
    "title": "string",
    "durationSec": 40,
    "targetPlatform": "tiktok",
    "sections": [
      { "timecode": "00:00 – 00:04", "label": "HOOK", "cue": "[Gợi ý góc quay]", "line": "Lời thoại" }
    ],
    "fullScript": "Toàn bộ lời thoại mượt mà để đọc trên máy nhắc chữ",
    "caption": "Caption đăng kèm",
    "hashtags": "#ROARCoffee ..."
  }
}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response.text || '').trim();
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    if (input.mode === 'campaign' && Array.isArray(parsed?.campaignPosts) && parsed.campaignPosts.length > 0) {
      return {
        mode: 'campaign' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        campaignPosts: parsed.campaignPosts.map((item: any) => {
          const platform = VALID_SOCIALFLOW_PLATFORMS.has(item.platform) ? item.platform : 'facebook_page';
          const content = String(item.content || '');
          const title = String(item.title || input.topic);
          return {
            platform,
            platformLabel: String(item.platformLabel || platform),
            title,
            content,
            hashtags: String(item.hashtags || '#ROARCoffee'),
            cta: String(item.cta || 'Đặt hàng ngay tại ROAR COFFEE®'),
            bestTime: String(item.bestTime || '08:30 · 20:00'),
            safetyScore: evaluateSocialFlowSafetyScore(content, title).score,
          };
        }),
      };
    }

    if (input.mode === 'hooks' && Array.isArray(parsed?.hooks) && parsed.hooks.length > 0) {
      return {
        mode: 'hooks' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        hooks: parsed.hooks.map((h: any, idx: number) => ({
          id: String(h.id || `hook-${idx + 1}`),
          angle: String(h.angle || 'Góc tiếp cận ROAR'),
          hookText: String(h.hookText || ''),
          score: Math.max(60, Math.min(99, Number(h.score || 85))),
          estimatedCtr: String(h.estimatedCtr || '3.8%'),
          rationale: String(h.rationale || ''),
          recommendedPlatform: VALID_SOCIALFLOW_PLATFORMS.has(h.recommendedPlatform)
            ? h.recommendedPlatform
            : 'tiktok',
        })),
      };
    }

    if (input.mode === 'teleprompter' && parsed?.teleprompter?.fullScript) {
      return {
        mode: 'teleprompter' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        teleprompter: {
          title: String(parsed.teleprompter.title || `Kịch bản Video: ${input.topic}`),
          durationSec: Math.max(15, Math.min(180, Number(parsed.teleprompter.durationSec || 40))),
          targetPlatform: VALID_SOCIALFLOW_PLATFORMS.has(parsed.teleprompter.targetPlatform)
            ? parsed.teleprompter.targetPlatform
            : 'tiktok',
          sections: Array.isArray(parsed.teleprompter.sections) ? parsed.teleprompter.sections : [],
          fullScript: String(parsed.teleprompter.fullScript),
          caption: String(parsed.teleprompter.caption || input.topic),
          hashtags: String(parsed.teleprompter.hashtags || '#ROARCoffee'),
        },
      };
    }
  } catch (err) {
    console.warn('[SocialFlow AI] Falling back to ROAR local generator:', (err as Error)?.message || err);
  }

  return buildFallbackRoarSocialContent(input);
}

export function registerSocialFlowRoutes(
  app: express.Express,
  db: Database.Database,
  deps: RegisterSocialFlowDeps
): void {
  initSocialFlowTables(db);
  const { requirePermission, logAudit, scheduleSnapshotSync } = deps;

  // 1. GET OVERVIEW
  app.get('/api/admin/socialflow/overview', requirePermission('promotions'), (_req, res) => {
    const channels = db.prepare('SELECT * FROM socialflow_channels ORDER BY id ASC').all() as SocialFlowChannel[];
    const posts = db.prepare('SELECT * FROM socialflow_posts ORDER BY id DESC').all() as SocialFlowPost[];
    const inbox = db.prepare('SELECT * FROM socialflow_inbox ORDER BY is_hot_lead DESC, id DESC').all() as SocialFlowInboxItem[];
    const automations = db.prepare('SELECT * FROM socialflow_automations ORDER BY id ASC').all();
    const campaigns = db.prepare('SELECT * FROM socialflow_campaigns ORDER BY id ASC').all();
    const logs = db.prepare('SELECT * FROM socialflow_logs ORDER BY id DESC LIMIT 40').all();

    const summary = buildSocialFlowOverviewCharts(channels, posts, inbox);
    res.json({
      ...summary,
      channels,
      posts,
      inbox,
      automations,
      campaigns,
      logs,
    });
  });

  // 2. POST AI GENERATE
  app.post('/api/admin/socialflow/ai-generate', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const modeRaw = String(body.mode || 'campaign') as SocialFlowAiMode;
    const mode: SocialFlowAiMode = VALID_AI_MODES.has(modeRaw) ? modeRaw : 'campaign';
    const topic = String(body.topic || '').trim().slice(0, 240);
    const objective = String(body.objective || 'Tăng nhận diện & chuyển đổi đơn hàng').trim().slice(0, 240);

    let productName = String(body.productName || '').trim().slice(0, 160);
    let productPrice = String(body.productPrice || '').trim().slice(0, 60);
    const productId = body.productId ? Number(body.productId) : null;
    if (productId && Number.isFinite(productId)) {
      const prod = db.prepare('SELECT name_vi, price_vnd FROM products WHERE id = ?').get(productId) as any;
      if (prod) {
        productName = prod.name_vi || productName;
        if (prod.price_vnd) productPrice = `${Number(prod.price_vnd).toLocaleString('vi-VN')}₫`;
      }
    }

    let promoCode = String(body.promoCode || '').trim().toUpperCase().slice(0, 40);
    if (!promoCode && body.promoId) {
      const pm = db.prepare('SELECT code FROM promotions WHERE id = ?').get(Number(body.promoId)) as any;
      if (pm?.code) promoCode = String(pm.code);
    }

    let articleTitle = String(body.articleTitle || '').trim().slice(0, 180);
    if (!articleTitle && body.articleSlug) {
      const art = db.prepare('SELECT title_vi FROM journal_articles WHERE slug = ?').get(String(body.articleSlug)) as any;
      if (art?.title_vi) articleTitle = String(art.title_vi);
    }

    const result = await generateWithGeminiOrFallback({
      mode,
      topic: topic || `Chiến dịch ${productName || 'ROAR COFFEE®'}`,
      objective,
      productName,
      productPrice,
      promoCode,
      articleTitle,
    });

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'AI_GENERATE',
      'ai_studio',
      mode,
      actorEmail,
      `Tạo nội dung AI (${mode} · ${result.provider === 'gemini' ? 'Gemini' : 'ROAR Engine'}) cho "${topic || productName || 'ROAR'}"`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_AI_GENERATE', 'socialflow', mode, {
      provider: result.provider,
      productName,
      promoCode,
    });
    scheduleSnapshotSync(db);

    res.json(result);
  });

  // 3. POSTS CRUD
  app.post('/api/admin/socialflow/posts', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 220);
    const content = String(body.content || '').trim().slice(0, 4000);
    if (!title || !content) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài đăng.' });
      return;
    }

    const channelId = body.channel_id ? Number(body.channel_id) : null;
    let channel: SocialFlowChannel | undefined;
    if (channelId && Number.isFinite(channelId)) {
      channel = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(channelId) as SocialFlowChannel | undefined;
    }

    const rawPlatform = String(body.platform || channel?.platform || 'facebook_page');
    const platform: SocialFlowPlatform = VALID_SOCIALFLOW_PLATFORMS.has(rawPlatform)
      ? (rawPlatform as SocialFlowPlatform)
      : 'facebook_page';
    const rawStatus = String(body.status || 'pending_approval');
    const status = VALID_POST_STATUSES.has(rawStatus) ? rawStatus : 'pending_approval';
    const safety = evaluateSocialFlowSafetyScore(content, title);

    let webhookStatus = status === 'published' ? 'local_only' : 'pending';
    let publishedAt: string | null = status === 'published' ? new Date().toISOString() : null;

    if (status === 'published' && channel?.webhook_url) {
      const dispatch = await dispatchSafeHttpsWebhook(channel.webhook_url, {
        event: 'socialflow.post.published',
        brand: 'ROAR COFFEE',
        channel: { id: channel.id, name: channel.name, platform: channel.platform, handle: channel.handle },
        post: {
          title,
          content,
          hashtags: String(body.hashtags || ''),
          cta: String(body.cta_text || ''),
          promoCode: String(body.promo_code || ''),
          productName: String(body.product_name || ''),
          safetyScore: safety.score,
        },
        sentAt: new Date().toISOString(),
      });
      webhookStatus = dispatch.ok ? `delivered:${dispatch.statusCode || 200}` : `failed:${dispatch.message}`;
    }

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const result = db
      .prepare(`
        INSERT INTO socialflow_posts (
          channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at, published_at,
          product_id, product_name, promo_code, article_slug, safety_score, safety_notes,
          webhook_delivery_status, estimated_reach, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        channel ? channel.id : null,
        platform,
        title,
        content,
        String(body.hashtags || '').trim().slice(0, 400),
        String(body.cta_text || '').trim().slice(0, 200),
        status,
        body.scheduled_at ? String(body.scheduled_at).trim() : null,
        publishedAt,
        body.product_id ? Number(body.product_id) : null,
        String(body.product_name || '').trim().slice(0, 180),
        String(body.promo_code || '').trim().toUpperCase().slice(0, 40),
        String(body.article_slug || '').trim().slice(0, 160),
        safety.score,
        safety.flags.join(' '),
        webhookStatus,
        channel ? Math.max(1500, Math.round(Number(channel.daily_reach || 5000) * 0.72)) : 4500,
        actorEmail
      );

    const postId = Number(result.lastInsertRowid);
    const created = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(postId);

    appendSocialFlowLog(
      db,
      status === 'published' ? 'PUBLISH_POST' : 'CREATE_POST',
      'post',
      postId,
      actorEmail,
      `${status === 'published' ? 'Xuất bản' : 'Tạo mới'} bài "${title}" (An toàn: ${safety.score}/100).`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CREATE_POST', 'socialflow_post', postId, {
      platform,
      status,
      safetyScore: safety.score,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, post: created, safety });
  });

  app.patch('/api/admin/socialflow/posts/:id', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID bài viết không hợp lệ.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(id) as SocialFlowPost | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim().slice(0, 220) : existing.title;
    const content = body.content !== undefined ? String(body.content).trim().slice(0, 4000) : existing.content;
    const hashtags = body.hashtags !== undefined ? String(body.hashtags).trim().slice(0, 400) : existing.hashtags;
    const ctaText = body.cta_text !== undefined ? String(body.cta_text).trim().slice(0, 200) : existing.cta_text;
    const nextChannelId = body.channel_id !== undefined ? (body.channel_id ? Number(body.channel_id) : null) : existing.channel_id;
    const nextPlatformRaw = body.platform !== undefined ? String(body.platform) : existing.platform;
    const nextPlatform = VALID_SOCIALFLOW_PLATFORMS.has(nextPlatformRaw) ? nextPlatformRaw : existing.platform;
    const nextStatusRaw = body.status !== undefined ? String(body.status) : existing.status;
    const nextStatus = VALID_POST_STATUSES.has(nextStatusRaw) ? nextStatusRaw : existing.status;
    const scheduledAt = body.scheduled_at !== undefined ? (body.scheduled_at ? String(body.scheduled_at).trim() : null) : existing.scheduled_at;
    const productName = body.product_name !== undefined ? String(body.product_name).trim().slice(0, 180) : existing.product_name;
    const promoCode = body.promo_code !== undefined ? String(body.promo_code).trim().toUpperCase().slice(0, 40) : existing.promo_code;

    const safety = evaluateSocialFlowSafetyScore(content, title);
    let publishedAt = existing.published_at;
    let webhookDeliveryStatus = existing.webhook_delivery_status;
    let webhookResult: { ok: boolean; message: string } | null = null;

    const transitioningToPublished = nextStatus === 'published' && existing.status !== 'published';
    if (transitioningToPublished) {
      publishedAt = new Date().toISOString();
      const targetChannel = nextChannelId
        ? (db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(nextChannelId) as SocialFlowChannel | undefined)
        : (db.prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1').get(nextPlatform) as SocialFlowChannel | undefined);

      if (targetChannel?.webhook_url) {
        const dispatch = await dispatchSafeHttpsWebhook(targetChannel.webhook_url, {
          event: 'socialflow.post.published',
          brand: 'ROAR COFFEE',
          postId: id,
          channel: {
            id: targetChannel.id,
            name: targetChannel.name,
            platform: targetChannel.platform,
            handle: targetChannel.handle,
          },
          post: { title, content, hashtags, ctaText, productName, promoCode, safetyScore: safety.score },
          publishedAt,
        });
        webhookResult = { ok: dispatch.ok, message: dispatch.message };
        webhookDeliveryStatus = dispatch.ok ? `delivered:${dispatch.statusCode || 200}` : `failed:${dispatch.message}`;
        db.prepare('UPDATE socialflow_channels SET last_webhook_status = ?, last_webhook_at = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
          dispatch.ok ? `OK (${dispatch.statusCode || 200})` : dispatch.message,
          publishedAt,
          targetChannel.id
        );
      } else {
        webhookDeliveryStatus = 'local_only';
      }
    }

    db.prepare(`
      UPDATE socialflow_posts
      SET channel_id = ?, platform = ?, title = ?, content = ?, hashtags = ?, cta_text = ?,
          status = ?, scheduled_at = ?, published_at = ?, product_name = ?, promo_code = ?,
          safety_score = ?, safety_notes = ?, webhook_delivery_status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextChannelId,
      nextPlatform,
      title,
      content,
      hashtags,
      ctaText,
      nextStatus,
      scheduledAt,
      publishedAt,
      productName,
      promoCode,
      safety.score,
      safety.flags.join(' '),
      webhookDeliveryStatus,
      id
    );

    const updated = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      transitioningToPublished ? 'PUBLISH_POST' : 'UPDATE_POST',
      'post',
      id,
      actorEmail,
      `${transitioningToPublished ? 'Xuất bản' : 'Cập nhật'} bài "${title}" → ${nextStatus} (An toàn ${safety.score}/100${webhookResult ? ` · Webhook: ${webhookResult.message}` : ''}).`,
      webhookResult && !webhookResult.ok ? 'warning' : 'ok'
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_POST', 'socialflow_post', id, {
      status: nextStatus,
      safetyScore: safety.score,
      webhookDeliveryStatus,
    });
    scheduleSnapshotSync(db);

    res.json({ ok: true, post: updated, safety, webhookResult });
  });

  app.delete('/api/admin/socialflow/posts/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, title FROM socialflow_posts WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy bài viết để xóa.' });
      return;
    }
    db.prepare('DELETE FROM socialflow_posts WHERE id = ?').run(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'DELETE_POST', 'post', id, actorEmail, `Đã xóa bài viết "${existing.title}".`, 'warning');
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_DELETE_POST', 'socialflow_post', id, { title: existing.title });
    scheduleSnapshotSync(db);
    res.json({ ok: true, id });
  });

  // 4. CHANNELS CRUD & TEST WEBHOOK
  app.post('/api/admin/socialflow/channels', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 140);
    const platformRaw = String(body.platform || 'facebook_page').trim();
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên kênh.' });
      return;
    }
    if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) {
      res.status(400).json({ error: 'Nền tảng kênh không hợp lệ.' });
      return;
    }

    const webhookUrl = String(body.webhook_url || '').trim();
    if (webhookUrl) {
      const check = validatePublicHttpsUrlSyntax(webhookUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const statusRaw = String(body.status || 'active');
    const status = VALID_CHANNEL_STATUSES.has(statusRaw) ? statusRaw : 'active';
    const followers = Math.max(0, Math.round(Number(body.followers || 0)));
    const dailyReach = Math.max(0, Math.round(Number(body.daily_reach || 0)));
    const engagementRate = Math.max(0, Math.min(100, Number(body.engagement_rate ?? 4.5)));

    const result = db
      .prepare(`
        INSERT INTO socialflow_channels (
          name, platform, handle, followers, daily_reach, engagement_rate,
          status, cross_share, auto_seeding, webhook_url, last_webhook_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        name,
        platformRaw,
        String(body.handle || '').trim().slice(0, 120),
        followers,
        dailyReach,
        engagementRate,
        status,
        body.cross_share === false || body.cross_share === 0 ? 0 : 1,
        body.auto_seeding === true || body.auto_seeding === 1 ? 1 : 0,
        webhookUrl,
        webhookUrl ? 'Đã lưu · Chưa ping' : 'Chưa cấu hình'
      );

    const id = Number(result.lastInsertRowid);
    const created = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'CREATE_CHANNEL', 'channel', id, actorEmail, `Thêm kênh mới "${name}" (${platformRaw}).`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CREATE_CHANNEL', 'socialflow_channel', id, { name, platform: platformRaw });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, channel: created });
  });

  app.patch('/api/admin/socialflow/channels/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id) as SocialFlowChannel | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh kết nối.' });
      return;
    }

    const body = req.body || {};
    const name = body.name !== undefined ? String(body.name).trim().slice(0, 140) : existing.name;
    if (!name) {
      res.status(400).json({ error: 'Tên kênh không được để trống.' });
      return;
    }

    const platformRaw = body.platform !== undefined ? String(body.platform).trim() : existing.platform;
    if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) {
      res.status(400).json({ error: 'Nền tảng kênh không hợp lệ.' });
      return;
    }

    const webhookUrl = body.webhook_url !== undefined ? String(body.webhook_url).trim() : existing.webhook_url;
    if (webhookUrl) {
      const check = validatePublicHttpsUrlSyntax(webhookUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const statusRaw = body.status !== undefined ? String(body.status) : existing.status;
    const status = VALID_CHANNEL_STATUSES.has(statusRaw) ? statusRaw : existing.status;
    const handle = body.handle !== undefined ? String(body.handle).trim().slice(0, 120) : existing.handle;
    const followers = body.followers !== undefined ? Math.max(0, Math.round(Number(body.followers || 0))) : existing.followers;
    const dailyReach = body.daily_reach !== undefined ? Math.max(0, Math.round(Number(body.daily_reach || 0))) : existing.daily_reach;
    const engagementRate =
      body.engagement_rate !== undefined
        ? Math.max(0, Math.min(100, Number(body.engagement_rate || 0)))
        : existing.engagement_rate;
    const crossShare =
      body.cross_share !== undefined ? (body.cross_share === true || Number(body.cross_share) === 1 ? 1 : 0) : existing.cross_share;
    const autoSeeding =
      body.auto_seeding !== undefined ? (body.auto_seeding === true || Number(body.auto_seeding) === 1 ? 1 : 0) : existing.auto_seeding;
    const lastWebhookStatus =
      body.webhook_url !== undefined
        ? webhookUrl
          ? 'Đã cập nhật · Chưa ping'
          : 'Chưa cấu hình'
        : existing.last_webhook_status;

    db.prepare(`
      UPDATE socialflow_channels
      SET name = ?, platform = ?, handle = ?, followers = ?, daily_reach = ?, engagement_rate = ?,
          status = ?, cross_share = ?, auto_seeding = ?, webhook_url = ?, last_webhook_status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      platformRaw,
      handle,
      followers,
      dailyReach,
      engagementRate,
      status,
      crossShare,
      autoSeeding,
      webhookUrl,
      lastWebhookStatus,
      id
    );

    const updated = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'UPDATE_CHANNEL', 'channel', id, actorEmail, `Cập nhật kênh "${name}" (${status}).`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_CHANNEL', 'socialflow_channel', id, { name, status });
    scheduleSnapshotSync(db);

    res.json({ ok: true, channel: updated });
  });

  app.delete('/api/admin/socialflow/channels/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, name FROM socialflow_channels WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh để xóa.' });
      return;
    }
    db.prepare('UPDATE socialflow_posts SET channel_id = NULL WHERE channel_id = ?').run(id);
    db.prepare('UPDATE socialflow_inbox SET channel_id = NULL WHERE channel_id = ?').run(id);
    db.prepare('DELETE FROM socialflow_channels WHERE id = ?').run(id);

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'DELETE_CHANNEL', 'channel', id, actorEmail, `Đã xóa kênh "${existing.name}".`, 'warning');
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_DELETE_CHANNEL', 'socialflow_channel', id, { name: existing.name });
    scheduleSnapshotSync(db);

    res.json({ ok: true, id });
  });

  app.post('/api/admin/socialflow/channels/:id/test-webhook', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id) as SocialFlowChannel | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh kết nối.' });
      return;
    }

    const candidateUrl = String(req.body?.webhook_url ?? existing.webhook_url ?? '').trim();
    const check = await validatePublicHttpsWebhookServer(candidateUrl);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const dispatch = await dispatchSafeHttpsWebhook(check.normalizedUrl, {
      event: 'socialflow.webhook.ping',
      brand: 'ROAR COFFEE',
      channelId: existing.id,
      channelName: existing.name,
      platform: existing.platform,
      handle: existing.handle,
      timestamp: new Date().toISOString(),
    });

    const nowIso = new Date().toISOString();
    const statusLabel = dispatch.ok ? `OK (${dispatch.statusCode || 200})` : `Lỗi: ${dispatch.message}`;
    db.prepare(`
      UPDATE socialflow_channels
      SET webhook_url = ?, last_webhook_status = ?, last_webhook_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(check.normalizedUrl, statusLabel, nowIso, id);

    const updated = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'TEST_WEBHOOK',
      'channel',
      id,
      actorEmail,
      `Ping Webhook kênh "${existing.name}": ${statusLabel}.`,
      dispatch.ok ? 'ok' : 'warning'
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_TEST_WEBHOOK', 'socialflow_channel', id, {
      ok: dispatch.ok,
      statusLabel,
    });
    scheduleSnapshotSync(db);

    res.status(dispatch.ok ? 200 : 502).json({
      ok: dispatch.ok,
      message: dispatch.message,
      statusCode: dispatch.statusCode,
      channel: updated,
    });
  });

  // 5. INBOX REPLY & CONVERT TO B2B INQUIRY
  app.patch('/api/admin/socialflow/inbox/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id) as SocialFlowInboxItem | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn hộp thư.' });
      return;
    }

    const body = req.body || {};
    const replyText = body.reply_text !== undefined ? String(body.reply_text).trim().slice(0, 2000) : existing.reply_text;
    const rawStatus = body.status !== undefined ? String(body.status) : replyText ? 'replied' : existing.status;
    const nextStatus = VALID_INBOX_STATUSES.has(rawStatus) ? rawStatus : existing.status;
    const repliedAt = replyText ? new Date().toISOString() : existing.replied_at;

    db.prepare(`
      UPDATE socialflow_inbox
      SET reply_text = ?, status = ?, replied_at = ?
      WHERE id = ?
    `).run(replyText, nextStatus, repliedAt, id);

    const updated = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'REPLY_INBOX',
      'inbox',
      id,
      actorEmail,
      `Cập nhật phản hồi tin nhắn từ "${existing.sender_name}" (${nextStatus}).`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_INBOX', 'socialflow_inbox', id, { status: nextStatus });
    scheduleSnapshotSync(db);

    res.json({ ok: true, item: updated });
  });

  app.post('/api/admin/socialflow/inbox/:id/convert-lead', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const item = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id) as SocialFlowInboxItem | undefined;
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn để chuyển đổi Lead B2B.' });
      return;
    }
    if (item.converted_inquiry_id) {
      res.json({ ok: true, alreadyConverted: true, inquiryId: item.converted_inquiry_id, item });
      return;
    }

    const body = req.body || {};
    const validInquiryTypes = new Set([
      'sample_request',
      'green_quotation',
      'wholesale_partner',
      'horeca',
      'oem_private_label',
      'export_inquiry',
      'corporate_gifting',
      'contact',
    ]);
    const guessedType =
      item.intent_tag.toLowerCase().includes('quà')
        ? 'corporate_gifting'
        : item.intent_tag.toLowerCase().includes('oem')
          ? 'oem_private_label'
          : 'wholesale_partner';
    const inquiryType = validInquiryTypes.has(String(body.inquiry_type || '')) ? String(body.inquiry_type) : guessedType;

    const companyName = String(body.company_name || item.company_name || `Lead từ ${item.platform}`).trim();
    const contactName = String(body.contact_name || item.sender_name).trim();
    const email = String(body.email || item.sender_email || `${item.sender_handle.replace(/[^a-zA-Z0-9]/g, '') || 'sociallead'}@socialflow.roar.vn`)
      .trim()
      .toLowerCase();
    const phone = String(body.phone || item.sender_phone || 'Chưa cập nhật').trim();
    const estimatedVolume = String(body.estimated_volume || item.intent_tag || 'Cần tư vấn sản lượng').trim();
    const message = `[Chuyển từ SocialFlow · ${item.platform} · ${item.sender_handle}] ${item.message}`;

    const insertRes = db
      .prepare(`
        INSERT INTO b2b_inquiries (
          inquiry_type, company_name, contact_name, email, phone, country,
          business_type, product_sku, packaging_option, estimated_volume, message, status, admin_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
      `)
      .run(
        inquiryType,
        companyName,
        contactName,
        email,
        phone,
        'Vietnam',
        'SocialFlow Hot Lead',
        '',
        '',
        estimatedVolume,
        message,
        `Lead score: ${item.lead_score}/100 · Chuyển tự động từ SocialFlow Hub`
      );

    const inquiryId = Number(insertRes.lastInsertRowid);
    db.prepare(`
      UPDATE socialflow_inbox
      SET status = 'converted', converted_inquiry_id = ?
      WHERE id = ?
    `).run(inquiryId, id);

    const updated = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'CONVERT_B2B_LEAD',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Chuyển Hot Lead "${contactName}" (${companyName}) thành Yêu cầu B2B #${inquiryId}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CONVERT_B2B', 'b2b_inquiries', inquiryId, {
      inboxId: id,
      companyName,
      contactName,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, inquiryId, item: updated });
  });

  // 6. AUTOMATIONS TOGGLE & RUN
  app.patch('/api/admin/socialflow/automations/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kịch bản tự động hóa.' });
      return;
    }
    const enabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : existing.enabled ? 0 : 1;
    db.prepare('UPDATE socialflow_automations SET enabled = ?, updated_at = datetime(\'now\') WHERE id = ?').run(enabled, id);
    const updated = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id);

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'TOGGLE_AUTOMATION',
      'automation',
      id,
      actorEmail,
      `${enabled ? 'Bật' : 'Tắt'} kịch bản "${existing.name}".`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_TOGGLE_AUTOMATION', 'socialflow_automation', id, { enabled });
    scheduleSnapshotSync(db);

    res.json({ ok: true, automation: updated });
  });

  app.post('/api/admin/socialflow/automations/:id/run', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kịch bản tự động hóa.' });
      return;
    }
    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE socialflow_automations
      SET run_count = run_count + 1, last_run_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(nowIso, id);

    const updated = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id);
    const activeChannels = (db.prepare("SELECT COUNT(*) as c FROM socialflow_channels WHERE status = 'active'").get() as { c: number }).c;
    const hotLeads = (db.prepare('SELECT COUNT(*) as c FROM socialflow_inbox WHERE is_hot_lead = 1').get() as { c: number }).c;
    const summary = `Chạy thử "${existing.name}" thành công · Quét ${activeChannels} kênh hoạt động & ${hotLeads} Hot Lead.`;

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'RUN_AUTOMATION', 'automation', id, actorEmail, summary);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_RUN_AUTOMATION', 'socialflow_automation', id, { summary });
    scheduleSnapshotSync(db);

    res.json({ ok: true, summary, automation: updated });
  });

  // 7. SEASONAL CAMPAIGNS ACTIVATE
  app.post('/api/admin/socialflow/campaigns/:id/activate', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const campaign = db.prepare('SELECT * FROM socialflow_campaigns WHERE id = ?').get(id) as any;
    if (!campaign) {
      res.status(404).json({ error: 'Không tìm thấy chiến dịch mùa vụ.' });
      return;
    }

    const platforms = String(campaign.recommended_platforms || 'facebook_page')
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => VALID_SOCIALFLOW_PLATFORMS.has(s));
    const primaryPlatform = (platforms[0] || 'facebook_page') as SocialFlowPlatform;
    const channel = db
      .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
      .get(primaryPlatform) as SocialFlowChannel | undefined;

    const nowIso = new Date().toISOString();
    const nextDayIso = `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`;
    const safety = evaluateSocialFlowSafetyScore(campaign.suggested_copy || campaign.description, campaign.name);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';

    const postRes = db
      .prepare(`
        INSERT INTO socialflow_posts (
          channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
          product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?, ?, ?, ?, 'pending', ?, ?)
      `)
      .run(
        channel ? channel.id : null,
        primaryPlatform,
        `[Chiến dịch] ${campaign.name}`,
        campaign.suggested_copy || campaign.description,
        `#ROARCoffee #${campaign.linked_promo_code || 'ROAR15'} #${campaign.code}`,
        `Nhận ưu đãi ${campaign.linked_promo_code || 'ROAR15'} ngay`,
        nextDayIso,
        campaign.linked_product_name || '',
        campaign.linked_promo_code || '',
        safety.score,
        safety.flags.join(' '),
        channel ? Math.max(4000, Math.round(Number(channel.daily_reach || 8000) * 0.85)) : 8000,
        actorEmail
      );

    const postId = Number(postRes.lastInsertRowid);
    db.prepare(`
      UPDATE socialflow_campaigns
      SET status = 'active', activations_count = activations_count + 1, last_activated_at = ?
      WHERE id = ?
    `).run(nowIso, id);

    const updatedCampaign = db.prepare('SELECT * FROM socialflow_campaigns WHERE id = ?').get(id);
    const createdPost = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(postId);

    appendSocialFlowLog(
      db,
      'ACTIVATE_CAMPAIGN',
      'campaign',
      id,
      actorEmail,
      `Kích hoạt chiến dịch "${campaign.name}" và tạo bài chờ duyệt #${postId} trên ${primaryPlatform}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_ACTIVATE_CAMPAIGN', 'socialflow_campaign', id, {
      postId,
      campaignCode: campaign.code,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, campaign: updatedCampaign, post: createdPost });
  });

  // 8. LEAD HUNTER -> DIRECT PUSH TO ROAR B2B INQUIRIES
  app.post('/api/admin/socialflow/leads/push-b2b', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const contactName = String(body.contact_name || body.fullName || '').trim().slice(0, 140);
    const companyName = String(body.company_name || body.companyName || '').trim().slice(0, 180);
    const message = String(body.message || body.interest || '').trim().slice(0, 2000);
    if (!contactName || !message) {
      res.status(400).json({ error: 'Thiếu tên liên hệ hoặc nhu cầu khách hàng.' });
      return;
    }

    const validTypes = new Set([
      'sample_request',
      'green_quotation',
      'wholesale_partner',
      'horeca',
      'oem_private_label',
      'export_inquiry',
      'corporate_gifting',
      'contact',
    ]);
    const segment = String(body.segment || '');
    const defaultType =
      segment === 'gift_b2b' ? 'corporate_gifting' : segment === 'office_corp' ? 'horeca' : 'wholesale_partner';
    const inquiryType = validTypes.has(String(body.inquiry_type || '')) ? String(body.inquiry_type) : defaultType;
    const email = String(body.email || `${contactName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lead'}@socialflow.roar.vn`)
      .trim()
      .toLowerCase();
    const phone = String(body.phone || 'Chưa cập nhật').trim().slice(0, 40);
    const city = String(body.city || 'Vietnam').trim().slice(0, 80);
    const score = Math.max(0, Math.min(100, Number(body.score || 85)));

    const insertRes = db
      .prepare(`
        INSERT INTO b2b_inquiries (
          inquiry_type, company_name, contact_name, email, phone, country,
          business_type, product_sku, packaging_option, estimated_volume, message, status, admin_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
      `)
      .run(
        inquiryType,
        companyName || contactName,
        contactName,
        email,
        phone,
        city,
        'SocialFlow Lead Hunter',
        '',
        '',
        String(body.sourceGroup || 'Lead Hunter B2B').slice(0, 120),
        `[Lead Hunter · ${String(body.sourceGroup || 'SocialFlow')}] ${message}`,
        `[KANBAN:new_lead] Lead score: ${score}/100 · Đẩy từ SocialFlow Lead Hunter`
      );

    const inquiryId = Number(insertRes.lastInsertRowid);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'LEAD_HUNTER_PUSH_B2B',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Đẩy Lead Hunter "${contactName}" (${companyName || city} · ${score}đ) vào B2B ROAR #${inquiryId}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_LEAD_HUNTER_B2B', 'b2b_inquiries', inquiryId, {
      contactName,
      companyName,
      score,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, inquiryId });
  });

  // 9. 1-CLICK FULL-FUNNEL PLAYBOOK LAUNCHER (3 SCHEDULED MULTI-PLATFORM POSTS)
  app.post('/api/admin/socialflow/playbook/launch', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const playbookTitle = String(body.title || 'Phễu Full-Funnel ROAR COFFEE®').trim().slice(0, 160);
    const productName = String(body.productName || 'ROAR Robusta Honey Buôn Ma Thuột').trim().slice(0, 160);
    const promoCode = String(body.promoCode || 'ROAR15').trim().toUpperCase().slice(0, 40);
    const goal = String(body.goal || 'Tăng đơn bán lẻ & Lead chủ quán B2B').trim().slice(0, 180);

    const generated = buildFallbackRoarSocialContent({
      mode: 'campaign',
      topic: playbookTitle,
      objective: goal,
      productName,
      promoCode,
    });
    const batch = (generated.campaignPosts || []).slice(0, 3);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const createdIds: number[] = [];

    const insertPost = db.prepare(`
      INSERT INTO socialflow_posts (
        channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
        product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?, ?, 'pending', ?, ?)
    `);

    batch.forEach((item, idx) => {
      const ch = db
        .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
        .get(item.platform) as SocialFlowChannel | undefined;
      const dayIso = new Date(Date.now() + (idx + 1) * 86400000).toISOString().slice(0, 10);
      const safety = evaluateSocialFlowSafetyScore(item.content, item.title);
      const r = insertPost.run(
        ch ? ch.id : null,
        item.platform,
        `[Phễu ngày ${idx + 1}] ${item.title}`,
        item.content,
        item.hashtags,
        item.cta,
        `${dayIso}T09:00`,
        productName,
        promoCode,
        safety.score,
        safety.flags.join(' '),
        ch ? Math.max(3000, Math.round(Number(ch.daily_reach || 6000) * 0.78)) : 6000,
        actorEmail
      );
      createdIds.push(Number(r.lastInsertRowid));
    });

    appendSocialFlowLog(
      db,
      'LAUNCH_PLAYBOOK',
      'playbook',
      createdIds.join(','),
      actorEmail,
      `Kích hoạt 1-Click Playbook "${playbookTitle}" → tự động lên lịch ${createdIds.length} bài đa kênh gắn mã ${promoCode}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_LAUNCH_PLAYBOOK', 'socialflow_posts', createdIds.join(','), {
      playbookTitle,
      productName,
      promoCode,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, createdCount: createdIds.length, postIds: createdIds });
  });
}

