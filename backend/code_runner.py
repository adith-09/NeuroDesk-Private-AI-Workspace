import sys
import subprocess
import time
import tempfile
import os
from typing import Dict, Any

def execute_user_code(code: str, timeout_sec: int = 5) -> Dict[str, Any]:
    """
    Executes Python code in an isolated subprocess, captures real stdout/stderr,
    and returns exact execution duration and status.
    """
    start_time = time.perf_counter()
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as f:
        f.write(code)
        temp_file = f.name

    try:
        proc = subprocess.run(
            [sys.executable, temp_file],
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            errors="replace"
        )
        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        
        return {
            "status": "success" if proc.returncode == 0 else "error",
            "returncode": proc.returncode,
            "stdout": proc.stdout,
            "stderr": proc.stderr,
            "duration_ms": duration_ms
        }
    except subprocess.TimeoutExpired:
        return {
            "status": "timeout",
            "returncode": -1,
            "stdout": "",
            "stderr": f"Execution timed out after {timeout_sec} seconds.",
            "duration_ms": timeout_sec * 1000
        }
    except Exception as e:
        return {
            "status": "error",
            "returncode": -1,
            "stdout": "",
            "stderr": str(e),
            "duration_ms": round((time.perf_counter() - start_time) * 1000, 2)
        }
    finally:
        if os.path.exists(temp_file):
            try:
                os.remove(temp_file)
            except Exception:
                pass


def run_live_gemm_benchmark(matrix_size: int = 1024) -> Dict[str, Any]:
    """
    Real float32 matrix-multiply (GEMM) benchmark on this CPU via NumPy (which uses an
    optimised BLAS library underneath). Runs 5 times and reports the best, because the
    first run includes warm-up costs. GFLOPS = 2*N^3 floating-point ops / seconds.
    """
    import numpy as np

    matrix_size = max(64, min(int(matrix_size), 4096))
    a = np.random.randn(matrix_size, matrix_size).astype(np.float32)
    b = np.random.randn(matrix_size, matrix_size).astype(np.float32)

    times = []
    for _ in range(5):
        t0 = time.perf_counter()
        np.dot(a, b)
        times.append((time.perf_counter() - t0) * 1000)

    best_ms = min(times)
    flops = 2 * (matrix_size ** 3)
    gflops = round(flops / (best_ms / 1000.0) / 1e9, 2) if best_ms > 0 else 0

    return {
        "matrix_size": f"{matrix_size} x {matrix_size}",
        "runs": len(times),
        "cpu_duration_ms": round(best_ms, 2),
        "cpu_median_ms": round(sorted(times)[len(times) // 2], 2),
        "cpu_gflops": gflops,
        "backend": "NumPy BLAS (CPU, float32)",
    }
