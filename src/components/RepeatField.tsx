import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { PRO_URL, usePro } from "../lib/pro";
import { DAY_CHAR_ZH, DAY_CODES, DAY_NAMES_ZH, type Freq, type Rule, describeRepeatZh, fromUntil, isSimpleRepeat, newRule, parseRule, storeRule, toUntil } from "../lib/rrule";
import { ProPill } from "./ProPill";

const SIMPLE_OPTIONS = [
  { value: "none", label: "不重复" },
  { value: "daily", label: "每天" },
  { value: "weekdays", label: "工作日" },
  { value: "weekly", label: "每周" },
  { value: "monthly", label: "每月" },
];

const ORDINALS = [
  { v: 1, label: "第 1 个" },
  { v: 2, label: "第 2 个" },
  { v: 3, label: "第 3 个" },
  { v: 4, label: "第 4 个" },
  { v: 5, label: "第 5 个" },
  { v: -1, label: "最后一个" },
];

type MonthMode = "day" | "nth" | "last";

function monthMode(r: Rule): MonthMode {
  if (r.byday.length) return "nth";
  return r.bymonthday === -1 ? "last" : "day";
}

interface Props {
  value: string;
  /** Needed to anchor "day of month" / default weekday for a new custom rule. */
  dueAt: number | null;
  onChange: (repeat: string) => void;
}

/** Repeat select (free values) plus the Pro "Custom…" builder: every N, weekdays, nth weekday, end after N / on a date. */
export function RepeatField({ value, dueAt, onChange }: Props) {
  const pro = usePro();
  const custom = !isSimpleRepeat(value);
  const [open, setOpen] = useState(custom);
  const rule = parseRule(value);
  const noDue = dueAt == null;

  const startRule = (): Rule => {
    const d = dueAt != null ? new Date(dueAt) : new Date();
    const r = newRule("WEEKLY");
    r.interval = 2;
    r.byday = [{ ord: null, day: (d.getDay() + 6) % 7 }];
    return r;
  };

  const set = (patch: Partial<Rule>) => {
    const base = rule ?? startRule();
    onChange(storeRule({ ...base, ...patch }));
  };

  const onSelect = (v: string) => {
    if (v === "custom") {
      if (!pro) {
        void openUrl(PRO_URL).catch(() => {});
        return;
      }
      setOpen(true);
      if (isSimpleRepeat(value)) onChange(storeRule(rule ?? startRule()));
      return;
    }
    setOpen(false);
    onChange(v);
  };

  const r = rule ?? startRule();
  const locked = !pro;
  const mode = monthMode(r);
  const selectValue = custom || open ? "custom" : value;
  const toggleDay = (day: number) => {
    const has = r.byday.some((b) => b.day === day);
    let byday = has ? r.byday.filter((b) => b.day !== day) : [...r.byday, { ord: null, day }];
    if (byday.length === 0) byday = r.byday; // keep at least one day
    set({ byday: [...byday].sort((a, b) => a.day - b.day) });
  };
  const setFreq = (freq: Freq) => {
    const dow = r.byday[0]?.day ?? (new Date(dueAt ?? Date.now()).getDay() + 6) % 7;
    set({
      freq,
      byday: freq === "WEEKLY" ? [{ ord: null, day: dow }] : [],
      bymonthday: null,
    });
  };
  const setMonthMode = (m: MonthMode) => {
    const dow = r.byday[0]?.day ?? (new Date(dueAt ?? Date.now()).getDay() + 6) % 7;
    if (m === "nth") set({ byday: [{ ord: r.byday[0]?.ord ?? 1, day: dow }], bymonthday: null });
    else if (m === "last") set({ byday: [], bymonthday: -1 });
    else set({ byday: [], bymonthday: null });
  };
  const endKind = r.count !== null ? "count" : r.until ? "until" : "never";

  return (
    <div className="repeat-field">
      <div className="ed-field">
        <span className="ed-label">
          重复 {!pro && <ProPill title="自定义循环规则属于 Styky Pro 功能" />}
        </span>
        <select
          className="ed-input"
          value={selectValue}
          disabled={noDue}
          title={noDue ? "请先设置截止时间再配置重复" : undefined}
          onChange={(e) => onSelect(e.target.value)}
          aria-label="重复"
        >
          {SIMPLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          <option value="custom">{custom ? `自定义：${describeRepeatZh(value)}` : "自定义…"}</option>
        </select>
      </div>

      {(open || custom) && !noDue && (
        <div className={`repeat-builder${locked ? " locked" : ""}`} aria-label="自定义重复规则">
          <div className="rb-row">
            <span>每</span>
            <input
              className="ed-input rb-num"
              type="number"
              min={1}
              max={99}
              value={r.interval}
              disabled={locked}
              aria-label="重复间隔"
              onChange={(e) => set({ interval: Math.min(99, Math.max(1, Number(e.target.value) || 1)) })}
            />
            <select className="ed-input" value={r.freq} disabled={locked} aria-label="重复单位" onChange={(e) => setFreq(e.target.value as Freq)}>
              <option value="DAILY">天</option>
              <option value="WEEKLY">周</option>
              <option value="MONTHLY">个月</option>
            </select>
          </div>

          {r.freq === "WEEKLY" && (
            <div className="rb-days" role="group" aria-label="星期">
              {DAY_CODES.map((c, i) => {
                const on = r.byday.some((b) => b.day === i);
                return (
                  <button
                    key={c}
                    type="button"
                    className={`rb-day${on ? " on" : ""}`}
                    aria-pressed={on}
                    aria-label={DAY_NAMES_ZH[i]}
                    disabled={locked}
                    onClick={() => toggleDay(i)}
                  >
                    {DAY_CHAR_ZH[i]}
                  </button>
                );
              })}
            </div>
          )}

          {r.freq === "MONTHLY" && (
            <div className="rb-row">
              <select className="ed-input" value={mode} disabled={locked} aria-label="按月重复方式" onChange={(e) => setMonthMode(e.target.value as MonthMode)}>
                <option value="day">每月同一天</option>
                <option value="nth">每月第 N 个星期几</option>
                <option value="last">每月最后一天</option>
              </select>
              {mode === "nth" && (
                <>
                  <select
                    className="ed-input"
                    value={r.byday[0]?.ord ?? 1}
                    disabled={locked}
                    aria-label="第几个"
                    onChange={(e) => set({ byday: [{ ord: Number(e.target.value), day: r.byday[0]?.day ?? 0 }] })}
                  >
                    {ORDINALS.map((o) => (
                      <option key={o.v} value={o.v}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="ed-input"
                    value={r.byday[0]?.day ?? 0}
                    disabled={locked}
                    aria-label="星期几"
                    onChange={(e) => set({ byday: [{ ord: r.byday[0]?.ord ?? 1, day: Number(e.target.value) }] })}
                  >
                    {DAY_NAMES_ZH.map((n, i) => (
                      <option key={n} value={i}>
                        {n}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          )}

          <div className="rb-row">
            <span>结束</span>
            <select
              className="ed-input"
              value={endKind}
              disabled={locked}
              aria-label="结束条件"
              onChange={(e) => {
                const k = e.target.value;
                if (k === "never") set({ count: null, until: null });
                else if (k === "count") set({ count: 5, until: null });
                else set({ count: null, until: toUntil(new Date((dueAt ?? Date.now()) + 90 * 86_400_000)) });
              }}
            >
              <option value="never">永不</option>
              <option value="count">重复指定次数后</option>
              <option value="until">在指定日期</option>
            </select>
            {endKind === "count" && (
              <input
                className="ed-input rb-num"
                type="number"
                min={1}
                max={999}
                value={r.count ?? 1}
                disabled={locked}
                aria-label="重复次数"
                onChange={(e) => set({ count: Math.min(999, Math.max(1, Number(e.target.value) || 1)) })}
              />
            )}
            {endKind === "until" && r.until && (
              <input
                className="ed-input"
                type="date"
                value={fromUntil(r.until)}
                disabled={locked}
                aria-label="截至日期"
                onChange={(e) => e.target.value && set({ until: e.target.value.replace(/-/g, "") })}
              />
            )}
          </div>
          <p className="rb-summary">{describeRepeatZh(value)}</p>
        </div>
      )}
    </div>
  );
}
