"""
Real hardware telemetry for NeuroDesk.

Replaces the old random-number "NPU telemetry" with values read from the OS:
  * CPU name / load / core count     -> Windows registry + psutil
  * RAM and battery                  -> psutil
  * NVIDIA GPU load, VRAM, temp, W   -> nvidia-smi (if an NVIDIA GPU exists)
  * Snapdragon / NPU presence        -> CPU architecture + name

Anything we cannot measure is returned as None, and the UI shows "n/a".
"""
import platform
import shutil
import subprocess
import time
from functools import lru_cache
from typing import Any, Dict, Optional

import psutil

psutil.cpu_percent(interval=None)  # prime the counter; the first reading is always 0


@lru_cache(maxsize=1)
def cpu_name() -> str:
    if platform.system() == "Windows":
        try:
            import winreg
            key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
            name, _ = winreg.QueryValueEx(key, "ProcessorNameString")
            return " ".join(name.split())
        except OSError:
            pass
    return platform.processor() or platform.machine()


@lru_cache(maxsize=1)
def hardware_profile() -> Dict[str, Any]:
    """Static facts about this machine (computed once)."""
    name = cpu_name()
    arch = platform.machine()
    is_snapdragon = "snapdragon" in name.lower() or "qualcomm" in name.lower()
    gpu = _nvidia_static()
    return {
        "cpu_name": name,
        "architecture": arch,
        "os": f"{platform.system()} {platform.release()}",
        "physical_cores": psutil.cpu_count(logical=False),
        "logical_cores": psutil.cpu_count(logical=True),
        "ram_total_gb": round(psutil.virtual_memory().total / 1024**3, 1),
        "is_snapdragon": is_snapdragon,
        # An NPU is only claimed when the CPU is a Snapdragon (Hexagon NPU).
        "npu": "Qualcomm Hexagon NPU" if is_snapdragon else None,
        "gpu_name": gpu.get("name") if gpu else None,
        "gpu_vram_gb": gpu.get("vram_gb") if gpu else None,
    }


def _run_nvidia_smi(fields: str) -> Optional[list]:
    exe = shutil.which("nvidia-smi")
    if not exe:
        return None
    try:
        out = subprocess.run(
            [exe, f"--query-gpu={fields}", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=3,
        )
        if out.returncode != 0 or not out.stdout.strip():
            return None
        return [v.strip() for v in out.stdout.strip().splitlines()[0].split(",")]
    except (OSError, subprocess.TimeoutExpired):
        return None


def _num(v: str) -> Optional[float]:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _nvidia_static() -> Optional[Dict[str, Any]]:
    vals = _run_nvidia_smi("name,memory.total")
    if not vals:
        return None
    total = _num(vals[1])
    return {"name": vals[0], "vram_gb": round(total / 1024, 1) if total else None}


_gpu_cache: Dict[str, Any] = {"t": 0.0, "v": None}


def gpu_live() -> Optional[Dict[str, Any]]:
    """Live NVIDIA GPU numbers, cached for 2 s so polling stays cheap."""
    if time.time() - _gpu_cache["t"] < 2:
        return _gpu_cache["v"]
    vals = _run_nvidia_smi("utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw")
    v = None
    if vals:
        v = {
            "utilization_percent": _num(vals[0]),
            "vram_used_gb": round((_num(vals[1]) or 0) / 1024, 2),
            "vram_total_gb": round((_num(vals[2]) or 0) / 1024, 2),
            "temperature_c": _num(vals[3]),
            "power_watts": _num(vals[4]),
        }
    _gpu_cache.update(t=time.time(), v=v)
    return v


def live_telemetry() -> Dict[str, Any]:
    vm = psutil.virtual_memory()
    bat = psutil.sensors_battery()
    battery = None
    if bat:
        secs = bat.secsleft
        battery = {
            "percent": round(bat.percent, 1),
            "plugged_in": bool(bat.power_plugged),
            "minutes_left": None if secs in (psutil.POWER_TIME_UNLIMITED, psutil.POWER_TIME_UNKNOWN) or secs is None or secs < 0 else round(secs / 60),
        }
    return {
        "cpu_percent": psutil.cpu_percent(interval=None),
        "ram_used_gb": round(vm.used / 1024**3, 1),
        "ram_total_gb": round(vm.total / 1024**3, 1),
        "ram_percent": vm.percent,
        "battery": battery,
        "gpu": gpu_live(),
    }
