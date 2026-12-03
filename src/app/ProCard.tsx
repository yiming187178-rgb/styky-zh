import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api } from "../lib/api";
import { PRO_URL, useLicense } from "../lib/pro";

const BENEFITS = [
  "高级循环规则：每两周、每周一/三/五、每月最后一个周五、重复 N 次后结束",
  "持续提醒：开启后将反复弹窗通知，直到你完成或推迟",
  "提前预警：在截止时间前提前发送提醒通知",
  "个性化外观：自定义色调、透明度、紧凑密度、强调色及便利贴皮肤",
];

/** Settings → Styky Pro: benefits, a link to the Pro page, key entry, activated state. Honor system: the free tier stays complete. */
export function ProCard() {
  const lic = useLicense();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (!lic) return null;
  const owned = lic.state === "active" || lic.state === "dev";

  const activate = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.licenseActivate(key);
      setKey("");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setNote(null);
    try {
      const freed = await api.licenseRemove();
      setNote(freed ? "已移除许可证，并已释放该设备的激活名额。" : "已从本机移除许可证。当前处于离线状态，激活名额尚未在线释放，可前往购买回执页面手动释放。");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="group" id="pro-card">
      <h2>Styky Pro</h2>
      <div className="card pro-card">
        {owned ? (
          <div className="pro-body">
            <div className="pro-head">
              <span className="pro-badge" aria-label="Pro 已解锁">
                <span aria-hidden>♥</span> Pro
              </span>
              <span className="muted">
                {lic.state === "dev"
                  ? "自编译版已默认解锁全部 Pro 功能"
                  : lic.customer
                    ? `感谢你的支持，${lic.customer}！`
                    : "感谢你对 Styky 的支持！"}
              </span>
            </div>
            {lic.keyHint && <p className="muted small">许可证 {lic.keyHint}</p>}
            {lic.state !== "dev" && (
              <div className="pro-actions">
                <button className="btn" disabled={busy} onClick={() => void remove()}>
                  移除许可证
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="pro-body">
            <p className="pro-lede">
              Styky 免费版功能完整且永久免费。Pro 为一次性买断解锁，提供进阶效率功能并支持项目持续开发。
            </p>
            <ul className="pro-benefits">
              {BENEFITS.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <div className="pro-actions">
              <button className="btn" onClick={() => void openUrl(PRO_URL).catch(() => {})}>
                获取 Pro
              </button>
            </div>
            <form
              className="pro-key"
              onSubmit={(e) => {
                e.preventDefault();
                if (key.trim() && !busy) void activate();
              }}
            >
              <input
                type="text"
                value={key}
                spellCheck={false}
                autoComplete="off"
                placeholder="粘贴你的许可证密钥"
                aria-label="许可证密钥"
                onChange={(e) => setKey(e.target.value)}
              />
              <button className="btn" type="submit" disabled={busy || !key.trim()}>
                {busy ? "验证中…" : "激活"}
              </button>
            </form>
            <p className="muted small">点击“激活”时仅联网校验一次；离线状态下输入符合格式的密钥即可直接生效。</p>
          </div>
        )}
        {error && (
          <p className="inline-error pro-msg" role="alert">
            {error}
          </p>
        )}
        {note && <p className="muted small pro-msg">{note}</p>}
      </div>
    </section>
  );
}
