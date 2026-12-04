import React, { useEffect, useState } from "react";
import { Cable, Play, Plus, Radio, RefreshCw, Sliders, Square, Trash2 } from "lucide-react";
import { useAppStore } from "../store/app";

interface LiveParam {
  id: number;
  name?: string;
  value: number;
  min?: number;
  max?: number;
}

interface LiveModule {
  id: number;
  plugin?: string;
  model?: string;
  pos?: number[];
  params?: LiveParam[];
}

interface LiveCable {
  id: number;
  output_module_id: number;
  output_id: number;
  input_module_id: number;
  input_id: number;
}

export function LiveRack() {
  const { rack, startRack, stopRack, showToast } = useAppStore();
  const [health, setHealth] = useState<any>(null);
  const [modules, setModules] = useState<LiveModule[]>([]);
  const [cables, setCables] = useState<LiveCable[]>([]);
  const [loading, setLoading] = useState(false);

  const [spawnPlugin, setSpawnPlugin] = useState("Fundamental");
  const [spawnModel, setSpawnModel] = useState("VCO");
  const [outMod, setOutMod] = useState("");
  const [outPort, setOutPort] = useState("0");
  const [inMod, setInMod] = useState("");
  const [inPort, setInPort] = useState("0");

  const refresh = async () => {
    setLoading(true);
    try {
      const hRes = await fetch("/api/bridge/health");
      const hData = await hRes.json();
      setHealth(hData);
      if (hData.status === "ok" && hData.widget_in_patch) {
        const sRes = await fetch("/api/bridge/state");
        const sData = await sRes.json();
        if (sData.success) {
          setModules(sData.modules || []);
          setCables(sData.cables || []);
        }
      } else {
        setModules([]);
        setCables([]);
      }
    } catch {
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, []);

  const handleSpawn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/bridge/module/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plugin: spawnPlugin, model: spawnModel, x: modules.length * 150, y: 0 }),
    });
    const d = await res.json();
    if (d.success) {
      showToast(`Spawned ${spawnPlugin}/${spawnModel} (#${d.module_id})`, "success");
      refresh();
    } else {
      showToast(d.error || "Spawn failed", "error");
    }
  };

  const handleRemoveModule = async (id: number) => {
    const res = await fetch("/api/bridge/module/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module_id: id }),
    });
    const d = await res.json();
    if (d.success) {
      showToast(`Removed module #${id}`, "info");
      refresh();
    } else {
      showToast(d.error || "Remove failed", "error");
    }
  };

  const handleAddCable = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/bridge/cable/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        output_module_id: Number(outMod),
        output_id: Number(outPort),
        input_module_id: Number(inMod),
        input_id: Number(inPort),
      }),
    });
    const d = await res.json();
    if (d.success) {
      showToast(`Connected cable #${d.cable_id}`, "success");
      refresh();
    } else {
      showToast(d.error || "Cable connect failed", "error");
    }
  };

  const handleSetParam = async (moduleId: number, paramId: number, value: number) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? { ...m, params: m.params?.map((p) => (p.id === paramId ? { ...p, value } : p)) }
          : m
      )
    );
    await fetch("/api/bridge/param/set", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module_id: moduleId, param_id: paramId, value }),
    });
  };

  const bridgeOnline = health?.status === "ok" && health?.widget_in_patch;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header & Bridge Status */}
      <div className="glass rounded-xl p-5 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Radio className={`w-5 h-5 ${bridgeOnline ? "text-emerald-400 animate-pulse" : "text-slate-400"}`} />
            Live VCV Rack 2 Control (VCVBridge :11265)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {bridgeOnline
              ? `Connected to live Rack (${modules.length} modules, ${cables.length} cables)`
              : "VCVBridge offline — launch VCV Rack with vcv-bridge-live or any generated patch."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => startRack("vcv-bridge-live")}
            disabled={!rack?.rack_installed}
            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            Launch Bridge Patch
          </button>
          {rack?.running && (
            <button
              onClick={() => stopRack()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Rack
            </button>
          )}
          <button
            onClick={refresh}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Spawn & Wire Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleSpawn} className="glass rounded-xl p-4 border border-slate-800 space-y-3">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Plus className="w-4 h-4 text-violet-400" />
            Spawn Module Live
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={spawnPlugin}
              onChange={(e) => setSpawnPlugin(e.target.value)}
              placeholder="Plugin (e.g. Fundamental)"
              className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100"
            />
            <input
              value={spawnModel}
              onChange={(e) => setSpawnModel(e.target.value)}
              placeholder="Model (e.g. VCO)"
              className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={!bridgeOnline}
            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold"
          >
            Add to Running Rack
          </button>
        </form>

        <form onSubmit={handleAddCable} className="glass rounded-xl p-4 border border-slate-800 space-y-3">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Cable className="w-4 h-4 text-cyan-400" />
            Connect Cable Live
          </div>
          <div className="grid grid-cols-4 gap-2">
            <input
              value={outMod}
              onChange={(e) => setOutMod(e.target.value)}
              placeholder="Out Mod ID"
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-100"
            />
            <input
              value={outPort}
              onChange={(e) => setOutPort(e.target.value)}
              placeholder="Out Port"
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-100"
            />
            <input
              value={inMod}
              onChange={(e) => setInMod(e.target.value)}
              placeholder="In Mod ID"
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-100"
            />
            <input
              value={inPort}
              onChange={(e) => setInPort(e.target.value)}
              placeholder="In Port"
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={!bridgeOnline || !outMod || !inMod}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-semibold"
          >
            Patch Cable
          </button>
        </form>
      </div>

      {/* Live Modules & Real-Time Sliders */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Sliders className="w-3.5 h-3.5" />
          Live Modules ({modules.length})
        </h3>
        {modules.length === 0 ? (
          <div className="glass rounded-xl p-8 text-center text-sm text-slate-400">
            No live modules reported. Launch VCV Rack with the bridge patch to inspect and tweak modules in real time.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modules.map((m) => (
              <div key={m.id} className="glass rounded-xl p-4 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-100">{m.model}</span>
                    <span className="text-xs text-slate-400 ml-2 font-mono">
                      {m.plugin} #{m.id}
                    </span>
                  </div>
                  {m.model !== "VCVBridge" && (
                    <button
                      onClick={() => handleRemoveModule(m.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-900"
                      title="Remove module"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {m.params && m.params.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {m.params.slice(0, 8).map((p) => {
                      const min = p.min ?? 0;
                      const max = p.max ?? 1;
                      return (
                        <div key={p.id} className="text-xs space-y-0.5">
                          <div className="flex justify-between text-slate-300">
                            <span>{p.name || `Param ${p.id}`}</span>
                            <span className="font-mono text-violet-300">{p.value.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={min}
                            max={max}
                            step={(max - min) / 100 || 0.01}
                            value={p.value}
                            onChange={(e) => handleSetParam(m.id, p.id, Number(e.target.value))}
                            className="w-full accent-violet-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
