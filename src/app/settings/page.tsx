"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type PiStatus = {
  agentDir: string;
  hasAnyAuth: boolean;
  availableModelCount: number;
  defaultProvider?: string;
  defaultModel?: string;
  defaultThinkingLevel?: string;
  skills: Array<{ name: string; description: string; source: string }>;
  modelConfigError?: string | null;
  settingsErrors?: string[];
};

type PiSettings = { defaultProvider: string; defaultModel: string; defaultThinkingLevel: string };

type Model = { id: string; name?: string; provider: string; reasoning?: boolean };

export default function SettingsPage() {
  const [status, setStatus] = useState<PiStatus | null>(null);
  const [settings, setSettings] = useState<PiSettings>({ defaultProvider: "", defaultModel: "", defaultThinkingLevel: "medium" });
  const [models, setModels] = useState<Model[]>([]);
  const [modelsPreview, setModelsPreview] = useState("");
  const [modelsRaw, setModelsRaw] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  async function load() {
    const [statusRes, settingsRes, modelsRes, configRes] = await Promise.all([
      fetch("/api/pi/status"),
      fetch("/api/pi/settings"),
      fetch("/api/pi/models"),
      fetch("/api/pi/models-config"),
    ]);
    if (statusRes.ok) setStatus(await statusRes.json());
    if (settingsRes.ok) setSettings(await settingsRes.json());
    if (modelsRes.ok) setModels((await modelsRes.json()).models ?? []);
    if (configRes.ok) setModelsPreview((await configRes.json()).preview ?? "");
  }

  useEffect(() => {
    void Promise.resolve().then(() => load().catch((err) => setError(err instanceof Error ? err.message : String(err))));
  }, []);

  async function saveSettings() {
    setError("");
    setSaved("");
    const res = await fetch("/api/pi/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? data.errors?.join("；") ?? "保存失败");
    else setSaved("Pi 设置已保存");
    await load();
  }

  async function saveModelsConfig() {
    setError("");
    setSaved("");
    const res = await fetch("/api/pi/models-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw: modelsRaw }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "保存 models.json 失败");
    else setSaved("models.json 已保存");
    await load();
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">设置</h1>
        <p className="page-description">模型、账号与 skill 统一使用 Pi 配置。本期不接 MCP。</p>
      </header>

      {error && <Alert variant="destructive" className="mb-4">{error}</Alert>}
      {saved && <Alert className="mb-4">{saved}</Alert>}

      <Card as="section" className="mb-6 space-y-2 p-5">
        <h2 className="text-sm font-semibold tracking-[-0.01em]">Pi 状态</h2>
        {!status ? (
          <div className="text-sm text-[var(--app-muted)]">加载中</div>
        ) : (
          <dl className="grid gap-2 text-sm text-[var(--app-muted)]">
            <div>配置目录：<code>{status.agentDir}</code></div>
            <div>账号/Key：{status.hasAnyAuth ? "已检测到" : "未检测到，请在终端运行 pi 后执行 /login 或配置环境变量"}</div>
            <div>可用模型：{status.availableModelCount}</div>
            {status.modelConfigError && <div className="text-red-600">models.json：{status.modelConfigError}</div>}
          </dl>
        )}
      </Card>

      <Card as="section" className="mb-6 space-y-3 p-5">
        <h2 className="text-sm font-semibold tracking-[-0.01em]">默认模型</h2>
        <div className="settings-grid">
          <Label>
            Provider
            <Input value={settings.defaultProvider} onChange={(e) => setSettings({ ...settings, defaultProvider: e.target.value })} />
          </Label>
          <Label>
            Model
            <Input value={settings.defaultModel} onChange={(e) => setSettings({ ...settings, defaultModel: e.target.value })} />
          </Label>
          <Label>
            Thinking
            <Select value={settings.defaultThinkingLevel} onValueChange={(value) => setSettings({ ...settings, defaultThinkingLevel: value })}>
              <SelectTrigger><SelectValue placeholder="选择 thinking level" /></SelectTrigger>
              <SelectContent>
                {["off", "minimal", "low", "medium", "high", "xhigh"].map((x) => (
                  <SelectItem key={x} value={x}>{x}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Label>
        </div>
        <Button type="button" onClick={saveSettings}>保存默认模型</Button>
        {models.length > 0 && (
          <div className="text-xs leading-6 text-[var(--app-muted)]">
            可用模型：{models.slice(0, 10).map((m) => `${m.provider}/${m.id}`).join("、")}{models.length > 10 ? "…" : ""}
          </div>
        )}
      </Card>

      <Card as="section" className="mb-6 space-y-3 p-5">
        <h2 className="text-sm font-semibold tracking-[-0.01em]">models.json</h2>
        <p className="text-xs leading-6 text-[var(--app-muted)]">预览为打码内容；下方编辑框不会自动填入真实密钥，避免误保存掩码覆盖真实配置。</p>
        {modelsPreview ? (
          <pre className="max-h-56 overflow-auto rounded-xl bg-[var(--app-surface-muted)] p-3 font-mono text-xs leading-6 text-[var(--app-muted)]">{modelsPreview}</pre>
        ) : (
          <EmptyState>尚未检测到 models.json。</EmptyState>
        )}
        <Textarea value={modelsRaw} onChange={(e) => setModelsRaw(e.target.value)} className="h-72 font-mono text-xs" spellCheck={false} placeholder="如需覆盖 models.json，请在这里粘贴完整 JSON（包含真实 key 或环境变量引用）。" />
        <Button type="button" onClick={saveModelsConfig} disabled={!modelsRaw.trim()} variant="secondary">保存 models.json</Button>
      </Card>

      <Card as="section" className="space-y-3 p-5">
        <h2 className="text-sm font-semibold tracking-[-0.01em]">Skills</h2>
        {status?.skills.length ? (
          <ul className="space-y-2 text-sm text-[var(--app-muted)]">
            {status.skills.map((s) => <li key={`${s.source}:${s.name}`}><span className="font-medium text-[var(--app-text)]">{s.name}</span>：{s.description}</li>)}
          </ul>
        ) : (
          <EmptyState>暂无已发现 skill。</EmptyState>
        )}
      </Card>
    </div>
  );
}
