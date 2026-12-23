import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Lock,
  KeyRound,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
} from 'lucide-react';
import authService from '@/services/authService';

const RESEND_COOLDOWN_SECONDS = 60;
const CODE_VALIDITY_MS = 10 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  'w-full py-3 text-sm bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C5A880]/50 focus:border-[#C5A880] focus:bg-white transition-all text-[#121212]';

const getRemainingSeconds = (lastSentAt, nowMs) => {
  if (!lastSentAt) return 0;
  const elapsed = Math.floor((nowMs - lastSentAt) / 1000);
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed);
};

export default function PasswordResetPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [step, setStep] = useState('request'); // 'request' | 'verify'
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loadingRequest, setLoadingRequest] = useState(false);
  const [loadingReset, setLoadingReset] = useState(false);

  // Track last request timestamp per normalized email so switching back never fakes a new send.
  const [lastRequestedByEmail, setLastRequestedByEmail] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const navigate = useNavigate();

  const normalizedEmail = email.trim().toLowerCase();
  const lastSentAt = lastRequestedByEmail[normalizedEmail];
  const cooldownSeconds = getRemainingSeconds(lastSentAt, nowMs);
  const codeMayBeExpired = Boolean(lastSentAt && nowMs - lastSentAt >= CODE_VALIDITY_MS);

  useEffect(() => {
    if (step !== 'verify' || !lastSentAt || codeMayBeExpired) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, lastSentAt, codeMayBeExpired]);

  const sendResetRequest = async ({ isResend = false } = {}) => {
    setError('');
    setMessage('');

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    const key = trimmedEmail.toLowerCase();
    const currentNow = Date.now();
    const remaining = getRemainingSeconds(lastRequestedByEmail[key], currentNow);

    if (remaining > 0) {
      setNowMs(currentNow);
      setStep('verify');
      setMessage(
        `Yêu cầu trước đó đang trong thời gian chờ. Chưa gửi mã mới — vui lòng chờ ${remaining} giây trước khi gửi lại hoặc kiểm tra hộp thư (kể cả thư rác).`
      );
      return;
    }

    setLoadingRequest(true);
    try {
      const result = await authService.requestPasswordReset(trimmedEmail);
      const sentAt = Date.now();
      setLastRequestedByEmail((prev) => ({ ...prev, [key]: sentAt }));
      setNowMs(sentAt);
      setCode('');
      setStep('verify');
      setMessage(
        isResend
          ? 'Yêu cầu gửi lại đã được tiếp nhận. Nếu email tồn tại trong hệ thống, mã mới sẽ được gửi đến hộp thư của bạn.'
          : result?.message ||
            'Nếu email tồn tại trong hệ thống, mã xác minh 6 chữ số sẽ được gửi đến hộp thư của bạn.'
      );
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          'Không thể kết nối máy chủ để gửi yêu cầu. Vui lòng thử lại sau.'
      );
    } finally {
      setLoadingRequest(false);
    }
  };

  const handleRequestSubmit = async (event) => {
    event.preventDefault();
    await sendResetRequest({ isResend: false });
  };

  const handleResend = async () => {
    if (cooldownSeconds > 0 || loadingRequest || loadingReset) return;
    await sendResetRequest({ isResend: true });
  };

  const handleResetSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const trimmedEmail = email.trim();
    const cleanCode = code.trim();

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Vui lòng nhập đầy đủ mã xác minh gồm 6 chữ số.');
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      setError('Mật khẩu mới cần có từ 6 đến 100 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoadingReset(true);
    try {
      const result = await authService.resetPassword({
        email: trimmedEmail,
        code: cleanCode,
        newPassword,
      });
      navigate('/login', {
        replace: true,
        state: {
          message:
            result?.message ||
            'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
        },
      });
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          (e?.response
            ? 'Mã xác minh không hợp lệ, đã hết hạn hoặc vượt quá 5 lần nhập sai.'
            : 'Không thể kết nối máy chủ. Mật khẩu chưa được xác nhận thay đổi; vui lòng thử lại.')
      );
    } finally {
      setLoadingReset(false);
    }
  };

  return (
    <main className="max-w-md mx-auto py-8 sm:py-14 px-2 sm:px-4">
      <section className="bg-white border border-[#E4E4E7] rounded-3xl p-6 sm:p-9 shadow-sm space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#71717A] hover:text-[#121212] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại đăng nhập</span>
        </Link>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C5A880]">
              Bespoke Atelier
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F4F4F5] text-[#71717A]">
              {step === 'request' ? 'Bước 1 / 2' : 'Bước 2 / 2'}
            </span>
          </div>
          <h1 className="text-2xl font-serif text-[#121212]">Đặt lại mật khẩu</h1>
          <p className="text-xs sm:text-sm text-[#71717A] leading-relaxed">
            {step === 'request'
              ? 'Nhập email tài khoản để nhận mã xác minh 6 chữ số (mã mặc định có hiệu lực 10 phút).'
              : 'Nhập mã xác minh từ email và tạo mật khẩu mới cho tài khoản của bạn.'}
          </p>
        </div>

        {message && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Email tài khoản
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  className={`${inputClass} pl-10 pr-4`}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={150}
                  placeholder="ten@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loadingRequest}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#121212] text-white py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider hover:bg-[#C5A880] hover:text-[#121212] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loadingRequest ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang gửi yêu cầu...</span>
                </>
              ) : (
                <span>Gửi mã xác minh</span>
              )}
            </button>

            <p className="text-[11px] text-[#71717A] text-center leading-relaxed">
              Nếu không thấy email sau khi gửi, vui lòng kiểm tra thư mục Spam/Quảng cáo.
            </p>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            {codeMayBeExpired && (
              <p role="status" className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs">
                Đã hơn 10 phút kể từ yêu cầu gần nhất. Mã có thể đã hết hạn; hãy gửi lại mã trước khi đặt mật khẩu mới.
              </p>
            )}
            <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-[#71717A] block text-[10px] uppercase tracking-wider">
                  Email nhận mã
                </span>
                <strong className="text-[#121212] truncate block">{email.trim()}</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setCode('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setError('');
                  setMessage('');
                }}
                className="text-[11px] font-semibold text-[#C5A880] hover:text-[#8F7249] whitespace-nowrap cursor-pointer"
              >
                Đổi email
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Mã xác minh 6 chữ số
              </span>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  className={`${inputClass} pl-10 pr-4 font-mono tracking-[0.3em] text-center text-base`}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="000000"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>
              <span className="flex items-center gap-1.5 text-[11px] text-[#71717A]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Mã hết hạn sau 10 phút, tối đa 5 lần nhập sai.</span>
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Mật khẩu mới
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  className={`${inputClass} pl-10 pr-11`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={100}
                  placeholder="Ít nhất 6 ký tự"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="p-2 text-[#71717A] hover:text-[#121212] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Xác nhận mật khẩu mới
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  className={`${inputClass} pl-10 pr-4`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={100}
                  placeholder="Nhập lại mật khẩu mới"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loadingReset || loadingRequest}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#121212] text-white py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider hover:bg-[#C5A880] hover:text-[#121212] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loadingReset ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang cập nhật mật khẩu...</span>
                </>
              ) : (
                <span>Đặt lại mật khẩu</span>
              )}
            </button>

            <div className="pt-2 border-t border-[#E4E4E7] flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleResend}
                disabled={cooldownSeconds > 0 || loadingRequest || loadingReset}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-white text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5] disabled:text-[#A1A1AA] disabled:bg-[#FAFAFA] disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {loadingRequest ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang gửi yêu cầu...</span>
                  </>
                ) : cooldownSeconds > 0 ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Gửi lại mã sau {cooldownSeconds} giây</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Gửi lại mã xác minh</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-[#71717A] text-center leading-relaxed">
                Hệ thống giới hạn gửi lại tối thiểu 60 giây giữa mỗi lần yêu cầu. Việc gửi email thực
                tế phụ thuộc cấu hình mail của môi trường triển khai.
              </p>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
