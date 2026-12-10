"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Network, 
  Sparkles, 
  Search, 
  Filter, 
  Info, 
  Layers, 
  Cpu, 
  FileText, 
  Code2, 
  BrainCircuit, 
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCcw
} from "lucide-react";
import { API_BASE } from "@/lib/api";

interface GraphNode {
  id: string;
  name: string;
  type: string;
  group: string;
  val: number;
  color: string;
  desc?: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

interface GraphLink {
  source: string;
  target: string;
  relation: string;
  strength: number;
}

/**
 * Force-directed layout (a small version of what d3-force does):
 *  - every pair of nodes pushes apart (like charged particles),
 *  - every link pulls its two nodes together (like a spring),
 *  - a weak pull toward the centre keeps the graph on screen.
 * We run 300 steps up front, so related documents/topics end up clustered.
 * A seeded random start makes the picture identical on every render.
 */
function layoutGraph(input: GraphNode[], links: GraphLink[], width: number, height: number) {
  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const nodes = input.map((n, i) => {
    const angle = (i / Math.max(1, input.length)) * 2 * Math.PI;
    const r = Math.min(width, height) * 0.3;
    return { ...n, x: width / 2 + Math.cos(angle) * r + (rand() - 0.5) * 30, y: height / 2 + Math.sin(angle) * r + (rand() - 0.5) * 30, vx: 0, vy: 0 };
  });
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const k = Math.sqrt((width * height) / Math.max(1, nodes.length)) * 0.6; // ideal edge length

  for (let step = 0; step < 300; step++) {
    const cooling = 1 - step / 300;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = a.x - b.x, dy = a.y - b.y;
        const d2 = Math.max(dx * dx + dy * dy, 25);
        const f = (k * k) / d2;
        dx *= f; dy *= f;
        a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
      }
    }
    for (const l of links) {
      const ai = index.get(l.source), bi = index.get(l.target);
      if (ai === undefined || bi === undefined) continue;
      const a = nodes[ai], b = nodes[bi];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
      const f = ((d - k) / d) * 0.1 * (l.strength || 0.5);
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const n of nodes) {
      n.vx += (width / 2 - n.x) * 0.01;
      n.vy += (height / 2 - n.y) * 0.01;
      const speed = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
      const max = 20 * cooling + 0.5;
      if (speed > max) { n.vx = (n.vx / speed) * max; n.vy = (n.vy / speed) * max; }
      n.x = Math.min(width - 40, Math.max(40, n.x + n.vx));
      n.y = Math.min(height - 40, Math.max(40, n.y + n.vy));
      n.vx *= 0.5; n.vy *= 0.5;
    }
  }
  return nodes;
}

export default function KnowledgeGraphPage() {
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; links: GraphLink[] }>({ nodes: [], links: [] });
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomLevel, setZoomLevel] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Fetch graph data from backend
  const fetchGraph = async (group: string = "all") => {
    try {
      const url = group === "all" ? `${API_BASE}/api/graph` : `${API_BASE}/api/graph?group=${encodeURIComponent(group)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setGraphData(data);
        if (data.nodes?.length > 0 && !selectedNode) {
          setSelectedNode(data.nodes[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchGraph(selectedGroup);
  }, [selectedGroup]);

  // Canvas 2D simulation and render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || graphData.nodes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = canvas.width;
    let height = canvas.height;

    const nodes = layoutGraph(graphData.nodes, graphData.links, width, height);

    let animationFrameId: number = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      ctx.save();
      // Apply center zoom
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoomLevel, zoomLevel);
      ctx.translate(-width / 2, -height / 2);

      // Draw subtle background grid
      ctx.strokeStyle = "rgba(51, 65, 85, 0.15)";
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Draw Edges / Links
      graphData.links.forEach((link) => {
        const sourceNode = nodes.find((n) => n.id === link.source);
        const targetNode = nodes.find((n) => n.id === link.target);
        if (sourceNode && targetNode && sourceNode.x && sourceNode.y && targetNode.x && targetNode.y) {
          ctx.beginPath();
          ctx.moveTo(sourceNode.x, sourceNode.y);
          ctx.lineTo(targetNode.x, targetNode.y);

          const isConnected = selectedNode && (selectedNode.id === sourceNode.id || selectedNode.id === targetNode.id);
          ctx.strokeStyle = isConnected ? "rgba(6, 182, 212, 0.8)" : "rgba(100, 116, 139, 0.25)";
          ctx.lineWidth = isConnected ? 2 : 1;
          ctx.stroke();

          // Draw relation text if connected
          if (isConnected) {
            const midX = (sourceNode.x + targetNode.x) / 2;
            const midY = (sourceNode.y + targetNode.y) / 2;
            ctx.fillStyle = "#38bdf8";
            ctx.font = "10px monospace";
            ctx.fillText(link.relation, midX + 4, midY - 4);
          }
        }
      });

      // Draw Nodes
      nodes.forEach((node) => {
        if (!node.x || !node.y) return;

        const isSelected = selectedNode?.id === node.id;
        const matchesSearch = searchQuery && node.name.toLowerCase().includes(searchQuery.toLowerCase());
        const nodeRadius = (node.val || 20) * 0.7;

        // Outer glow
        if (isSelected || matchesSearch) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius + 8, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(6, 182, 212, 0.3)";
          ctx.fill();
        }

        // Main node body
        ctx.beginPath();
        ctx.arc(node.x, node.y, nodeRadius, 0, Math.PI * 2);
        ctx.fillStyle = node.color || "#06b6d4";
        ctx.fill();

        ctx.strokeStyle = isSelected ? "#ffffff" : "rgba(255, 255, 255, 0.3)";
        ctx.lineWidth = isSelected ? 3 : 1.5;
        ctx.stroke();

        // Node Label
        ctx.fillStyle = isSelected ? "#ffffff" : "#cbd5e1";
        ctx.font = isSelected ? "bold 11px sans-serif" : "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(node.name, node.x, node.y + nodeRadius + 14);
      });

      ctx.restore();
    };

    render();

    // Click handler to select node
    const handleCanvasClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clickX = (event.clientX - rect.left - width / 2) / zoomLevel + width / 2;
      const clickY = (event.clientY - rect.top - height / 2) / zoomLevel + height / 2;

      for (const node of nodes) {
        if (node.x && node.y) {
          const dist = Math.hypot(node.x - clickX, node.y - clickY);
          if (dist <= (node.val || 20)) {
            setSelectedNode(node);
            render();
            return;
          }
        }
      }
    };

    canvas.addEventListener("click", handleCanvasClick);

    return () => {
      canvas.removeEventListener("click", handleCanvasClick);
      cancelAnimationFrame(animationFrameId);
    };
  }, [graphData, selectedNode, searchQuery, zoomLevel]);

  const getGroupIcon = (grp: string) => {
    switch (grp.toLowerCase()) {
      case "hardware":
        return <Cpu className="w-3.5 h-3.5 text-cyan-400" />;
      case "research":
        return <FileText className="w-3.5 h-3.5 text-emerald-400" />;
      case "code":
        return <Code2 className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <BrainCircuit className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Interactive Knowledge Graph
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              Cross-Context Entity Graph
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Built from your data: documents link to the topics the local model extracted from them, memories link to the
            topics and documents they mention. Documents sharing a topic end up near each other.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          {["all", "hardware", "research", "concept", "code", "memory"].map((grp) => (
            <button
              key={grp}
              onClick={() => setSelectedGroup(grp)}
              className={`px-3 py-1.5 rounded-lg capitalize transition-all cursor-pointer ${
                selectedGroup === grp
                  ? "bg-cyan-600 text-white font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      </div>

      {/* Main Canvas & Inspector Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Graph Canvas Pane (8 cols) */}
        <div className="lg:col-span-8 relative glass-panel rounded-2xl border border-slate-800/80 overflow-hidden bg-[#050811] flex flex-col min-h-[580px]">
          {/* Controls Bar */}
          <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
            {/* Search Input */}
            <div className="relative pointer-events-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search node entities..."
                className="bg-slate-900/90 border border-slate-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 w-48 sm:w-60 shadow-lg backdrop-blur-md"
              />
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/80 rounded-xl p-1 pointer-events-auto shadow-lg backdrop-blur-md">
              <button
                onClick={() => setZoomLevel((z) => Math.min(z + 0.2, 2.0))}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoomLevel((z) => Math.max(z - 0.2, 0.6))}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoomLevel(1)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                title="Reset Zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Canvas */}
          <canvas
            ref={canvasRef}
            width={760}
            height={560}
            className="w-full h-full cursor-crosshair"
          />

          {/* Canvas Footer Hint */}
          <div className="p-3 bg-slate-950/70 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Click any node circle to inspect relationships</span>
            <span className="text-cyan-400">{graphData.nodes.length} nodes • {graphData.links.length} connections</span>
          </div>
        </div>

        {/* Node Inspector Pane (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {selectedNode ? (
            <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: selectedNode.color || "#06b6d4" }}
                  />
                  <span className="text-xs font-mono uppercase text-slate-300 font-bold">
                    Entity Inspector
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                  {selectedNode.group}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white">{selectedNode.name}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  {selectedNode.desc || "Connected entity in local on-device knowledge graph."}
                </p>
              </div>

              {/* Connected Relationships */}
              <div className="space-y-2.5">
                <span className="text-xs font-mono uppercase text-slate-300 font-bold block">
                  Active Links & Dependencies
                </span>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {graphData.links
                    .filter((l) => l.source === selectedNode.id || l.target === selectedNode.id)
                    .map((link, idx) => {
                      const otherId = link.source === selectedNode.id ? link.target : link.source;
                      const otherNode = graphData.nodes.find((n) => n.id === otherId);

                      return (
                        <div
                          key={idx}
                          onClick={() => otherNode && setSelectedNode(otherNode)}
                          className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs hover:border-cyan-500/40 transition-all cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-cyan-300 font-medium truncate">
                              {otherNode?.name || otherId}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {link.relation}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {otherNode?.desc}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel p-8 rounded-2xl border border-slate-800 text-center text-xs text-slate-400">
              Click any node to view entity connections and context lineage.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
