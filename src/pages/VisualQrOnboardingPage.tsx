import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  HeartHandshake,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { RoarMemberCardVisual, type IssuedMemberCardRecord } from '../components/RoarMemberCardVisual';

interface InvitePreviewData {
  ok: boolean;
  inviter: {
    id: number;
    fullName: string;
    tier: string;
    referralCode: string;
    zaloContact: string;
    messengerContact: string;
    customNoteVi: string;
    f1Count: number;
  } | null;
  officialZalo: string;
  officialMessenger: string;
  welcomeBonusPts: number;
  promoCode: string;
  f1CommissionRange: string;
  f2CommissionRange: string;
}

interface InviteProfileData {
  referralCode: string;
  fullName: string;
  tier: string;
  zaloContact: string;
  messengerContact: string;
  customNoteVi: string;
  f1Count: number;
  f2Count: number;
}

const LOCAL_CARDS_KEY = 'roar_issued_cards_cache_v1';

function buildZaloHref(contact: string, fallbackUrl: string): string {
  const raw = (contact || '').trim();
  if (!raw) return fallbackUrl;
  if (/^https?:\/\//i.test(raw)) return raw;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length >= 8) return `https://zalo.me/${digits}`;
  return `https://zalo.me/${encodeURIComponent(raw)}`;
}

function buildMessengerHref(contact: string, fallbackUrl: string): string {
  const raw = (contact || '').trim();
  if (!raw) return fallbackUrl;
  if (/^https?:\/\//i.test(raw)) return raw;
  const cleaned = raw.replace(/^@/, '').replace(/^m\.me\//i, '');
  return `https://m.me/${encodeURIComponent(cleaned)}`;
}

export const VisualQrOnboardingPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, setAuthSession, refreshUser, setPendingVoucherCode, showToast } = useStore();
  const params = useParams<{ code?: string }>();
  const [searchParams] = useSearchParams();

  const incomingRefCode = useMemo(() => {
    const raw = params.code || searchParams.get('ref') || searchParams.get('invite') || '';
    return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  }, [params.code, searchParams]);

  const [activeMode, setActiveMode] = useState<'join' | 'studio'>(() =>
    incomingRefCode ? 'join' : user ? 'studio' : 'join'
  );

  // Inviter preview data
  const [preview, setPreview] = useState<InvitePreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Guest quick QR registration form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralInput, setReferralInput] = useState(incomingRefCode);
  const [issueNeighborCard, setIssueNeighborCard] = useState(false);
  const [neighborhoodArea, setNeighborhoodArea] = useState('');
  const [favoriteDrink, setFavoriteDrink] = useState('Phin Sữa Đá');
  const [registering, setRegistering] = useState(false);
  const [registeredResult, setRegisteredResult] = useState<{
    promoCode: string;
    promotionsUrl: string;
    card: IssuedMemberCardRecord | null;
    inviterName?: string | null;
  } | null>(null);

  // Member QR Invite Studio
  const [profile, setProfile] = useState<InviteProfileData | null>(null);
  const [zaloContact, setZaloContact] = useState('');
  const [messengerContact, setMessengerContact] = useState('');
  const [customNoteVi, setCustomNoteVi] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [studioQrUrl, setStudioQrUrl] = useState('');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (incomingRefCode) {
      setReferralInput(incomingRefCode);
      setActiveMode('join');
    }
  }, [incomingRefCode]);

  // Fetch invite preview
  useEffect(() => {
    let alive = true;
    setLoadingPreview(true);
    const refQuery = incomingRefCode ? `?ref=${encodeURIComponent(incomingRefCode)}` : '';
    apiFetch(`/api/onboarding/invite-preview${refQuery}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: InvitePreviewData | null) => {
        if (alive && data?.ok) setPreview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingPreview(false);
      });
    return () => {
      alive = false;
    };
  }, [incomingRefCode, apiFetch]);

  // Fetch logged-in user's QR Invite Profile
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let alive = true;
    apiFetch('/api/onboarding/invite-profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.ok) return;
        setProfile(data);
        setZaloContact(data.zaloContact || '');
        setMessengerContact(data.messengerContact || '');
        setCustomNoteVi(
          data.customNoteVi ||
            'Quét mã QR nhận ngay Thẻ Thành Viên ROAR Club + 150 điểm thưởng + mã giảm 15% (ROARINVITE15) khi đặt cà phê rang mộc!'
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, apiFetch]);

  const myReferralCode = profile?.referralCode || user?.referralCode || '';
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
  const myInviteUrl = myReferralCode
    ? `${originUrl}/moi-ban?ref=${encodeURIComponent(myReferralCode)}`
    : `${originUrl}/moi-ban`;
  const promoLandingUrl = `${originUrl}/promotions?promo=${encodeURIComponent(preview?.promoCode || 'ROARINVITE15')}${
    myReferralCode ? `&ref=${encodeURIComponent(myReferralCode)}` : ''
  }`;

  // Render live QR code for the member's invite studio
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(myInviteUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#003D25', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setStudioQrUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [myInviteUrl]);

  const zaloShareMessage = useMemo(() => {
    const sender = profile?.fullName || user?.fullName || 'Thành viên ROAR COFFEE®';
    const note =
      customNoteVi.trim() ||
      'Mời bạn nhận Thẻ Thành Viên ROAR Club miễn phí + 150 điểm thưởng & ưu đãi -15% (mã ROARINVITE15).';
    return [
      `☕ ${sender} gửi tặng bạn đặc quyền ROAR COFFEE®!`,
      note,
      `👉 Mở thẻ & nhận quà ngay (15 giây): ${myInviteUrl}`,
      `🎁 Trang tổng hợp ưu đãi ROAR: ${promoLandingUrl}`,
    ].join('\n');
  }, [profile?.fullName, user?.fullName, customNoteVi, myInviteUrl, promoLandingUrl]);

  const handleSaveInviteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const res = await apiFetch('/api/onboarding/invite-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zaloContact: zaloContact.trim(),
          messengerContact: messengerContact.trim(),
          customNoteVi: customNoteVi.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || t('Không thể lưu cấu hình Zalo/Messenger.', 'Could not save invite profile.'));
        return;
      }
      showToast(t('Đã cập nhật liên kết Zalo/Messenger & lời mời cá nhân!', 'Invite profile & social links saved!'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadQrPoster = async () => {
    if (!studioQrUrl) return;
    setExportingPoster(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 1280;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 960, 1280);
      grad.addColorStop(0, '#003D25');
      grad.addColorStop(0.55, '#004E2C');
      grad.addColorStop(1, '#002415');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 1280);

      // Gold outer border
      ctx.strokeStyle = 'rgba(198,166,103,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 32, 896, 1216);

      ctx.fillStyle = '#C6A667';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE® · VIP VISUAL QR INVITE', 480, 108);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 54px Georgia, serif';
      ctx.fillText('MỜI BẠN VÀO ROAR CLUB', 480, 184);

      ctx.fillStyle = 'rgba(248,245,239,0.85)';
      ctx.font = '600 24px sans-serif';
      const senderLabel = profile?.fullName || user?.fullName || 'ROAR AMBASSADOR';
      ctx.fillText(`Người giới thiệu: ${senderLabel.toUpperCase()}`, 480, 240);

      // White QR frame
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(230, 290, 500, 500);

      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = studioQrUrl;
      });
      ctx.drawImage(img, 255, 315, 450, 450);

      ctx.fillStyle = '#C6A667';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(`MÃ MỜI: ${myReferralCode || 'ROARCLUB'}`, 480, 862);

      // Benefits Box
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(90, 905, 780, 210);
      ctx.strokeStyle = 'rgba(198,166,103,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 905, 780, 210);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('QUÉT QR QUA ZALO / MESSENGER NHẬN NGAY:', 480, 962);

      ctx.fillStyle = '#E8CF97';
      ctx.font = '600 24px sans-serif';
      ctx.fillText('• Thẻ Thành Viên ROAR Club + 150 Điểm Thưởng', 480, 1014);
      ctx.fillText('• Mã giảm -15% đơn đầu tiên: ROARINVITE15', 480, 1058);
      ctx.fillText('• Kết nối trực tiếp Zalo / Messenger & nhận link Ưu Đãi', 480, 1100);

      ctx.fillStyle = 'rgba(248,245,239,0.68)';
      ctx.font = '500 20px monospace';
      ctx.fillText('roarcoffee.vn/moi-ban', 480, 1190);

      const link = document.createElement('a');
      link.download = `ROAR-QR-INVITE-${myReferralCode || 'CLUB'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(t('Đã tải ảnh thẻ QR Mời Bạn (PNG) — gửi thẳng qua Zalo/Messenger!', 'Downloaded QR Invite Card PNG!'));
    } finally {
      setExportingPoster(false);
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(myInviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
      showToast(t('Đã sao chép link QR Mời Bạn!', 'Invite link copied!'));
    } catch {
      // ignore
    }
  };

  const handleCopyZaloScript = async () => {
    try {
      await navigator.clipboard.writeText(zaloShareMessage);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
      showToast(t('Đã sao chép tin nhắn mời kèm link Ưu Đãi — dán vào Zalo/Messenger ngay!', 'Copied invite message with promotions link!'));
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ROAR COFFEE® — Mời bạn nhận Thẻ Thành Viên & ưu đãi -15%',
          text: zaloShareMessage,
          url: myInviteUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    handleCopyZaloScript();
  };

  const handleQrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2 || phone.trim().length < 8) {
      showToast(t('Vui lòng nhập họ tên và số điện thoại hợp lệ.', 'Please enter your name and valid phone number.'));
      return;
    }
    setRegistering(true);
    try {
      const res = await apiFetch('/api/onboarding/qr-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password: password.trim(),
          referralCode: referralInput.trim().toUpperCase(),
          neighborhoodArea: neighborhoodArea.trim(),
          favoriteDrink,
          issueNeighborCard,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        showToast(data?.error || t('Không thể kích hoạt thành viên lúc này.', 'Could not activate membership right now.'));
        return;
      }

      if (data.token && data.user) {
        setAuthSession(data.user, data.token);
      }
      if (data.card) {
        try {
          const existing = JSON.parse(localStorage.getItem(LOCAL_CARDS_KEY) || '[]');
          const next = [data.card, ...(Array.isArray(existing) ? existing.filter((c: any) => c.card_number !== data.card.card_number) : [])];
          localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(next.slice(0, 10)));
        } catch {
          // ignore
        }
      }
      if (data.promoCode) {
        setPendingVoucherCode(data.promoCode);
      }
      await refreshUser().catch(() => {});

      setRegisteredResult({
        promoCode: data.promoCode || 'ROARINVITE15',
        promotionsUrl: data.promotionsUrl || '/promotions?promo=ROARINVITE15',
        card: data.card || null,
        inviterName: data.inviter?.fullName || preview?.inviter?.fullName || null,
      });
      showToast(
        t(
          'Chào mừng bạn gia nhập ROAR Club! Đã tặng +150 điểm & tự động nạp mã ROARINVITE15 (-15%).',
          'Welcome to ROAR Club! +150 pts & ROARINVITE15 (-15%) applied.'
        )
      );
    } finally {
      setRegistering(false);
    }
  };

  const inviterZaloHref = buildZaloHref(
    preview?.inviter?.zaloContact || '',
    preview?.officialZalo || 'https://zalo.me/0901888101'
  );
  const inviterMessengerHref = buildMessengerHref(
    preview?.inviter?.messengerContact || '',
    preview?.officialMessenger || 'https://m.me/roarcoffeevietnam'
  );

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020] dark:text-[#F1EFEA] pb-16">
      {/* Compact Hero */}
      <section className="bg-gradient-to-br from-[#003D25] via-[#00512D] to-[#002818] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-11">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667] font-semibold">
                {t('VISUAL QR ONBOARDING · ZALO / MESSENGER & F1–F2 AMBASSADOR', 'VISUAL QR ONBOARDING · ZALO / MESSENGER & F1–F2 AMBASSADOR')}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                {t('Gửi 1 Mã QR — Mở Thẻ Thành Viên, Kết Bạn Zalo & Ghi Nhận F1/F2 Tự Động', 'Share 1 QR Code — Instant Member Card, Zalo/Messenger & F1/F2 Rewards')}
              </h1>
              <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Chỉ cần gửi ảnh QR qua Zalo hoặc Messenger: người được mời tạo thẻ ROAR Club trong 15 giây, nhận ngay +150 điểm + mã -15% (ROARINVITE15) và tự động gắn tuyến F1 cho bạn.',
                  'Send your visual QR card on Zalo or Messenger: friends activate ROAR Club in 15 seconds, unlock +150 pts & -15% (ROARINVITE15), and link automatically as your F1 referral.'
                )}
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-black/25 p-1 border border-white/15 shrink-0">
              <button
                type="button"
                onClick={() => setActiveMode('join')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeMode === 'join' ? 'bg-[#C6A667] text-[#141A16]' : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t('Mở Thẻ Qua Mã Mời', 'Join via Invite QR')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('studio')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeMode === 'studio' ? 'bg-[#C6A667] text-[#141A16]' : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{t('Tạo QR Mời Bạn (F1/F2)', 'My QR Invite Studio')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {activeMode === 'join' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Inviter Card & Social Connect */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] font-bold">
                      {preview?.inviter
                        ? t('LỜI MỜI CHÍNH THỨC TỪ THÀNH VIÊN ROAR', 'OFFICIAL INVITE FROM ROAR MEMBER')
                        : t('ĐẶC QUYỀN CHÀO ĐÓN THÀNH VIÊN MỚI', 'ROAR NEW MEMBER WELCOME PASS')}
                    </p>
                    <h2 className="font-serif text-xl font-bold mt-1">
                      {loadingPreview
                        ? t('Đang xác thực mã mời...', 'Verifying invite code...')
                        : preview?.inviter
                        ? preview.inviter.fullName
                        : t('ROAR COFFEE® Official Club', 'ROAR COFFEE® Official Club')}
                    </h2>
                    {preview?.inviter && (
                      <p className="text-xs font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                        {preview.inviter.tier} · {t('Mã F1:', 'Ref:')} {preview.inviter.referralCode} · {preview.inviter.f1Count}{' '}
                        {t('thành viên F1', 'F1 members')}
                      </p>
                    )}
                  </div>
                  <HeartHandshake className="w-7 h-7 text-[#C6A667] shrink-0" />
                </div>

                {preview?.inviter?.customNoteVi && (
                  <blockquote className="text-xs italic leading-relaxed bg-[#F8F5EF] dark:bg-[#0D1310] border-l-2 border-[#C6A667] pl-3 py-2 rounded-r-lg text-[#202020]/80 dark:text-[#F1EFEA]/80">
                    “{preview.inviter.customNoteVi}”
                  </blockquote>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/15">
                    <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                      +{preview?.welcomeBonusPts || 150} pts
                    </p>
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                      {t('Tặng điểm vào ví ngay', 'Instant wallet bonus')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#C6A667]/12 border border-[#C6A667]/30">
                    <p className="font-mono text-base font-bold text-[#003D25] dark:text-[#F0D59B]">
                      {preview?.promoCode || 'ROARINVITE15'}
                    </p>
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                      {t('Giảm ngay 15% đơn đầu', '15% off first order')}
                    </p>
                  </div>
                </div>

                {/* Direct Zalo & Messenger Connect */}
                <div className="pt-2 border-t border-[#202020]/8 dark:border-white/8 space-y-2">
                  <p className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t('Kết bạn & nhắn tin trực tiếp với người mời / ROAR Concierge:', 'Connect directly on Zalo or Messenger:')}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={inviterZaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0068FF] text-white text-xs font-semibold hover:bg-[#0056D6] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('Kết bạn Zalo', 'Connect Zalo')}</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                    <a
                      href={inviterMessengerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0084FF] text-white text-xs font-semibold hover:bg-[#006FD6] transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('Chat Messenger', 'Messenger')}</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  </div>
                </div>
              </div>

              {/* F1/F2 Transparency Card */}
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2.5 text-xs">
                <p className="font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  <span>{t('Cơ chế Cộng Tác Viên F1 / F2 Minh Bạch', 'Transparent F1 / F2 Referral Tiers')}</span>
                </p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {t(
                    'Sau khi kích hoạt thẻ, bạn lập tức có mã QR cá nhân riêng: nhận hoa hồng F1 (6%–10%) từ bạn bè mời trực tiếp và F2 (2%–3%) khi bạn bè tiếp tục chia sẻ.',
                    'Once activated, you receive your own QR studio: earn F1 (6%–10%) from direct invites and F2 (2%–3%) from second-tier referrals.'
                  )}
                </p>
              </div>
            </div>

            {/* Right: 15-Second Member Card Activation Form OR Success Card */}
            <div className="lg:col-span-7">
              {registeredResult ? (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border-2 border-[#00552B] dark:border-[#C6A667] p-6 space-y-5 shadow-lg">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-7 h-7 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif text-2xl font-bold">
                        {t('Chào Mừng Bạn Đến Với ROAR Club!', 'Welcome to ROAR Club!')}
                      </h2>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1">
                        {registeredResult.inviterName
                          ? t(
                              `Tài khoản của bạn đã liên kết thành viên F1 của ${registeredResult.inviterName}, cộng +150 điểm và nạp sẵn mã ${registeredResult.promoCode}.`,
                              `Your account is linked as an F1 member of ${registeredResult.inviterName}, with +150 pts and ${registeredResult.promoCode} pre-applied.`
                            )
                          : t(
                              `Thẻ ROAR Club đã phát hành thành công kèm +150 điểm thưởng và mã ${registeredResult.promoCode} (-15%).`,
                              `Your ROAR Club card is active with +150 pts and ${registeredResult.promoCode} (-15%).`
                            )}
                      </p>
                    </div>
                  </div>

                  {registeredResult.card && <RoarMemberCardVisual card={registeredResult.card} showActions />}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                    <Link
                      to={localePath(registeredResult.promotionsUrl)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] transition-colors"
                    >
                      <Gift className="w-4 h-4 text-[#C6A667]" />
                      <span>{t('Mở Trang Ưu Đãi & Dùng Mã -15%', 'Open Promotions & Use -15%')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveMode('studio')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-bold hover:bg-[#00552B]/8 cursor-pointer transition-colors"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>{t('Lấy Mã QR Của Tôi Để Mời F1', 'Get My QR Code to Invite F1')}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                    <a
                      href={inviterZaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0068FF]/10 text-[#0068FF] text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('Nhắn Zalo người mời', 'Message on Zalo')}</span>
                    </a>
                    <a
                      href={inviterMessengerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0084FF]/10 text-[#0084FF] text-xs font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('Chat Messenger', 'Chat Messenger')}</span>
                    </a>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleQrRegister}
                  className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#202020]/8 dark:border-white/8">
                    <div>
                      <h2 className="font-serif text-xl font-bold">
                        {t('Kích Hoạt Thẻ Thành Viên ROAR Trong 15 Giây', 'Activate ROAR Membership in 15 Seconds')}
                      </h2>
                      <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                        {t('Nhận ngay thẻ số QR, 150 điểm thưởng và link ưu đãi -15% tự động.', 'Instant digital QR card, 150 points & automatic -15% promo link.')}
                      </p>
                    </div>
                    <CreditCard className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Họ và tên *', 'Full Name *')}</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t('VD: Nguyễn Minh Anh', 'e.g. Minh Anh Nguyen')}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Số điện thoại / Zalo *', 'Phone / Zalo *')}</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09xx xxx xxx"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Email (tùy chọn)', 'Email (optional)')}</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ban@domain.vn"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {t('Mật khẩu đăng nhập (tùy chọn)', 'Password (optional)')}
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('Tối thiểu 6 ký tự (hoặc để tự tạo)', 'Min 6 chars (auto if blank)')}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Gu cà phê yêu thích', 'Favorite Drink')}</label>
                      <select
                        value={favoriteDrink}
                        onChange={(e) => setFavoriteDrink(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      >
                        <option value="Phin Sữa Đá">Phin Sữa Đá</option>
                        <option value="Phin Đen Đậm">Phin Đen Đậm</option>
                        <option value="Espresso / Latte">Espresso / Latte</option>
                        <option value="Pour-Over Cầu Đất">Pour-Over Cầu Đất</option>
                        <option value="Cold Brew">Cold Brew</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Mã người giới thiệu (F1)', 'Referral Code (F1)')}</label>
                      <input
                        type="text"
                        value={referralInput}
                        onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                        placeholder={t('Tự động điền từ QR', 'Auto-filled from QR')}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 font-mono text-sm uppercase focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                  </div>

                  {/* Optional Neighbor Pass toggle */}
                  <div className="p-3.5 rounded-xl bg-[#00552B]/6 dark:bg-[#00552B]/20 border border-[#00552B]/15 space-y-2.5">
                    <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={issueNeighborCard}
                        onChange={(e) => setIssueNeighborCard(e.target.checked)}
                        className="accent-[#00552B] w-4 h-4"
                      />
                      <span>
                        {t(
                          'Phát hành kèm Thẻ Hàng Xóm ROAR (-12% & 0₫ ship cho cư dân/văn phòng gần quán)',
                          'Also issue ROAR Neighbor Pass (-12% & 0 VND local delivery)'
                        )}
                      </span>
                    </label>
                    {issueNeighborCard && (
                      <input
                        type="text"
                        value={neighborhoodArea}
                        onChange={(e) => setNeighborhoodArea(e.target.value)}
                        placeholder={t('Nhập tòa nhà / khu dân cư / phường (VD: Vinhomes Golden River, Q.1)', 'Building / neighborhood (e.g. Thao Dien, District 2)')}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                      />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={registering}
                    className="w-full py-3 rounded-xl bg-[#00552B] text-white text-sm font-bold hover:bg-[#003D25] transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-[#C6A667]" />
                    <span>
                      {registering
                        ? t('Đang phát hành thẻ & cộng điểm...', 'Activating card & bonus...')
                        : t('Kích Hoạt Thẻ Thành Viên & Nhận Ưu Đãi -15%', 'Activate ROAR Card & Claim -15%')}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* MEMBER VISUAL QR INVITE STUDIO */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Visual QR Poster Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#003D25] via-[#00512D] to-[#002515] border border-[#C6A667]/45 p-6 text-[#F8F5EF] shadow-xl space-y-5 text-center">
                <div className="space-y-1">
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C6A667] font-bold">
                    ROAR COFFEE® · VISUAL QR INVITE
                  </p>
                  <h2 className="font-serif text-2xl font-bold">
                    {user ? profile?.fullName || user.fullName : t('Đăng nhập để lấy QR F1 của riêng bạn', 'Sign in for your personal F1 QR')}
                  </h2>
                  <p className="text-xs font-mono text-[#F8F5EF]/75">
                    {myReferralCode ? `${t('MÃ F1:', 'F1 CODE:')} ${myReferralCode}` : t('Chế độ khách · Đăng nhập để gắn F1', 'Guest Preview · Sign in to track F1')}
                  </p>
                </div>

                {studioQrUrl && (
                  <div className="inline-block bg-white p-3.5 rounded-2xl shadow-lg">
                    <img src={studioQrUrl} alt="ROAR Visual QR Invite" className="w-48 h-48 sm:w-52 sm:h-52" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-xl bg-white/8 border border-white/12 py-2.5 px-3">
                    <p className="font-mono text-lg font-bold text-[#C6A667]">{profile?.f1Count ?? 0}</p>
                    <p className="text-[11px] text-[#F8F5EF]/75">{t('Thành viên F1 (6–10%)', 'F1 Direct (6–10%)')}</p>
                  </div>
                  <div className="rounded-xl bg-white/8 border border-white/12 py-2.5 px-3">
                    <p className="font-mono text-lg font-bold text-[#C6A667]">{profile?.f2Count ?? 0}</p>
                    <p className="text-[11px] text-[#F8F5EF]/75">{t('Thành viên F2 (2–3%)', 'F2 Network (2–3%)')}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={exportingPoster || !studioQrUrl}
                    onClick={handleDownloadQrPoster}
                    className="w-full py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold hover:bg-[#D8BB80] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Download className="w-4 h-4" />
                    <span>{exportingPoster ? t('Đang xuất ảnh PNG...', 'Exporting PNG...') : t('Tải Ảnh QR Gửi Zalo / Messenger (PNG)', 'Download QR Poster PNG')}</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInviteLink}
                      className="py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? t('Đã chép link', 'Copied') : t('Chép link QR', 'Copy Link')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t('Chia sẻ nhanh', 'Quick Share')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Zalo / Messenger Setup & 1-Tap Scripts */}
            <div className="lg:col-span-7 space-y-5">
              {!user ? (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
                  <h3 className="font-serif text-xl font-bold">
                    {t('Đăng nhập để gắn tuyến F1/F2 & cá nhân hóa Zalo/Messenger', 'Sign in to track F1/F2 commissions & customize Zalo/Messenger')}
                  </h3>
                  <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                    {t(
                      'Khi đã đăng nhập, mọi người quét mã QR của bạn sẽ tự động trở thành F1 trong tài khoản của bạn, được gửi link khuyến mãi ROARINVITE15 và nút kết bạn trực tiếp Zalo/Messenger của chính bạn.',
                      'When signed in, anyone scanning your QR automatically becomes your F1 referral, receives the ROARINVITE15 promotions link, and sees your direct Zalo/Messenger buttons.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      to={localePath('/account')}
                      className="px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25]"
                    >
                      {t('Đăng nhập / Tạo tài khoản ngay', 'Sign In / Create Account')}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveMode('join')}
                      className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      {t('Hoặc đăng ký nhanh tại đây', 'Or Quick-Register Here')}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveInviteProfile}
                  className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4"
                >
                  <div>
                    <h3 className="font-serif text-lg font-bold">
                      {t('Cấu Hình Kết Bạn Zalo / Messenger Trên Trang Mời', 'Personalize Your Zalo / Messenger Connect Buttons')}
                    </h3>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                      {t('Khi bạn bè quét QR của bạn, họ sẽ thấy lời nhắn và bấm kết bạn Zalo/Messenger với bạn chỉ bằng 1 chạm.', 'When friends scan your QR, they see your personal note and 1-tap Zalo/Messenger connect buttons.')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Số Zalo hoặc link zalo.me/...', 'Zalo Phone or zalo.me Link')}</label>
                      <input
                        type="text"
                        value={zaloContact}
                        onChange={(e) => setZaloContact(e.target.value)}
                        placeholder="0901234567 hoặc https://zalo.me/..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Username Messenger hoặc link m.me/...', 'Messenger Username or m.me Link')}</label>
                      <input
                        type="text"
                        value={messengerContact}
                        onChange={(e) => setMessengerContact(e.target.value)}
                        placeholder="yourname hoặc https://m.me/..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Lời mời gửi bạn bè (hiện trên màn hình quét QR)', 'Personal Invite Message')}</label>
                    <textarea
                      rows={2}
                      value={customNoteVi}
                      onChange={(e) => setCustomNoteVi(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? t('Đang lưu...', 'Saving...') : t('Lưu Thông Tin Kết Bạn QR', 'Save QR Invite Settings')}
                  </button>
                </form>
              )}

              {/* Ready-to-send Zalo / Messenger Promo Script */}
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold">
                    {t('Mẫu Tin Nhắn Gửi Zalo / Messenger Kèm Link Ưu Đãi', 'Ready-to-Send Zalo / Messenger Invite & Promo Message')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyZaloScript}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] cursor-pointer shrink-0"
                  >
                    {copiedScript ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedScript ? t('Đã chép tin nhắn', 'Copied') : t('Chép tin nhắn mẫu', 'Copy Script')}</span>
                  </button>
                </div>

                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-[#F8F5EF] dark:bg-[#0D1310] p-4 rounded-xl border border-[#202020]/8 dark:border-white/8 text-[#202020]/85 dark:text-[#F1EFEA]/85">
                  {zaloShareMessage}
                </pre>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Link
                    to={localePath('/promotions?promo=ROARINVITE15')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#00552B]/25 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B]/8"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t('Xem trang Ưu Đãi gửi kèm', 'Preview Promotions Link')}</span>
                  </Link>
                  <Link
                    to={localePath('/account')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold hover:border-[#00552B]"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t('Theo dõi tuyến F1/F2 & hoa hồng', 'Track F1/F2 Commissions')}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
