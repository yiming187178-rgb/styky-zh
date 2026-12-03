import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ProPill } from "../components/ProPill";
import { usePro } from "../lib/pro";

interface Snippet {
  id: string;
  title: string;
  hint: string;
  code: string;
}

const SNIPPETS: Snippet[] = [
  {
    id: "claude-desktop",
    title: "Claude Desktop",
    hint: "添加到 claude_desktop_config.json（设置 → 开发者 → 编辑配置），保存后重启 Claude。",
    code: `{
  "mcpServers": {
    "styky": {
      "command": "styky",
      "args": ["mcp"]
    }
  }
}`,
  },
  {
    id: "claude-code",
    title: "Claude Code",
    hint: "在终端中运行一次即可。",
    code: "claude mcp add styky -- styky mcp",
  },
  {
    id: "other",
    title: "其他 MCP 客户端（Cursor、VS Code 等）",
    hint: "适用于任意支持启动本地 stdio MCP 服务的客户端：命令填 `styky`，参数填 `mcp`。目前网页版 ChatGPT 仅支持远程（HTTPS）MCP 服务，暂无法直接连接本地服务。",
    code: `{
  "styky": { "type": "stdio", "command": "styky", "args": ["mcp"] }
}`,
  },
];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Settings → Connect AI: copy-paste MCP setup. The server is the `styky` CLI that ships with the app. */
export function ConnectAI() {
  const pro = usePro();
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    const check = () => void api.apiStatus().then(setApiError).catch(() => {});
    check();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, []);

  const onCopy = async (s: Snippet) => {
    const ok = await copy(s.code);
    setFailed(!ok);
    setCopied(ok ? s.id : null);
    window.setTimeout(() => setCopied((c) => (c === s.id ? null : c)), 1800);
  };

  return (
    <section className="group" id="connect-ai">
      <h2>连接 AI（MCP）</h2>
      <div className="card">
        <div className="ai-body">
          <p className="ai-lede">
            让 Claude 或任意 MCP 客户端直接添加与读取你的提醒，例如：“提醒我周五轮换密钥”。连接器即随应用安装的{" "}
            <code>styky</code> 命令行工具，使用时需保持 Styky 正在运行。
          </p>
          {apiError && (
            <p className="inline-error" role="alert">
              本地 API 不可用：{apiError}。在修复前，styky 命令和 MCP 客户端将无法连接 Styky（可能有其他程序占用了 Styky 管道，请重启 Styky 或相关程序）。
            </p>
          )}
          {SNIPPETS.map((s) => (
            <div className="snippet" key={s.id}>
              <div className="snippet-head">
                <strong>{s.title}</strong>
                <button className="btn" onClick={() => void onCopy(s)}>
                  {copied === s.id ? "已复制" : "复制"}
                </button>
              </div>
              <pre>{s.code}</pre>
              <p className="muted small">{s.hint}</p>
            </div>
          ))}
          {failed && <p className="inline-error">无法自动复制，请手动选中文本并按 Ctrl+C。</p>}
          <p className="muted small ai-tier">
            所有命令和 MCP 工具均免费使用。{" "}
            {pro ? "高级循环规则已解锁。" : <>高级循环规则（如“每两周”）需要 Styky Pro <ProPill /></>}
          </p>
        </div>
      </div>
    </section>
  );
}
