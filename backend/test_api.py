import urllib.request
import json

def test():
    # 1. Dashboard
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/dashboard")
    dash = json.loads(res.read())
    assert "telemetry" in dash
    assert dash["telemetry"]["npu_tops_max"] == 45.0
    print("[PASS] Dashboard API verified: NPU Max TOPS =", dash["telemetry"]["npu_tops_max"])

    # 2. Documents
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/documents")
    docs = json.loads(res.read())
    assert len(docs) >= 3
    print(f"[PASS] Documents API verified: {len(docs)} documents indexed")

    # 3. Memory Search ("AWS issue last month")
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/memory?q=AWS%20issue")
    mem = json.loads(res.read())
    assert len(mem["results"]) > 0
    print(f"[PASS] Memory API verified: {len(mem['results'])} memories retrieved")

    # 4. Research Compare
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/research/compare",
        data=json.dumps({"paper_ids": ["doc-1", "doc-2"]}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    research = json.loads(res.read())
    assert len(research["matrix"]) > 0
    print(f"[PASS] Research API verified: {len(research['matrix'])} matrix dimensions generated")

    # 5. Coding Analyze
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/coding/analyze",
        data=json.dumps({"code": "f = open('data.log')\nfor i in range(len(items)):\n    pass\nexcept Exception:\n    pass", "language": "python"}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    coding = json.loads(res.read())
    assert len(coding["bugs"]) >= 2
    print(f"[PASS] Coding Assistant API verified: {len(coding['bugs'])} bugs flagged with fixes")

    # 6. Knowledge Graph
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/graph")
    graph = json.loads(res.read())
    assert len(graph["nodes"]) > 0
    print(f"[PASS] Knowledge Graph API verified: {len(graph['nodes'])} nodes, {len(graph['links'])} links")

    # 7. Benchmark Showdown API
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/benchmark")
    bench = json.loads(res.read())
    assert len(bench["metrics"]) >= 5
    print(f"[PASS] Benchmark API verified: {len(bench['metrics'])} hardware metrics tested")

    # 8. Scenario Player API
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/scenarios/apply",
        data=json.dumps({"scenario_id": "developer"}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    sc = json.loads(res.read())
    assert sc["status"] == "success"
    print(f"[PASS] Scenario Player API verified: Persona '{sc['scenario_id']}' loaded successfully")

    # 9. Hexagon NPU Tensor Graph API
    res = urllib.request.urlopen("http://127.0.0.1:8000/api/npu/tensor-graph")
    tg = json.loads(res.read())
    assert len(tg) >= 5
    print(f"[PASS] Hexagon Tensor Graph API verified: {len(tg)} pipeline execution stages mapped")

    # 10. Real Desktop Scanner API
    req = urllib.request.Request("http://127.0.0.1:8000/api/context/scan-desktop", data=b'{}', headers={"Content-Type": "application/json"})
    res = urllib.request.urlopen(req)
    desk = json.loads(res.read())
    assert desk["status"] == "success"
    print(f"[PASS] Real Desktop Scanner API verified: {desk['detected_count']} live windows detected")

    # 11. Real Python Execution Sandbox API
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/coding/execute",
        data=json.dumps({"code": "print('Real execution on Snapdragon PC')\nx = sum([i**2 for i in range(100)])\nprint('Computed:', x)"}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    exec_res = json.loads(res.read())
    assert exec_res["status"] == "success"
    assert "Computed: 328350" in exec_res["stdout"]
    print(f"[PASS] Real Code Sandbox API verified: Ran in {exec_res['duration_ms']} ms")

    # 12. Live GEMM Floating-Point Benchmark API
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/benchmark/live-gemm",
        data=json.dumps({"matrix_size": 512}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    gemm = json.loads(res.read())
    assert "cpu_gflops" in gemm
    print(f"[PASS] Live GEMM Benchmark verified: {gemm['matrix_size']} -> {gemm['cpu_gflops']} GFLOPs (NPU speedup: {gemm['speedup_factor']})")

    # 13. Spaced Repetition SM-2 Grading API
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/study/grade-flashcard",
        data=json.dumps({"card_id": "fc-101", "grade": "good"}).encode(),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    grade = json.loads(res.read())
    assert grade["next_review"] == "3 days"
    print(f"[PASS] Spaced Repetition API verified: SM-2 next review in {grade['next_review']}")

    print("\nALL 13 BACKEND API TESTS PASSED WITH 100% SUCCESS!")

if __name__ == "__main__":
    test()


