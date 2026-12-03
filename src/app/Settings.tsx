import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { check } from "@tauri-apps/plugin-updater";
import type { Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { motion } from "motion/react";
import { api } from "../lib/api";
import { applyThemeMode, initTheme } from "../lib/theme";
import { pressSpring } from "../lib/motion";
import { keyToAccelerator, prettyHotkey } from "../lib/hotkey";
import { ProCard } from "./ProCard";
import { ConnectAI } from "./ConnectAI";
import { ProPill } from "../components/ProPill";
import { usePro } from "../lib/pro";
import { NETWORK_STATEMENT_ZH } from "../lib/network";
import { readProTheme, THEME_KEYS } from "../lib/proTheme";
import "./Settings.css";

const THEMES = [
  { id: "system", label: "跟随系统" },
  { id: "light", label: "浅色" },
  { id: "dark", label: "深色" },
];
const SNOOZES = [
  { id: "10m", label: "10 分钟" },
  { id: "1h", label: "1 小时" },
  { id: "evening", label: "今晚 (18:00)" },
  { id: "tomorrow", label: "明天 (09:00)" },
];
const NAG_MINUTES = [
  { id: "5", label: "5 分钟" },
  { id: "10", label: "10 分钟" },
  { id: "15", label: "15 分钟" },
  { id: "30", label: "30 分钟" },
  { id: "60", label: "1 小时" },
];
const CLEAR_DAYS = [
  { id: "0", label: "从不" },
  { id: "1", label: "1 天后" },
  { id: "3", label: "3 天后" },
  { id: "7", label: "7 天后" },
  { id: "14", label: "14 天后" },
  { id: "30", label: "30 天后" },
];

function Group({ title, children, footer }: { title?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="group">
      {title && <h2>{title}</h2>}
      <div className="card">{children}</div>
      {footer && <p className="footer">{footer}</p>}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <div className="row-label">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <div className="row-control">{children}</div>
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: { id: string; label: string }[];
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          className={value === o.id ? "on" : ""}
          onClick={() => onChange(o.id)}
        >
          {value === o.id && <motion.span layoutId={`seg-${label}`} className="seg-pill" transition={pressSpring} />}
          <span className="seg-text">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch${checked ? " on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <motion.span className="knob" layout transition={pressSpring} />
    </button>
  );
}

function HotkeyRecorder({
  value,
  startupError,
  onSaved,
}: {
  value: string;
  startupError: string | null;
  onSaved: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const finish = useCallback(
    async (accel: string) => {
      setRecording(false);
      try {
        await api.setQuickaddHotkey(accel);
        setError(null);
        onSaved();
      } catch (e) {
        setError(String(e));
      }
    },
    [onSaved],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      setRecording(false);
      return;
    }
    const r = keyToAccelerator(e.nativeEvent);
    if (r.kind === "partial") return;
    if (r.kind === "invalid") {
      setError(r.reason);
      setRecording(false);
      return;
    }
    void finish(r.accelerator);
  };

  const shown = error ?? startupError;
  return (
    <div className="hotkey">
      <button
        ref={btn}
        className={`hotkey-btn${recording ? " rec" : ""}${shown ? " bad" : ""}`}
        onClick={() => {
          setError(null);
          setRecording((r) => !r);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setRecording(false)}
        aria-label="快速添加快捷键"
      >
        {recording ? "请按下快捷键…" : prettyHotkey(value)}
      </button>
      {shown && (
        <p className="inline-error" role="alert">
          {shown}
        </p>
      )}
    </div>
  );
}

type UpdateState =
  | { s: "idle" }
  | { s: "checking" }
  | { s: "current" }
  | { s: "available"; update: Update }
  | { s: "installing" }
  | { s: "error"; msg: string };

export default function Settings() {
  const pro = usePro();
  const [accentNow, setAccentNow] = useState("#0a84ff");
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [autostart, setAutostart] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [store, setStore] = useState(false);
  const [hotkeyErr, setHotkeyErr] = useState<string | null>(null);
  const [version, setVersion] = useState("");
  const [note, setNote] = useState("");
  const [upd, setUpd] = useState<UpdateState>({ s: "idle" });

  const load = useCallback(async () => {
    const [s, a, h, b] = await Promise.all([api.getSettings(), api.getAutostart(), api.quickaddHotkeyError(), api.autostartBlocked()]);
    setSettings(s);
    setAutostart(a);
    setBlocked(b);
    setHotkeyErr(h);
  }, []);

  useEffect(() => {
    let off: (() => void) | undefined;
    let dead = false;
    void initTheme().then((u) => (dead ? u() : (off = u)));
    void load();
    void api.getAccent().then(setAccentNow).catch(() => {});
    void getVersion().then(setVersion);
    void api.isStore().then(setStore);
    const ev = listen("settings-changed", () => void load());
    const pro = listen("open-pro-card", () => {
      const el = document.getElementById("pro-card");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      el?.classList.remove("flash");
      void el?.offsetWidth;
      el?.classList.add("flash");
    });
    // The autostart toggle can also change in the tray; refresh when we regain focus.
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) void getCurrentWindow().hide();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      dead = true;
      off?.();
      void ev.then((u) => u());
      void pro.then((u) => u());
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("keydown", onKey);
    };
  }, [load]);

  const theme = readProTheme(settings);

  const set = async (key: string, value: string) => {
    setSettings((s) => ({ ...s, [key]: value }));
    if (key === "theme") applyThemeMode(value);
    try {
      await api.setSetting(key, value);
    } catch (e) {
      setNote(`保存失败：${String(e)}`);
    }
  };

  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote((n) => (n === msg ? "" : n)), 4000);
  };

  const doExport = async () => {
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const path = await save({
        defaultPath: `styky-export-${stamp}.json`,
        filters: [{ name: "Styky 备份文件", extensions: ["json"] }],
      });
      if (!path) return;
      const n = await api.exportJson(path);
      flash(`已导出 ${n} 条提醒。`);
    } catch (e) {
      flash(`导出失败：${String(e)}`);
    }
  };

  const doImport = async (mode: "merge" | "replace") => {
    try {
      const path = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "Styky 备份文件", extensions: ["json"] }],
      });
      if (!path || Array.isArray(path)) return;
      if (mode === "replace") {
        const ok = await ask("此操作将使用导入文件的内容替换当前所有提醒。", {
          title: "确认替换全部数据？",
          kind: "warning",
          okLabel: "替换",
          cancelLabel: "取消",
        });
        if (!ok) return;
      }
      const r = await api.importJson(path, mode);
      flash(
        mode === "replace"
          ? `已导入 ${r.added} 条提醒。`
          : `导入完成：新增 ${r.added} 条，更新 ${r.updated} 条，未变化 ${r.skipped} 条。`,
      );
    } catch (e) {
      flash(`导入失败：${String(e)}`);
    }
  };

  const checkUpdates = async () => {
    setUpd({ s: "checking" });
    try {
      const u = await check();
      setUpd(u ? { s: "available", update: u } : { s: "current" });
    } catch {
      // Placeholder endpoint, offline or a malformed manifest: never show a raw error.
      setUpd({
        s: "error",
        msg: "无法检查更新：尚未配置更新服务器，或当前处于离线状态。",
      });
    }
  };

  const install = async () => {
    if (upd.s !== "available") return;
    const u = upd.update;
    setUpd({ s: "installing" });
    try {
      await u.downloadAndInstall();
      await relaunch();
    } catch {
      setUpd({ s: "error", msg: "安装更新失败，请稍后重试。" });
    }
  };

  const updText =
    upd.s === "checking"
      ? "正在检查更新…"
      : upd.s === "current"
        ? "当前已是最新版本。"
        : upd.s === "available"
          ? `发现新版本 ${upd.update.version}。`
          : upd.s === "installing"
            ? "正在下载并安装更新…"
            : upd.s === "error"
              ? upd.msg
              : "";

  return (
    <div className="settings">
      <div className="scroll">
        <ProCard />

        <Group title="外观">
          <Row label="主题">
            <Segmented
              label="主题"
              value={settings.theme ?? "system"}
              options={THEMES}
              onChange={(v) => void set("theme", v)}
            />
          </Row>
        </Group>

        <Group
          title="面板外观"
          footer={
            pro ? (
              "色调、透明度、紧凑度、强调色和字号将同时应用于主面板与快速添加栏。"
            ) : (
              <>
                使用 Styky Pro 自定义面板外观 <ProPill />
              </>
            )
          }
        >
          <Row label="皮肤">
            <span className={pro ? "" : "locked"}>
              <Segmented
                label="皮肤"
                value={theme.skin}
                options={[
                  { id: "none", label: "毛玻璃" },
                  { id: "sticky", label: "便利贴" },
                ]}
                onChange={(v) => void set("theme_skin", v)}
              />
            </span>
          </Row>
          <Row label="色调" hint={theme.skin === "sticky" ? "便利贴皮肤使用专属纸张底色" : undefined}>
            <span className={`row-inline${pro && theme.skin !== "sticky" ? "" : " locked"}`}>
              <input
                type="color"
                className="swatch"
                aria-label="面板色调"
                value={theme.tint || "#ffffff"}
                onChange={(e) => void set("theme_tint", e.target.value)}
              />
              {theme.tint && (
                <button className="btn" onClick={() => void set("theme_tint", "")}>
                  重置
                </button>
              )}
            </span>
          </Row>
          <Row label="透明度" hint={theme.opacity === null ? "默认" : `不透明度 ${Math.round(theme.opacity * 100)}%`}>
            <span className={`row-inline${pro ? "" : " locked"}`}>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                aria-label="面板不透明度"
                value={Math.round((theme.opacity ?? 0.55) * 100)}
                onChange={(e) => void set("theme_opacity", String(Number(e.target.value) / 100))}
              />
              {theme.opacity !== null && (
                <button className="btn" onClick={() => void set("theme_opacity", "")}>
                  重置
                </button>
              )}
            </span>
          </Row>
          <Row label="布局密度">
            <span className={pro ? "" : "locked"}>
              <Segmented
                label="布局密度"
                value={theme.density}
                options={[
                  { id: "comfortable", label: "舒适" },
                  { id: "compact", label: "紧凑" },
                ]}
                onChange={(v) => void set("theme_density", v)}
              />
            </span>
          </Row>
          <Row label="字体大小">
            <span className={pro ? "" : "locked"}>
              <Segmented
                label="字体大小"
                value={theme.font}
                options={[
                  { id: "small", label: "小" },
                  { id: "medium", label: "中" },
                  { id: "large", label: "大" },
                ]}
                onChange={(v) => void set("theme_font", v)}
              />
            </span>
          </Row>
          <Row label="强调色" hint={theme.accent ? undefined : "跟随 Windows 系统"}>
            <span className={`row-inline${pro ? "" : " locked"}`}>
              <input
                type="color"
                className="swatch"
                aria-label="强调色"
                value={theme.accent || accentNow}
                onChange={(e) => void set("theme_accent", e.target.value)}
              />
              {theme.accent && (
                <button className="btn" onClick={() => void set("theme_accent", "")}>
                  使用系统强调色
                </button>
              )}
            </span>
          </Row>
          {pro && THEME_KEYS.some((k) => settings[k]) && (
            <Row label="重置外观">
              <button className="btn" onClick={() => void Promise.all(THEME_KEYS.map((k) => set(k, "")))}>
                全部重置
              </button>
            </Row>
          )}
        </Group>

        <Group title="通用" footer="在 Windows 任意界面按下此快捷键即可呼出快速添加栏。">
          <Row label="快速添加快捷键">
            <HotkeyRecorder
              value={settings.quickadd_hotkey ?? "Ctrl+Alt+N"}
              startupError={hotkeyErr}
              onSaved={() => void load()}
            />
          </Row>
          <Row label="开机自启动" hint={blocked ? "已在“任务管理器 > 启动应用”中禁用，请前往该处重新开启。" : undefined}>
            <Switch label="开机自启动" checked={autostart} onChange={async (v) => { setAutostart(await api.setAutostart(v)); setBlocked(await api.autostartBlocked()); }} />
          </Row>
        </Group>

        <Group title="提醒">
          <Row label="默认稍后提醒" hint="通知弹窗中的默认延后时长">
            <select
              value={settings.default_snooze ?? "10m"}
              onChange={(e) => void set("default_snooze", e.target.value)}
              aria-label="默认稍后提醒"
            >
              {SNOOZES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </Row>
          <Row label="自动清理已完成" hint="自动删除已完成的旧提醒">
            <select
              value={settings.autoclear_days ?? "7"}
              onChange={(e) => void set("autoclear_days", e.target.value)}
              aria-label="自动清理已完成"
            >
              {CLEAR_DAYS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </Row>
        </Group>

        <ConnectAI />

        <Group
          title="持续提醒"
          footer="在提醒编辑器中开启“持续提醒”后，未完成或未推迟前将反复弹窗通知（默认关闭，任意优先级均可开启）。"
        >
          <Row label="重复提醒间隔" hint={pro ? undefined : "Styky Pro"}>
            <span className="row-inline">
              {!pro && <ProPill />}
              <select
                value={settings.escalation_minutes ?? "10"}
                disabled={!pro}
                onChange={(e) => void set("escalation_minutes", e.target.value)}
                aria-label="重复提醒间隔"
              >
                {NAG_MINUTES.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </span>
          </Row>
          <Row label="提醒时置顶面板" hint="每次重复提醒时将主面板置于前台">
            <span className="row-inline">
              {!pro && <ProPill />}
              <span className={pro ? "" : "locked"}>
                <Switch
                  label="重复提醒时置顶面板"
                  checked={pro && settings.escalation_bring_forward === "1"}
                  onChange={(v) => pro && void set("escalation_bring_forward", v ? "1" : "0")}
                />
              </span>
            </span>
          </Row>
        </Group>

        <Group title="数据" footer={note || "导出文件为纯 JSON 格式；“覆盖替换”操作将覆盖现有全部数据。"}>
          <Row label="导出数据">
            <button className="btn" onClick={() => void doExport()}>
              导出…
            </button>
          </Row>
          <Row label="导入数据">
            <button className="btn" onClick={() => void doImport("merge")}>
              合并导入…
            </button>
          </Row>
          <Row label="从备份恢复">
            <button className="btn" onClick={() => void doImport("replace")}>
              覆盖替换…
            </button>
          </Row>
        </Group>

        <Group
          title="关于"
          footer={
            <>
              {!store && updText ? (
                <>
                  {updText}
                  <br />
                </>
              ) : null}
              {NETWORK_STATEMENT_ZH}
            </>
          }
        >
          <Row label="Styky">
            <span className="muted tnum">版本 {version}</span>
          </Row>
          {!store && <Row label="软件更新">
            {upd.s === "available" ? (
              <button className="btn primary" onClick={() => void install()}>
                安装并重启
              </button>
            ) : (
              <button
                className="btn"
                disabled={upd.s === "checking" || upd.s === "installing"}
                onClick={() => void checkUpdates()}
              >
                检查更新
              </button>
            )}
          </Row>}
        </Group>
      </div>
    </div>
  );
}
