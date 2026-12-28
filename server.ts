import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface FirestorePromoCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  expiresAt?: string;
  maxUses?: number;
  active: boolean;
}

const BOOTSTRAPPED_ADMIN_EMAILS = [
  'baasankhuu.ma@gmail.com',
  'baasankhuu1470@gmail.com',
];

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_MEDIA_FILENAME_RE = /^[a-zA-Z0-9_-]{3,80}\.(webp|jpg|png)$/;

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'products');
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

const CHECKOUT_SIGNING_SECRET =
  process.env.CHECKOUT_SIGNING_SECRET && process.env.CHECKOUT_SIGNING_SECRET.trim().length >= 16
    ? process.env.CHECKOUT_SIGNING_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  if (!parsed.projectId || !parsed.apiKey) {
    throw new Error('firebase-applet-config.json is missing projectId or apiKey');
  }
  return {
    projectId: String(parsed.projectId),
    apiKey: String(parsed.apiKey),
    firestoreDatabaseId: parsed.firestoreDatabaseId
      ? String(parsed.firestoreDatabaseId)
      : '(default)',
  };
}

const firebaseConfig = loadFirebaseAppletConfig();

function parseFirestoreValue(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return null;
  const val = raw as Record<string, unknown>;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: unknown[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map(parseFirestoreValue) : [];
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields;
    return fields ? parseFirestoreFields(fields) : {};
  }
  return null;
}

function parseFirestoreFields(fields: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    result[key] = parseFirestoreValue(value);
  }
  return result;
}

function buildFirestoreDocUrl(collectionName: string, docId: string): string {
  if (!SAFE_ID_RE.test(collectionName) || !SAFE_ID_RE.test(docId)) {
    throw new Error('Invalid Firestore document path segment');
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${encodeURIComponent(
    collectionName
  )}/${encodeURIComponent(docId)}`;
}

async function fetchFirestoreDoc(
  collectionName: string,
  docId: string,
  bearerToken?: string
): Promise<Record<string, unknown> | null> {
  const url = buildFirestoreDocUrl(collectionName, docId);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const response = await fetch(url, { headers });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Firestore read failed (${response.status})`);
  }
  const json = (await response.json()) as { fields?: Record<string, unknown> };
  return json.fields ? parseFirestoreFields(json.fields) : {};
}

interface VerifiedAdmin {
  uid: string;
  email: string;
}

async function verifyAdminBearerToken(req: Request): Promise<VerifiedAdmin | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (idToken.length < 20 || idToken.length > 8192) {
    return null;
  }

  try {
    const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`;
    const lookupResp = await fetch(lookupUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!lookupResp.ok) return null;

    const lookupData = (await lookupResp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        providerUserInfo?: Array<{ providerId?: string; email?: string }>;
      }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId) return null;

    const hasGoogleProvider = (user.providerUserInfo ?? []).some(
      (p) => p?.providerId === 'google.com'
    );
    if (!user.emailVerified && !hasGoogleProvider) {
      return null;
    }

    const candidateEmails = new Set<string>();
    if (user.email?.trim()) candidateEmails.add(user.email.trim().toLowerCase());
    for (const provider of user.providerUserInfo ?? []) {
      if (provider?.email?.trim()) candidateEmails.add(provider.email.trim().toLowerCase());
    }

    const isBootstrapped = Array.from(candidateEmails).some((email) =>
      BOOTSTRAPPED_ADMIN_EMAILS.includes(email)
    );
    if (isBootstrapped) {
      return {
        uid: user.localId,
        email: user.email || Array.from(candidateEmails)[0] || '',
      };
    }

    if (!SAFE_ID_RE.test(user.localId)) return null;
    const adminDoc = await fetchFirestoreDoc('admins', user.localId, idToken);
    if (adminDoc) {
      return {
        uid: user.localId,
        email: user.email || String(adminDoc.email ?? ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getLiveSizeStock(product: Record<string, unknown>, size: string): number {
  const rawMap = product.sizeStock;
  if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
    const entries = Object.entries(rawMap as Record<string, unknown>);
    if (entries.length > 0) {
      const upper = size.trim().toUpperCase();
      for (const [k, v] of entries) {
        if (k.trim().toUpperCase() === upper) {
          return Math.max(0, Math.floor(Number(v) || 0));
        }
      }
      return 0;
    }
  }
  return Math.max(0, Math.floor(Number(product.stock) || 0));
}

function verifyImageMagicBytes(buf: Buffer, mimeType: 'image/webp' | 'image/jpeg' | 'image/png'): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  return false;
}

function parsePromoCodes(raw: unknown): FirestorePromoCode[] {
  if (!Array.isArray(raw)) return [];
  const out: FirestorePromoCode[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const code = String(rec.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    if (code.length < 2) continue;
    out.push({
      code,
      type: rec.type === 'fixed' ? 'fixed' : 'percent',
      value: Math.max(0, Math.round(Number(rec.value) || 0)),
      minSubtotal:
        typeof rec.minSubtotal === 'number' && rec.minSubtotal > 0
          ? Math.round(rec.minSubtotal)
          : undefined,
      expiresAt: typeof rec.expiresAt === 'string' && rec.expiresAt.trim() ? rec.expiresAt.trim() : undefined,
      maxUses:
        typeof rec.maxUses === 'number' && rec.maxUses >= 1 ? Math.floor(rec.maxUses) : undefined,
      active: Boolean(rec.active),
    });
  }
  return out;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '7mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      serverNowMs: Date.now(),
    });
  });

  app.post('/api/checkout/validate', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        items?: Array<{ productId?: unknown; size?: unknown; quantity?: unknown }>;
        promoCode?: unknown;
      };

      if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 15) {
        res.status(400).json({ ok: false, error: 'Сагсны барааны жагсаалт буруу байна.' });
        return;
      }

      const normalizedInput: Array<{ productId: string; size: string; quantity: number }> = [];
      let totalRequestedUnits = 0;

      for (const rawItem of body.items) {
        const productId = String(rawItem?.productId ?? '').trim();
        const size = String(rawItem?.size ?? '').trim().slice(0, 16);
        const quantity = Math.floor(Number(rawItem?.quantity) || 0);

        if (!SAFE_ID_RE.test(productId) || !size || quantity < 1 || quantity > 15) {
          res.status(400).json({ ok: false, error: 'Захиалгын барааны мэдээлэл буруу байна.' });
          return;
        }
        totalRequestedUnits += quantity;
        if (totalRequestedUnits > 100) {
          res.status(400).json({ ok: false, error: 'Нийт захиалах тоо хязгаараас хэтэрсэн байна.' });
          return;
        }
        normalizedInput.push({ productId, size, quantity });
      }

      const cleanPromoCode =
        typeof body.promoCode === 'string'
          ? body.promoCode
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9_-]/g, '')
              .slice(0, 32)
          : '';

      const uniqueProductIds = Array.from(new Set(normalizedInput.map((i) => i.productId)));

      const [storeConfigDoc, promoUsageDoc, ...productDocs] = await Promise.all([
        fetchFirestoreDoc('storeConfig', 'main'),
        cleanPromoCode.length >= 2 ? fetchFirestoreDoc('promoUsage', cleanPromoCode) : Promise.resolve(null),
        ...uniqueProductIds.map((pid) => fetchFirestoreDoc('products', pid)),
      ]);

      const productMap = new Map<string, Record<string, unknown>>();
      uniqueProductIds.forEach((pid, idx) => {
        const docData = productDocs[idx];
        if (docData) productMap.set(pid, docData);
      });

      const serverNowMs = Date.now();

      // Aggregate requested quantity per (productId, size) so duplicate lines can't bypass stock checks.
      const requestedPerSize = new Map<string, number>();
      const requestedPerProduct = new Map<string, number>();
      for (const line of normalizedInput) {
        const sizeKey = `${line.productId}::${line.size.toUpperCase()}`;
        requestedPerSize.set(sizeKey, (requestedPerSize.get(sizeKey) ?? 0) + line.quantity);
        requestedPerProduct.set(
          line.productId,
          (requestedPerProduct.get(line.productId) ?? 0) + line.quantity
        );
      }

      const validatedItems: Array<{
        productId: string;
        sku: string;
        name: string;
        category: string;
        size: string;
        unitPrice: number;
        quantity: number;
      }> = [];

      let subtotal = 0;
      let itemsCount = 0;

      for (const line of normalizedInput) {
        const product = productMap.get(line.productId);
        if (!product) {
          res.status(409).json({
            ok: false,
            code: 'PRODUCT_NOT_FOUND',
            error: 'Сагсан дахь зарим бараа каталогоос устгагдсан байна.',
          });
          return;
        }
        const productName = String(product.name ?? 'Бараа').slice(0, 120);
        if (!product.active) {
          res.status(409).json({
            ok: false,
            code: 'PRODUCT_INACTIVE',
            error: `«${productName}» одоогоор худалдаанд идэвхгүй байна.`,
          });
          return;
        }
        const releaseAtRaw = typeof product.releaseAt === 'string' ? product.releaseAt.trim() : '';
        if (releaseAtRaw) {
          const releaseMs = Date.parse(releaseAtRaw);
          if (Number.isFinite(releaseMs) && releaseMs > serverNowMs) {
            res.status(409).json({
              ok: false,
              code: 'PRODUCT_NOT_RELEASED',
              error: `«${productName}» хараахан нээгдээгүй байна.`,
            });
            return;
          }
        }

        if (!product.unlimitedStock) {
          const availableSizeStock = getLiveSizeStock(product, line.size);
          const neededForSize =
            requestedPerSize.get(`${line.productId}::${line.size.toUpperCase()}`) ?? line.quantity;
          if (availableSizeStock < neededForSize) {
            res.status(409).json({
              ok: false,
              code: 'INSUFFICIENT_STOCK',
              error:
                availableSizeStock <= 0
                  ? `«${productName}» (${line.size}) хэмжээний үлдэгдэл дууссан байна.`
                  : `«${productName}» (${line.size}) хэмжээнээс ердөө ${availableSizeStock} ширхэг үлдсэн байна.`,
            });
            return;
          }

          const totalProductStock = Math.max(0, Math.floor(Number(product.stock) || 0));
          const neededForProduct = requestedPerProduct.get(line.productId) ?? line.quantity;
          if (totalProductStock < neededForProduct) {
            res.status(409).json({
              ok: false,
              code: 'INSUFFICIENT_STOCK',
              error: `«${productName}» барааны үлдэгдэл хүрэлцэхгүй байна.`,
            });
            return;
          }
        }

        const unitPrice = Math.min(50000000, Math.max(0, Number(product.price) || 0));
        validatedItems.push({
          productId: line.productId,
          sku: String(product.sku ?? 'ZYV-ITEM').slice(0, 40),
          name: productName,
          category: String(product.category ?? 'Hoodies').slice(0, 40),
          size: line.size,
          unitPrice,
          quantity: line.quantity,
        });
        subtotal += unitPrice * line.quantity;
        itemsCount += line.quantity;
      }

      subtotal = Math.round(subtotal * 100) / 100;

      const freeShippingThreshold = Math.max(
        0,
        Number(storeConfigDoc?.freeShippingThreshold ?? 500000)
      );
      const flatShippingFee = Math.max(0, Number(storeConfigDoc?.flatShippingFee ?? 10000));
      const rawExpiryMin = storeConfigDoc?.orderExpiryMinutes;
      const orderExpiryMinutes =
        typeof rawExpiryMin === 'number' && Number.isFinite(rawExpiryMin)
          ? Math.min(1440, Math.max(0, Math.floor(rawExpiryMin)))
          : 30;

      let discountAmount = 0;
      let appliedPromoCode: string | undefined;
      let promoError: string | undefined;

      if (cleanPromoCode.length >= 2) {
        const promoCodes = parsePromoCodes(storeConfigDoc?.promoCodes);
        const found = promoCodes.find((p) => p.code === cleanPromoCode);
        if (!found || !found.active) {
          promoError = 'Идэвхтэй промо код олдсонгүй.';
        } else if (found.expiresAt && Number.isFinite(Date.parse(found.expiresAt)) && Date.parse(found.expiresAt) <= serverNowMs) {
          promoError = 'Энэ промо кодын хугацаа дууссан байна.';
        } else if (
          found.maxUses &&
          Math.max(0, Math.floor(Number(promoUsageDoc?.usedCount) || 0)) >= found.maxUses
        ) {
          promoError = 'Энэ промо кодын ашиглах хязгаар дууссан байна.';
        } else if (found.minSubtotal && subtotal < found.minSubtotal) {
          promoError = `Энэ код ${found.minSubtotal.toLocaleString('en-US')}₮-с дээш худалдан авалтад үйлчилнэ.`;
        } else {
          if (found.type === 'percent') {
            const pct = Math.min(100, Math.max(0, found.value));
            discountAmount = Math.round((subtotal * pct) / 100);
          } else {
            discountAmount = Math.min(subtotal, Math.max(0, Math.round(found.value)));
          }
          appliedPromoCode = found.code;
        }
      }

      const discountedSubtotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
      const shippingFee =
        discountedSubtotal <= 0 || discountedSubtotal >= freeShippingThreshold
          ? 0
          : Math.round(flatShippingFee * 100) / 100;
      const total = Math.round((discountedSubtotal + shippingFee) * 100) / 100;

      const paymentExpiresAt =
        orderExpiryMinutes > 0
          ? new Date(serverNowMs + orderExpiryMinutes * 60_000).toISOString()
          : undefined;

      const canonicalPayload = JSON.stringify({
        serverNowMs,
        itemsCount,
        subtotal,
        discountAmount,
        appliedPromoCode: appliedPromoCode ?? '',
        shippingFee,
        total,
        paymentExpiresAt: paymentExpiresAt ?? '',
      });
      const quoteSignature = crypto
        .createHmac('sha256', CHECKOUT_SIGNING_SECRET)
        .update(canonicalPayload)
        .digest('hex');

      res.json({
        ok: true,
        serverNowMs,
        items: validatedItems,
        itemsCount,
        subtotal,
        discountAmount,
        ...(appliedPromoCode ? { appliedPromoCode } : {}),
        ...(promoError ? { promoError } : {}),
        shippingFee,
        total,
        orderExpiryMinutes,
        ...(paymentExpiresAt ? { paymentExpiresAt } : {}),
        quoteSignature,
      });
    } catch (error) {
      console.error('Checkout validation error:', error);
      res.status(502).json({
        ok: false,
        error: 'Серверийн үнэ болон үлдэгдэл шалгахад алдаа гарлаа.',
      });
    }
  });

  app.post('/api/media/upload', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ ok: false, error: 'Админ эрхээр нэвтэрсэн байх шаардлагатай.' });
      return;
    }

    try {
      const body = req.body as { dataUrl?: unknown; prefix?: unknown };
      if (typeof body?.dataUrl !== 'string') {
        res.status(400).json({ ok: false, error: 'Зургийн өгөгдөл олдсонгүй.' });
        return;
      }

      const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(
        body.dataUrl.trim()
      );
      if (!match) {
        res.status(400).json({
          ok: false,
          error: 'Зөвхөн WebP, JPEG эсвэл PNG зураг байршуулах боломжтой.',
        });
        return;
      }

      const mimeType = match[1] as 'image/webp' | 'image/jpeg' | 'image/png';
      const base64Body = match[2].replace(/\s+/g, '');
      const buffer = Buffer.from(base64Body, 'base64');

      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({
          ok: false,
          error: 'Зургийн хэмжээ 5MB-аас хэтрэхгүй байх ёстой.',
        });
        return;
      }

      if (!verifyImageMagicBytes(buffer, mimeType)) {
        res.status(400).json({
          ok: false,
          error: 'Зургийн файлын бүтэц буруу эсвэл гэмтэлтэй байна.',
        });
        return;
      }

      const ext = mimeType === 'image/webp' ? 'webp' : mimeType === 'image/png' ? 'png' : 'jpg';
      const rawPrefix = typeof body.prefix === 'string' ? body.prefix : 'prod';
      const safePrefix =
        rawPrefix
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '')
          .slice(0, 24) || 'prod';

      const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
      if (!SAFE_MEDIA_FILENAME_RE.test(filename)) {
        res.status(500).json({ ok: false, error: 'Файлын нэр үүсгэхэд алдаа гарлаа.' });
        return;
      }

      const targetPath = path.resolve(UPLOAD_ROOT, filename);
      if (!targetPath.startsWith(UPLOAD_ROOT + path.sep)) {
        res.status(400).json({ ok: false, error: 'Хүчингүй файлын зам.' });
        return;
      }

      await fs.promises.writeFile(targetPath, buffer);

      res.status(201).json({
        ok: true,
        filename,
        url: `/api/media/${filename}`,
        mimeType,
        bytes: buffer.length,
      });
    } catch (error) {
      console.error('Media upload error:', error);
      res.status(500).json({ ok: false, error: 'Зураг хадгалахад алдаа гарлаа.' });
    }
  });

  app.get('/api/media/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename ?? '');
    if (!SAFE_MEDIA_FILENAME_RE.test(filename)) {
      res.status(400).json({ ok: false, error: 'Invalid filename' });
      return;
    }

    const targetPath = path.resolve(UPLOAD_ROOT, filename);
    if (!targetPath.startsWith(UPLOAD_ROOT + path.sep)) {
      res.status(400).json({ ok: false, error: 'Invalid path' });
      return;
    }

    try {
      const stat = await fs.promises.stat(targetPath);
      if (!stat.isFile()) {
        res.status(404).end();
        return;
      }
      const ext = path.extname(filename).toLowerCase();
      const contentType =
        ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : 'image/jpeg';

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(targetPath);
    } catch {
      res.status(404).end();
    }
  });

  app.delete('/api/media/:filename', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ ok: false, error: 'Админ эрх шаардлагатай.' });
      return;
    }

    const filename = String(req.params.filename ?? '');
    if (!SAFE_MEDIA_FILENAME_RE.test(filename)) {
      res.status(400).json({ ok: false, error: 'Invalid filename' });
      return;
    }

    const targetPath = path.resolve(UPLOAD_ROOT, filename);
    if (!targetPath.startsWith(UPLOAD_ROOT + path.sep)) {
      res.status(400).json({ ok: false, error: 'Invalid path' });
      return;
    }

    try {
      await fs.promises.unlink(targetPath);
      res.json({ ok: true });
    } catch {
      res.status(404).json({ ok: false, error: 'Файл олдсонгүй.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
